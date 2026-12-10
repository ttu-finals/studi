namespace RagApi.Exceptions;

/// <summary>
/// Raised when the Google Gemini API returns a non-success HTTP status.
/// </summary>
public class GeminiApiException : Exception
{
    public GeminiApiException(
        int statusCode,
        string message,
        string? providerMessage = null,
        TimeSpan? retryAfter = null,
        Exception? innerException = null)
        : base(message, innerException)
    {
        StatusCode = statusCode;
        ProviderMessage = providerMessage;
        RetryAfter = retryAfter;
    }

    public int StatusCode { get; }

    public string? ProviderMessage { get; }

    public TimeSpan? RetryAfter { get; }
}
