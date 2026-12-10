using RagApi.Models;

namespace RagApi.Services;

/// <summary>
/// Retrieves the most semantically similar document chunks for a query using cosine distance.
/// </summary>
public interface IVectorSearchService
{
    /// <summary>Searches only within documents owned by <paramref name="userId"/>.</summary>
    Task<List<DocumentChunk>> SearchAsync(
        Guid userId, string query, int topK, CancellationToken cancellationToken);
}
