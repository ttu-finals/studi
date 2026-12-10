namespace RagApi.Options;

/// <summary>
/// Hubtel OTP integration settings. Bound from the "HubtelOtp" configuration section.
/// </summary>
public class HubtelOtpOptions
{
    public const string SectionName = "HubtelOtp";

    public string BaseUrl { get; set; } = "https://api-otp.hubtel.com";

    /// <summary>Basic-auth API key (clientId:clientSecret base64) provided by Hubtel.</summary>
    public string ApiKey { get; set; } = string.Empty;

    public string SenderId { get; set; } = "MRA";

    /// <summary>
    /// When true, skips Hubtel and accepts the fixed code <c>1234</c>. For local dev only.
    /// </summary>
    public bool UseMock { get; set; }

    /// <summary>How long a sent OTP remains valid.</summary>
    public int ExpiryMinutes { get; set; } = 5;
}
