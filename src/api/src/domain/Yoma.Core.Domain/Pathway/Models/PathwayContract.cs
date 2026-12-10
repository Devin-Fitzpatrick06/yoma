namespace Yoma.Core.Domain.Pathway.Models
{
  // Iteration 3 and 4 contract: "My Yoma" pathways. Mirrors src/web/src/api/models/pathway.ts field for field (camelCase JSON, enums
  // as PascalCase strings). The web file is the source of truth; change both only through the lead.
  // PartnerBadge and PartnerBadgeLevel belong to the badges work (Pathway/Badges) and are not declared here.

  public enum PathwayBackground
  {
    InSchool,
    FinishedSchool,
    SomeStudy,
    Degree
  }

  /// <summary>
  /// The level of role the youth is aiming for (final sprint). Null on a profile saved before the question existed: no level filter.
  /// </summary>
  public enum PathwayRoleLevel
  {
    Internship,
    EntryLevel,
    Associate,
    Manager
  }

  public enum PathwayStepStatus
  {
    Completed,
    InProgress,
    NotStarted
  }

  public static class PathwayQuestionId
  {
    public const string Goal = "goal";
    public const string Background = "background";
    public const string RoleLevel = "roleLevel";
    public const string KnownSkills = "knownSkills";
    public const string HoursPerWeek = "hoursPerWeek";
    public const string Country = "country";
  }

  /// <summary>
  /// A step's kind. Learning is a course; ImpactAction and Task are practice. Jobs appear only in MyYoma.Jobs. Task is the older name
  /// of the Impact Action opportunity type, kept for databases and partner feeds that still use it.
  /// </summary>
  public enum PathwayStepType
  {
    Learning,
    ImpactAction,
    Task
  }

  /// <summary>
  /// "Young people who completed this usually go on to ...": share and count, hidden below the minimum group size.
  /// </summary>
  public class PathwayNextStep
  {
    public Guid OpportunityId { get; set; }

    public string Title { get; set; } = null!;

    /// <summary>
    /// 0 to 1 of the step's completers.
    /// </summary>
    public decimal Share { get; set; }

    public int Count { get; set; }
  }

  public class PathwayOption
  {
    public string Key { get; set; } = null!;

    public string Label { get; set; } = null!;

    public string? Description { get; set; }
  }

  public class PathwayQuestion
  {
    /// <summary>
    /// One of <see cref="PathwayQuestionId"/>.
    /// </summary>
    public string Id { get; set; } = null!;

    public string Title { get; set; } = null!;

    public string Hint { get; set; } = null!;

    public bool MultiSelect { get; set; }

    public List<PathwayOption> Options { get; set; } = [];
  }

  public class PathwayQuestions
  {
    public List<PathwayQuestion> Questions { get; set; } = [];

    /// <summary>
    /// Keys of the questions answered from Yoma's own preferences and profile (one of <see cref="PathwayQuestionId"/>), left out of
    /// <see cref="Questions"/>. Empty when signed out or once the youth has a path (they are editing their answers then).
    /// </summary>
    public List<string> AnsweredFromPreferences { get; set; } = [];
  }

  public class PathwayProfileRequest
  {
    /// <summary>
    /// Question ids the youth answered on purpose in this save, for example answers imported from a linked PathFinder plan. On a first
    /// save, Yoma's preferences normally settle some questions and replace what the request sends for them; these are kept as sent.
    /// </summary>
    public List<string>? ExplicitAnswers { get; set; }

    public string GoalKey { get; set; } = null!;

    public PathwayBackground Background { get; set; }

    public List<string> KnownSkillKeys { get; set; } = [];

    /// <summary>
    /// One of the configured hours options: 2, 5 or 10 by default.
    /// </summary>
    public int HoursPerWeek { get; set; }

    /// <summary>
    /// Null means anywhere.
    /// </summary>
    public Guid? CountryId { get; set; }

    /// <summary>
    /// The level of role the youth is aiming for; null when not answered (profiles saved before the question): jobs are not filtered by
    /// level then.
    /// </summary>
    public PathwayRoleLevel? RoleLevel { get; set; }
  }

  public class PathwayProfile : PathwayProfileRequest
  {
    public string GoalLabel { get; set; } = null!;

    public string? CountryName { get; set; }

    public DateTimeOffset DateCreated { get; set; }

    public DateTimeOffset DateModified { get; set; }
  }

  public class CourseOutcome
  {
    public Guid OpportunityId { get; set; }

    /// <summary>
    /// Youth who completed this course on Yoma.
    /// </summary>
    public int Completers { get; set; }

    /// <summary>
    /// Share of completers who went on to complete a later Learning opportunity in the same goal (0 to 1), null below the minimum group size.
    /// </summary>
    public decimal? ProgressionRate { get; set; }

    /// <summary>
    /// Share of completers with a completed Job opportunity after completing (0 to 1), null below the minimum group size.
    /// </summary>
    public decimal? EmploymentRate { get; set; }

    /// <summary>
    /// Share of youth who completed the previous step of a pathway and then started this course, null when not computed.
    /// </summary>
    public decimal? ContinuationRate { get; set; }

    public int MinimumGroupSize { get; set; }

    /// <summary>
    /// Plain-language explanation, for example "Not enough learners yet to show outcomes".
    /// </summary>
    public string Note { get; set; } = null!;
  }

  public class PathwayCourse
  {
    public Guid OpportunityId { get; set; }

    public string Title { get; set; } = null!;

    public string OrganizationName { get; set; } = null!;

    public string? OrganizationLogoURL { get; set; }

    public string? Difficulty { get; set; }

    public decimal? Hours { get; set; }

    public string? URL { get; set; }

    /// <summary>
    /// The skills this course contributes to the stage.
    /// </summary>
    public List<string> SkillsAdded { get; set; } = [];

    /// <summary>
    /// One sentence: why this course is at this point of the path.
    /// </summary>
    public string Reason { get; set; } = null!;

    /// <summary>
    /// Zeki grade A to D when graded.
    /// </summary>
    public string? Grade { get; set; }

    /// <summary>
    /// The grade band's learner-facing label, for example "Top pick" for A; null when not graded.
    /// </summary>
    public string? GradeLabel { get; set; }

    /// <summary>
    /// For the signed-in youth.
    /// </summary>
    public PathwayStepStatus Status { get; set; }

    /// <summary>
    /// Completions on Yoma.
    /// </summary>
    public int CompletedCount { get; set; }

    public CourseOutcome? Outcome { get; set; }

    /// <summary>
    /// Continuation into this course is well below its siblings'. A signal for review, never a grade penalty.
    /// </summary>
    public bool DropOffFlag { get; set; }

    // iteration 4
    public PathwayStepType Type { get; set; }

    /// <summary>
    /// The provider's public partner badge; null when the provider is unknown.
    /// </summary>
    public Badges.Models.PartnerBadgeLevel? PartnerBadge { get; set; }

    /// <summary>
    /// Up to two opportunities the step's completers went on to next. Empty below the minimum group size.
    /// </summary>
    public List<PathwayNextStep> UsuallyNext { get; set; } = [];

    public StepDropOff DropOff { get; set; } = StepDropOff.Collecting();

    /// <summary>
    /// Pinned by the youth; kept when the path is rebuilt.
    /// </summary>
    public bool Locked { get; set; }

    // final sprint
    /// <summary>
    /// Chosen from courses scoring within Pathway:Variety:ScoreBand of the best, by a per-youth hash, instead of the one every youth with
    /// the same answers would get. Its reason says so.
    /// </summary>
    public bool VarietyPick { get; set; }
  }

  public class PathwayStage
  {
    public int Order { get; set; }

    public string Name { get; set; } = null!;

    public string Why { get; set; } = null!;

    public string? LeadsTo { get; set; }

    /// <summary>
    /// The youth said they already have this.
    /// </summary>
    public bool Shortened { get; set; }

    public List<PathwayCourse> Courses { get; set; } = [];
  }

  public class PathwayJob
  {
    public Guid OpportunityId { get; set; }

    public string Title { get; set; } = null!;

    public string OrganizationName { get; set; } = null!;

    public List<string> Countries { get; set; } = [];

    /// <summary>
    /// The level the job title reads as (Pathway:RoleLevels patterns); null when the title says nothing about level.
    /// </summary>
    public PathwayRoleLevel? RoleLevel { get; set; }
  }

  public class YoIdSummary
  {
    public string DisplayName { get; set; } = null!;

    public int CompletedOpportunities { get; set; }

    public List<string> Skills { get; set; } = [];

    public int Credentials { get; set; }

    public decimal? ZltoBalance { get; set; }
  }

  public class MyYoma
  {
    public PathwayProfile Profile { get; set; } = null!;

    public YoIdSummary YoId { get; set; } = null!;

    public string GoalLabel { get; set; } = null!;

    public string ThroughLine { get; set; } = null!;

    public int TotalCourses { get; set; }

    public decimal TotalHours { get; set; }

    public int EstimatedWeeks { get; set; }

    public int CompletedCourses { get; set; }

    public List<PathwayStage> Stages { get; set; } = [];

    public List<PathwayJob> Jobs { get; set; } = [];

    public List<Badges.Models.LearnerBadge> Badges { get; set; } = [];

    // iteration 4
    /// <summary>
    /// The map's start in plain words, for example "Finished school · Nigeria".
    /// </summary>
    public string StartLabel { get; set; } = null!;

    /// <summary>
    /// The map's end in plain words, for example "Your first digital marketing job".
    /// </summary>
    public string DestinationLabel { get; set; } = null!;

    // final sprint
    /// <summary>
    /// Set when no job at the youth's chosen level fits the goal and the jobs shown are other levels, for example "No internships match
    /// this goal right now, so these are entry-level roles and other roles."; null otherwise.
    /// </summary>
    public string? JobsNote { get; set; }

    /// <summary>
    /// One short sentence per stage, in stage order: what the stage is for and why it comes at that point.
    /// </summary>
    public List<string> OrderExplanation { get; set; } = [];
  }
}
