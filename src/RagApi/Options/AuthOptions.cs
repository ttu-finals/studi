using System.ComponentModel.DataAnnotations;

namespace RagApi.Options;

/// <summary>
/// JWT issuance settings. Bound from the "Auth" configuration section.
/// </summary>
public class AuthOptions
{
    public const string SectionName = "Auth";

    /// <summary>Symmetric signing key for access and signup tokens.</summary>
    [Required]
    [MinLength(32)]
    public string JwtSecret { get; set; } = string.Empty;

    public string Issuer { get; set; } = "MRA";

    public string Audience { get; set; } = "MRA-Mobile";

    /// <summary>Access token lifetime in minutes (default 7 days).</summary>
    [Range(1, 525600)]
    public int AccessTokenMinutes { get; set; } = 10080;

    /// <summary>Short-lived signup token lifetime in minutes.</summary>
    [Range(1, 120)]
    public int SignupTokenMinutes { get; set; } = 10;
}
