using RagApi.Contracts.Responses;

namespace RagApi.Services;

/// <summary>
/// Full RAG query: retrieve relevant chunks, build a prompt, and generate an answer.
/// </summary>
public interface IRagQueryService
{
    /// <summary>Runs the RAG pipeline over the user's own documents only.</summary>
    Task<AskResponse> AskAsync(Guid userId, string query, int topK, CancellationToken cancellationToken);
}
