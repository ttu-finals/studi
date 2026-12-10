using FluentValidation;
using RagApi.Contracts.Requests;

namespace RagApi.Validators;

public class AskRequestValidator : AbstractValidator<AskRequest>
{
    public AskRequestValidator()
    {
        RuleFor(x => x.Query)
            .NotEmpty().WithMessage("Query is required.")
            .MaximumLength(8000);

        RuleFor(x => x.TopK)
            .InclusiveBetween(1, 100)
            .WithMessage("topK must be between 1 and 100.");
    }
}
