namespace RagApi.Contracts.Requests;

public class CreateConversationRequest
{
    public string? Title { get; set; }
}

public class ConversationAskRequest
{
    public string Query { get; set; } = string.Empty;

    public int TopK { get; set; } = 5;
}
