namespace RagApi.Models;

/// <summary>
/// Supported document types. Persisted as TEXT and used to select a chunking strategy.
/// </summary>
public static class DocumentType
{
    public const string Pasco = "Pasco";
    public const string Handout = "Handout";
    public const string OnePager = "OnePager";
    public const string Manual = "Manual";

    public static readonly IReadOnlySet<string> All =
        new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            Pasco,
            Handout,
            OnePager,
            Manual,
        };

    public static bool IsSupported(string? type) =>
        !string.IsNullOrWhiteSpace(type) && All.Contains(type);
}
