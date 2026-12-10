using System.Text.Json;
using RagApi.Exceptions;

namespace RagApi.Services;

internal static class GeminiApiResponseHandler
{
    public static async Task EnsureSuccessAsync(
        HttpResponseMessage response,
        string operation,
        CancellationToken cancellationToken)
    {
        if (response.IsSuccessStatusCode)
        {
            return;
        }

        var body = await response.Content.ReadAsStringAsync(cancellationToken);
        var statusCode = (int)response.StatusCode;
        var providerMessage = TryExtractProviderMessage(body);
        var retryAfter = TryGetRetryAfter(response, body);

        var userMessage = statusCode switch
        {
            429 => BuildRateLimitMessage(operation, providerMessage),
            401 or 403 => "Gemini API key is invalid or lacks permission for this operation.",
            400 => AppendProviderMessage($"Gemini rejected the {operation} request.", providerMessage),
            _ => AppendProviderMessage($"Gemini {operation} request failed.", providerMessage),
        };

        throw new GeminiApiException(statusCode, userMessage, providerMessage, retryAfter);
    }

    private static string AppendProviderMessage(string message, string? providerMessage) =>
        string.IsNullOrWhiteSpace(providerMessage) ? message : $"{message} {providerMessage}";

    private static string BuildRateLimitMessage(string operation, string? providerMessage)
    {
        if (providerMessage?.Contains("limit: 0", StringComparison.OrdinalIgnoreCase) == true)
        {
            return $"Gemini free-tier quota is not available for this chat model. " +
                   $"Try a different Gemini:ChatModel (e.g. gemini-2.5-flash or gemini-1.5-flash), " +
                   $"enable billing in Google AI Studio, or wait for quota to reset.";
        }

        return $"Gemini rate limit exceeded while performing {operation}. Retry later or reduce request volume.";
    }

    private static string? TryExtractProviderMessage(string body)
    {
        if (string.IsNullOrWhiteSpace(body))
        {
            return null;
        }

        try
        {
            using var doc = JsonDocument.Parse(body);
            if (doc.RootElement.TryGetProperty("error", out var error) &&
                error.TryGetProperty("message", out var message))
            {
                return message.GetString();
            }
        }
        catch (JsonException)
        {
            // Fall back to raw body below.
        }

        return body.Length <= 500 ? body : body[..500];
    }

    private static TimeSpan? TryGetRetryAfter(HttpResponseMessage response, string body)
    {
        if (response.Headers.RetryAfter?.Delta is { } delta)
        {
            return delta;
        }

        if (response.Headers.RetryAfter?.Date is { } date)
        {
            var seconds = (date - DateTimeOffset.UtcNow).TotalSeconds;
            return seconds > 0 ? TimeSpan.FromSeconds(seconds) : null;
        }

        try
        {
            using var doc = JsonDocument.Parse(body);
            if (!doc.RootElement.TryGetProperty("error", out var error) ||
                !error.TryGetProperty("details", out var details))
            {
                return null;
            }

            foreach (var detail in details.EnumerateArray())
            {
                if (!detail.TryGetProperty("@type", out var type) ||
                    type.GetString() != "type.googleapis.com/google.rpc.RetryInfo" ||
                    !detail.TryGetProperty("retryDelay", out var retryDelay))
                {
                    continue;
                }

                var delay = retryDelay.GetString();
                if (string.IsNullOrWhiteSpace(delay))
                {
                    continue;
                }

                // Gemini returns values like "48s".
                if (delay.EndsWith("s", StringComparison.Ordinal) &&
                    double.TryParse(delay[..^1], out var seconds))
                {
                    return TimeSpan.FromSeconds(seconds);
                }
            }
        }
        catch (JsonException)
        {
            // Ignore parse failures.
        }

        return null;
    }
}
