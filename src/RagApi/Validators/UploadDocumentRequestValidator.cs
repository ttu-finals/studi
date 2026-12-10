using FluentValidation;
using Microsoft.Extensions.Options;
using RagApi.Contracts.Requests;
using RagApi.Models;
using RagApi.Options;

namespace RagApi.Validators;

public class UploadDocumentRequestValidator : AbstractValidator<UploadDocumentRequest>
{
    private static readonly string[] AllowedContentTypes =
    [
        "application/pdf",
        "application/x-pdf",
        "application/octet-stream", // some clients send PDFs with a generic type
    ];

    public UploadDocumentRequestValidator(IOptions<StorageOptions> storageOptions)
    {
        var maxBytes = storageOptions.Value.MaxFileSizeBytes;

        RuleFor(x => x.Title)
            .NotEmpty().WithMessage("Title is required.")
            .MaximumLength(500);

        RuleFor(x => x.Type)
            .NotEmpty().WithMessage("Type is required.")
            .Must(DocumentType.IsSupported)
            .WithMessage($"Type must be one of: {string.Join(", ", DocumentType.All)}.");

        RuleFor(x => x.File)
            .NotNull().WithMessage("A PDF file is required.")
            .DependentRules(() =>
            {
                RuleFor(x => x.File!.Length)
                    .GreaterThan(0).WithMessage("File must not be empty.")
                    .LessThanOrEqualTo(maxBytes)
                    .WithMessage($"File exceeds the maximum size of {maxBytes} bytes.");

                RuleFor(x => x.File!)
                    .Must(BeAPdf)
                    .WithMessage("Only PDF files are allowed.");
            });
    }

    private static bool BeAPdf(Microsoft.AspNetCore.Http.IFormFile file)
    {
        var hasPdfExtension = Path.GetExtension(file.FileName)
            .Equals(".pdf", StringComparison.OrdinalIgnoreCase);

        var hasPdfContentType = AllowedContentTypes
            .Contains(file.ContentType, StringComparer.OrdinalIgnoreCase);

        return hasPdfExtension && hasPdfContentType;
    }
}
