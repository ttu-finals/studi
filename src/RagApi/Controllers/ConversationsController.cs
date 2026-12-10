using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using RagApi.Contracts.Requests;
using RagApi.Contracts.Responses;
using RagApi.Services.Auth;
using RagApi.Services.Chat;

namespace RagApi.Controllers;

[ApiController]
[Authorize]
[Route("conversations")]
public class ConversationsController : ControllerBase
{
    private readonly IConversationService _conversationService;
    private readonly ICurrentUserService _currentUser;

    public ConversationsController(IConversationService conversationService, ICurrentUserService currentUser)
    {
        _conversationService = conversationService;
        _currentUser = currentUser;
    }

    [HttpGet]
    [ProducesResponseType(typeof(List<ConversationSummaryResponse>), StatusCodes.Status200OK)]
    public async Task<IActionResult> List(CancellationToken ct) =>
        Ok(await _conversationService.ListAsync(_currentUser.RequireUserId(), ct));

    [HttpPost]
    [ProducesResponseType(typeof(ConversationDetailResponse), StatusCodes.Status201Created)]
    public async Task<IActionResult> Create([FromBody] CreateConversationRequest request, CancellationToken ct)
    {
        var conversation = await _conversationService.CreateAsync(_currentUser.RequireUserId(), request.Title, ct);
        return CreatedAtAction(nameof(Get), new { id = conversation.Id }, conversation);
    }

    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(ConversationDetailResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Get(Guid id, CancellationToken ct) =>
        Ok(await _conversationService.GetAsync(_currentUser.RequireUserId(), id, ct));

    /// <summary>Runs RAG over the user's documents, persists the Q&amp;A, and returns the answer.</summary>
    [HttpPost("{id:guid}/ask")]
    [ProducesResponseType(typeof(ConversationAskResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Ask(Guid id, [FromBody] ConversationAskRequest request, CancellationToken ct) =>
        Ok(await _conversationService.AskAsync(_currentUser.RequireUserId(), id, request.Query, request.TopK, ct));
}
