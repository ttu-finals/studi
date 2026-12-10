using System.ComponentModel.DataAnnotations;

namespace RagApi.Options;

/// <summary>
/// Google Gemini embedding configuration. Bound from the "Gemini" configuration section.
/// </summary>
public class GeminiOptions
{
    public const string SectionName = "Gemini";

    /// <summary>API key for the Generative Language API.</summary>
    [Required]
    public string ApiKey { get; set; } = string.Empty;

    /// <summary>Base address of the Generative Language API.</summary>
    public string BaseUrl { get; set; } = "https://generativelanguage.googleapis.com/";

    /// <summary>Embedding model id (must support the configured output dimensionality).</summary>
    public string Model { get; set; } = "gemini-embedding-001";

    /// <summary>Chat model id used for RAG answer generation (<c>:generateContent</c>).</summary>
    public string ChatModel { get; set; } = "gemini-2.5-flash";

    /// <summary>
    /// Output dimensionality requested from Gemini. Must match the pgvector column size (1536).
    /// </summary>
    [Range(1, 4096)]
    public int Dimensions { get; set; } = 1536;

    /// <summary>Sampling temperature for chat completions.</summary>
    [Range(0, 2)]
    public float Temperature { get; set; } = 0.2f;

    /// <summary>Maximum output tokens for a single chat completion.</summary>
    [Range(1, 8192)]
    public int MaxOutputTokens { get; set; } = 1024;

    /// <summary>Number of retry attempts for transient failures.</summary>
    [Range(0, 10)]
    public int MaxRetries { get; set; } = 3;

    /// <summary>Per-request timeout in seconds.</summary>
    [Range(1, 600)]
    public int TimeoutSeconds { get; set; } = 100;
}
