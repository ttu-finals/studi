namespace RagApi.Services;

/// <summary>
/// Normalizes text for PostgreSQL <c>text</c> columns. PdfPig can emit null bytes and other
/// control characters that Postgres rejects in UTF-8 strings.
/// </summary>
public static class TextSanitizer
{
    public static string ForPostgres(string? text)
    {
        if (string.IsNullOrEmpty(text))
        {
            return string.Empty;
        }

        // PostgreSQL text cannot contain U+0000.
        if (!text.Contains('\0'))
        {
            return text;
        }

        return text.Replace("\0", string.Empty);
    }
}
