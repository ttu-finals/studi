using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using RagApi.Models;
using RagApi.Options;

namespace RagApi.Services.Auth;

public class JwtTokenService : IJwtTokenService
{
    private readonly AuthOptions _options;

    public JwtTokenService(IOptions<AuthOptions> options)
    {
        _options = options.Value;
    }

    public IssuedToken GenerateAccessToken(User user)
    {
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
            new("phone", user.Phone),
            new(TokenType.ClaimName, TokenType.Access),
        };

        if (!string.IsNullOrWhiteSpace(user.Username))
        {
            claims.Add(new Claim("username", user.Username));
        }

        return BuildToken(claims, _options.AccessTokenMinutes);
    }

    public IssuedToken GenerateSignupToken(string phone)
    {
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, phone),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
            new("phone", phone),
            new(TokenType.ClaimName, TokenType.Signup),
        };

        return BuildToken(claims, _options.SignupTokenMinutes);
    }

    private IssuedToken BuildToken(IEnumerable<Claim> claims, int lifetimeMinutes)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_options.JwtSecret));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var expiresAt = DateTime.UtcNow.AddMinutes(lifetimeMinutes);

        var token = new JwtSecurityToken(
            issuer: _options.Issuer,
            audience: _options.Audience,
            claims: claims,
            expires: expiresAt,
            signingCredentials: credentials);

        return new IssuedToken(new JwtSecurityTokenHandler().WriteToken(token), expiresAt);
    }
}
