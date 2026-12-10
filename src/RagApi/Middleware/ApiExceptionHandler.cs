using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using RagApi.Exceptions;

namespace RagApi.Middleware;

public class ApiExceptionHandler : IExceptionHandler
{
    private readonly ILogger<ApiExceptionHandler> _logger;

    public ApiExceptionHandler(ILogger<ApiExceptionHandler> logger)
    {
        _logger = logger;
    }

    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        if (exception is not ApiException apiEx)
        {
            return false;
        }

        _logger.LogInformation("Handled API error ({StatusCode}): {Message}", apiEx.StatusCode, apiEx.Message);

        var problem = new ProblemDetails
        {
            Status = apiEx.StatusCode,
            Title = ReasonFor(apiEx.StatusCode),
            Detail = apiEx.Message,
        };

        httpContext.Response.StatusCode = apiEx.StatusCode;
        await httpContext.Response.WriteAsJsonAsync(problem, cancellationToken);

        return true;
    }

    private static string ReasonFor(int statusCode) => statusCode switch
    {
        StatusCodes.Status400BadRequest => "Bad request",
        StatusCodes.Status401Unauthorized => "Unauthorized",
        StatusCodes.Status404NotFound => "Not found",
        StatusCodes.Status409Conflict => "Conflict",
        _ => "Request error",
    };
}
