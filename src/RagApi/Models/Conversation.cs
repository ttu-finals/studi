namespace RagApi.Models;

/// <summary>A chat thread grouping a sequence of question/answer messages for one user.</summary>
public class Conversation
{
    public Guid Id { get; set; }

    public Guid UserId { get; set; }

    public string Title { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }
}
