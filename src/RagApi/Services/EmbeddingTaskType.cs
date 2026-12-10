namespace RagApi.Services;

/// <summary>
/// Gemini <c>embedContent</c> task types. Use <see cref="RetrievalQuery"/> for search
/// queries and <see cref="RetrievalDocument"/> when indexing document chunks.
/// </summary>
public enum EmbeddingTaskType
{
    RetrievalDocument,
    RetrievalQuery,
}

internal static class EmbeddingTaskTypeExtensions
{
    public static string ToApiValue(this EmbeddingTaskType taskType) =>
        taskType switch
        {
            EmbeddingTaskType.RetrievalQuery => "RETRIEVAL_QUERY",
            _ => "RETRIEVAL_DOCUMENT",
        };
}
