using Pgvector;

namespace RagApi.Models;

/// <summary>
/// A single embedded chunk of a document. Intentionally has no EF relationship or
/// navigation property back to <see cref="Document"/>; the link is by <see cref="DocumentId"/> only.
/// </summary>
public class DocumentChunk
{
    public Guid Id { get; set; }

    public Guid DocumentId { get; set; }

    public string ChunkText { get; set; } = string.Empty;

    /// <summary>pgvector embedding (cosine distance is used at query time).</summary>
    public Vector? Embedding { get; set; }
}
