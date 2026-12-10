namespace RagApi.Chunking;

/// <summary>Manuals are chunked one paragraph per chunk.</summary>
public class ManualChunkingStrategy : ParagraphChunkingStrategy
{
    public override string DocumentType => Models.DocumentType.Manual;
}
