namespace RagApi.Models;

/// <summary>
/// Lifecycle states for a <see cref="Document"/>. Persisted as TEXT.
/// </summary>
public static class DocumentStatus
{
    public const string Pending = "Pending";
    public const string Processing = "Processing";
    public const string Completed = "Completed";
    public const string Failed = "Failed";

    public static readonly IReadOnlySet<string> All =
        new HashSet<string>(StringComparer.Ordinal)
        {
            Pending,
            Processing,
            Completed,
            Failed,
        };
}
