using System.Text;
using System.Text.RegularExpressions;

namespace RagApi.Chunking;

/// <summary>
/// PASCO (past-questions) documents are multiple-choice items shaped like:
/// <code>
/// Question stem...
/// A. option
/// B. option
/// C. option
/// D. option
/// Answer: ...
/// </code>
/// Each complete Question + Answer pair becomes exactly one chunk, re-formatted into a
/// stable "Question / Options / Answer" layout.
/// </summary>
public partial class PascoChunkingStrategy : IDocumentChunkingStrategy
{
    public string DocumentType => Models.DocumentType.Pasco;

    public IEnumerable<string> Chunk(string content)
    {
        if (string.IsNullOrWhiteSpace(content))
        {
            yield break;
        }

        var normalized = content.Replace("\r\n", "\n").Replace("\r", "\n");
        var lines = normalized.Split('\n');

        var buffer = new List<string>();

        foreach (var rawLine in lines)
        {
            var line = rawLine.Trim();
            if (line.Length == 0)
            {
                continue;
            }

            buffer.Add(line);

            // The answer line terminates a question block.
            if (AnswerLineRegex().IsMatch(line))
            {
                var chunk = BuildChunk(buffer);
                if (chunk is not null)
                {
                    yield return chunk;
                }

                buffer.Clear();
            }
        }

        // Emit any trailing question that lacked a recognizable answer line.
        if (buffer.Count > 0)
        {
            var chunk = BuildChunk(buffer);
            if (chunk is not null)
            {
                yield return chunk;
            }
        }
    }

    private static string? BuildChunk(IReadOnlyList<string> block)
    {
        var stem = new List<string>();
        var options = new List<string>();
        string? answer = null;

        foreach (var line in block)
        {
            var answerMatch = AnswerLineRegex().Match(line);
            if (answerMatch.Success)
            {
                answer = answerMatch.Groups["value"].Value.Trim();
                continue;
            }

            var optionMatch = OptionLineRegex().Match(line);
            if (optionMatch.Success)
            {
                var letter = optionMatch.Groups["letter"].Value.ToUpperInvariant();
                var text = optionMatch.Groups["text"].Value.Trim();
                options.Add($"{letter}. {text}");
                continue;
            }

            stem.Add(StripQuestionPrefix(line));
        }

        var stemText = string.Join(' ', stem.Where(s => s.Length > 0)).Trim();

        // Ignore blocks that carry no real question content.
        if (stemText.Length == 0 && options.Count == 0 && string.IsNullOrEmpty(answer))
        {
            return null;
        }

        var sb = new StringBuilder();
        sb.AppendLine("Question:");
        sb.AppendLine(stemText.Length > 0 ? stemText : "(see options)");

        if (options.Count > 0)
        {
            sb.AppendLine();
            sb.AppendLine("Options:");
            foreach (var option in options)
            {
                sb.AppendLine(option);
            }
        }

        if (!string.IsNullOrEmpty(answer))
        {
            sb.AppendLine();
            sb.AppendLine("Answer:");
            sb.AppendLine(answer);
        }

        return sb.ToString().TrimEnd();
    }

    private static string StripQuestionPrefix(string line) =>
        QuestionPrefixRegex().Replace(line, string.Empty).Trim();

    // "A. text", "A) text", "(A) text" — supports option letters A–H.
    [GeneratedRegex(@"^\s*\(?(?<letter>[A-Ha-h])[\.\)]\s*(?<text>.*)$")]
    private static partial Regex OptionLineRegex();

    // "Answer: V = IR", "Ans - B", "Correct Answer: C"
    [GeneratedRegex(@"^\s*(correct\s+)?ans(wer)?\s*[:\.\-]?\s*(?<value>.*)$", RegexOptions.IgnoreCase)]
    private static partial Regex AnswerLineRegex();

    // Leading "Question:", "Q.", "Q1)", "12." style markers on a stem line.
    [GeneratedRegex(@"^\s*(question|q)\s*\d*\s*[:\.\)]?\s*|^\s*\d+\s*[:\.\)]\s*", RegexOptions.IgnoreCase)]
    private static partial Regex QuestionPrefixRegex();
}
