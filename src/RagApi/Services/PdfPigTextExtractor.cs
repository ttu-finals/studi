using System.Text;
using UglyToad.PdfPig;
using UglyToad.PdfPig.Content;
using UglyToad.PdfPig.DocumentLayoutAnalysis.TextExtractor;

namespace RagApi.Services;

/// <summary>
/// Extracts text using UglyToad.PdfPig. Pages are emitted in order and separated with a
/// human-readable marker. Only text content is read — images, annotations and metadata are ignored.
/// </summary>
public class PdfPigTextExtractor : IPdfTextExtractor
{
    private readonly ILogger<PdfPigTextExtractor> _logger;

    public PdfPigTextExtractor(ILogger<PdfPigTextExtractor> logger)
    {
        _logger = logger;
    }

    public async Task<string> ExtractTextAsync(Stream pdfStream, CancellationToken cancellationToken)
    {
        // PdfPig is synchronous and needs a seekable stream, so buffer into memory first.
        await using var buffer = new MemoryStream();
        await pdfStream.CopyToAsync(buffer, cancellationToken);
        buffer.Position = 0;

        var sb = new StringBuilder();

        using var document = PdfDocument.Open(buffer);

        var pageNumber = 0;
        foreach (Page page in document.GetPages())
        {
            cancellationToken.ThrowIfCancellationRequested();
            pageNumber++;

            if (pageNumber > 1)
            {
                sb.AppendLine();
            }

            sb.Append("----- PAGE ").Append(pageNumber).AppendLine(" -----");
            sb.AppendLine();

            // ContentOrderTextExtractor yields a more natural reading order than raw page.Text.
            var pageText = ContentOrderTextExtractor.GetText(page);
            sb.AppendLine(pageText);
        }

        _logger.LogInformation("Extracted text from {PageCount} page(s)", pageNumber);

        return sb.ToString();
    }
}
