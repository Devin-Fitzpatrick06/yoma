using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Swashbuckle.AspNetCore.Annotations;
using System.Net;
using Yoma.Core.Api.Attributes;
using Yoma.Core.Domain.Core;
using Yoma.Core.Domain.Pathway.Interfaces;
using Yoma.Core.Domain.Pathway.Models;

namespace Yoma.Core.Api.Controllers
{
  /// <summary>
  /// Admin "Path insights": where youth fall off their My Yoma paths and which courses lose them. Behind Pathway:Enabled like every
  /// /pathway endpoint.
  /// </summary>
  [Route($"api/{Common.Constants.Api_Version}/pathway")]
  [PathwayEnabled]
  [ApiController]
  [Authorize(Policy = Common.Constants.Authorization_Policy)]
  [SwaggerTag("(by default, Admin role required)")]
  public class PathwayInsightsController : ControllerBase
  {
    #region Class Variables
    private readonly ILogger<PathwayInsightsController> _logger;
    private readonly IPathwayInsightsService _insightsService;
    #endregion

    #region Constructor
    public PathwayInsightsController(ILogger<PathwayInsightsController> logger, IPathwayInsightsService insightsService)
    {
      _logger = logger ?? throw new ArgumentNullException(nameof(logger));
      _insightsService = insightsService ?? throw new ArgumentNullException(nameof(insightsService));
    }
    #endregion

    #region Public Members
    #region Administrative Actions
    [SwaggerOperation(Summary = "Get path insights: per goal, stage and course, the funnel, drop-off between stages, less engaging courses, Ziqi grade and learner feedback. Counts and rates only, rates hidden below the minimum group size (Admin role required)")]
    [HttpGet("insights")]
    [ProducesResponseType(typeof(PathwayInsights), (int)HttpStatusCode.OK)]
    [Authorize(Roles = $"{Constants.Role_Admin}")]
    public IActionResult GetInsights([FromQuery] PathwayInsightsFilter filter)
    {
      if (_logger.IsEnabled(LogLevel.Information)) _logger.LogInformation("Handling request {requestName}", nameof(GetInsights));

      var result = _insightsService.Get(filter ?? new PathwayInsightsFilter());

      if (_logger.IsEnabled(LogLevel.Information)) _logger.LogInformation("Request {requestName} handled", nameof(GetInsights));

      return StatusCode((int)HttpStatusCode.OK, result);
    }
    #endregion Administrative Actions
    #endregion
  }
}
