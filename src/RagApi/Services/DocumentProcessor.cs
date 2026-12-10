using Microsoft.EntityFrameworkCore;
using Pgvector;
using RagApi.Chunking;
using RagApi.Data;
using RagApi.Models;

namespace RagApi.Services;

public class DocumentProcessor : IDocumentProcessor
{
    private readonly RagDbContext _dbContext;
    private readonly IFileStorageService _fileStorage;
    private readonly IPdfTextExtractor _textExtractor;
    private readonly IPdfTextCleaner _textCleaner;
    private readonly IDocumentChunkingStrategyFactory _chunkingFactory;
    private readonly IEmbeddingService _embeddingService;
    private readonly ILogger<DocumentProcessor> _logger;

    public DocumentProcessor(
        RagDbContext dbContext,
        IFileStorageService fileStorage,
        IPdfTextExtractor textExtractor,
        IPdfTextCleaner textCleaner,
        IDocumentChunkingStrategyFactory chunkingFactory,
        IEmbeddingService embeddingService,
        ILogger<DocumentProcessor> logger)
    {
        _dbContext = dbContext;
        _fileStorage = fileStorage;
        _textExtractor = textExtractor;
        _textCleaner = textCleaner;
        _chunkingFactory = chunkingFactory;
        _embeddingService = embeddingService;
        _logger = logger;
    }

    public async Task ProcessAsync(Guid documentId, CancellationToken cancellationToken)
    {
        var document = await _dbContext.Documents
            .FirstOrDefaultAsync(d => d.Id == documentId, cancellationToken);

        if (document is null)
        {
            _logger.LogWarning("Document {DocumentId} not found; skipping.", documentId);
            return;
        }

        try
        {
            _logger.LogInformation("Processing document {DocumentId} ({Type}).", documentId, document.Type);

            document.Status = DocumentStatus.Processing;
            await _dbContext.SaveChangesAsync(cancellationToken);

            // Load PDF + extract + clean.
            await using var pdfStream = await _fileStorage.OpenReadAsync(document.StoragePath, cancellationToken);
            var rawText = await _textExtractor.ExtractTextAsync(pdfStream, cancellationToken);
            var cleanedText = _textCleaner.Clean(rawText);

            // Chunk according to document type.
            var strategy = _chunkingFactory.GetStrategy(document.Type);
            var chunks = strategy.Chunk(cleanedText)
                .Where(c => !string.IsNullOrWhiteSpace(c))
                .ToList();

            _logger.LogInformation("Document {DocumentId} produced {ChunkCount} chunk(s).", documentId, chunks.Count);

            // Embed + persist each chunk.
            var entities = new List<DocumentChunk>(chunks.Count);
            foreach (var chunkText in chunks)
            {
                cancellationToken.ThrowIfCancellationRequested();

                var sanitizedChunkText = TextSanitizer.ForPostgres(chunkText);
                if (string.IsNullOrWhiteSpace(sanitizedChunkText))
                {
                    continue;
                }

                var embedding = await _embeddingService.GenerateEmbeddingAsync(
                    sanitizedChunkText, cancellationToken);

                entities.Add(new DocumentChunk
                {
                    Id = Guid.NewGuid(),
                    DocumentId = document.Id,
                    ChunkText = sanitizedChunkText,
                    Embedding = new Vector(embedding),
                });
            }

            if (entities.Count > 0)
            {
                await _dbContext.DocumentChunks.AddRangeAsync(entities, cancellationToken);
            }

            document.Status = DocumentStatus.Completed;
            document.ProcessedAt = DateTime.UtcNow;
            await _dbContext.SaveChangesAsync(cancellationToken);

            _logger.LogInformation("Completed processing document {DocumentId}.", documentId);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to process document {DocumentId}.", documentId);

            // Best-effort failure marking. Use ExecuteUpdate so pending chunk inserts are not retried.
            try
            {
                _dbContext.ChangeTracker.Clear();

                await _dbContext.Documents
                    .Where(d => d.Id == documentId)
                    .ExecuteUpdateAsync(
                        s => s
                            .SetProperty(d => d.Status, DocumentStatus.Failed)
                            .SetProperty(d => d.ProcessedAt, DateTime.UtcNow),
                        cancellationToken);
            }
            catch (Exception saveEx)
            {
                _logger.LogError(saveEx, "Failed to mark document {DocumentId} as Failed.", documentId);
            }
        }
    }
}
