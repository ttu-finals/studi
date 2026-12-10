namespace RagApi.Models;

/// <summary>A tertiary institution students can associate with during signup.</summary>
public class School
{
    public Guid Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public string ShortName { get; set; } = string.Empty;
}
