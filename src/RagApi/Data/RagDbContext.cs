using Microsoft.EntityFrameworkCore;
using RagApi.Models;

namespace RagApi.Data;

public class RagDbContext : DbContext
{
    public RagDbContext(DbContextOptions<RagDbContext> options) : base(options)
    {
    }

    public DbSet<Document> Documents => Set<Document>();

    public DbSet<DocumentChunk> DocumentChunks => Set<DocumentChunk>();

    public DbSet<User> Users => Set<User>();

    public DbSet<School> Schools => Set<School>();

    public DbSet<OtpSession> OtpSessions => Set<OtpSession>();

    public DbSet<Conversation> Conversations => Set<Conversation>();

    public DbSet<Message> Messages => Set<Message>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // Required so EF knows the pgvector extension must exist (and creates it in migrations).
        modelBuilder.HasPostgresExtension("vector");

        modelBuilder.ApplyConfigurationsFromAssembly(typeof(RagDbContext).Assembly);

        SchoolSeed.Apply(modelBuilder);

        base.OnModelCreating(modelBuilder);
    }
}
