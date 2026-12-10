namespace Yoma.Core.Domain.Pathway.Models
{
  // "Path insights" (admin): where youth fall off their My Yoma paths and which courses lose them. Mirrors
  // src/web/src/api/models/pathwayInsights.ts field for field (camelCase JSON, enums as PascalCase strings). Counts and rates only:
  // no youth is ever named, and every rate worked out from fewer than Pathway:MinimumGroupSize learners is null with a reason.

  /// <summary>
  /// GET /pathway/insights query. Every field is optional.
  /// </summary>
  public class PathwayInsightsFilter
  {
    /// <summary>
    /// A Pathway:Goals key; null for every goal.
    /// </summary>
    public string? Goal { get; set; }

    /// <summary>
    /// The youth's country (Entity.User.CountryId); null for every country.
    /// </summary>
    public Guid? CountryId { get; set; }

    /// <summary>
    /// Steps first put on a path on or after this moment.
    /// </summary>
    public DateTimeOffset? From { get; set; }

    /// <summary>
    /// Steps first put on a path on or before this moment; progress after it is not counted.
    /// </summary>
    public DateTimeOffset? To { get; set; }
  }

  /// <summary>
  /// A share (0 to 1) and the number of learners it was worked out from. Value is null, with HiddenReason, when the base is under the
  /// minimum group size, or when there is nothing to work it out from (the last stage has no next stage).
  /// </summary>
  public class PathwayInsightsRate
  {
    public const string FewerThanNote = "Fewer than {0} learners";

    public decimal? Value { get; set; }

    /// <summary>
    /// Learners in the denominator.
    /// </summary>
    public int Base { get; set; }

    public string? HiddenReason { get; set; }
  }

  public class PathwayInsightsGoalOption
  {
    public string Key { get; set; } = null!;

    public string Label { get; set; } = null!;
  }

  public class PathwayInsights
  {
    /// <summary>
    /// True when the figures come from the demo's synthetic learners (Pathway:DemoDataNote is set); Note then says so.
    /// </summary>
    public bool IsSyntheticData { get; set; }

    public string? Note { get; set; }

    public int MinimumGroupSize { get; set; }

    public string PrivacyNote { get; set; } = null!;

    /// <summary>
    /// False until any step event matches the filter; EmptyNote then says why.
    /// </summary>
    public bool HasData { get; set; }

    public string? EmptyNote { get; set; }

    public DateTimeOffset DateGenerated { get; set; }

    /// <summary>
    /// Every configured goal, for the filter, whether or not it has data.
    /// </summary>
    public List<PathwayInsightsGoalOption> GoalOptions { get; set; } = [];

    /// <summary>
    /// Goals with at least one youth on a path, in configuration order.
    /// </summary>
    public List<PathwayInsightsGoal> Goals { get; set; } = [];

    /// <summary>
    /// The courses losing the most people, at most five: those less engaging than their peers first, then the lowest completion rate.
    /// Only courses whose completion rate can be shown.
    /// </summary>
    public List<PathwayInsightsCourse> CoursesLosingPeople { get; set; } = [];

    /// <summary>
    /// Steps whose stage could not be worked out (an unknown goal, or a course no stage matches any more); left out of the funnels.
    /// </summary>
    public int UnplacedSteps { get; set; }
  }

  public class PathwayInsightsGoal
  {
    public string Key { get; set; } = null!;

    public string Label { get; set; } = null!;

    /// <summary>
    /// Distinct youth with at least one step of this goal's path in the period: the head of the funnel.
    /// </summary>
    public int Learners { get; set; }

    public List<PathwayInsightsStage> Stages { get; set; } = [];

    /// <summary>
    /// The stage most learners were lost before, null when no loss can be shown.
    /// </summary>
    public int? BiggestDropStageOrder { get; set; }

    /// <summary>
    /// The biggest drop in words, for example "Biggest drop: 45% of learners who started stage 2 never started stage 3, Master the
    /// digital channels". Null when no loss can be shown.
    /// </summary>
    public string? BiggestDropNote { get; set; }
  }

  public class PathwayInsightsStage
  {
    /// <summary>
    /// 1 first.
    /// </summary>
    public int Order { get; set; }

    public string Name { get; set; } = null!;

    /// <summary>
    /// Distinct youth with a step of this stage on their path.
    /// </summary>
    public int Learners { get; set; }

    /// <summary>
    /// Distinct youth who started at least one step of this stage: the stage's bar in the funnel.
    /// </summary>
    public int Reached { get; set; }

    /// <summary>
    /// Distinct youth who completed at least one step of this stage.
    /// </summary>
    public int Completed { get; set; }

    /// <summary>
    /// Share of the previous bar (the goal's learners for stage 1, else those who reached the previous stage) who never started this
    /// stage.
    /// </summary>
    public PathwayInsightsRate LostFromPrevious { get; set; } = null!;

    public bool IsBiggestDrop { get; set; }

    /// <summary>
    /// Median completion rate of the stage's courses whose rate can be shown; null with fewer than two.
    /// </summary>
    public decimal? MedianCompletionRate { get; set; }

    public List<PathwayInsightsCourse> Courses { get; set; } = [];
  }

  public class PathwayInsightsCourse
  {
    public const string LessEngagingNote = "Less engaging than its peers";

    public Guid OpportunityId { get; set; }

    public string Title { get; set; } = null!;

    public string GoalKey { get; set; } = null!;

    public string GoalLabel { get; set; } = null!;

    public int StageOrder { get; set; }

    public string StageName { get; set; } = null!;

    /// <summary>
    /// Distinct youth it was on the path of.
    /// </summary>
    public int OnPath { get; set; }

    /// <summary>
    /// Of those, who opened its listing (or went further).
    /// </summary>
    public int Viewed { get; set; }

    /// <summary>
    /// Of those, who started it (a Started step event, left Yoma for it, or asked for verification).
    /// </summary>
    public int Started { get; set; }

    /// <summary>
    /// Of those, who completed it (a Completed step event or a completed verification).
    /// </summary>
    public int Completed { get; set; }

    /// <summary>
    /// Of those it was on the path of, who swapped it for an alternative.
    /// </summary>
    public int SwappedOut { get; set; }

    /// <summary>
    /// Started / on the path.
    /// </summary>
    public PathwayInsightsRate StartRate { get; set; } = null!;

    /// <summary>
    /// Completed / started.
    /// </summary>
    public PathwayInsightsRate CompletionRate { get; set; } = null!;

    /// <summary>
    /// Share of those who completed it who never started a step of the next stage; null with a reason on the last stage.
    /// </summary>
    public PathwayInsightsRate DropOffToNextStage { get; set; } = null!;

    /// <summary>
    /// The stage's median completion rate, repeated for the table; null when the stage has no median.
    /// </summary>
    public decimal? StageMedianCompletionRate { get; set; }

    /// <summary>
    /// Completion rate well below the stage median (see PathwayInsightsEngine.PeerGap), from enough learners and enough peers.
    /// </summary>
    public bool IsLessEngaging { get; set; }

    /// <summary>
    /// "Less engaging than its peers" when IsLessEngaging, otherwise null.
    /// </summary>
    public string? EngagementFlag { get; set; }

    public PathwayInsightsQuality Quality { get; set; } = null!;

    public PathwayInsightsFeedback Feedback { get; set; } = null!;
  }

  /// <summary>
  /// Ziqi's latest grade of the course; every field null when it has not been graded.
  /// </summary>
  public class PathwayInsightsQuality
  {
    /// <summary>
    /// Verified, NeedsReview or NotVerified.
    /// </summary>
    public string? Status { get; set; }

    /// <summary>
    /// A, B, C, D or Ungraded.
    /// </summary>
    public string? Grade { get; set; }

    public string? GradeLabel { get; set; }
  }

  /// <summary>
  /// "Did you take it?" answers for the course, from every learner asked (not only those in the filter).
  /// </summary>
  public class PathwayInsightsFeedback
  {
    /// <summary>
    /// Learners who said they took it.
    /// </summary>
    public int Responses { get; set; }

    /// <summary>
    /// Of those, how many gave a rating.
    /// </summary>
    public int Ratings { get; set; }

    /// <summary>
    /// 1 to 5, null with no rating.
    /// </summary>
    public decimal? AverageRating { get; set; }

    /// <summary>
    /// Would recommend / answered the question.
    /// </summary>
    public PathwayInsightsRate WouldRecommend { get; set; } = null!;

    /// <summary>
    /// Took it / answered "Did you take it?" with yes or no.
    /// </summary>
    public PathwayInsightsRate TookIt { get; set; } = null!;

    /// <summary>
    /// At most three, newest first, shortened. Admin only, like every comment.
    /// </summary>
    public List<string> RecentComments { get; set; } = [];
  }
}
