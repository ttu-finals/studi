using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RagApi.Contracts.Requests;
using RagApi.Contracts.Responses;
using RagApi.Services;
using RagApi.Services.Auth;

namespace RagApi.Controllers;

[ApiController]
[Authorize]
[Route("ask")]
public class AskController : ControllerBase
{
    private readonly IRagQueryService _ragQueryService;
    private readonly ICurrentUserService _currentUser;

    public AskController(IRagQueryService ragQueryService, ICurrentUserService currentUser)
    {
        _ragQueryService = ragQueryService;
        _currentUser = currentUser;
    }

    /// <summary>
    /// Retrieves relevant chunks, builds a RAG prompt, and generates an answer with Gemini.
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(AskResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Ask(
        [FromBody] AskRequest request,
        CancellationToken cancellationToken)
    {
        var response = await _ragQueryService.AskAsync(
            _currentUser.RequireUserId(), request.Query, request.TopK, cancellationToken);
        return Ok(response);
    }
}
