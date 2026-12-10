using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Microsoft.Extensions.Configuration;
using Pgvector.EntityFrameworkCore;

namespace RagApi.Data;

/// <summary>
/// Design-time factory used by EF Core tooling (e.g. <c>dotnet ef migrations</c>) so the tools
/// never have to build/run the full application host.
/// </summary>
public class RagDbContextFactory : IDesignTimeDbContextFactory<RagDbContext>
{
    public RagDbContext CreateDbContext(string[] args)
    {
        var configuration = new ConfigurationBuilder()
            .SetBasePath(Directory.GetCurrentDirectory())
            .AddJsonFile("appsettings.json", optional: true)
            .AddJsonFile("appsettings.Development.json", optional: true)
            .AddEnvironmentVariables()
            .Build();

        var connectionString = configuration.GetConnectionString("RagDb")
            ?? "Host=localhost;Port=5432;Database=ragdb;Username=raguser;Password=ragpassword";

        var options = new DbContextOptionsBuilder<RagDbContext>()
            .UseNpgsql(connectionString, npgsql => npgsql.UseVector())
            .Options;

        return new RagDbContext(options);
    }
}
