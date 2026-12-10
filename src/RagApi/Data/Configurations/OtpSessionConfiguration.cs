using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using RagApi.Models;

namespace RagApi.Data.Configurations;

public class OtpSessionConfiguration : IEntityTypeConfiguration<OtpSession>
{
    public void Configure(EntityTypeBuilder<OtpSession> builder)
    {
        builder.ToTable("otp_sessions");

        builder.HasKey(o => o.Id);

        builder.Property(o => o.Id).HasColumnName("id");

        builder.Property(o => o.Phone)
            .HasColumnName("phone")
            .HasColumnType("text")
            .IsRequired();

        builder.Property(o => o.RequestId)
            .HasColumnName("request_id")
            .HasColumnType("text")
            .IsRequired();

        builder.Property(o => o.Prefix)
            .HasColumnName("prefix")
            .HasColumnType("text")
            .IsRequired();

        builder.Property(o => o.Purpose)
            .HasColumnName("purpose")
            .HasColumnType("text")
            .IsRequired();

        builder.Property(o => o.ExpiresAt)
            .HasColumnName("expires_at")
            .HasColumnType("timestamptz")
            .IsRequired();

        builder.Property(o => o.CreatedAt)
            .HasColumnName("created_at")
            .HasColumnType("timestamptz")
            .IsRequired();

        builder.HasIndex(o => new { o.Phone, o.Purpose }).HasDatabaseName("idx_otp_sessions_phone_purpose");
    }
}
