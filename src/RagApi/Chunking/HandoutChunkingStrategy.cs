using RagApi.Models;

namespace RagApi.Chunking;

/// <summary>Handouts are chunked one paragraph per chunk.</summary>
public class HandoutChunkingStrategy : ParagraphChunkingStrategy
{
    public override string DocumentType => Models.DocumentType.Handout;
}
