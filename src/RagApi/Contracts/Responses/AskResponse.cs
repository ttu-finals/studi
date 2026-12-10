namespace RagApi.Contracts.Responses;

public class AskResponse
{
    public string Answer { get; set; } = string.Empty;

    public List<SearchChunk> Sources { get; set; } = [];
}
