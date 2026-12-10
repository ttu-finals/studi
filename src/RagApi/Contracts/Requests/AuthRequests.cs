namespace RagApi.Contracts.Requests;

public class SendOtpRequest
{
    public string Phone { get; set; } = string.Empty;
}

public class VerifyOtpRequest
{
    public string Phone { get; set; } = string.Empty;

    public string Code { get; set; } = string.Empty;
}

public class ResendOtpRequest
{
    public string Phone { get; set; } = string.Empty;

    /// <summary>One of <see cref="Models.OtpPurpose"/>.</summary>
    public string Purpose { get; set; } = string.Empty;
}

public class CompleteSignupRequest
{
    public string Username { get; set; } = string.Empty;

    public Guid SchoolId { get; set; }
}
