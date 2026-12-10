using Microsoft.AspNetCore.Http;

namespace RagApi.Services;

/// <summary>
/// Handles the synchronous part of ingestion only: validate, store the PDF, create the
/// document record and queue background processing. Never extracts/chunks/embeds inline.
/// </summary>
public interface IDocumentIngestionService
{
    Task<Guid> UploadAsync(
        Guid userId,
        IFormFile file,
        string title,
        string documentType,
        CancellationToken cancellationToken);
}
