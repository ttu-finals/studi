namespace RagApi.Models;

/// <summary>
/// A source document uploaded by a user. The PDF binary lives on disk; only metadata
/// and processing state are persisted here.
/// </summary>
public class Document
{
    public Guid Id { get; set; }

    /// <summary>Owner of the document. All document APIs are scoped to this user.</summary>
    public Guid UserId { get; set; }

    public string Title { get; set; } = string.Empty;

    /// <summary>One of <see cref="DocumentType"/>.</summary>
    public string Type { get; set; } = string.Empty;

    public string OriginalFileName { get; set; } = string.Empty;

    /// <summary>Relative path (under the storage root) of the persisted PDF.</summary>
    public string StoragePath { get; set; } = string.Empty;

    public DateTime UploadedAt { get; set; }

    public DateTime? ProcessedAt { get; set; }

    /// <summary>One of <see cref="DocumentStatus"/>.</summary>
    public string Status { get; set; } = DocumentStatus.Pending;
}
