namespace RagApi.Chunking;

/// <summary>
/// Splits cleaned document text into chunks suitable for embedding.
/// </summary>
public interface IDocumentChunkingStrategy
{
    /// <summary>The document type this strategy handles (see <see cref="Models.DocumentType"/>).</summary>
    string DocumentType { get; }

    IEnumerable<string> Chunk(string content);
}
