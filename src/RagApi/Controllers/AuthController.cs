using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RagApi.Contracts.Requests;
using RagApi.Contracts.Responses;
using RagApi.Exceptions;
using RagApi.Models;
using RagApi.Services.Auth;

namespace RagApi.Controllers;

[ApiController]
[Route("auth")]
public class AuthController : ControllerBase
{
    private readonly IAuthService _authService;
    private readonly ICurrentUserService _currentUser;

    public AuthController(IAuthService authService, ICurrentUserService currentUser)
    {
        _authService = authService;
        _currentUser = currentUser;
    }

    [AllowAnonymous]
    [HttpPost("login/otp/send")]
    [ProducesResponseType(typeof(SendOtpResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> SendLoginOtp([FromBody] SendOtpRequest request, CancellationToken ct) =>
        Ok(await _authService.SendOtpAsync(request.Phone, OtpPurpose.Login, ct));

    [AllowAnonymous]
    [HttpPost("login/otp/verify")]
    [ProducesResponseType(typeof(AuthResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> VerifyLoginOtp([FromBody] VerifyOtpRequest request, CancellationToken ct) =>
        Ok(await _authService.VerifyLoginAsync(request.Phone, request.Code, ct));

    [AllowAnonymous]
    [HttpPost("signup/otp/send")]
    [ProducesResponseType(typeof(SendOtpResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> SendSignupOtp([FromBody] SendOtpRequest request, CancellationToken ct) =>
        Ok(await _authService.SendOtpAsync(request.Phone, OtpPurpose.Signup, ct));

    [AllowAnonymous]
    [HttpPost("signup/otp/verify")]
    [ProducesResponseType(typeof(SignupVerifyResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> VerifySignupOtp([FromBody] VerifyOtpRequest request, CancellationToken ct) =>
        Ok(await _authService.VerifySignupAsync(request.Phone, request.Code, ct));

    /// <summary>Completes registration. Requires the short-lived signup bearer token.</summary>
    [Authorize(Policy = AuthPolicies.SignupToken)]
    [HttpPost("signup/complete")]
    [ProducesResponseType(typeof(AuthResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> CompleteSignup([FromBody] CompleteSignupRequest request, CancellationToken ct)
    {
        var phone = _currentUser.Phone ?? throw ApiException.Unauthorized("Invalid signup token.");
        return Ok(await _authService.CompleteSignupAsync(phone, request.Username, request.SchoolId, ct));
    }

    [AllowAnonymous]
    [HttpPost("otp/resend")]
    [ProducesResponseType(typeof(SendOtpResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> ResendOtp([FromBody] ResendOtpRequest request, CancellationToken ct) =>
        Ok(await _authService.ResendOtpAsync(request.Phone, request.Purpose, ct));

    [Authorize]
    [HttpGet("me")]
    [ProducesResponseType(typeof(UserResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> Me(CancellationToken ct) =>
        Ok(await _authService.GetUserAsync(_currentUser.RequireUserId(), ct));

    /// <summary>Stateless logout. The client clears its token; the server records the event.</summary>
    [Authorize]
    [HttpPost("logout")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public IActionResult Logout() => NoContent();
}
