using System.Net.Http.Headers;
using System.Net.Http.Json;
using Microsoft.Extensions.Options;
using RagApi.Options;

namespace RagApi.Services.Hubtel;

public class HubtelOtpClient : IHubtelOtpClient
{
    /// <summary>Code accepted in mock mode (local dev without Hubtel credentials).</summary>
    public const string MockCode = "1234";

    private const string MockPrefix = "MR";

    private readonly HttpClient _httpClient;
    private readonly HubtelOtpOptions _options;
    private readonly ILogger<HubtelOtpClient> _logger;

    public HubtelOtpClient(
        HttpClient httpClient,
        IOptions<HubtelOtpOptions> options,
        ILogger<HubtelOtpClient> logger)
    {
        _httpClient = httpClient;
        _options = options.Value;
        _logger = logger;

        if (!IsMock)
        {
            _httpClient.BaseAddress = new Uri(_options.BaseUrl);
            _httpClient.DefaultRequestHeaders.Authorization =
                new AuthenticationHeaderValue("Basic", _options.ApiKey);
        }
    }

    public bool IsMock => _options.UseMock || string.IsNullOrWhiteSpace(_options.ApiKey);

    public async Task<OtpChallenge> SendAsync(string phoneNumber, CancellationToken cancellationToken)
    {
        if (IsMock)
        {
            _logger.LogWarning("Hubtel OTP mock mode: code {Code} for {Phone}.", MockCode, phoneNumber);
            return new OtpChallenge($"mock-{Guid.NewGuid():N}", MockPrefix);
        }

        var payload = new HubtelSendOtpRequest
        {
            SenderId = _options.SenderId,
            PhoneNumber = phoneNumber,
        };

        var response = await PostAsync("/otp/send", payload, cancellationToken);
        return new OtpChallenge(response.Data!.RequestId, response.Data.Prefix);
    }

    public async Task<OtpChallenge> ResendAsync(string requestId, CancellationToken cancellationToken)
    {
        if (IsMock)
        {
            return new OtpChallenge(requestId, MockPrefix);
        }

        var response = await PostAsync(
            "/otp/resend", new HubtelResendOtpRequest { RequestId = requestId }, cancellationToken);
        return new OtpChallenge(response.Data!.RequestId, response.Data.Prefix);
    }

    public async Task<bool> VerifyAsync(
        string requestId, string prefix, string code, CancellationToken cancellationToken)
    {
        if (IsMock)
        {
            return code == MockCode;
        }

        var payload = new HubtelVerifyOtpRequest
        {
            RequestId = requestId,
            Prefix = prefix,
            Code = code,
        };

        var response = await _httpClient.PostAsJsonAsync("/otp/verify", payload, cancellationToken);
        if (response.IsSuccessStatusCode)
        {
            return true;
        }

        var body = await response.Content.ReadAsStringAsync(cancellationToken);
        _logger.LogWarning("Hubtel OTP verify failed ({StatusCode}): {Body}", response.StatusCode, body);
        return false;
    }

    private async Task<HubtelOtpResponse> PostAsync(
        string path, object payload, CancellationToken cancellationToken)
    {
        var response = await _httpClient.PostAsJsonAsync(path, payload, cancellationToken);

        if (!response.IsSuccessStatusCode)
        {
            var body = await response.Content.ReadAsStringAsync(cancellationToken);
            _logger.LogError("Hubtel OTP call to {Path} failed ({StatusCode}): {Body}", path, response.StatusCode, body);
            throw Exceptions.ApiException.BadRequest("The OTP service is temporarily unavailable. Please try again.");
        }

        return await response.Content.ReadFromJsonAsync<HubtelOtpResponse>(cancellationToken)
            ?? throw Exceptions.ApiException.BadRequest("The OTP service returned an unexpected response.");
    }
}
