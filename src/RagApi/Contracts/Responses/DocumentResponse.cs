namespace RagApi.Contracts.Responses;

public class DocumentResponse
{
    public Guid Id { get; set; }

    public string Title { get; set; } = string.Empty;

    public string Type { get; set; } = string.Empty;

    public string OriginalFileName { get; set; } = string.Empty;

    public DateTime UploadedAt { get; set; }

    public DateTime? ProcessedAt { get; set; }

    public string Status { get; set; } = string.Empty;
}
