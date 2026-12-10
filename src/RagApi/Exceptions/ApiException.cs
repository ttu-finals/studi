namespace RagApi.Exceptions;

/// <summary>
/// An expected, client-facing error carrying the HTTP status code to return.
/// Surfaced as RFC 7807 ProblemDetails by <see cref="Middleware.ApiExceptionHandler"/>.
/// </summary>
public class ApiException : Exception
{
    public ApiException(int statusCode, string message) : base(message)
    {
        StatusCode = statusCode;
    }

    public int StatusCode { get; }

    public static ApiException BadRequest(string message) => new(StatusCodes.Status400BadRequest, message);

    public static ApiException Unauthorized(string message) => new(StatusCodes.Status401Unauthorized, message);

    public static ApiException NotFound(string message) => new(StatusCodes.Status404NotFound, message);

    public static ApiException Conflict(string message) => new(StatusCodes.Status409Conflict, message);
}
