namespace RagApi.Contracts.Responses;

public class SearchResponse
{
    public List<SearchChunk> Chunks { get; set; } = [];
}

public class SearchChunk
{
    public Guid DocumentId { get; set; }

    public string ChunkText { get; set; } = string.Empty;
}
