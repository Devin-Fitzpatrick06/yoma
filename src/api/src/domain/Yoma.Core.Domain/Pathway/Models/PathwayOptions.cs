namespace Yoma.Core.Domain.Pathway.Models
{
  /// <summary>
  /// Goals, questions and engine numbers for "My Yoma" (section Pathway). Goals are configuration, not code, so the team can change
  /// them without a release. Lists are left empty here and filled from <see cref="PathwayDefaults"/> when configuration sets none,
  /// because configuration binding adds to a list rather than replacing it: a configured list replaces the default one whole.
  /// </summary>
  public class PathwayOptions
  {
    public const string Section = "Pathway";

    /// <summary>
    /// Production switch for every /pathway/* endpoint (My Yoma, badges, steps). Off by default: the endpoints answer 404 until it is
    /// turned on (the demo turns it on). Applied with the API's [PathwayEnabled] attribute.
    /// </summary>
    public bool Enabled { get; set; }

    public List<PathwayGoalOptions> Goals { get; set; } = [];

    public List<PathwayKnownSkillOptions> KnownSkills { get; set; } = [];

    public List<PathwayBackgroundOptions> Backgrounds { get; set; } = [];

    public List<PathwayHoursOptions> Hours { get; set; } = [];

    /// <summary>
    /// The "What level of role are you aiming for?" options, in question order, and how a job title is read as each level.
    /// </summary>
    public List<PathwayRoleLevelOptions> RoleLevels { get; set; } = [];

    /// <summary>
    /// The near-tie spread: youth with the same answers get different, equally good courses.
    /// </summary>
    public PathwayVarietyOptions Variety { get; set; } = new();

    /// <summary>
    /// ISO alpha-2 codes offered by the "where do you want to work" question, in order. "Anywhere" is always offered last.
    /// </summary>
    public List<string> Countries { get; set; } = [];

    /// <summary>
    /// No outcome figure is shown from fewer youth than this.
    /// </summary>
    public int MinimumGroupSize { get; set; } = 20;

    /// <summary>
    /// When set, added to every outcome note, for example "Demo data: these learners are synthetic." Set it wherever completion
    /// records are not real youth (the integrated demo), so no synthetic figure is read as real.
    /// </summary>
    public string? DemoDataNote { get; set; }

    public int MinCourses { get; set; } = 8;

    public int MaxCourses { get; set; } = 12;

    /// <summary>
    /// Courses in the first stage, before any top-up.
    /// </summary>
    public int FirstStageCourses { get; set; } = 2;

    /// <summary>
    /// Courses in every later stage, before any top-up.
    /// </summary>
    public int StageCourses { get; set; } = 3;

    /// <summary>
    /// A stage is topped up to at most this many courses while the path is under MinCourses.
    /// </summary>
    public int MaxStageCourses { get; set; } = 4;

    /// <summary>
    /// Study hours assumed for a course whose listing does not say.
    /// </summary>
    public decimal DefaultCourseHours { get; set; } = 8;

    public int MaxJobs { get; set; } = 6;

    /// <summary>
    /// A course is flagged when its continuation rate is below this share of the median of its stage siblings'.
    /// </summary>
    public decimal DropOffRatio { get; set; } = 0.5m;

    /// <summary>
    /// How long the catalogue and the outcome figures are kept in memory. Both are read across the whole platform.
    /// </summary>
    public int CacheInMinutes { get; set; } = 15;

    /// <summary>
    /// Added to a course's score by its Zeki grade, so a better graded course wins a close call.
    /// </summary>
    public Dictionary<string, decimal> GradeBonus { get; set; } = new(StringComparer.OrdinalIgnoreCase);

    /// <summary>
    /// Alternatives offered when a youth swaps a step.
    /// </summary>
    public int MaxAlternatives { get; set; } = 3;

    /// <summary>
    /// "Usually go on to" opportunities shown per step.
    /// </summary>
    public int MaxUsuallyNext { get; set; } = 2;
  }

  public class PathwayGoalOptions
  {
    public string Key { get; set; } = null!;

    public string Label { get; set; } = null!;

    public string Blurb { get; set; } = null!;

    /// <summary>
    /// Case-insensitive regular expression over Job opportunity titles.
    /// </summary>
    public string JobsPattern { get; set; } = null!;

    /// <summary>
    /// Yoma's own user goals (UserGoal names, for example "Start a business") that point to this career. The first one is written to
    /// the youth's Yoma preferences when they have no goal there yet.
    /// </summary>
    public List<string> UserGoals { get; set; } = [];

    /// <summary>
    /// Case-insensitive regular expression over Yoma's opportunity category names that point to this career. Null: none do.
    /// </summary>
    public string? CategoriesPattern { get; set; }

    /// <summary>
    /// The map's end in plain words, for example "Your first digital marketing job". Null: "Your first {label} job".
    /// </summary>
    public string? Destination { get; set; }

    public List<PathwayStageOptions> Stages { get; set; } = [];
  }

  public class PathwayStageOptions
  {
    public string Name { get; set; } = null!;

    public string Why { get; set; } = null!;

    /// <summary>
    /// Case-insensitive regular expression over a course's skill names and title.
    /// </summary>
    public string Pattern { get; set; } = null!;

    /// <summary>
    /// Preferred difficulties, best first, for example ["Beginner", "Any level"].
    /// </summary>
    public List<string> Difficulties { get; set; } = [];

    /// <summary>
    /// The kinds of step this stage holds. Empty means Learning. A stage of practice steps (ImpactAction, Task) with no matching
    /// listing falls back to courses and says so in its why.
    /// </summary>
    public List<PathwayStepType> Types { get; set; } = [];

    /// <summary>
    /// Steps in this stage before any top-up, instead of FirstStageCourses or StageCourses. Null: those apply.
    /// </summary>
    public int? Steps { get; set; }
  }

  public class PathwayKnownSkillOptions
  {
    public string Key { get; set; } = null!;

    public string Label { get; set; } = null!;

    /// <summary>
    /// Case-insensitive regular expression over a course's skill names: a course built on what the youth already knows scores lower.
    /// </summary>
    public string Pattern { get; set; } = null!;

    /// <summary>
    /// Representative skill names. A stage whose pattern matches one of them is one the youth already knows, and is shortened.
    /// </summary>
    public List<string> Probes { get; set; } = [];
  }

  public class PathwayBackgroundOptions
  {
    public PathwayBackground Background { get; set; }

    public string Label { get; set; } = null!;

    public string Description { get; set; } = null!;

    /// <summary>
    /// Stages before this one are treated as known and shortened.
    /// </summary>
    public int StartStage { get; set; }

    /// <summary>
    /// 0 new, 1 some study, 2 degree. At 2, Beginner courses past the first stage score lower.
    /// </summary>
    public int Level { get; set; }
  }

  public class PathwayRoleLevelOptions
  {
    public PathwayRoleLevel Level { get; set; }

    public string Label { get; set; } = null!;

    public string Description { get; set; } = null!;

    /// <summary>
    /// Case-insensitive regular expression over Job opportunity titles: a title it matches reads as this level.
    /// </summary>
    public string Pattern { get; set; } = null!;

    /// <summary>
    /// The jobs at this level in plain words, used in notes and reasons, for example "internships" or "entry-level roles".
    /// </summary>
    public string JobsLabel { get; set; } = null!;

    /// <summary>
    /// Lower is checked first: a title reads as the first level, in this order, whose pattern matches. The defaults check internship,
    /// then manager, experienced and entry-level, so "Graduate Intern" is an internship and "Assistant Manager" a manager role.
    /// </summary>
    public int MatchOrder { get; set; }

    /// <summary>
    /// Beginner courses past the first stage score lower, as for a degree background: someone aiming at an experienced or manager role
    /// is not sent back to beginner material in every stage. The push is the same one point either way; it does not add up.
    /// </summary>
    public bool PushDownBeginner { get; set; }
  }

  public class PathwayVarietyOptions
  {
    /// <summary>
    /// False breaks every tie by opportunity id, so youth with the same answers get the same path (the behaviour before the spread).
    /// </summary>
    public bool Enabled { get; set; } = true;

    /// <summary>
    /// Candidates scoring within this many points of the best remaining one are equally good, and one of them is chosen by a stable
    /// per-youth hash. Never one in a worse grade band than the best.
    /// </summary>
    public decimal ScoreBand { get; set; } = 1.0m;
  }

  public class PathwayHoursOptions
  {
    public int HoursPerWeek { get; set; }

    public string Label { get; set; } = null!;

    public string Description { get; set; } = null!;

    /// <summary>
    /// Courses up to this many study hours suit this pace; up to twice it is a stretch; longer scores lower.
    /// </summary>
    public decimal MaxCourseHours { get; set; }
  }
}
