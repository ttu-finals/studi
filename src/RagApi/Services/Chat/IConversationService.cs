using RagApi.Contracts.Responses;

namespace RagApi.Services.Chat;

public interface IConversationService
{
    Task<List<ConversationSummaryResponse>> ListAsync(Guid userId, CancellationToken cancellationToken);

    Task<ConversationDetailResponse> CreateAsync(Guid userId, string? title, CancellationToken cancellationToken);

    Task<ConversationDetailResponse> GetAsync(Guid userId, Guid conversationId, CancellationToken cancellationToken);

    Task<ConversationAskResponse> AskAsync(
        Guid userId, Guid conversationId, string query, int topK, CancellationToken cancellationToken);
}
