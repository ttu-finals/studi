using FluentValidation;
using RagApi.Contracts.Requests;
using RagApi.Models;

namespace RagApi.Validators;

public class SendOtpRequestValidator : AbstractValidator<SendOtpRequest>
{
    public SendOtpRequestValidator()
    {
        RuleFor(x => x.Phone).NotEmpty().WithMessage("Phone number is required.");
    }
}

public class VerifyOtpRequestValidator : AbstractValidator<VerifyOtpRequest>
{
    public VerifyOtpRequestValidator()
    {
        RuleFor(x => x.Phone).NotEmpty().WithMessage("Phone number is required.");
        RuleFor(x => x.Code)
            .NotEmpty().WithMessage("Verification code is required.")
            .Matches(@"^\d{4}$").WithMessage("Enter the 4-digit code.");
    }
}

public class ResendOtpRequestValidator : AbstractValidator<ResendOtpRequest>
{
    public ResendOtpRequestValidator()
    {
        RuleFor(x => x.Phone).NotEmpty().WithMessage("Phone number is required.");
        RuleFor(x => x.Purpose)
            .Must(p => p == OtpPurpose.Login || p == OtpPurpose.Signup)
            .WithMessage("Purpose must be 'login' or 'signup'.");
    }
}

public class CompleteSignupRequestValidator : AbstractValidator<CompleteSignupRequest>
{
    public CompleteSignupRequestValidator()
    {
        RuleFor(x => x.Username)
            .NotEmpty().WithMessage("Username is required.")
            .MinimumLength(2)
            .MaximumLength(40);

        RuleFor(x => x.SchoolId).NotEmpty().WithMessage("School is required.");
    }
}
