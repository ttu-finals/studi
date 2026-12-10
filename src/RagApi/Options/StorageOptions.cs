using System.ComponentModel.DataAnnotations;

namespace RagApi.Options;

/// <summary>
/// File-storage configuration. Bound from the "Storage" configuration section.
/// </summary>
public class StorageOptions
{
    public const string SectionName = "Storage";

    /// <summary>Root directory under which PDFs are stored (relative or absolute).</summary>
    [Required]
    public string RootPath { get; set; } = "uploads";

    /// <summary>Maximum accepted upload size in bytes. Defaults to 50 MB.</summary>
    [Range(1, long.MaxValue)]
    public long MaxFileSizeBytes { get; set; } = 50L * 1024 * 1024;
}
