using System.Net.Http.Json;

namespace RagApi.Services;

/// <summary>
/// Builds Gemini API requests using the <c>x-goog-api-key</c> header so keys are not
/// appended to URLs (and therefore not logged by HttpClient diagnostics).
/// </summary>
internal static class GeminiHttpRequestFactory
{
    public static HttpRequestMessage CreatePost<TPayload>(
        string relativeUri,
        string apiKey,
        TPayload payload)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, relativeUri);
        request.Headers.TryAddWithoutValidation("x-goog-api-key", apiKey);
        request.Content = JsonContent.Create(payload);
        return request;
    }
}
