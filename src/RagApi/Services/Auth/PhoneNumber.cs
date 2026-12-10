using RagApi.Exceptions;

namespace RagApi.Services.Auth;

/// <summary>Normalizes Ghanaian phone numbers to the canonical <c>233XXXXXXXXX</c> form.</summary>
public static class PhoneNumber
{
    private const string CountryCode = "233";

    public static string Normalize(string? input)
    {
        var digits = new string((input ?? string.Empty).Where(char.IsDigit).ToArray());

        return digits switch
        {
            { Length: 12 } when digits.StartsWith(CountryCode) => digits,
            { Length: 10 } when digits.StartsWith('0') => CountryCode + digits[1..],
            { Length: 9 } => CountryCode + digits,
            _ => throw ApiException.BadRequest("Enter a valid Ghanaian phone number."),
        };
    }
}
