namespace RagApi.Models;

/// <summary>A single turn in a <see cref="Conversation"/>.</summary>
public class Message
{
    public Guid Id { get; set; }

    public Guid ConversationId { get; set; }

    /// <summary>One of <see cref="MessageRole"/>.</summary>
    public string Role { get; set; } = string.Empty;

    public string Content { get; set; } = string.Empty;

    /// <summary>JSON array of sources for assistant messages; null for user messages.</summary>
    public string? SourcesJson { get; set; }

    public DateTime CreatedAt { get; set; }
}

public static class MessageRole
{
    public const string User = "user";
    public const string Assistant = "assistant";
}
