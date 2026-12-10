using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using RagApi.Exceptions;

namespace RagApi.Middleware;

public class GeminiExceptionHandler : IExceptionHandler
{
    private readonly ILogger<GeminiExceptionHandler> _logger;

    public GeminiExceptionHandler(ILogger<GeminiExceptionHandler> logger)
    {
        _logger = logger;
    }

    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        if (exception is not GeminiApiException geminiEx)
        {
            return false;
        }

        _logger.LogWarning(
            geminiEx,
            "Gemini API error ({StatusCode}): {Message}. Provider: {ProviderMessage}",
            geminiEx.StatusCode,
            geminiEx.Message,
            geminiEx.ProviderMessage ?? "(none)");

        var statusCode = geminiEx.StatusCode is >= 400 and <= 599
            ? geminiEx.StatusCode
            : StatusCodes.Status502BadGateway;

        if (geminiEx.RetryAfter is { } retryAfter)
        {
            httpContext.Response.Headers.RetryAfter =
                ((int)Math.Ceiling(retryAfter.TotalSeconds)).ToString();
        }

        var problem = new ProblemDetails
        {
            Status = statusCode,
            Title = statusCode == StatusCodes.Status429TooManyRequests
                ? "Gemini rate limit exceeded"
                : "Gemini API error",
            Detail = geminiEx.Message,
            Extensions =
            {
                ["providerMessage"] = geminiEx.ProviderMessage,
                ["retryAfterSeconds"] = geminiEx.RetryAfter?.TotalSeconds,
            },
        };

        httpContext.Response.StatusCode = statusCode;
        await httpContext.Response.WriteAsJsonAsync(problem, cancellationToken);

        return true;
    }
}
