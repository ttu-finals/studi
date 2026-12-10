using FluentValidation;
using RagApi.Contracts.Requests;

namespace RagApi.Validators;

public class ConversationAskRequestValidator : AbstractValidator<ConversationAskRequest>
{
    public ConversationAskRequestValidator()
    {
        RuleFor(x => x.Query)
            .NotEmpty().WithMessage("Question is required.")
            .MaximumLength(8000);

        RuleFor(x => x.TopK)
            .InclusiveBetween(1, 100)
            .WithMessage("topK must be between 1 and 100.");
    }
}

public class CreateConversationRequestValidator : AbstractValidator<CreateConversationRequest>
{
    public CreateConversationRequestValidator()
    {
        RuleFor(x => x.Title)
            .MaximumLength(120)
            .When(x => x.Title is not null);
    }
}
