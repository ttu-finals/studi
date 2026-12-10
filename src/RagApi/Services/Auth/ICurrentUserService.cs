namespace RagApi.Services.Auth;

/// <summary>Reads the authenticated user's identity from the current request.</summary>
public interface ICurrentUserService
{
    /// <summary>The user id from the <c>sub</c> claim, or null when unauthenticated.</summary>
    Guid? UserId { get; }

    /// <summary>The user id, throwing <see cref="Exceptions.ApiException"/> when missing.</summary>
    Guid RequireUserId();

    string? Phone { get; }
}
