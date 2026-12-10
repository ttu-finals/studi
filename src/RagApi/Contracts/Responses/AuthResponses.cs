namespace RagApi.Contracts.Responses;

public class SendOtpResponse
{
    /// <summary>Human-visible prefix Hubtel prepends to the SMS code (e.g. "AB").</summary>
    public string Prefix { get; set; } = string.Empty;

    public DateTime ExpiresAt { get; set; }

    /// <summary>True when the backend is running in OTP mock mode (dev only).</summary>
    public bool IsMock { get; set; }
}

public class SignupVerifyResponse
{
    public string SignupToken { get; set; } = string.Empty;

    public DateTime ExpiresAt { get; set; }
}

public class AuthResponse
{
    public string AccessToken { get; set; } = string.Empty;

    public DateTime ExpiresAt { get; set; }

    public UserResponse User { get; set; } = new();
}

public class UserResponse
{
    public Guid Id { get; set; }

    public string Phone { get; set; } = string.Empty;

    public string? Username { get; set; }

    public Guid? SchoolId { get; set; }

    public string? SchoolName { get; set; }
}

public class SchoolResponse
{
    public Guid Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public string ShortName { get; set; } = string.Empty;
}
