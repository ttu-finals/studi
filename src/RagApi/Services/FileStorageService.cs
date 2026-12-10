using Microsoft.Extensions.Options;
using RagApi.Options;

namespace RagApi.Services;

/// <summary>
/// Disk-backed file storage. Files live under <c>{RootPath}/documents/{fileName}</c>.
/// </summary>
public class FileStorageService : IFileStorageService
{
    private const string DocumentsFolder = "documents";

    private readonly StorageOptions _options;
    private readonly ILogger<FileStorageService> _logger;

    public FileStorageService(IOptions<StorageOptions> options, ILogger<FileStorageService> logger)
    {
        _options = options.Value;
        _logger = logger;
    }

    public async Task<string> SaveAsync(Stream fileStream, string relativePath, CancellationToken cancellationToken)
    {
        // Sanitize each segment to guard against path traversal while allowing subdirectories.
        var segments = relativePath
            .Split('/', '\\', StringSplitOptions.RemoveEmptyEntries)
            .Select(segment => Path.GetFileName(segment))
            .Where(segment => !string.IsNullOrWhiteSpace(segment))
            .ToArray();

        if (segments.Length == 0)
        {
            throw new ArgumentException("A valid file path is required.", nameof(relativePath));
        }

        var pathParts = new string[segments.Length + 1];
        pathParts[0] = DocumentsFolder;
        Array.Copy(segments, 0, pathParts, 1, segments.Length);
        var storageRelativePath = Path.Combine(pathParts);
        var absolutePath = GetAbsolutePath(storageRelativePath);

        Directory.CreateDirectory(Path.GetDirectoryName(absolutePath)!);

        await using (var destination = new FileStream(
            absolutePath, FileMode.Create, FileAccess.Write, FileShare.None, bufferSize: 81920, useAsync: true))
        {
            await fileStream.CopyToAsync(destination, cancellationToken);
        }

        _logger.LogInformation("Saved file to {StoragePath}", storageRelativePath);

        // Always store a normalized, forward-slash relative path.
        return storageRelativePath.Replace('\\', '/');
    }

    public Task<Stream> OpenReadAsync(string path, CancellationToken cancellationToken)
    {
        var absolutePath = GetAbsolutePath(path);

        if (!File.Exists(absolutePath))
        {
            throw new FileNotFoundException("Stored file not found.", absolutePath);
        }

        Stream stream = new FileStream(
            absolutePath, FileMode.Open, FileAccess.Read, FileShare.Read, bufferSize: 81920, useAsync: true);

        return Task.FromResult(stream);
    }

    private string GetAbsolutePath(string relativePath)
    {
        var root = Path.GetFullPath(_options.RootPath);
        var combined = Path.GetFullPath(Path.Combine(root, relativePath));

        // Defense-in-depth: ensure the resolved path stays inside the storage root.
        if (!combined.StartsWith(root, StringComparison.Ordinal))
        {
            throw new UnauthorizedAccessException("Resolved path escapes the storage root.");
        }

        return combined;
    }
}
