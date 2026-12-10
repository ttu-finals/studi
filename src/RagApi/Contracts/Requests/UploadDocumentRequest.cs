using Microsoft.AspNetCore.Http;

namespace RagApi.Contracts.Requests;

/// <summary>multipart/form-data upload payload.</summary>
public class UploadDocumentRequest
{
    public string Title { get; set; } = string.Empty;

    /// <summary>One of <see cref="Models.DocumentType"/>.</summary>
    public string Type { get; set; } = string.Empty;

    public IFormFile? File { get; set; }
}
