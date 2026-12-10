namespace RagApi.Models;

/// <summary>
/// A pending OTP challenge. Hubtel returns a <see cref="RequestId"/> and a human-visible
/// <see cref="Prefix"/>; verification needs both plus the code the user types.
/// </summary>
public class OtpSession
{
    public Guid Id { get; set; }

    public string Phone { get; set; } = string.Empty;

    public string RequestId { get; set; } = string.Empty;

    public string Prefix { get; set; } = string.Empty;

    /// <summary>One of <see cref="OtpPurpose"/>.</summary>
    public string Purpose { get; set; } = string.Empty;

    public DateTime ExpiresAt { get; set; }

    public DateTime CreatedAt { get; set; }
}

public static class OtpPurpose
{
    public const string Login = "login";
    public const string Signup = "signup";
}
