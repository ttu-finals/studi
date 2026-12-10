namespace RagApi.Contracts.Responses;

public class ConversationSummaryResponse
{
    public Guid Id { get; set; }

    public string Title { get; set; } = string.Empty;

    public string? LastMessagePreview { get; set; }

    public DateTime UpdatedAt { get; set; }
}

public class ConversationDetailResponse
{
    public Guid Id { get; set; }

    public string Title { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public List<MessageResponse> Messages { get; set; } = [];
}

public class MessageResponse
{
    public Guid Id { get; set; }

    public string Role { get; set; } = string.Empty;

    public string Content { get; set; } = string.Empty;

    public List<SearchChunk> Sources { get; set; } = [];

    public DateTime CreatedAt { get; set; }
}

public class ConversationAskResponse
{
    public Guid ConversationId { get; set; }

    public MessageResponse Message { get; set; } = new();
}
