namespace RagApi.Services;

/// <summary>
/// Generates a natural-language answer from a fully constructed RAG prompt.
/// </summary>
public interface ILlmService
{
    Task<string> GenerateAnswerAsync(string prompt, CancellationToken cancellationToken);
}
