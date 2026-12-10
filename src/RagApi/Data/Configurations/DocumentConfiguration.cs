using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using RagApi.Models;

namespace RagApi.Data.Configurations;

public class DocumentConfiguration : IEntityTypeConfiguration<Document>
{
    public void Configure(EntityTypeBuilder<Document> builder)
    {
        builder.ToTable("documents");

        builder.HasKey(d => d.Id);

        builder.Property(d => d.Id)
            .HasColumnName("id");

        builder.Property(d => d.UserId)
            .HasColumnName("user_id")
            .IsRequired();

        builder.Property(d => d.Title)
            .HasColumnName("title")
            .HasColumnType("text")
            .IsRequired();

        builder.Property(d => d.Type)
            .HasColumnName("type")
            .HasColumnType("text")
            .IsRequired();

        builder.Property(d => d.OriginalFileName)
            .HasColumnName("original_file_name")
            .HasColumnType("text")
            .IsRequired();

        builder.Property(d => d.StoragePath)
            .HasColumnName("storage_path")
            .HasColumnType("text")
            .IsRequired();

        builder.Property(d => d.UploadedAt)
            .HasColumnName("uploaded_at")
            .HasColumnType("timestamptz")
            .IsRequired();

        builder.Property(d => d.ProcessedAt)
            .HasColumnName("processed_at")
            .HasColumnType("timestamptz");

        builder.Property(d => d.Status)
            .HasColumnName("status")
            .HasColumnType("text")
            .IsRequired();

        builder.HasIndex(d => d.Status).HasDatabaseName("idx_documents_status");
        builder.HasIndex(d => d.UserId).HasDatabaseName("idx_documents_user_id");
    }
}
