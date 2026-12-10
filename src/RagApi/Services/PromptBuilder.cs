using System.Text;
using RagApi.Models;

namespace RagApi.Services;

public class PromptBuilder : IPromptBuilder
{
    public string BuildPrompt(string question, IEnumerable<DocumentChunk> chunks)
    {
        var sb = new StringBuilder();

        sb.AppendLine("You are a helpful assistant.");
        sb.AppendLine();
        sb.AppendLine("Context:");
        sb.AppendLine();

        var any = false;
        foreach (var chunk in chunks)
        {
            if (string.IsNullOrWhiteSpace(chunk.ChunkText))
            {
                continue;
            }

            any = true;
            sb.AppendLine(chunk.ChunkText.Trim());
            sb.AppendLine();
        }

        if (!any)
        {
            sb.AppendLine("(no relevant context found)");
            sb.AppendLine();
        }

        sb.AppendLine("Question:");
        sb.AppendLine();
        sb.AppendLine(question.Trim());
        sb.AppendLine();
        sb.Append("Answer:");

        return sb.ToString();
    }
}
