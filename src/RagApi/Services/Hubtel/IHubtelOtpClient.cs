namespace RagApi.Services.Hubtel;

/// <summary>
/// Thin wrapper over the Hubtel OTP API. In mock mode it short-circuits with a fixed
/// challenge so local development needs no Hubtel credentials.
/// </summary>
public interface IHubtelOtpClient
{
    bool IsMock { get; }

    Task<OtpChallenge> SendAsync(string phoneNumber, CancellationToken cancellationToken);

    Task<OtpChallenge> ResendAsync(string requestId, CancellationToken cancellationToken);

    Task<bool> VerifyAsync(string requestId, string prefix, string code, CancellationToken cancellationToken);
}
