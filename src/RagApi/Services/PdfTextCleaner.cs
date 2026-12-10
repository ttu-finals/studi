using System.Text;
using System.Text.RegularExpressions;

namespace RagApi.Services;

/// <summary>
/// Cleans raw extracted PDF text: normalizes line endings and whitespace, removes
/// repeated page headers/footers, drops redundant empty lines and preserves paragraph
/// boundaries (a single blank line between paragraphs).
/// </summary>
public partial class PdfTextCleaner : IPdfTextCleaner
{
    // Fraction of pages a line must appear on (as first/last line) to be treated as a header/footer.
    private const double RepeatThreshold = 0.6;

    public string Clean(string extractedText)
    {
        if (string.IsNullOrWhiteSpace(extractedText))
        {
            return string.Empty;
        }

        // 1. Strip null bytes (PostgreSQL text cannot contain U+0000).
        var sanitized = TextSanitizer.ForPostgres(extractedText);

        // 2. Normalize line endings.
        var normalized = sanitized.Replace("\r\n", "\n").Replace("\r", "\n");

        // 3. Split into pages using the extractor's page markers (if any).
        var pages = SplitIntoPages(normalized);

        // 4. Collapse intra-line whitespace on every line.
        foreach (var page in pages)
        {
            for (var i = 0; i < page.Count; i++)
            {
                page[i] = CollapseSpaces(page[i]);
            }
        }

        // 5. Remove repeated headers and footers.
        RemoveRepeatedHeadersAndFooters(pages);

        // 6. Reassemble, dropping redundant blank lines while keeping paragraph boundaries.
        return Reassemble(pages);
    }

    private static List<List<string>> SplitIntoPages(string text)
    {
        var pages = new List<List<string>>();
        var current = new List<string>();

        foreach (var rawLine in text.Split('\n'))
        {
            if (PageMarkerRegex().IsMatch(rawLine))
            {
                if (current.Count > 0)
                {
                    pages.Add(current);
                    current = new List<string>();
                }

                continue; // drop the structural marker itself
            }

            current.Add(rawLine);
        }

        if (current.Count > 0)
        {
            pages.Add(current);
        }

        if (pages.Count == 0)
        {
            pages.Add(new List<string>());
        }

        return pages;
    }

    private static void RemoveRepeatedHeadersAndFooters(List<List<string>> pages)
    {
        if (pages.Count < 3)
        {
            // Not enough pages to confidently identify repeated headers/footers.
            return;
        }

        var headerCounts = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
        var footerCounts = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);

        foreach (var page in pages)
        {
            var first = FirstNonEmpty(page);
            if (first is not null)
            {
                var key = NormalizeForRepeatKey(first);
                headerCounts[key] = headerCounts.GetValueOrDefault(key) + 1;
            }

            var last = LastNonEmpty(page);
            if (last is not null)
            {
                var key = NormalizeForRepeatKey(last);
                footerCounts[key] = footerCounts.GetValueOrDefault(key) + 1;
            }
        }

        var minOccurrences = Math.Max(2, (int)Math.Ceiling(pages.Count * RepeatThreshold));

        var repeatedHeaders = headerCounts
            .Where(kv => kv.Value >= minOccurrences)
            .Select(kv => kv.Key)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        var repeatedFooters = footerCounts
            .Where(kv => kv.Value >= minOccurrences)
            .Select(kv => kv.Key)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        foreach (var page in pages)
        {
            var firstIdx = FirstNonEmptyIndex(page);
            if (firstIdx >= 0 && repeatedHeaders.Contains(NormalizeForRepeatKey(page[firstIdx])))
            {
                page.RemoveAt(firstIdx);
            }

            var lastIdx = LastNonEmptyIndex(page);
            if (lastIdx >= 0 && repeatedFooters.Contains(NormalizeForRepeatKey(page[lastIdx])))
            {
                page.RemoveAt(lastIdx);
            }
        }
    }

    private static string Reassemble(List<List<string>> pages)
    {
        var lines = new List<string>();

        foreach (var page in pages)
        {
            foreach (var line in page)
            {
                lines.Add(line);
            }

            // Treat a page boundary as a paragraph boundary.
            lines.Add(string.Empty);
        }

        var sb = new StringBuilder();
        var pendingBlank = false;
        var wroteAny = false;

        foreach (var line in lines)
        {
            if (string.IsNullOrWhiteSpace(line))
            {
                // Collapse consecutive blank lines; only keep one as a paragraph separator.
                if (wroteAny)
                {
                    pendingBlank = true;
                }

                continue;
            }

            if (pendingBlank)
            {
                sb.Append('\n');
                pendingBlank = false;
            }

            if (wroteAny)
            {
                sb.Append('\n');
            }

            sb.Append(line);
            wroteAny = true;
        }

        return sb.ToString();
    }

    private static string CollapseSpaces(string line) =>
        MultiSpaceRegex().Replace(line, " ").Trim();

    /// <summary>
    /// Builds a comparison key that ignores varying page numbers so footers like
    /// "Page 1" / "Page 2" collapse to the same repeated footer.
    /// </summary>
    private static string NormalizeForRepeatKey(string line) =>
        DigitRunRegex().Replace(line.Trim(), "#");

    private static string? FirstNonEmpty(List<string> page) =>
        page.FirstOrDefault(l => !string.IsNullOrWhiteSpace(l));

    private static string? LastNonEmpty(List<string> page) =>
        page.LastOrDefault(l => !string.IsNullOrWhiteSpace(l));

    private static int FirstNonEmptyIndex(List<string> page)
    {
        for (var i = 0; i < page.Count; i++)
        {
            if (!string.IsNullOrWhiteSpace(page[i]))
            {
                return i;
            }
        }

        return -1;
    }

    private static int LastNonEmptyIndex(List<string> page)
    {
        for (var i = page.Count - 1; i >= 0; i--)
        {
            if (!string.IsNullOrWhiteSpace(page[i]))
            {
                return i;
            }
        }

        return -1;
    }

    [GeneratedRegex(@"^\s*-----\s*PAGE\s+\d+\s*-----\s*$", RegexOptions.IgnoreCase)]
    private static partial Regex PageMarkerRegex();

    [GeneratedRegex(@"[ \t\f\v]+")]
    private static partial Regex MultiSpaceRegex();

    [GeneratedRegex(@"\d+")]
    private static partial Regex DigitRunRegex();
}
