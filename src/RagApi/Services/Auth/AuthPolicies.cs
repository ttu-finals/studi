namespace RagApi.Services.Auth;

public static class AuthPolicies
{
    /// <summary>Default policy: a valid full access token.</summary>
    public const string AccessToken = "AccessToken";

    /// <summary>Policy for the signup completion endpoint: a valid short-lived signup token.</summary>
    public const string SignupToken = "SignupToken";
}
