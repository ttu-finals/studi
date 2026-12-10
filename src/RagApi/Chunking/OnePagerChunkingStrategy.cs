using System.Text.RegularExpressions;

namespace RagApi.Chunking;

/// <summary>
/// One-pagers are dense, so they are chunked one sentence per chunk using sentence boundaries.
/// </summary>
public partial class OnePagerChunkingStrategy : IDocumentChunkingStrategy
{
    private const int MinSentenceLength = 3;

    public string DocumentType => Models.DocumentType.OnePager;

    public IEnumerable<string> Chunk(string content)
    {
        if (string.IsNullOrWhiteSpace(content))
        {
            yield break;
        }

        // Flatten newlines to spaces so sentences spanning line breaks stay intact.
        var flattened = content.Replace("\r\n", "\n").Replace("\r", "\n").Replace('\n', ' ');

        foreach (var sentence in SentenceBoundaryRegex().Split(flattened))
        {
            var trimmed = sentence.Trim();
            if (trimmed.Length >= MinSentenceLength)
            {
                yield return trimmed;
            }
        }
    }

    // Split after sentence-ending punctuation followed by whitespace.
    [GeneratedRegex(@"(?<=[.!?])\s+")]
    private static partial Regex SentenceBoundaryRegex();
}
