using System.Net.Http.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Options;
using RagApi.Exceptions;
using RagApi.Options;

namespace RagApi.Services;

/// <summary>
/// Generates embeddings via the Google Gemini Generative Language API
/// (<c>:embedContent</c>). Configured as a typed <see cref="HttpClient"/>; transient HTTP
/// failures are retried by the Polly policy registered on the client.
/// </summary>
public class GeminiEmbeddingService : IEmbeddingService
{
    private readonly HttpClient _httpClient;
    private readonly GeminiOptions _options;
    private readonly ILogger<GeminiEmbeddingService> _logger;

    public GeminiEmbeddingService(
        HttpClient httpClient,
        IOptions<GeminiOptions> options,
        ILogger<GeminiEmbeddingService> logger)
    {
        _httpClient = httpClient;
        _options = options.Value;
        _logger = logger;
    }

    public async Task<float[]> GenerateEmbeddingAsync(
        string text,
        CancellationToken cancellationToken,
        EmbeddingTaskType taskType = EmbeddingTaskType.RetrievalDocument)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            throw new ArgumentException("Text to embed must not be empty.", nameof(text));
        }

        if (string.IsNullOrWhiteSpace(_options.ApiKey))
        {
            throw new InvalidOperationException(
                "Gemini API key is not configured. Set Gemini:ApiKey via user-secrets or environment variables.");
        }

        var modelPath = $"models/{_options.Model}";
        var requestUri = $"v1beta/{modelPath}:embedContent";
        var apiTaskType = taskType.ToApiValue();

        var payload = new EmbedContentRequest
        {
            Model = modelPath,
            Content = new EmbedContent
            {
                Parts = [new EmbedPart { Text = text }],
            },
            TaskType = apiTaskType,
            OutputDimensionality = _options.Dimensions,
        };

        _logger.LogDebug(
            "Requesting Gemini embedding (model={Model}, task={TaskType}, dims={Dimensions}, chars={Length})",
            _options.Model, apiTaskType, _options.Dimensions, text.Length);

        try
        {
            using var request = GeminiHttpRequestFactory.CreatePost(requestUri, _options.ApiKey, payload);
            using var response = await _httpClient.SendAsync(request, cancellationToken);

            await GeminiApiResponseHandler.EnsureSuccessAsync(
                response, "embedding", cancellationToken);

            var result = await response.Content.ReadFromJsonAsync<EmbedContentResponse>(cancellationToken);

            var values = result?.Embedding?.Values;
            if (values is null || values.Length == 0)
            {
                throw new InvalidOperationException("Gemini returned an empty embedding.");
            }

            if (values.Length != _options.Dimensions)
            {
                _logger.LogWarning(
                    "Gemini returned {Actual} dimensions but {Expected} were expected.",
                    values.Length, _options.Dimensions);
            }

            return values;
        }
        catch (GeminiApiException)
        {
            throw;
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogError(ex, "Failed to generate Gemini embedding.");
            throw;
        }
    }

    private sealed class EmbedContentRequest
    {
        [JsonPropertyName("model")]
        public string Model { get; init; } = string.Empty;

        [JsonPropertyName("content")]
        public EmbedContent Content { get; init; } = new();

        [JsonPropertyName("taskType")]
        public string TaskType { get; init; } = "RETRIEVAL_DOCUMENT";

        [JsonPropertyName("outputDimensionality")]
        public int OutputDimensionality { get; init; }
    }

    private sealed class EmbedContent
    {
        [JsonPropertyName("parts")]
        public List<EmbedPart> Parts { get; init; } = [];
    }

    private sealed class EmbedPart
    {
        [JsonPropertyName("text")]
        public string Text { get; init; } = string.Empty;
    }

    private sealed class EmbedContentResponse
    {
        [JsonPropertyName("embedding")]
        public EmbeddingValues? Embedding { get; init; }
    }

    private sealed class EmbeddingValues
    {
        [JsonPropertyName("values")]
        public float[]? Values { get; init; }
    }
}
