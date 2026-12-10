namespace RagApi.Contracts.Responses;

public class UploadDocumentResponse
{
    public Guid DocumentId { get; set; }

    public string Status { get; set; } = string.Empty;
}
