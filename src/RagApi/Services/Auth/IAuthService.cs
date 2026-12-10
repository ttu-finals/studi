using RagApi.Contracts.Responses;

namespace RagApi.Services.Auth;

public interface IAuthService
{
    Task<SendOtpResponse> SendOtpAsync(string phone, string purpose, CancellationToken cancellationToken);

    Task<SendOtpResponse> ResendOtpAsync(string phone, string purpose, CancellationToken cancellationToken);

    Task<AuthResponse> VerifyLoginAsync(string phone, string code, CancellationToken cancellationToken);

    Task<SignupVerifyResponse> VerifySignupAsync(string phone, string code, CancellationToken cancellationToken);

    Task<AuthResponse> CompleteSignupAsync(
        string phone, string username, Guid schoolId, CancellationToken cancellationToken);

    Task<UserResponse> GetUserAsync(Guid userId, CancellationToken cancellationToken);
}
