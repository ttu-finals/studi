using RagApi.Models;

namespace RagApi.Services;

/// <summary>
/// Builds a RAG prompt from a question and retrieved context chunks. Does NOT call an LLM —
/// the output is prepared for future Gemini/OpenAI integration.
/// </summary>
public interface IPromptBuilder
{
    string BuildPrompt(string question, IEnumerable<DocumentChunk> chunks);
}
