using RagApi.Services;

namespace RagApi.BackgroundJobs;

/// <summary>
/// Long-running background service that drains the <see cref="IBackgroundTaskQueue"/> and runs
/// the ingestion pipeline for each queued document inside its own DI scope.
/// </summary>
public class DocumentProcessingWorker : BackgroundService
{
    private readonly IBackgroundTaskQueue _queue;
    private readonly IServiceScopeFactory _scopeFactory;
    private readonly ILogger<DocumentProcessingWorker> _logger;

    public DocumentProcessingWorker(
        IBackgroundTaskQueue queue,
        IServiceScopeFactory scopeFactory,
        ILogger<DocumentProcessingWorker> logger)
    {
        _queue = queue;
        _scopeFactory = scopeFactory;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("Document processing worker started.");

        while (!stoppingToken.IsCancellationRequested)
        {
            Guid documentId;
            try
            {
                documentId = await _queue.DequeueAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }

            try
            {
                // DbContext + processor are scoped, so create a fresh scope per job.
                using var scope = _scopeFactory.CreateScope();
                var processor = scope.ServiceProvider.GetRequiredService<IDocumentProcessor>();
                await processor.ProcessAsync(documentId, stoppingToken);
            }
            catch (Exception ex)
            {
                // ProcessAsync already marks the document Failed; this guards the worker loop itself.
                _logger.LogError(ex, "Unhandled error processing document {DocumentId}.", documentId);
            }
        }

        _logger.LogInformation("Document processing worker stopping.");
    }
}
