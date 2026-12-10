using FluentValidation;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;
using System.Globalization;
using Yoma.Core.Domain.Core.Interfaces;
using Yoma.Core.Domain.CourseQuality.Models;
using Yoma.Core.Domain.Entity.Models;
using Yoma.Core.Domain.MyOpportunity;
using Yoma.Core.Domain.MyOpportunity.Interfaces;
using Yoma.Core.Domain.Pathway.Helpers;
using Yoma.Core.Domain.Pathway.Interfaces;
using Yoma.Core.Domain.Pathway.Models;

namespace Yoma.Core.Domain.Pathway.Services
{
  /// <summary>
  /// Loads what the path insights need in a fixed number of queries, whatever the number of youth: the step events grouped per youth and
  /// step, then the youth's own Yoma activity on those steps, titles, grades and feedback. The figures are kept for a few minutes per
  /// filter, like the other pathway aggregates. The synthetic label is Pathway:DemoDataNote, the same one the outcome figures carry.
  /// </summary>
  public class PathwayInsightsService : IPathwayInsightsService
  {
    #region Class Variables
    private const string CacheKeyPrefix = "pathway_insights";

    /// <summary>
    /// At most this long, and never longer than Pathway:CacheInMinutes: the page is for spotting trends, not for live counts.
    /// </summary>
    private const int MaxCacheInMinutes = 5;

    private readonly PathwayOptions _options;
    private readonly IMemoryCache _memoryCache;
    private readonly IPathwayCatalogueService _catalogueService;
    private readonly IRepository<PathwayStepEventRecord> _eventRepository;
    private readonly IRepositoryBatchedWithNavigationAndCustomFieldFilter<MyOpportunity.Models.MyOpportunity> _myOpportunityRepository;
    private readonly IMyOpportunityActionService _myOpportunityActionService;
    private readonly IMyOpportunityVerificationStatusService _myOpportunityVerificationStatusService;
    private readonly IRepositoryValueContainsWithNavigation<User> _userRepository;
    private readonly IRepositoryBatchedValueContainsWithNavigationAndCustomFieldFilter<Opportunity.Models.Opportunity> _opportunityRepository;
    private readonly IRepositoryBatched<CourseQualityGradeRecord> _gradeRepository;
    private readonly IRepository<CourseQualityLearnerFeedbackRecord> _feedbackRepository;
    #endregion

    #region Constructor
    public PathwayInsightsService(IOptions<PathwayOptions> options,
      IMemoryCache memoryCache,
      IPathwayCatalogueService catalogueService,
      IRepository<PathwayStepEventRecord> eventRepository,
      IRepositoryBatchedWithNavigationAndCustomFieldFilter<MyOpportunity.Models.MyOpportunity> myOpportunityRepository,
      IMyOpportunityActionService myOpportunityActionService,
      IMyOpportunityVerificationStatusService myOpportunityVerificationStatusService,
      IRepositoryValueContainsWithNavigation<User> userRepository,
      IRepositoryBatchedValueContainsWithNavigationAndCustomFieldFilter<Opportunity.Models.Opportunity> opportunityRepository,
      IRepositoryBatched<CourseQualityGradeRecord> gradeRepository,
      IRepository<CourseQualityLearnerFeedbackRecord> feedbackRepository)
    {
      _options = PathwayDefaults.Configured(options?.Value ?? throw new ArgumentNullException(nameof(options)));
      _memoryCache = memoryCache ?? throw new ArgumentNullException(nameof(memoryCache));
      _catalogueService = catalogueService ?? throw new ArgumentNullException(nameof(catalogueService));
      _eventRepository = eventRepository ?? throw new ArgumentNullException(nameof(eventRepository));
      _myOpportunityRepository = myOpportunityRepository ?? throw new ArgumentNullException(nameof(myOpportunityRepository));
      _myOpportunityActionService = myOpportunityActionService ?? throw new ArgumentNullException(nameof(myOpportunityActionService));
      _myOpportunityVerificationStatusService = myOpportunityVerificationStatusService ?? throw new ArgumentNullException(nameof(myOpportunityVerificationStatusService));
      _userRepository = userRepository ?? throw new ArgumentNullException(nameof(userRepository));
      _opportunityRepository = opportunityRepository ?? throw new ArgumentNullException(nameof(opportunityRepository));
      _gradeRepository = gradeRepository ?? throw new ArgumentNullException(nameof(gradeRepository));
      _feedbackRepository = feedbackRepository ?? throw new ArgumentNullException(nameof(feedbackRepository));
    }
    #endregion

    #region Public Members
    public PathwayInsights Get(PathwayInsightsFilter filter)
    {
      ArgumentNullException.ThrowIfNull(filter, nameof(filter));

      string? goalKey = null;
      if (!string.IsNullOrWhiteSpace(filter.Goal))
        goalKey = _options.Goals.FirstOrDefault(o => string.Equals(o.Key, filter.Goal.Trim(), StringComparison.OrdinalIgnoreCase))?.Key
          ?? throw new ValidationException($"Unknown goal '{filter.Goal.Trim()}'");

      if (filter.From.HasValue && filter.To.HasValue && filter.From.Value > filter.To.Value)
        throw new ValidationException("The period must end after it starts");

      var cacheKey = string.Join(':', CacheKeyPrefix, goalKey ?? "*", filter.CountryId?.ToString() ?? "*",
        filter.From?.ToUniversalTime().ToString("O", CultureInfo.InvariantCulture) ?? "*", filter.To?.ToUniversalTime().ToString("O", CultureInfo.InvariantCulture) ?? "*");

      return _memoryCache.GetOrCreate(cacheKey, entry =>
      {
        entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(Math.Clamp(_options.CacheInMinutes, 1, MaxCacheInMinutes));
        return PathwayInsightsEngine.Compute(LoadInput(goalKey, filter), _options.Goals, _options.MinimumGroupSize, _options.DemoDataNote, goalKey);
      })!;
    }
    #endregion

    #region Private Members
    private PathwayInsightsInput LoadInput(string? goalKey, PathwayInsightsFilter filter)
    {
      var events = _eventRepository.Query().Where(o => o.GoalKey != null);
      if (goalKey != null) events = events.Where(o => o.GoalKey == goalKey);
      if (filter.From.HasValue) events = events.Where(o => o.DateCreated >= filter.From.Value);
      if (filter.To.HasValue) events = events.Where(o => o.DateCreated <= filter.To.Value);
      if (filter.CountryId.HasValue)
      {
        var countryId = filter.CountryId.Value;
        var userIds = _userRepository.Query().Where(o => o.CountryId == countryId).Select(o => o.Id);
        events = events.Where(o => userIds.Contains(o.UserId));
      }

      // one row per youth and step: the first event, the stage the events carry, and what happened
      var steps = events
        .GroupBy(o => new { o.UserId, o.OpportunityId, o.GoalKey })
        .Select(o => new
        {
          o.Key.UserId,
          o.Key.OpportunityId,
          o.Key.GoalKey,
          StageOrder = o.Max(e => e.StageOrder),
          FirstEvent = o.Min(e => e.DateCreated),
          Started = o.Count(e => e.Event == PathwayStepEventType.Started),
          Completed = o.Count(e => e.Event == PathwayStepEventType.Completed),
          Swapped = o.Count(e => e.Event == PathwayStepEventType.Swapped)
        })
        .ToList()
        .Select(o => new PathwayInsightsStepRow(o.UserId, o.OpportunityId, o.GoalKey!, o.StageOrder, o.FirstEvent, o.Started > 0, o.Completed > 0, o.Swapped > 0))
        .ToList();

      var input = new PathwayInsightsInput { Steps = steps, To = filter.To };
      if (steps.Count == 0) return input;

      var users = steps.Select(o => o.UserId).Distinct().ToList();
      var opportunities = steps.Select(o => o.OpportunityId).Distinct().ToList();

      input.Activities = LoadActivities(users, opportunities);

      input.Titles = _opportunityRepository.Query().Where(o => opportunities.Contains(o.Id))
        .Select(o => new { o.Id, o.Title }).ToList().ToDictionary(o => o.Id, o => o.Title);

      input.Grades = _gradeRepository.Query().Where(o => opportunities.Contains(o.OpportunityId))
        .Select(o => new { o.OpportunityId, o.Status, o.Grade, o.GradeLabel }).ToList()
        .GroupBy(o => o.OpportunityId).ToDictionary(o => o.Key, o =>
        {
          var grade = o.First();
          return new PathwayInsightsGradeRow(grade.OpportunityId, grade.Status, grade.Grade, grade.GradeLabel);
        });

      input.Feedback = [.. _feedbackRepository.Query()
        .Where(o => opportunities.Contains(o.OpportunityId) && (o.Answer == CourseFeedbackAnswer.Taken || o.Answer == CourseFeedbackAnswer.NotTaken))
        .Select(o => new { o.OpportunityId, o.Answer, o.Rating, o.WouldRecommend, o.Comment, o.DateModified }).ToList()
        .Select(o => new PathwayInsightsFeedbackRow(o.OpportunityId, o.Answer, o.Rating, o.WouldRecommend, o.Comment, o.DateModified))];

      input.CatalogueStages = CatalogueStages(steps);

      return input;
    }

    private List<PathwayInsightsActivityRow> LoadActivities(List<Guid> users, List<Guid> opportunities)
    {
      var viewedId = _myOpportunityActionService.GetByName(MyOpportunity.Action.Viewed.ToString()).Id;
      var navigatedId = _myOpportunityActionService.GetByName(MyOpportunity.Action.NavigatedExternalLink.ToString()).Id;
      var verificationId = _myOpportunityActionService.GetByName(MyOpportunity.Action.Verification.ToString()).Id;
      var completedId = _myOpportunityVerificationStatusService.GetByName(VerificationStatus.Completed.ToString()).Id;

      var rows = _myOpportunityRepository.Query()
        .Where(o => users.Contains(o.UserId) && opportunities.Contains(o.OpportunityId)
          && (o.ActionId == viewedId || o.ActionId == navigatedId || o.ActionId == verificationId))
        .Select(o => new { o.UserId, o.OpportunityId, o.ActionId, o.VerificationStatusId, o.DateCreated, o.DateModified, o.DateCompleted })
        .ToList();

      var result = new List<PathwayInsightsActivityRow>();
      foreach (var row in rows)
      {
        if (row.ActionId == viewedId)
          result.Add(new(row.UserId, row.OpportunityId, PathwayInsightsActivityKind.Viewed, row.DateModified));
        else if (row.ActionId == navigatedId)
          result.Add(new(row.UserId, row.OpportunityId, PathwayInsightsActivityKind.Started, row.DateModified));
        else
        {
          // asking for verification means they did it, or at least started; only a completed one counts as completed
          result.Add(new(row.UserId, row.OpportunityId, PathwayInsightsActivityKind.Started, row.DateCreated));
          if (row.VerificationStatusId == completedId)
            result.Add(new(row.UserId, row.OpportunityId, PathwayInsightsActivityKind.Completed, row.DateCompleted ?? row.DateModified));
        }
      }

      return result;
    }

    /// <summary>
    /// Only for steps whose events carry no stage (shown, never started): the first stage of the goal its course matches.
    /// </summary>
    private Dictionary<(string GoalKey, Guid OpportunityId), int> CatalogueStages(List<PathwayInsightsStepRow> steps)
    {
      var withStage = steps.Where(o => o.StageOrder.HasValue).Select(o => (GoalKey: o.GoalKey.ToLowerInvariant(), o.OpportunityId)).ToHashSet();
      var missing = steps.Select(o => (GoalKey: o.GoalKey.ToLowerInvariant(), o.OpportunityId)).Where(o => !withStage.Contains(o)).Distinct().ToList();
      if (missing.Count == 0) return [];

      var courses = _catalogueService.Get().Courses.GroupBy(o => o.OpportunityId).ToDictionary(o => o.Key, o => o.First());
      var result = new Dictionary<(string GoalKey, Guid OpportunityId), int>();
      foreach (var (goalKey, opportunityId) in missing)
      {
        var goal = _options.Goals.FirstOrDefault(o => string.Equals(o.Key, goalKey, StringComparison.OrdinalIgnoreCase));
        if (goal == null || !courses.TryGetValue(opportunityId, out var course)) continue;

        var index = goal.Stages.FindIndex(o => PathwayMatching.InStage(o, course));
        if (index >= 0) result[(goalKey, opportunityId)] = index + 1;
      }

      return result;
    }
    #endregion
  }
}
