namespace RagApi.Chunking;

public class DocumentChunkingStrategyFactory : IDocumentChunkingStrategyFactory
{
    private readonly IReadOnlyDictionary<string, IDocumentChunkingStrategy> _strategies;

    public DocumentChunkingStrategyFactory(IEnumerable<IDocumentChunkingStrategy> strategies)
    {
        _strategies = strategies.ToDictionary(
            s => s.DocumentType,
            s => s,
            StringComparer.OrdinalIgnoreCase);
    }

    public IDocumentChunkingStrategy GetStrategy(string documentType)
    {
        if (string.IsNullOrWhiteSpace(documentType))
        {
            throw new NotSupportedException("A document type is required to select a chunking strategy.");
        }

        if (_strategies.TryGetValue(documentType, out var strategy))
        {
            return strategy;
        }

        throw new NotSupportedException($"Unsupported document type '{documentType}'.");
    }
}
