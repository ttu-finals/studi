using RagApi.Contracts.Responses;

namespace RagApi.Services;

public class RagQueryService : IRagQueryService
{
    private readonly IVectorSearchService _searchService;
    private readonly IPromptBuilder _promptBuilder;
    private readonly ILlmService _llmService;
    private readonly ILogger<RagQueryService> _logger;

    public RagQueryService(
        IVectorSearchService searchService,
        IPromptBuilder promptBuilder,
        ILlmService llmService,
        ILogger<RagQueryService> logger)
    {
        _searchService = searchService;
        _promptBuilder = promptBuilder;
        _llmService = llmService;
        _logger = logger;
    }

    public async Task<AskResponse> AskAsync(Guid userId, string query, int topK, CancellationToken cancellationToken)
    {
        var chunks = await _searchService.SearchAsync(userId, query, topK, cancellationToken);

        _logger.LogInformation(
            "RAG query retrieved {ChunkCount} chunk(s); generating answer.",
            chunks.Count);

        var prompt = _promptBuilder.BuildPrompt(query, chunks);
        var answer = await _llmService.GenerateAnswerAsync(prompt, cancellationToken);

        return new AskResponse
        {
            Answer = answer,
            Sources = chunks
                .Select(c => new SearchChunk
                {
                    DocumentId = c.DocumentId,
                    ChunkText = c.ChunkText,
                })
                .ToList(),
        };
    }
}
