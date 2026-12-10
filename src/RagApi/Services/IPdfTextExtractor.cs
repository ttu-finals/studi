namespace RagApi.Services;

/// <summary>
/// Extracts plain text from a PDF, page by page, ignoring images, annotations and metadata.
/// </summary>
public interface IPdfTextExtractor
{
    Task<string> ExtractTextAsync(Stream pdfStream, CancellationToken cancellationToken);
}
