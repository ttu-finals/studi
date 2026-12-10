using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RagApi.Contracts.Requests;
using RagApi.Contracts.Responses;
using RagApi.Data;
using RagApi.Models;
using RagApi.Services;
using RagApi.Services.Auth;

namespace RagApi.Controllers;

[ApiController]
[Authorize]
[Route("documents")]
public class DocumentsController : ControllerBase
{
    private readonly IDocumentIngestionService _ingestionService;
    private readonly RagDbContext _dbContext;
    private readonly ICurrentUserService _currentUser;

    public DocumentsController(
        IDocumentIngestionService ingestionService,
        RagDbContext dbContext,
        ICurrentUserService currentUser)
    {
        _ingestionService = ingestionService;
        _dbContext = dbContext;
        _currentUser = currentUser;
    }

    /// <summary>
    /// Uploads a PDF, stores it, creates the document record and queues background processing.
    /// Returns immediately with 202 Accepted — embedding generation happens out-of-band.
    /// </summary>
    [HttpPost("upload")]
    [Consumes("multipart/form-data")]
    [ProducesResponseType(typeof(UploadDocumentResponse), StatusCodes.Status202Accepted)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Upload(
        [FromForm] UploadDocumentRequest request,
        CancellationToken cancellationToken)
    {
        var documentId = await _ingestionService.UploadAsync(
            _currentUser.RequireUserId(), request.File!, request.Title, request.Type, cancellationToken);

        var response = new UploadDocumentResponse
        {
            DocumentId = documentId,
            Status = DocumentStatus.Pending,
        };

        return AcceptedAtAction(nameof(GetById), new { id = documentId }, response);
    }

    /// <summary>Lists the current user's documents, newest first.</summary>
    [HttpGet]
    [ProducesResponseType(typeof(List<DocumentResponse>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken)
    {
        var userId = _currentUser.RequireUserId();

        var documents = await _dbContext.Documents
            .AsNoTracking()
            .Where(d => d.UserId == userId)
            .OrderByDescending(d => d.UploadedAt)
            .Select(d => ToResponse(d))
            .ToListAsync(cancellationToken);

        return Ok(documents);
    }

    /// <summary>Returns a document's metadata and current processing status.</summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(DocumentResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetById(Guid id, CancellationToken cancellationToken)
    {
        var userId = _currentUser.RequireUserId();

        var document = await _dbContext.Documents
            .AsNoTracking()
            .FirstOrDefaultAsync(d => d.Id == id && d.UserId == userId, cancellationToken);

        if (document is null)
        {
            return NotFound();
        }

        return Ok(ToResponse(document));
    }

    private static DocumentResponse ToResponse(Document document) => new()
    {
        Id = document.Id,
        Title = document.Title,
        Type = document.Type,
        OriginalFileName = document.OriginalFileName,
        UploadedAt = document.UploadedAt,
        ProcessedAt = document.ProcessedAt,
        Status = document.Status,
    };
}
