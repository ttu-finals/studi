namespace RagApi.Services;

/// <summary>
/// Generates a dense embedding vector for a piece of text.
/// </summary>
public interface IEmbeddingService
{
    Task<float[]> GenerateEmbeddingAsync(
        string text,
        CancellationToken cancellationToken,
        EmbeddingTaskType taskType = EmbeddingTaskType.RetrievalDocument);
}
