namespace RagApi.BackgroundJobs;

/// <summary>
/// In-process queue of document ids awaiting background processing.
/// </summary>
public interface IBackgroundTaskQueue
{
    /// <summary>Enqueues a document id for processing.</summary>
    ValueTask QueueAsync(Guid documentId);

    /// <summary>Waits for and returns the next queued document id.</summary>
    ValueTask<Guid> DequeueAsync(CancellationToken cancellationToken);
}
