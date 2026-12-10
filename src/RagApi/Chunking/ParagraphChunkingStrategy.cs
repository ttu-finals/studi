namespace RagApi.Chunking;

/// <summary>
/// Shared paragraph-splitting behaviour: paragraphs are separated by one or more blank lines.
/// Empty paragraphs are ignored. Used by the Handout and Manual strategies.
/// </summary>
public abstract class ParagraphChunkingStrategy : IDocumentChunkingStrategy
{
    public abstract string DocumentType { get; }

    public IEnumerable<string> Chunk(string content)
    {
        if (string.IsNullOrWhiteSpace(content))
        {
            yield break;
        }

        var normalized = content.Replace("\r\n", "\n").Replace("\r", "\n");

        // A paragraph boundary is one or more blank lines.
        var paragraphs = normalized.Split(["\n\n"], StringSplitOptions.None);

        foreach (var paragraph in paragraphs)
        {
            var collapsed = string.Join(
                ' ',
                paragraph.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));

            var trimmed = collapsed.Trim();
            if (!string.IsNullOrWhiteSpace(trimmed))
            {
                yield return trimmed;
            }
        }
    }
}
