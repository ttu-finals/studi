using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using RagApi.Contracts.Responses;
using RagApi.Data;
using RagApi.Exceptions;
using RagApi.Models;

namespace RagApi.Services.Chat;

public class ConversationService : IConversationService
{
    private const int MaxTitleLength = 60;

    private readonly RagDbContext _dbContext;
    private readonly IRagQueryService _ragQueryService;

    public ConversationService(RagDbContext dbContext, IRagQueryService ragQueryService)
    {
        _dbContext = dbContext;
        _ragQueryService = ragQueryService;
    }

    public async Task<List<ConversationSummaryResponse>> ListAsync(Guid userId, CancellationToken cancellationToken)
    {
        var conversations = await _dbContext.Conversations
            .AsNoTracking()
            .Where(c => c.UserId == userId)
            .OrderByDescending(c => c.UpdatedAt)
            .ToListAsync(cancellationToken);

        var ids = conversations.Select(c => c.Id).ToList();

        // Last message preview per conversation (most recent message content).
        var lastMessages = await _dbContext.Messages
            .AsNoTracking()
            .Where(m => ids.Contains(m.ConversationId))
            .GroupBy(m => m.ConversationId)
            .Select(g => g.OrderByDescending(m => m.CreatedAt).First())
            .ToListAsync(cancellationToken);

        var previewByConversation = lastMessages.ToDictionary(m => m.ConversationId, m => m.Content);

        return conversations.Select(c => new ConversationSummaryResponse
        {
            Id = c.Id,
            Title = c.Title,
            LastMessagePreview = previewByConversation.GetValueOrDefault(c.Id),
            UpdatedAt = c.UpdatedAt,
        }).ToList();
    }

    public async Task<ConversationDetailResponse> CreateAsync(
        Guid userId, string? title, CancellationToken cancellationToken)
    {
        var now = DateTime.UtcNow;
        var conversation = new Conversation
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            Title = string.IsNullOrWhiteSpace(title) ? "New chat" : Truncate(title.Trim()),
            CreatedAt = now,
            UpdatedAt = now,
        };

        _dbContext.Conversations.Add(conversation);
        await _dbContext.SaveChangesAsync(cancellationToken);

        return new ConversationDetailResponse
        {
            Id = conversation.Id,
            Title = conversation.Title,
            CreatedAt = conversation.CreatedAt,
            UpdatedAt = conversation.UpdatedAt,
            Messages = [],
        };
    }

    public async Task<ConversationDetailResponse> GetAsync(
        Guid userId, Guid conversationId, CancellationToken cancellationToken)
    {
        var conversation = await FindOwnedAsync(userId, conversationId, cancellationToken);

        var messages = await _dbContext.Messages
            .AsNoTracking()
            .Where(m => m.ConversationId == conversationId)
            .OrderBy(m => m.CreatedAt)
            .ToListAsync(cancellationToken);

        return new ConversationDetailResponse
        {
            Id = conversation.Id,
            Title = conversation.Title,
            CreatedAt = conversation.CreatedAt,
            UpdatedAt = conversation.UpdatedAt,
            Messages = messages.Select(ToMessageResponse).ToList(),
        };
    }

    public async Task<ConversationAskResponse> AskAsync(
        Guid userId, Guid conversationId, string query, int topK, CancellationToken cancellationToken)
    {
        var conversation = await FindOwnedAsync(userId, conversationId, cancellationToken);
        var now = DateTime.UtcNow;

        var userMessage = new Message
        {
            Id = Guid.NewGuid(),
            ConversationId = conversationId,
            Role = MessageRole.User,
            Content = query.Trim(),
            CreatedAt = now,
        };
        _dbContext.Messages.Add(userMessage);

        var answer = await _ragQueryService.AskAsync(userId, query, topK, cancellationToken);

        var assistantMessage = new Message
        {
            Id = Guid.NewGuid(),
            ConversationId = conversationId,
            Role = MessageRole.Assistant,
            Content = answer.Answer,
            SourcesJson = JsonSerializer.Serialize(answer.Sources),
            CreatedAt = DateTime.UtcNow,
        };
        _dbContext.Messages.Add(assistantMessage);

        // Auto-title the conversation from the first question.
        var isFirstQuestion = !await _dbContext.Messages
            .AnyAsync(m => m.ConversationId == conversationId && m.Role == MessageRole.User, cancellationToken);
        if (isFirstQuestion || conversation.Title == "New chat")
        {
            conversation.Title = Truncate(query.Trim());
        }

        conversation.UpdatedAt = DateTime.UtcNow;
        await _dbContext.SaveChangesAsync(cancellationToken);

        return new ConversationAskResponse
        {
            ConversationId = conversationId,
            Message = ToMessageResponse(assistantMessage),
        };
    }

    private async Task<Conversation> FindOwnedAsync(
        Guid userId, Guid conversationId, CancellationToken cancellationToken) =>
        await _dbContext.Conversations
            .FirstOrDefaultAsync(c => c.Id == conversationId && c.UserId == userId, cancellationToken)
            ?? throw ApiException.NotFound("Conversation not found.");

    private static MessageResponse ToMessageResponse(Message message) => new()
    {
        Id = message.Id,
        Role = message.Role,
        Content = message.Content,
        Sources = message.SourcesJson is null
            ? []
            : JsonSerializer.Deserialize<List<SearchChunk>>(message.SourcesJson) ?? [],
        CreatedAt = message.CreatedAt,
    };

    private static string Truncate(string value) =>
        value.Length <= MaxTitleLength ? value : value[..MaxTitleLength].TrimEnd() + "…";
}
