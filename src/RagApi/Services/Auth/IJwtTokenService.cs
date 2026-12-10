using RagApi.Models;

namespace RagApi.Services.Auth;

public record IssuedToken(string Token, DateTime ExpiresAt);

/// <summary>Token type claim values distinguishing full access from short-lived signup tokens.</summary>
public static class TokenType
{
    public const string ClaimName = "token_type";
    public const string Access = "access";
    public const string Signup = "signup";
}

public interface IJwtTokenService
{
    /// <summary>Full access token used as the bearer for all protected endpoints.</summary>
    IssuedToken GenerateAccessToken(User user);

    /// <summary>Short-lived token proving phone ownership, used to complete signup.</summary>
    IssuedToken GenerateSignupToken(string phone);
}
