using Microsoft.EntityFrameworkCore;
using Pgvector;
using Pgvector.EntityFrameworkCore;
using RagApi.Data;
using RagApi.Models;

namespace RagApi.Services;

public class VectorSearchService : IVectorSearchService
{
    private const int MaxTopK = 100;

    private readonly RagDbContext _dbContext;
    private readonly IEmbeddingService _embeddingService;
    private readonly ILogger<VectorSearchService> _logger;

    public VectorSearchService(
        RagDbContext dbContext,
        IEmbeddingService embeddingService,
        ILogger<VectorSearchService> logger)
    {
        _dbContext = dbContext;
        _embeddingService = embeddingService;
        _logger = logger;
    }

    public async Task<List<DocumentChunk>> SearchAsync(
        Guid userId, string query, int topK, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(query))
        {
            return [];
        }

        topK = Math.Clamp(topK, 1, MaxTopK);

        // Restrict the search space to documents owned by this user.
        var userDocumentIds = await _dbContext.Documents
            .Where(d => d.UserId == userId)
            .Select(d => d.Id)
            .ToListAsync(cancellationToken);

        if (userDocumentIds.Count == 0)
        {
            return [];
        }

        // 1. Embed the query with the same model used for documents.
        var queryEmbedding = await _embeddingService.GenerateEmbeddingAsync(
            query, cancellationToken, EmbeddingTaskType.RetrievalQuery);
        var queryVector = new Vector(queryEmbedding);

        // 2 + 3. Nearest neighbours by cosine distance (<=>), translated to the HNSW index.
        var results = await _dbContext.DocumentChunks
            .Where(c => c.Embedding != null && userDocumentIds.Contains(c.DocumentId))
            .OrderBy(c => c.Embedding!.CosineDistance(queryVector))
            .Take(topK)
            .ToListAsync(cancellationToken);

        _logger.LogInformation("Vector search returned {Count} chunk(s) for topK={TopK}.", results.Count, topK);

        return results;
    }
}
