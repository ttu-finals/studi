namespace RagApi.Services;

/// <summary>
/// Runs the full ingestion pipeline for a single document: load → extract → clean →
/// chunk → embed → save. Implementations are scoped (own a <c>DbContext</c>).
/// </summary>
public interface IDocumentProcessor
{
    Task ProcessAsync(Guid documentId, CancellationToken cancellationToken);
}
