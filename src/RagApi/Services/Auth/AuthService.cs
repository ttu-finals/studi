using Microsoft.EntityFrameworkCore;
using RagApi.Contracts.Responses;
using RagApi.Data;
using RagApi.Exceptions;
using RagApi.Models;
using RagApi.Options;
using RagApi.Services.Hubtel;
using Microsoft.Extensions.Options;

namespace RagApi.Services.Auth;

public class AuthService : IAuthService
{
    private readonly RagDbContext _dbContext;
    private readonly IHubtelOtpClient _otpClient;
    private readonly IJwtTokenService _tokenService;
    private readonly HubtelOtpOptions _otpOptions;
    private readonly ILogger<AuthService> _logger;

    public AuthService(
        RagDbContext dbContext,
        IHubtelOtpClient otpClient,
        IJwtTokenService tokenService,
        IOptions<HubtelOtpOptions> otpOptions,
        ILogger<AuthService> logger)
    {
        _dbContext = dbContext;
        _otpClient = otpClient;
        _tokenService = tokenService;
        _otpOptions = otpOptions.Value;
        _logger = logger;
    }

    public async Task<SendOtpResponse> SendOtpAsync(string phone, string purpose, CancellationToken cancellationToken)
    {
        var normalized = PhoneNumber.Normalize(phone);
        EnsureValidPurpose(purpose);

        if (purpose == OtpPurpose.Login && !await UserExistsAsync(normalized, cancellationToken))
        {
            throw ApiException.NotFound("No account is registered with this number. Please sign up.");
        }

        if (purpose == OtpPurpose.Signup && await UserExistsAsync(normalized, cancellationToken))
        {
            throw ApiException.Conflict("This number is already registered. Please log in instead.");
        }

        var challenge = await _otpClient.SendAsync(normalized, cancellationToken);
        var session = await UpsertSessionAsync(normalized, purpose, challenge, cancellationToken);

        return ToSendResponse(session);
    }

    public async Task<SendOtpResponse> ResendOtpAsync(string phone, string purpose, CancellationToken cancellationToken)
    {
        var normalized = PhoneNumber.Normalize(phone);
        EnsureValidPurpose(purpose);

        var existing = await LatestSessionAsync(normalized, purpose, cancellationToken);
        var challenge = existing is null
            ? await _otpClient.SendAsync(normalized, cancellationToken)
            : await _otpClient.ResendAsync(existing.RequestId, cancellationToken);

        var session = await UpsertSessionAsync(normalized, purpose, challenge, cancellationToken);
        return ToSendResponse(session);
    }

    public async Task<AuthResponse> VerifyLoginAsync(string phone, string code, CancellationToken cancellationToken)
    {
        var normalized = PhoneNumber.Normalize(phone);
        await VerifyCodeAsync(normalized, OtpPurpose.Login, code, cancellationToken);

        var user = await _dbContext.Users.FirstOrDefaultAsync(u => u.Phone == normalized, cancellationToken)
            ?? throw ApiException.NotFound("No account is registered with this number. Please sign up.");

        user.LastLoginAt = DateTime.UtcNow;
        await _dbContext.SaveChangesAsync(cancellationToken);

        return await BuildAuthResponseAsync(user, cancellationToken);
    }

    public async Task<SignupVerifyResponse> VerifySignupAsync(
        string phone, string code, CancellationToken cancellationToken)
    {
        var normalized = PhoneNumber.Normalize(phone);

        if (await UserExistsAsync(normalized, cancellationToken))
        {
            throw ApiException.Conflict("This number is already registered. Please log in instead.");
        }

        await VerifyCodeAsync(normalized, OtpPurpose.Signup, code, cancellationToken);

        var token = _tokenService.GenerateSignupToken(normalized);
        return new SignupVerifyResponse
        {
            SignupToken = token.Token,
            ExpiresAt = token.ExpiresAt,
        };
    }

    public async Task<AuthResponse> CompleteSignupAsync(
        string phone, string username, Guid schoolId, CancellationToken cancellationToken)
    {
        var normalized = PhoneNumber.Normalize(phone);
        var trimmedUsername = username.Trim();

        if (await UserExistsAsync(normalized, cancellationToken))
        {
            throw ApiException.Conflict("This number is already registered. Please log in instead.");
        }

        var schoolExists = await _dbContext.Schools.AnyAsync(s => s.Id == schoolId, cancellationToken);
        if (!schoolExists)
        {
            throw ApiException.BadRequest("Select a valid school.");
        }

        var user = new User
        {
            Id = Guid.NewGuid(),
            Phone = normalized,
            Username = trimmedUsername,
            SchoolId = schoolId,
            CreatedAt = DateTime.UtcNow,
            LastLoginAt = DateTime.UtcNow,
        };

        _dbContext.Users.Add(user);
        await _dbContext.SaveChangesAsync(cancellationToken);

        _logger.LogInformation("Registered user {UserId} ({Phone}).", user.Id, normalized);

        return await BuildAuthResponseAsync(user, cancellationToken);
    }

    public async Task<UserResponse> GetUserAsync(Guid userId, CancellationToken cancellationToken)
    {
        var user = await _dbContext.Users.FirstOrDefaultAsync(u => u.Id == userId, cancellationToken)
            ?? throw ApiException.NotFound("User not found.");

        return await ToUserResponseAsync(user, cancellationToken);
    }

    private async Task VerifyCodeAsync(
        string phone, string purpose, string code, CancellationToken cancellationToken)
    {
        var session = await LatestSessionAsync(phone, purpose, cancellationToken)
            ?? throw ApiException.BadRequest("Request a code before verifying.");

        if (session.ExpiresAt < DateTime.UtcNow)
        {
            throw ApiException.BadRequest("This code has expired. Please request a new one.");
        }

        var ok = await _otpClient.VerifyAsync(session.RequestId, session.Prefix, code.Trim(), cancellationToken);
        if (!ok)
        {
            throw ApiException.BadRequest("The code you entered is incorrect.");
        }

        _dbContext.OtpSessions.Remove(session);
        await _dbContext.SaveChangesAsync(cancellationToken);
    }

    private async Task<OtpSession> UpsertSessionAsync(
        string phone, string purpose, OtpChallenge challenge, CancellationToken cancellationToken)
    {
        var stale = await _dbContext.OtpSessions
            .Where(o => o.Phone == phone && o.Purpose == purpose)
            .ToListAsync(cancellationToken);
        _dbContext.OtpSessions.RemoveRange(stale);

        var session = new OtpSession
        {
            Id = Guid.NewGuid(),
            Phone = phone,
            RequestId = challenge.RequestId,
            Prefix = challenge.Prefix,
            Purpose = purpose,
            CreatedAt = DateTime.UtcNow,
            ExpiresAt = DateTime.UtcNow.AddMinutes(_otpOptions.ExpiryMinutes),
        };

        _dbContext.OtpSessions.Add(session);
        await _dbContext.SaveChangesAsync(cancellationToken);
        return session;
    }

    private Task<OtpSession?> LatestSessionAsync(string phone, string purpose, CancellationToken cancellationToken) =>
        _dbContext.OtpSessions
            .Where(o => o.Phone == phone && o.Purpose == purpose)
            .OrderByDescending(o => o.CreatedAt)
            .FirstOrDefaultAsync(cancellationToken);

    private Task<bool> UserExistsAsync(string phone, CancellationToken cancellationToken) =>
        _dbContext.Users.AnyAsync(u => u.Phone == phone, cancellationToken);

    private async Task<AuthResponse> BuildAuthResponseAsync(User user, CancellationToken cancellationToken)
    {
        var token = _tokenService.GenerateAccessToken(user);
        return new AuthResponse
        {
            AccessToken = token.Token,
            ExpiresAt = token.ExpiresAt,
            User = await ToUserResponseAsync(user, cancellationToken),
        };
    }

    private async Task<UserResponse> ToUserResponseAsync(User user, CancellationToken cancellationToken)
    {
        string? schoolName = null;
        if (user.SchoolId is { } schoolId)
        {
            schoolName = await _dbContext.Schools
                .Where(s => s.Id == schoolId)
                .Select(s => s.Name)
                .FirstOrDefaultAsync(cancellationToken);
        }

        return new UserResponse
        {
            Id = user.Id,
            Phone = user.Phone,
            Username = user.Username,
            SchoolId = user.SchoolId,
            SchoolName = schoolName,
        };
    }

    private SendOtpResponse ToSendResponse(OtpSession session) => new()
    {
        Prefix = session.Prefix,
        ExpiresAt = session.ExpiresAt,
        IsMock = _otpClient.IsMock,
    };

    private static void EnsureValidPurpose(string purpose)
    {
        if (purpose != OtpPurpose.Login && purpose != OtpPurpose.Signup)
        {
            throw ApiException.BadRequest("Invalid OTP purpose.");
        }
    }
}
