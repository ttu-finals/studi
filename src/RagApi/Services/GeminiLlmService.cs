using System.Net.Http.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Options;
using RagApi.Exceptions;
using RagApi.Options;

namespace RagApi.Services;

/// <summary>
/// Generates answers via the Google Gemini Generative Language API
/// (<c>:generateContent</c>).
/// </summary>
public class GeminiLlmService : ILlmService
{
    private readonly HttpClient _httpClient;
    private readonly GeminiOptions _options;
    private readonly ILogger<GeminiLlmService> _logger;

    public GeminiLlmService(
        HttpClient httpClient,
        IOptions<GeminiOptions> options,
        ILogger<GeminiLlmService> logger)
    {
        _httpClient = httpClient;
        _options = options.Value;
        _logger = logger;
    }

    public async Task<string> GenerateAnswerAsync(string prompt, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(prompt))
        {
            throw new ArgumentException("Prompt must not be empty.", nameof(prompt));
        }

        if (string.IsNullOrWhiteSpace(_options.ApiKey))
        {
            throw new InvalidOperationException(
                "Gemini API key is not configured. Set Gemini:ApiKey via user-secrets or environment variables.");
        }

        var modelPath = $"models/{_options.ChatModel}";
        var requestUri = $"v1beta/{modelPath}:generateContent";

        var payload = new GenerateContentRequest
        {
            Contents =
            [
                new GenerateContent
                {
                    Role = "user",
                    Parts = [new GeneratePart { Text = prompt }],
                },
            ],
            GenerationConfig = new GenerationConfig
            {
                Temperature = _options.Temperature,
                MaxOutputTokens = _options.MaxOutputTokens,
            },
        };

        _logger.LogDebug(
            "Requesting Gemini completion (model={Model}, chars={Length})",
            _options.ChatModel, prompt.Length);

        try
        {
            using var request = GeminiHttpRequestFactory.CreatePost(requestUri, _options.ApiKey, payload);
            using var response = await _httpClient.SendAsync(request, cancellationToken);

            await GeminiApiResponseHandler.EnsureSuccessAsync(
                response, "completion", cancellationToken);

            var result = await response.Content.ReadFromJsonAsync<GenerateContentResponse>(cancellationToken);
            var answer = ExtractAnswerText(result);

            if (string.IsNullOrWhiteSpace(answer))
            {
                throw new InvalidOperationException("Gemini returned an empty completion.");
            }

            return answer.Trim();
        }
        catch (GeminiApiException)
        {
            throw;
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogError(ex, "Failed to generate Gemini completion.");
            throw;
        }
    }

    private static string? ExtractAnswerText(GenerateContentResponse? result)
    {
        var candidate = result?.Candidates?.FirstOrDefault();
        if (candidate is null)
        {
            return null;
        }

        return candidate.Content?.Parts?
            .Where(p => !string.IsNullOrWhiteSpace(p.Text))
            .Select(p => p.Text)
            .FirstOrDefault();
    }

    private sealed class GenerateContentRequest
    {
        [JsonPropertyName("contents")]
        public List<GenerateContent> Contents { get; init; } = [];

        [JsonPropertyName("generationConfig")]
        public GenerationConfig GenerationConfig { get; init; } = new();
    }

    private sealed class GenerateContent
    {
        [JsonPropertyName("role")]
        public string Role { get; init; } = "user";

        [JsonPropertyName("parts")]
        public List<GeneratePart> Parts { get; init; } = [];
    }

    private sealed class GeneratePart
    {
        [JsonPropertyName("text")]
        public string Text { get; init; } = string.Empty;
    }

    private sealed class GenerationConfig
    {
        [JsonPropertyName("temperature")]
        public float Temperature { get; init; }

        [JsonPropertyName("maxOutputTokens")]
        public int MaxOutputTokens { get; init; }
    }

    private sealed class GenerateContentResponse
    {
        [JsonPropertyName("candidates")]
        public List<GenerateCandidate>? Candidates { get; init; }
    }

    private sealed class GenerateCandidate
    {
        [JsonPropertyName("content")]
        public GenerateContent? Content { get; init; }
    }
}
