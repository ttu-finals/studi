using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using RagApi.Models;

namespace RagApi.Data.Configurations;

public class DocumentChunkConfiguration : IEntityTypeConfiguration<DocumentChunk>
{
    /// <summary>Embedding dimensionality. Must match <c>GeminiOptions.Dimensions</c>.</summary>
    public const int EmbeddingDimensions = 1536;

    public void Configure(EntityTypeBuilder<DocumentChunk> builder)
    {
        builder.ToTable("document_chunks");

        builder.HasKey(c => c.Id);

        builder.Property(c => c.Id)
            .HasColumnName("id");

        // Deliberately NO foreign key, NO navigation property, NO EF relationship.
        builder.Property(c => c.DocumentId)
            .HasColumnName("document_id")
            .IsRequired();

        builder.Property(c => c.ChunkText)
            .HasColumnName("chunk_text")
            .HasColumnType("text")
            .IsRequired();

        builder.Property(c => c.Embedding)
            .HasColumnName("embedding")
            .HasColumnType($"vector({EmbeddingDimensions})");

        // Plain btree index for filtering chunks by document; the HNSW vector index
        // is created explicitly in the migration (EF cannot model HNSW directly).
        builder.HasIndex(c => c.DocumentId).HasDatabaseName("idx_document_chunks_document_id");
    }
}
