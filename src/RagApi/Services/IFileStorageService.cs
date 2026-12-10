namespace RagApi.Services;

/// <summary>
/// Abstraction over physical file storage. PDFs are stored on disk, never in PostgreSQL.
/// </summary>
public interface IFileStorageService
{
    /// <summary>
    /// Persists <paramref name="fileStream"/> at <paramref name="relativePath"/> (relative to the
    /// documents folder; may include subdirectories such as <c>{userId}/{documentId}.pdf</c>) and
    /// returns the storage path relative to the storage root.
    /// </summary>
    Task<string> SaveAsync(Stream fileStream, string relativePath, CancellationToken cancellationToken);

    /// <summary>Opens a previously saved file for reading.</summary>
    Task<Stream> OpenReadAsync(string path, CancellationToken cancellationToken);
}
