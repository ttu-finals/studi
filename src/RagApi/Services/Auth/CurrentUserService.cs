using System.IdentityModel.Tokens.Jwt;
using RagApi.Exceptions;

namespace RagApi.Services.Auth;

public class CurrentUserService : ICurrentUserService
{
    private readonly IHttpContextAccessor _httpContextAccessor;

    public CurrentUserService(IHttpContextAccessor httpContextAccessor)
    {
        _httpContextAccessor = httpContextAccessor;
    }

    public Guid? UserId
    {
        get
        {
            var sub = _httpContextAccessor.HttpContext?.User
                .FindFirst(JwtRegisteredClaimNames.Sub)?.Value;

            return Guid.TryParse(sub, out var id) ? id : null;
        }
    }

    public string? Phone =>
        _httpContextAccessor.HttpContext?.User.FindFirst("phone")?.Value;

    public Guid RequireUserId() =>
        UserId ?? throw ApiException.Unauthorized("Authentication is required.");
}
