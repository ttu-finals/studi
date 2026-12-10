namespace RagApi.Contracts.Requests;

public class SearchRequest
{
    public string Query { get; set; } = string.Empty;

    public int TopK { get; set; } = 5;
}
