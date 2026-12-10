namespace RagApi.Services;

/// <summary>
/// Normalizes raw extracted PDF text prior to chunking.
/// </summary>
public interface IPdfTextCleaner
{
    string Clean(string extractedText);
}
