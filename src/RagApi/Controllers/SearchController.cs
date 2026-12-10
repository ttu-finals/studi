using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RagApi.Contracts.Requests;
using RagApi.Contracts.Responses;
using RagApi.Services;
using RagApi.Services.Auth;

namespace RagApi.Controllers;

[ApiController]
[Authorize]
[Route("search")]
public class SearchController : ControllerBase
{
    private readonly IVectorSearchService _searchService;
    private readonly ICurrentUserService _currentUser;

    public SearchController(IVectorSearchService searchService, ICurrentUserService currentUser)
    {
        _searchService = searchService;
        _currentUser = currentUser;
    }

    /// <summary>Returns the topK most similar chunks for a query (cosine distance).</summary>
    [HttpPost]
    [ProducesResponseType(typeof(SearchResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Search(
        [FromBody] SearchRequest request,
        CancellationToken cancellationToken)
    {
        var chunks = await _searchService.SearchAsync(
            _currentUser.RequireUserId(), request.Query, request.TopK, cancellationToken);

        var response = new SearchResponse
        {
            Chunks = chunks
                .Select(c => new SearchChunk
                {
                    DocumentId = c.DocumentId,
                    ChunkText = c.ChunkText,
                })
                .ToList(),
        };

        return Ok(response);
    }
}
