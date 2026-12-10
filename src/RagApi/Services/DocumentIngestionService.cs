using RagApi.BackgroundJobs;
using RagApi.Data;
using RagApi.Models;

namespace RagApi.Services;

public class DocumentIngestionService : IDocumentIngestionService
{
    private readonly RagDbContext _dbContext;
    private readonly IFileStorageService _fileStorage;
    private readonly IBackgroundTaskQueue _queue;
    private readonly ILogger<DocumentIngestionService> _logger;

    public DocumentIngestionService(
        RagDbContext dbContext,
        IFileStorageService fileStorage,
        IBackgroundTaskQueue queue,
        ILogger<DocumentIngestionService> logger)
    {
        _dbContext = dbContext;
        _fileStorage = fileStorage;
        _queue = queue;
        _logger = logger;
    }

    public async Task<Guid> UploadAsync(
        Guid userId,
        IFormFile file,
        string title,
        string documentType,
        CancellationToken cancellationToken)
    {
        // Defensive guards (request-level validation also runs via FluentValidation).
        ArgumentNullException.ThrowIfNull(file);
        if (file.Length == 0)
        {
            throw new ArgumentException("Uploaded file is empty.", nameof(file));
        }

        if (!DocumentType.IsSupported(documentType))
        {
            throw new NotSupportedException($"Unsupported document type '{documentType}'.");
        }

        var documentId = Guid.NewGuid();

        // 1 + 2. Save the PDF to disk under the owning user: {userId}/{documentId}.pdf.
        string storagePath;
        await using (var uploadStream = file.OpenReadStream())
        {
            storagePath = await _fileStorage.SaveAsync(
                uploadStream, $"{userId}/{documentId}.pdf", cancellationToken);
        }

        // 3. Create the document record in Pending state.
        var document = new Document
        {
            Id = documentId,
            UserId = userId,
            Title = title.Trim(),
            Type = documentType,
            OriginalFileName = file.FileName,
            StoragePath = storagePath,
            UploadedAt = DateTime.UtcNow,
            ProcessedAt = null,
            Status = DocumentStatus.Pending,
        };

        _dbContext.Documents.Add(document);
        await _dbContext.SaveChangesAsync(cancellationToken);

        // 4. Queue background processing — the request thread does NOT extract/chunk/embed.
        await _queue.QueueAsync(documentId);

        _logger.LogInformation("Queued document {DocumentId} for processing.", documentId);

        // 5. Return the id immediately.
        return documentId;
    }
}
