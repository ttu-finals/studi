using FluentValidation;
using RagApi.Contracts.Requests;

namespace RagApi.Validators;

public class SearchRequestValidator : AbstractValidator<SearchRequest>
{
    public SearchRequestValidator()
    {
        RuleFor(x => x.Query)
            .NotEmpty().WithMessage("Query is required.")
            .MaximumLength(8000);

        RuleFor(x => x.TopK)
            .InclusiveBetween(1, 100)
            .WithMessage("topK must be between 1 and 100.");
    }
}
