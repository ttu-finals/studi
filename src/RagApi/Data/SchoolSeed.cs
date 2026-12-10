using Microsoft.EntityFrameworkCore;
using RagApi.Models;

namespace RagApi.Data;

/// <summary>
/// Seeds a fixed list of Ghanaian tertiary institutions. Ids are deterministic so the
/// seed is idempotent across migrations.
/// </summary>
public static class SchoolSeed
{
    public static readonly IReadOnlyList<School> Schools =
    [
        Make("University of Ghana", "UG"),
        Make("Kwame Nkrumah University of Science and Technology", "KNUST"),
        Make("University of Cape Coast", "UCC"),
        Make("University of Education, Winneba", "UEW"),
        Make("Ashesi University", "Ashesi"),
        Make("Ghana Institute of Management and Public Administration", "GIMPA"),
        Make("University for Development Studies", "UDS"),
        Make("University of Mines and Technology", "UMaT"),
        Make("University of Energy and Natural Resources", "UENR"),
        Make("University of Health and Allied Sciences", "UHAS"),
        Make("C. K. Tedam University of Technology and Applied Sciences", "CKT-UTAS"),
        Make("Pentecost University", "PU"),
        Make("Central University", "CU"),
        Make("Akenten Appiah-Menka University", "AAMUSTED"),
        Make("Ghana Communication Technology University", "GCTU"),
    ];

    public static void Apply(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<School>().HasData(Schools);
    }

    private static School Make(string name, string shortName) => new()
    {
        Id = DeterministicId(shortName),
        Name = name,
        ShortName = shortName,
    };

    private static Guid DeterministicId(string seed)
    {
        var bytes = System.Security.Cryptography.MD5.HashData(System.Text.Encoding.UTF8.GetBytes(seed));
        return new Guid(bytes);
    }
}
