using System.Globalization;
using Yoma.Core.Domain.CourseQuality.Models;
using Yoma.Core.Domain.Pathway.Models;

namespace Yoma.Core.Domain.Pathway.Services
{
  /// <summary>
  /// One youth's step on one goal's path, from their step events in the period: when it first reached their path, its stage (null on
  /// Shown events, which the web sends before the stage is known), and whether they started, completed or swapped it.
  /// </summary>
  public sealed record PathwayInsightsStepRow(Guid UserId, Guid OpportunityId, string GoalKey, int? StageOrder, DateTimeOffset FirstEvent,
    bool Started, bool Completed, bool Swapped);

  public enum PathwayInsightsActivityKind
  {
    Viewed,
    Started,
    Completed
  }

  /// <summary>
  /// What the youth did on Yoma itself (MyOpportunity): opened the listing, left for it or asked for verification, or completed it.
  /// </summary>
  public sealed record PathwayInsightsActivityRow(Guid UserId, Guid OpportunityId, PathwayInsightsActivityKind Kind, DateTimeOffset Date);

  public sealed record PathwayInsightsGradeRow(Guid OpportunityId, CourseQualityStatus Status, CourseGrade Grade, string GradeLabel);

  public sealed record PathwayInsightsFeedbackRow(Guid OpportunityId, CourseFeedbackAnswer Answer, int? Rating, bool? WouldRecommend, string? Comment,
    DateTimeOffset DateModified);

  public sealed class PathwayInsightsInput
  {
    public List<PathwayInsightsStepRow> Steps { get; set; } = [];

    public List<PathwayInsightsActivityRow> Activities { get; set; } = [];

    public Dictionary<Guid, string> Titles { get; set; } = [];

    /// <summary>
    /// The stage a course matches on a goal's path (1 first), for steps whose events carry none.
    /// </summary>
    public Dictionary<(string GoalKey, Guid OpportunityId), int> CatalogueStages { get; set; } = [];

    public Dictionary<Guid, PathwayInsightsGradeRow> Grades { get; set; } = [];

    public List<PathwayInsightsFeedbackRow> Feedback { get; set; } = [];

    /// <summary>
    /// The filter's end: progress after it is not counted.
    /// </summary>
    public DateTimeOffset? To { get; set; }
  }

  /// <summary>
  /// Works out the path insights from already loaded rows. Pure, so every rule is tested without a database.
  ///
  /// A youth's progress on a step counts only from the moment the step first reached their path: a course they completed before it was
  /// on their path is not path progress, so that youth is left out of the step. Every rate from fewer than the minimum group size of
  /// learners is null with "Fewer than N learners".
  /// </summary>
  public static class PathwayInsightsEngine
  {
    #region Class Variables
    /// <summary>
    /// A course is "less engaging than its peers" when its completion rate is more than this below its stage's median.
    /// </summary>
    public const decimal PeerGap = 0.15m;

    /// <summary>
    /// A stage median needs at least this many courses with a rate that can be shown, the course itself included.
    /// </summary>
    public const int MinimumPeers = 3;

    public const int MaxCoursesLosingPeople = 5;

    public const int MaxRecentComments = 3;

    public const int CommentMaxLength = 160;

    public const string LastStageNote = "Last stage on the path";

    public const string NoStepsNote = "No learner has a step of this stage yet";
    #endregion

    #region Public Members
    public static PathwayInsights Compute(PathwayInsightsInput input, IReadOnlyList<PathwayGoalOptions> goals, int minimumGroupSize, string? dataNote,
      string? goalFilter = null)
    {
      ArgumentNullException.ThrowIfNull(input, nameof(input));
      ArgumentNullException.ThrowIfNull(goals, nameof(goals));

      var minimum = Math.Max(minimumGroupSize, 1);
      var result = new PathwayInsights
      {
        IsSyntheticData = !string.IsNullOrWhiteSpace(dataNote),
        Note = string.IsNullOrWhiteSpace(dataNote) ? null : dataNote.Trim(),
        MinimumGroupSize = minimum,
        PrivacyNote = $"Counts and rates only; no youth is named. A rate from fewer than {minimum} learners is hidden to protect privacy.",
        DateGenerated = DateTimeOffset.UtcNow,
        GoalOptions = [.. goals.Select(o => new PathwayInsightsGoalOption { Key = o.Key, Label = o.Label })]
      };

      var activities = input.Activities.GroupBy(o => (o.UserId, o.OpportunityId)).ToDictionary(o => o.Key, o => o.ToList());
      var stageOf = ResolveStages(input);

      foreach (var goal in goals)
      {
        if (!string.IsNullOrEmpty(goalFilter) && !string.Equals(goal.Key, goalFilter, StringComparison.OrdinalIgnoreCase)) continue;

        var rows = input.Steps.Where(o => string.Equals(o.GoalKey, goal.Key, StringComparison.OrdinalIgnoreCase)).ToList();
        if (rows.Count == 0) continue;

        var steps = new List<Step>();
        foreach (var row in rows)
        {
          var stage = stageOf.TryGetValue((goal.Key.ToLowerInvariant(), row.OpportunityId), out var order) && order >= 1 && order <= goal.Stages.Count ? order : (int?)null;
          if (stage == null) { result.UnplacedSteps++; continue; }

          var step = Progress(row, stage.Value, activities.GetValueOrDefault((row.UserId, row.OpportunityId)), input.To);
          if (step != null) steps.Add(step);
        }

        if (steps.Count == 0) continue;
        result.Goals.Add(BuildGoal(goal, steps, input, minimum));
      }

      // a goal no longer configured: its steps cannot be put in a stage
      if (string.IsNullOrEmpty(goalFilter))
        result.UnplacedSteps += input.Steps.Count(o => !goals.Any(g => string.Equals(g.Key, o.GoalKey, StringComparison.OrdinalIgnoreCase)));

      result.HasData = result.Goals.Count > 0;
      if (!result.HasData) result.EmptyNote = StepDropOff.CollectingNote;

      result.CoursesLosingPeople = [.. result.Goals.SelectMany(o => o.Stages).SelectMany(o => o.Courses)
        .Where(o => o.CompletionRate.Value.HasValue)
        .OrderByDescending(o => o.IsLessEngaging)
        .ThenBy(o => o.CompletionRate.Value!.Value - (o.StageMedianCompletionRate ?? o.CompletionRate.Value!.Value))
        .ThenBy(o => o.CompletionRate.Value)
        .ThenByDescending(o => o.Started)
        .ThenBy(o => o.Title, StringComparer.OrdinalIgnoreCase)
        .Take(MaxCoursesLosingPeople)];

      return result;
    }

    /// <summary>
    /// numerator / base, rounded to two places; null with the reason when the base is under the minimum group size.
    /// </summary>
    public static PathwayInsightsRate Rate(int numerator, int denominator, int minimumGroupSize)
    {
      var minimum = Math.Max(minimumGroupSize, 1);
      if (denominator < minimum)
        return new PathwayInsightsRate { Value = null, Base = denominator, HiddenReason = FewerThan(minimum) };

      return new PathwayInsightsRate { Value = Math.Round((decimal)numerator / denominator, 2, MidpointRounding.AwayFromZero), Base = denominator };
    }

    public static string FewerThan(int minimumGroupSize) => string.Format(CultureInfo.InvariantCulture, PathwayInsightsRate.FewerThanNote, minimumGroupSize);

    public static decimal? Median(IReadOnlyCollection<decimal> values)
    {
      if (values.Count == 0) return null;
      var sorted = values.OrderBy(o => o).ToList();
      var middle = sorted.Count / 2;
      return sorted.Count % 2 == 1 ? sorted[middle] : Math.Round((sorted[middle - 1] + sorted[middle]) / 2, 2, MidpointRounding.AwayFromZero);
    }

    public static string Shorten(string comment)
    {
      var text = string.Join(' ', comment.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));
      return text.Length <= CommentMaxLength ? text : string.Concat(text.AsSpan(0, CommentMaxLength - 1).TrimEnd(), "…");
    }
    #endregion

    #region Private Members
    private sealed record Step(Guid UserId, Guid OpportunityId, int Stage, bool Viewed, bool Started, bool Completed, bool Swapped);

    /// <summary>
    /// A step's stage is the one its events say most often; a step only ever shown takes the stage its course matches.
    /// </summary>
    private static Dictionary<(string GoalKey, Guid OpportunityId), int> ResolveStages(PathwayInsightsInput input)
    {
      var result = input.CatalogueStages.ToDictionary(o => (o.Key.GoalKey.ToLowerInvariant(), o.Key.OpportunityId), o => o.Value);

      foreach (var group in input.Steps.Where(o => o.StageOrder.HasValue).GroupBy(o => (GoalKey: o.GoalKey.ToLowerInvariant(), o.OpportunityId)))
        result[group.Key] = group.GroupBy(o => o.StageOrder!.Value).OrderByDescending(o => o.Count()).ThenBy(o => o.Key).First().Key;

      return result;
    }

    /// <summary>
    /// Null when the youth completed the course before it reached their path.
    /// </summary>
    private static Step? Progress(PathwayInsightsStepRow row, int stage, List<PathwayInsightsActivityRow>? activities, DateTimeOffset? to)
    {
      activities ??= [];
      if (activities.Any(o => o.Kind == PathwayInsightsActivityKind.Completed && o.Date < row.FirstEvent)) return null;

      bool Did(PathwayInsightsActivityKind kind) => activities.Any(o => o.Kind == kind && o.Date >= row.FirstEvent && (!to.HasValue || o.Date <= to.Value));

      var completed = row.Completed || Did(PathwayInsightsActivityKind.Completed);
      var started = completed || row.Started || Did(PathwayInsightsActivityKind.Started);
      var viewed = started || Did(PathwayInsightsActivityKind.Viewed);

      return new Step(row.UserId, row.OpportunityId, stage, viewed, started, completed, row.Swapped);
    }

    private static PathwayInsightsGoal BuildGoal(PathwayGoalOptions goal, List<Step> steps, PathwayInsightsInput input, int minimum)
    {
      var learners = steps.Select(o => o.UserId).ToHashSet();
      var reached = Enumerable.Range(1, goal.Stages.Count)
        .ToDictionary(o => o, o => steps.Where(s => s.Stage == o && s.Started).Select(s => s.UserId).ToHashSet());

      var result = new PathwayInsightsGoal { Key = goal.Key, Label = goal.Label, Learners = learners.Count };

      for (var order = 1; order <= goal.Stages.Count; order++)
      {
        var inStage = steps.Where(o => o.Stage == order).ToList();
        var previous = order == 1 ? learners : reached[order - 1];

        var stage = new PathwayInsightsStage
        {
          Order = order,
          Name = goal.Stages[order - 1].Name,
          Learners = inStage.Select(o => o.UserId).Distinct().Count(),
          Reached = reached[order].Count,
          Completed = inStage.Where(o => o.Completed).Select(o => o.UserId).Distinct().Count(),
          LostFromPrevious = inStage.Count == 0
            ? new PathwayInsightsRate { Value = null, Base = previous.Count, HiddenReason = NoStepsNote }
            : Rate(previous.Count(o => !reached[order].Contains(o)), previous.Count, minimum)
        };

        var nextReached = order < goal.Stages.Count ? reached[order + 1] : null;
        stage.Courses = [.. inStage.GroupBy(o => o.OpportunityId).Select(o => BuildCourse(goal, stage, o.Key, [.. o], nextReached, input, minimum))];

        stage.MedianCompletionRate = StageMedian(stage.Courses);
        foreach (var course in stage.Courses)
        {
          course.StageMedianCompletionRate = stage.MedianCompletionRate;
          var rate = course.CompletionRate.Value;
          var peers = stage.Courses.Count(o => o.CompletionRate.Value.HasValue);
          course.IsLessEngaging = rate.HasValue && stage.MedianCompletionRate.HasValue && peers >= MinimumPeers && rate.Value < stage.MedianCompletionRate.Value - PeerGap;
          course.EngagementFlag = course.IsLessEngaging ? PathwayInsightsCourse.LessEngagingNote : null;
        }

        stage.Courses = [.. stage.Courses.OrderByDescending(o => o.OnPath).ThenBy(o => o.Title, StringComparer.OrdinalIgnoreCase)];
        result.Stages.Add(stage);
      }

      var biggest = result.Stages.Where(o => o.LostFromPrevious.Value.HasValue && o.LostFromPrevious.Value > 0)
        .OrderByDescending(o => o.LostFromPrevious.Value).ThenBy(o => o.Order).FirstOrDefault();
      if (biggest != null)
      {
        biggest.IsBiggestDrop = true;
        result.BiggestDropStageOrder = biggest.Order;
        var percent = Math.Round(biggest.LostFromPrevious.Value!.Value * 100, MidpointRounding.AwayFromZero).ToString("0", CultureInfo.InvariantCulture);
        var from = biggest.Order == 1 ? "had the path" : $"started stage {biggest.Order - 1}";
        result.BiggestDropNote = $"Biggest drop: {percent}% of learners who {from} never started stage {biggest.Order}, {biggest.Name}";
      }

      return result;
    }

    private static decimal? StageMedian(List<PathwayInsightsCourse> courses)
    {
      var rates = courses.Where(o => o.CompletionRate.Value.HasValue).Select(o => o.CompletionRate.Value!.Value).ToList();
      return rates.Count < 2 ? null : Median(rates);
    }

    private static PathwayInsightsCourse BuildCourse(PathwayGoalOptions goal, PathwayInsightsStage stage, Guid opportunityId, List<Step> steps,
      HashSet<Guid>? nextReached, PathwayInsightsInput input, int minimum)
    {
      var onPath = steps.Select(o => o.UserId).Distinct().Count();
      var started = steps.Where(o => o.Started).Select(o => o.UserId).Distinct().ToList();
      var completed = steps.Where(o => o.Completed).Select(o => o.UserId).Distinct().ToList();

      return new PathwayInsightsCourse
      {
        OpportunityId = opportunityId,
        Title = input.Titles.GetValueOrDefault(opportunityId) ?? "Course no longer listed",
        GoalKey = goal.Key,
        GoalLabel = goal.Label,
        StageOrder = stage.Order,
        StageName = stage.Name,
        OnPath = onPath,
        Viewed = steps.Where(o => o.Viewed).Select(o => o.UserId).Distinct().Count(),
        Started = started.Count,
        Completed = completed.Count,
        SwappedOut = steps.Where(o => o.Swapped).Select(o => o.UserId).Distinct().Count(),
        StartRate = Rate(started.Count, onPath, minimum),
        CompletionRate = Rate(completed.Count, started.Count, minimum),
        DropOffToNextStage = nextReached == null
          ? new PathwayInsightsRate { Value = null, Base = completed.Count, HiddenReason = LastStageNote }
          : Rate(completed.Count(o => !nextReached.Contains(o)), completed.Count, minimum),
        Quality = Quality(input.Grades.GetValueOrDefault(opportunityId)),
        Feedback = Feedback([.. input.Feedback.Where(o => o.OpportunityId == opportunityId)], minimum)
      };
    }

    private static PathwayInsightsQuality Quality(PathwayInsightsGradeRow? grade) => grade == null
      ? new PathwayInsightsQuality()
      : new PathwayInsightsQuality { Status = grade.Status.ToString(), Grade = grade.Grade.ToString(), GradeLabel = grade.GradeLabel };

    private static PathwayInsightsFeedback Feedback(List<PathwayInsightsFeedbackRow> rows, int minimum)
    {
      var taken = rows.Where(o => o.Answer == CourseFeedbackAnswer.Taken).ToList();
      var notTaken = rows.Count(o => o.Answer == CourseFeedbackAnswer.NotTaken);
      var ratings = taken.Where(o => o.Rating.HasValue).Select(o => o.Rating!.Value).ToList();
      var recommend = taken.Where(o => o.WouldRecommend.HasValue).ToList();

      return new PathwayInsightsFeedback
      {
        Responses = taken.Count,
        Ratings = ratings.Count,
        AverageRating = ratings.Count == 0 ? null : Math.Round((decimal)ratings.Sum() / ratings.Count, 1, MidpointRounding.AwayFromZero),
        WouldRecommend = Rate(recommend.Count(o => o.WouldRecommend == true), recommend.Count, minimum),
        TookIt = Rate(taken.Count, taken.Count + notTaken, minimum),
        RecentComments = [.. taken.Where(o => !string.IsNullOrWhiteSpace(o.Comment)).OrderByDescending(o => o.DateModified)
          .Take(MaxRecentComments).Select(o => Shorten(o.Comment!))]
      };
    }
    #endregion
  }
}
