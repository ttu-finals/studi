using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RagApi.Contracts.Responses;
using RagApi.Data;

namespace RagApi.Controllers;

[ApiController]
[Route("schools")]
public class SchoolsController : ControllerBase
{
    private readonly RagDbContext _dbContext;

    public SchoolsController(RagDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    /// <summary>Public list of schools for the signup dropdown.</summary>
    [AllowAnonymous]
    [HttpGet]
    [ProducesResponseType(typeof(List<SchoolResponse>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken)
    {
        var schools = await _dbContext.Schools
            .AsNoTracking()
            .OrderBy(s => s.Name)
            .Select(s => new SchoolResponse
            {
                Id = s.Id,
                Name = s.Name,
                ShortName = s.ShortName,
            })
            .ToListAsync(cancellationToken);

        return Ok(schools);
    }
}
