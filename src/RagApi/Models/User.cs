namespace RagApi.Models;

/// <summary>
/// A registered student. Identified by phone number; profile is considered complete
/// once <see cref="Username"/> is set.
/// </summary>
public class User
{
    public Guid Id { get; set; }

    public string Phone { get; set; } = string.Empty;

    public string? Username { get; set; }

    public Guid? SchoolId { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime? LastLoginAt { get; set; }
}
