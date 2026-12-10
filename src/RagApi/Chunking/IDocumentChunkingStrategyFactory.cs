namespace RagApi.Chunking;

public interface IDocumentChunkingStrategyFactory
{
    /// <summary>
    /// Resolves the chunking strategy for a document type. Throws
    /// <see cref="NotSupportedException"/> for unsupported types.
    /// </summary>
    IDocumentChunkingStrategy GetStrategy(string documentType);
}
