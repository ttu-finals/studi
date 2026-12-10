// Usage:
//   dotnet run -- pdf <file.pdf> <outDir>     extract with PdfPig, then clean + chunk with every strategy
//   dotnet run -- raw <file.txt> <outDir>     clean + chunk an already-extracted raw text file
// Writes: raw.txt (pdf mode), cleaned.txt, chunks.<type>.json
using System.Text.Encodings.Web;
using System.Text.Json;
using Microsoft.Extensions.Logging.Abstractions;
using RagApi.Chunking;
using RagApi.Services;

if (args.Length != 3 || (args[0] != "pdf" && args[0] != "raw"))
{
    Console.Error.WriteLine("usage: (pdf|raw) <input> <outDir>");
    return 2;
}

var (mode, input, outDir) = (args[0], args[1], args[2]);
Directory.CreateDirectory(outDir);

string raw;
if (mode == "pdf")
{
    await using var stream = File.OpenRead(input);
    raw = await new PdfPigTextExtractor(NullLogger<PdfPigTextExtractor>.Instance)
        .ExtractTextAsync(stream, CancellationToken.None);
    await File.WriteAllTextAsync(Path.Combine(outDir, "raw.txt"), raw);
}
else
{
    raw = await File.ReadAllTextAsync(input);
}

var cleaned = new PdfTextCleaner().Clean(raw);
await File.WriteAllTextAsync(Path.Combine(outDir, "cleaned.txt"), cleaned);

var json = new JsonSerializerOptions { WriteIndented = true, Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
IDocumentChunkingStrategy[] strategies =
[
    new PascoChunkingStrategy(), new HandoutChunkingStrategy(),
    new OnePagerChunkingStrategy(), new ManualChunkingStrategy(),
];
foreach (var s in strategies)
{
    var chunks = s.Chunk(cleaned).Where(c => !string.IsNullOrWhiteSpace(c)).Select(TextSanitizer.ForPostgres).ToList();
    await File.WriteAllTextAsync(Path.Combine(outDir, $"chunks.{s.DocumentType.ToLowerInvariant()}.json"),
        JsonSerializer.Serialize(chunks, json));
    Console.WriteLine($"{s.DocumentType}: {chunks.Count} chunks");
}
Console.WriteLine($"cleaned: {cleaned.Length} chars");
return 0;
