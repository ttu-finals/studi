using System.Text;
using FluentValidation;
using FluentValidation.AspNetCore;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Polly;
using Polly.Extensions.Http;
using Pgvector.EntityFrameworkCore;
using RagApi.BackgroundJobs;
using RagApi.Chunking;
using RagApi.Data;
using RagApi.Options;
using RagApi.Services;
using RagApi.Services.Auth;
using RagApi.Services.Chat;
using RagApi.Services.Hubtel;
using RagApi.Validators;

namespace RagApi.Extensions;

public static class ServiceCollectionExtensions
{
    /// <summary>CORS policy name applied for the mobile client.</summary>
    public const string MobileCorsPolicy = "MobileClient";

    public static IServiceCollection AddRagApi(this IServiceCollection services, IConfiguration configuration)
    {
        services
            .AddRagOptions(configuration)
            .AddRagPersistence(configuration)
            .AddRagDomainServices()
            .AddRagAuth(configuration)
            .AddRagCors(configuration)
            .AddRagEmbeddings(configuration)
            .AddRagLlm(configuration)
            .AddRagBackgroundProcessing(configuration)
            .AddRagValidation();

        return services;
    }

    private static IServiceCollection AddRagOptions(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<StorageOptions>()
            .Bind(configuration.GetSection(StorageOptions.SectionName))
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddOptions<GeminiOptions>()
            .Bind(configuration.GetSection(GeminiOptions.SectionName))
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddOptions<AuthOptions>()
            .Bind(configuration.GetSection(AuthOptions.SectionName))
            .ValidateDataAnnotations()
            .ValidateOnStart();

        services.AddOptions<HubtelOtpOptions>()
            .Bind(configuration.GetSection(HubtelOtpOptions.SectionName));

        return services;
    }

    private static IServiceCollection AddRagPersistence(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("RagDb")
            ?? throw new InvalidOperationException("Connection string 'RagDb' is not configured.");

        services.AddDbContext<RagDbContext>(options =>
            options.UseNpgsql(connectionString, npgsql => npgsql.UseVector()));

        return services;
    }

    private static IServiceCollection AddRagDomainServices(this IServiceCollection services)
    {
        services.AddSingleton<IFileStorageService, FileStorageService>();
        services.AddSingleton<IPdfTextExtractor, PdfPigTextExtractor>();
        services.AddSingleton<IPdfTextCleaner, PdfTextCleaner>();

        // Chunking strategies (stateless singletons) + factory.
        services.AddSingleton<IDocumentChunkingStrategy, PascoChunkingStrategy>();
        services.AddSingleton<IDocumentChunkingStrategy, HandoutChunkingStrategy>();
        services.AddSingleton<IDocumentChunkingStrategy, OnePagerChunkingStrategy>();
        services.AddSingleton<IDocumentChunkingStrategy, ManualChunkingStrategy>();
        services.AddSingleton<IDocumentChunkingStrategyFactory, DocumentChunkingStrategyFactory>();

        services.AddSingleton<IPromptBuilder, PromptBuilder>();

        // Scoped services that depend on the DbContext.
        services.AddScoped<IDocumentIngestionService, DocumentIngestionService>();
        services.AddScoped<IVectorSearchService, VectorSearchService>();
        services.AddScoped<IRagQueryService, RagQueryService>();
        services.AddScoped<IDocumentProcessor, DocumentProcessor>();

        // Auth + current-user resolution.
        services.AddHttpContextAccessor();
        services.AddSingleton<IJwtTokenService, JwtTokenService>();
        services.AddScoped<ICurrentUserService, CurrentUserService>();
        services.AddScoped<IAuthService, AuthService>();

        // Chat / conversations.
        services.AddScoped<IConversationService, ConversationService>();

        return services;
    }

    private static IServiceCollection AddRagAuth(this IServiceCollection services, IConfiguration configuration)
    {
        var auth = configuration.GetSection(AuthOptions.SectionName).Get<AuthOptions>() ?? new AuthOptions();
        var hubtel = configuration.GetSection(HubtelOtpOptions.SectionName).Get<HubtelOtpOptions>()
            ?? new HubtelOtpOptions();

        services.AddHttpClient<IHubtelOtpClient, HubtelOtpClient>(client =>
            client.Timeout = TimeSpan.FromSeconds(30));

        var signingKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(auth.JwtSecret));

        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                // Keep JWT claim names verbatim (e.g. "sub") instead of remapping to long URIs.
                options.MapInboundClaims = false;
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidIssuer = auth.Issuer,
                    ValidateAudience = true,
                    ValidAudience = auth.Audience,
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = signingKey,
                    ValidateLifetime = true,
                    ClockSkew = TimeSpan.FromMinutes(1),
                };
            });

        services.AddAuthorizationBuilder()
            .SetDefaultPolicy(new Microsoft.AspNetCore.Authorization.AuthorizationPolicyBuilder()
                .RequireAuthenticatedUser()
                .RequireClaim(TokenType.ClaimName, TokenType.Access)
                .Build())
            .AddPolicy(AuthPolicies.AccessToken, policy => policy
                .RequireAuthenticatedUser()
                .RequireClaim(TokenType.ClaimName, TokenType.Access))
            .AddPolicy(AuthPolicies.SignupToken, policy => policy
                .RequireAuthenticatedUser()
                .RequireClaim(TokenType.ClaimName, TokenType.Signup));

        return services;
    }

    private static IServiceCollection AddRagCors(this IServiceCollection services, IConfiguration configuration)
    {
        var origins = configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? ["*"];

        services.AddCors(options => options.AddPolicy(MobileCorsPolicy, policy =>
        {
            if (origins.Contains("*"))
            {
                policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod();
            }
            else
            {
                policy.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod();
            }
        }));

        return services;
    }

    private static IServiceCollection AddRagEmbeddings(this IServiceCollection services, IConfiguration configuration)
    {
        var gemini = configuration.GetSection(GeminiOptions.SectionName).Get<GeminiOptions>() ?? new GeminiOptions();

        services.AddHttpClient<IEmbeddingService, GeminiEmbeddingService>(client =>
            {
                client.BaseAddress = new Uri(gemini.BaseUrl);
                client.Timeout = TimeSpan.FromSeconds(gemini.TimeoutSeconds);
            })
            .AddPolicyHandler(GetRetryPolicy(gemini.MaxRetries));

        return services;
    }

    private static IServiceCollection AddRagLlm(this IServiceCollection services, IConfiguration configuration)
    {
        var gemini = configuration.GetSection(GeminiOptions.SectionName).Get<GeminiOptions>() ?? new GeminiOptions();

        services.AddHttpClient<ILlmService, GeminiLlmService>(client =>
            {
                client.BaseAddress = new Uri(gemini.BaseUrl);
                client.Timeout = TimeSpan.FromSeconds(gemini.TimeoutSeconds);
            })
            .AddPolicyHandler(GetLlmRetryPolicy(gemini.MaxRetries));

        return services;
    }

    private static IServiceCollection AddRagBackgroundProcessing(this IServiceCollection services, IConfiguration configuration)
    {
        var capacity = configuration.GetValue("BackgroundQueue:Capacity", 1000);

        services.AddSingleton<IBackgroundTaskQueue>(_ => new BackgroundTaskQueue(capacity));
        services.AddHostedService<DocumentProcessingWorker>();

        return services;
    }

    private static IServiceCollection AddRagValidation(this IServiceCollection services)
    {
        services.AddFluentValidationAutoValidation();
        services.AddValidatorsFromAssemblyContaining<UploadDocumentRequestValidator>();

        return services;
    }

    private static IAsyncPolicy<HttpResponseMessage> GetRetryPolicy(int maxRetries) =>
        HttpPolicyExtensions
            .HandleTransientHttpError() // 5xx, 408, and HttpRequestException
            .WaitAndRetryAsync(
                Math.Max(0, maxRetries),
                attempt => TimeSpan.FromMilliseconds(200 * Math.Pow(2, attempt)));

    private static IAsyncPolicy<HttpResponseMessage> GetLlmRetryPolicy(int maxRetries) =>
        HttpPolicyExtensions
            .HandleTransientHttpError()
            .OrResult(response => (int)response.StatusCode == StatusCodes.Status429TooManyRequests)
            .WaitAndRetryAsync(
                Math.Max(0, maxRetries),
                attempt => TimeSpan.FromSeconds(Math.Pow(2, attempt + 2)));
}
