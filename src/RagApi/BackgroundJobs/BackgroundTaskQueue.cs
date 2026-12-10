using System.Threading.Channels;

namespace RagApi.BackgroundJobs;

/// <summary>
/// <see cref="Channel{T}"/>-backed implementation of <see cref="IBackgroundTaskQueue"/>.
/// Bounded so a flood of uploads applies back-pressure rather than exhausting memory.
/// </summary>
public class BackgroundTaskQueue : IBackgroundTaskQueue
{
    private readonly Channel<Guid> _channel;

    public BackgroundTaskQueue(int capacity = 1000)
    {
        var options = new BoundedChannelOptions(capacity)
        {
            FullMode = BoundedChannelFullMode.Wait,
            SingleReader = false,
            SingleWriter = false,
        };

        _channel = Channel.CreateBounded<Guid>(options);
    }

    public ValueTask QueueAsync(Guid documentId) =>
        _channel.Writer.WriteAsync(documentId);

    public ValueTask<Guid> DequeueAsync(CancellationToken cancellationToken) =>
        _channel.Reader.ReadAsync(cancellationToken);
}
