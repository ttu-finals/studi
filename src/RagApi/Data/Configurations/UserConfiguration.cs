using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using RagApi.Models;

namespace RagApi.Data.Configurations;

public class UserConfiguration : IEntityTypeConfiguration<User>
{
    public void Configure(EntityTypeBuilder<User> builder)
    {
        builder.ToTable("users");

        builder.HasKey(u => u.Id);

        builder.Property(u => u.Id).HasColumnName("id");

        builder.Property(u => u.Phone)
            .HasColumnName("phone")
            .HasColumnType("text")
            .IsRequired();

        builder.Property(u => u.Username)
            .HasColumnName("username")
            .HasColumnType("text");

        builder.Property(u => u.SchoolId).HasColumnName("school_id");

        builder.Property(u => u.CreatedAt)
            .HasColumnName("created_at")
            .HasColumnType("timestamptz")
            .IsRequired();

        builder.Property(u => u.LastLoginAt)
            .HasColumnName("last_login_at")
            .HasColumnType("timestamptz");

        builder.HasIndex(u => u.Phone).IsUnique().HasDatabaseName("idx_users_phone");
    }
}
