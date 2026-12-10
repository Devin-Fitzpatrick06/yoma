using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.EntityFrameworkCore.Migrations.Operations;
using Microsoft.Extensions.Configuration;
using System.Reflection;
using System.Text.RegularExpressions;
using Xunit;
using Yoma.Core.Domain.Lookups.Models;
using Yoma.Core.Domain.Pathway.Helpers;
using Yoma.Core.Domain.Pathway.Models;
using Yoma.Core.Domain.Pathway.Services;
using Yoma.Core.Infrastructure.Database.Context;
using Yoma.Core.Infrastructure.Database.Migrations;
using static Yoma.Core.Test.Pathway.PathwayTestData;

namespace Yoma.Core.Test.Pathway
{
  /// <summary>
  /// Final sprint: the role level question and job filter, the near-tie spread, the order explanation, the migration and the contract.
  /// </summary>
  public partial class PathwayFinalSprintTests
  {
    #region Helpers
    private static readonly Guid UserA = Guid.Parse("6f1c2a52-0000-4000-8000-00000000000a");

    private static PathwayEngineResult Build(List<PathwayCatalogueCourse> courses, PathwayEngineRequest request, List<PathwayCatalogueJob>? jobs = null,
      PathwayOptions? options = null) =>
      PathwayEngine.Build(new PathwayCatalogue { Courses = courses, Jobs = jobs ?? [] }, request, options ?? Options);

    private static PathwayEngineRequest Seeded(Guid? seed, PathwayRoleLevel? level = null, PathwayBackground background = PathwayBackground.FinishedSchool)
    {
      var request = Request(background: background);
      request.Seed = seed;
      request.RoleLevel = level.HasValue ? Options.RoleLevels.Single(o => o.Level == level.Value) : null;
      return request;
    }

    private static PathwayOptions With(Action<PathwayOptions> change)
    {
      var options = PathwayDefaults.Configured(new PathwayOptions());
      change(options);
      return options;
    }

    private static List<Guid> Ids(PathwayEngineResult result) => [.. result.Stages.SelectMany(o => o.Courses).Select(o => o.OpportunityId)];

    private static List<Guid> Seeds(int count) => [.. Enumerable.Range(1, count).Select(o => new Guid($"00000000-0000-4000-8000-{o:D12}"))];

    /// <summary>
    /// The marketing catalogue with its first stage replaced by eight equally good courses: same skill, same numbers, different titles.
    /// </summary>
    private static List<PathwayCatalogueCourse> TiedCatalogue(string? grade = null)
    {
      string[] titles = ["Digital Literacy: Online Safety", "Digital Literacy: Typing Speed", "Digital Literacy: Email Etiquette", "Digital Literacy: Browser Skills",
        "Digital Literacy: Smartphone Productivity", "Digital Literacy: Cloud Storage", "Digital Literacy: Video Calls", "Digital Literacy: Search Smarter"];
      var first = Goal("marketing").Stages[0];
      return [.. MarketingCatalogue().Where(o => !PathwayMatching.InStage(first, o)),
        .. titles.Select(o => Course(o, ["Digital Literacy"], completed: 100, grade: grade))];
    }
    #endregion

    #region Variety
    [Fact]
    public void Variety_SameUser_GetsTheSamePathEveryTime()
    {
      var catalogue = TiedCatalogue();
      var first = Build(catalogue, Seeded(UserA));
      // a reload reads the catalogue again, in whatever order the database returns it
      var second = Build([.. catalogue.OrderByDescending(o => o.Title)], Seeded(UserA));

      Assert.Equal(Ids(first).Count, Ids(second).Count);
      Assert.Equal(first.Stages.SelectMany(o => o.Courses).Select(o => o.Title), second.Stages.SelectMany(o => o.Courses).Select(o => o.Title));
    }

    [Fact]
    public void Variety_UsersWithTheSameAnswers_GetDifferentEquallyGoodCourses()
    {
      var catalogue = TiedCatalogue();
      var firstStages = Seeds(12).Select(o => string.Join("|", Build(catalogue, Seeded(o)).Stages[0].Courses.Select(c => c.Title).Order())).ToHashSet();

      Assert.True(firstStages.Count > 1, "twelve youth with the same answers all got the same first stage");

      // and every pick is one of the tied courses: quality is kept
      var tied = catalogue.Where(o => o.Skills.SequenceEqual(["Digital Literacy"])).Select(o => o.Title).ToHashSet();
      Assert.All(Seeds(12), o => Assert.All(Build(catalogue, Seeded(o)).Stages[0].Courses, c => Assert.Contains(c.Title, tied)));
    }

    [Fact]
    public void Variety_Disabled_GivesEveryoneTheSamePath_AsWithoutASeed()
    {
      var catalogue = TiedCatalogue();
      var off = With(o => o.Variety.Enabled = false);
      var plain = Ids(Build(catalogue, Seeded(null)));

      Assert.All(Seeds(8), o => Assert.Equal(plain, Ids(Build(catalogue, Seeded(o), options: off))));
      Assert.All(Build(catalogue, Seeded(UserA), options: off).Stages.SelectMany(o => o.Courses), o => Assert.False(o.VarietyPick));
    }

    [Fact]
    public void Variety_NeverPicksOutsideTheBand()
    {
      // one clearly better course (far more completions) and eight tied, weaker ones
      var catalogue = TiedCatalogue();
      var top = Course("Digital Literacy Masterclass", ["Digital Literacy"], completed: 5000);
      catalogue.Add(top);

      var stage = Goal("marketing").Stages[0];
      var request = Seeded(UserA);
      var gap = PathwayEngine.ScoreCourse(top, stage, 0, request, Options)!.Value
        - PathwayEngine.ScoreCourse(catalogue.First(o => o.Title == "Digital Literacy: Online Safety"), stage, 0, request, Options)!.Value;
      Assert.True(gap > Options.Variety.ScoreBand, "the test needs the top course outside the band of the others");

      Assert.All(Seeds(20), o =>
      {
        var first = Build(catalogue, Seeded(o)).Stages[0].Courses;
        Assert.Contains(first, c => c.OpportunityId == top.OpportunityId && !c.VarietyPick);
      });
    }

    [Fact]
    public void Variety_NeverTradesATopGradeForAWorseOne()
    {
      // a wide band takes in everything, so only the grade guard keeps C and ungraded courses out when the best is an A
      var wide = With(o => o.Variety.ScoreBand = 100);
      var catalogue = TiedCatalogue("C");
      catalogue.Add(Course("Digital Literacy Top Pick", ["Digital Literacy"], completed: 100, grade: "A"));
      catalogue.Add(Course("Digital Literacy Strong Choice", ["Digital Literacy"], completed: 100, grade: "B"));
      catalogue.Add(Course("Digital Literacy Not Yet Graded", ["Digital Literacy"], completed: 100));

      Assert.All(Seeds(20), o =>
        Assert.All(Build(catalogue, Seeded(o), options: wide).Stages[0].Courses, c => Assert.Contains(c.Grade, new[] { "A", "B" })));
    }

    [Fact]
    public void Variety_LeavesLockedAndStartedStepsAlone()
    {
      var catalogue = TiedCatalogue();
      var started = catalogue.First(o => o.Title == "Digital Literacy: Typing Speed");
      var locked = catalogue.First(o => o.Title == "Principles of Marketing");

      Assert.All(Seeds(10), o =>
      {
        var request = Seeded(o);
        request.Statuses = new() { [started.OpportunityId] = PathwayStepStatus.InProgress };
        request.Locked = [locked.OpportunityId];

        var courses = Build(catalogue, request).Stages.SelectMany(s => s.Courses).ToList();
        Assert.False(courses.Single(c => c.OpportunityId == started.OpportunityId).VarietyPick);
        Assert.True(courses.Single(c => c.OpportunityId == locked.OpportunityId).Locked);
      });
    }

    [Fact]
    public void Variety_ASpreadPick_SaysSoInItsReason()
    {
      var spread = Seeds(12).SelectMany(o => Build(TiedCatalogue(), Seeded(o)).Stages.SelectMany(s => s.Courses)).Where(o => o.VarietyPick).ToList();

      Assert.NotEmpty(spread);
      Assert.All(spread, o => Assert.EndsWith(PathwayDefaults.VarietyNote, o.Reason));
    }
    #endregion

    #region Role level
    private static readonly (Guid, string) Nigeria = (Guid.NewGuid(), "Nigeria");

    private static List<PathwayCatalogueJob> MarketingJobs() =>
    [
      Job("Social Media Marketing Intern", Nigeria),
      Job("Junior Marketing Assistant", Nigeria),
      Job("Digital Marketing Officer", Nigeria),
      Job("Brand Marketing Manager", Nigeria),
      Job("Content Marketer", Nigeria)
    ];

    [Theory]
    [InlineData("Graduate Intern in Lagos", PathwayRoleLevel.Internship)]
    [InlineData("Internal Auditor in Lagos", null)]
    [InlineData("Business Development Trainee", PathwayRoleLevel.EntryLevel)]
    [InlineData("Cashier - Food Lover's Market", PathwayRoleLevel.EntryLevel)]
    [InlineData("Assistant Restaurant Manager", PathwayRoleLevel.Manager)]
    [InlineData("Finance Executive in Lagos", PathwayRoleLevel.Associate)]
    [InlineData("Team Leadership Coach", null)]
    [InlineData("Logistics Supervisor in Lagos", PathwayRoleLevel.Manager)]
    public void RoleLevelOf_ReadsLiveTitles(string title, PathwayRoleLevel? expected)
    {
      Assert.Equal(expected, PathwayEngine.RoleLevelOf(title, Options.RoleLevels));
    }

    [Fact]
    public void MatchJobs_KeepsTheChosenLevel_AndLabelsEveryJob()
    {
      var level = Options.RoleLevels.Single(o => o.Level == PathwayRoleLevel.Internship);
      var (jobs, note) = PathwayEngine.MatchJobs(MarketingJobs(), Goal("marketing"), Nigeria.Item1, 6, level, Options.RoleLevels);

      Assert.Equal(["Social Media Marketing Intern"], jobs.Select(o => o.Title));
      Assert.Equal(PathwayRoleLevel.Internship, jobs[0].RoleLevel);
      Assert.Null(note);

      var (all, none) = PathwayEngine.MatchJobs(MarketingJobs(), Goal("marketing"), Nigeria.Item1, 6, null, Options.RoleLevels);
      Assert.Equal(5, all.Count);
      Assert.Null(none);
      Assert.Null(all.Single(o => o.Title == "Content Marketer").RoleLevel);
      Assert.Equal(PathwayRoleLevel.Manager, all.Single(o => o.Title == "Brand Marketing Manager").RoleLevel);
    }

    [Fact]
    public void MatchJobs_NoneAtTheLevel_FallsBackToTheGoalsJobs_NearestFirst_WithANote()
    {
      var jobs = MarketingJobs().Where(o => !o.Title.Contains("Intern")).ToList();
      var level = Options.RoleLevels.Single(o => o.Level == PathwayRoleLevel.Internship);

      var (result, note) = PathwayEngine.MatchJobs(jobs, Goal("marketing"), Nigeria.Item1, 6, level, Options.RoleLevels);

      Assert.Equal(4, result.Count);
      Assert.Equal(["Junior Marketing Assistant", "Digital Marketing Officer", "Brand Marketing Manager", "Content Marketer"], result.Select(o => o.Title));
      Assert.Equal("No internships match this goal right now, so these are entry-level roles and other roles.", note);
    }

    [Fact]
    public void Build_CarriesTheJobsNote_AndNamesTheLevelInTheLastReasons()
    {
      var entry = Build(MarketingCatalogue(), Seeded(UserA, PathwayRoleLevel.EntryLevel), MarketingJobs());

      Assert.Null(entry.JobsNote);
      Assert.Equal(["Junior Marketing Assistant"], entry.Jobs.Select(o => o.Title));
      Assert.Contains(entry.Stages[^1].Courses, o => o.Reason.Contains("ready for the entry-level roles below"));

      var fallback = Build(MarketingCatalogue(), Seeded(UserA, PathwayRoleLevel.Internship), [.. MarketingJobs().Where(o => !o.Title.Contains("Intern"))]);
      Assert.NotNull(fallback.JobsNote);
      Assert.DoesNotContain(fallback.Stages[^1].Courses, o => o.Reason.Contains("below"));

      var unset = Build(MarketingCatalogue(), Seeded(UserA), MarketingJobs());
      Assert.Null(unset.JobsNote);
      Assert.Equal(5, unset.Jobs.Count);
    }

    [Fact]
    public void Score_ManagerAndAssociate_PushBeginnerDownPastTheFirstStage_InternshipDoesNot()
    {
      var beginner = Course("Social Media Marketing", ["Social Media"], difficulty: "Beginner");
      var stage = Goal("marketing").Stages[2];

      decimal Score(PathwayRoleLevel? level, int stageIndex = 2) => PathwayEngine.ScoreCourse(beginner, stage, stageIndex, Seeded(null, level), Options)!.Value;

      Assert.Equal(Score(null) - 1.5m, Score(PathwayRoleLevel.Manager));
      Assert.Equal(Score(null) - 1.5m, Score(PathwayRoleLevel.Associate));
      Assert.Equal(Score(null), Score(PathwayRoleLevel.Internship));
      Assert.Equal(Score(null), Score(PathwayRoleLevel.EntryLevel));
      Assert.Equal(Score(null, 0), Score(PathwayRoleLevel.Manager, 0));

      // not on top of a degree's push
      var degree = Seeded(null, PathwayRoleLevel.Manager, PathwayBackground.Degree);
      Assert.Equal(PathwayEngine.ScoreCourse(beginner, stage, 2, Seeded(null, null, PathwayBackground.Degree), Options), PathwayEngine.ScoreCourse(beginner, stage, 2, degree, Options));
    }

    [Fact]
    public void Questions_AskTheRoleLevel_AndValidateIt_AsOptional()
    {
      var question = PathwayQuestionBuilder.Build(Options, []).Questions.Single(o => o.Id == PathwayQuestionId.RoleLevel);

      Assert.Equal("What level of role are you aiming for?", question.Title);
      Assert.Equal(["Internship or learnership", "Entry-level or trainee", "Experienced or associate", "Supervisor or manager"], question.Options.Select(o => o.Label));
      Assert.Equal("Learning on the job, often your first role", question.Options[0].Description);

      var request = new PathwayProfileRequest { GoalKey = "marketing", Background = PathwayBackground.SomeStudy, HoursPerWeek = 5 };
      Assert.Empty(PathwayQuestionBuilder.Validate(request, Options, _ => true));

      request.RoleLevel = PathwayRoleLevel.Manager;
      Assert.Empty(PathwayQuestionBuilder.Validate(request, Options, _ => true));

      request.RoleLevel = (PathwayRoleLevel)42;
      Assert.Contains("Choose the level of role you are aiming for", PathwayQuestionBuilder.Validate(request, Options, _ => true));
    }

    [Fact]
    public void Preferences_Fill_KeepsTheRoleLevel_SoEveryAnswerSavesInOneCall()
    {
      var request = new PathwayProfileRequest { GoalKey = "marketing", Background = PathwayBackground.SomeStudy, HoursPerWeek = 5, RoleLevel = PathwayRoleLevel.Associate };
      var answers = PathwayPreferences.Read(new PathwayPreferenceInput(null, 15, [], ["Excel"], Guid.NewGuid()), Options);

      Assert.Equal(PathwayRoleLevel.Associate, PathwayPreferences.Fill(request, answers, Options).RoleLevel);
    }
    #endregion

    #region Order explanation
    [Fact]
    public void OrderExplanation_OneShortSentencePerStage_InStageOrder()
    {
      var result = Build(MarketingCatalogue(), Seeded(UserA, PathwayRoleLevel.EntryLevel), MarketingJobs());

      Assert.Equal(result.Stages.Count, result.OrderExplanation.Count);
      for (var index = 0; index < result.Stages.Count; index++)
        Assert.Contains($"\"{result.Stages[index].Name}\"", result.OrderExplanation[index]);

      Assert.Equal("First, \"Get confident online\": beginner courses that fit your 5 hours a week.", result.OrderExplanation[0]);
      Assert.StartsWith("Then \"Learn how marketing works\": it builds on \"Get confident online\"", result.OrderExplanation[1]);
      Assert.StartsWith("Then practise, \"Practise on a real campaign\"", result.OrderExplanation[3]);
      Assert.Equal("Last, \"Measure and sell\": what employers check before they hire, then apply to the entry-level roles below.", result.OrderExplanation[^1]);
      Assert.All(result.OrderExplanation, o => Assert.InRange(o.Split(' ', StringSplitOptions.RemoveEmptyEntries).Length, 5, 25));
      Assert.All(result.Stages.SelectMany(o => o.Courses), o => Assert.InRange(o.Reason.Split(' ').Length, 5, 25 + PathwayDefaults.VarietyNote.Split(' ').Length));
    }

    [Fact]
    public void OrderExplanation_WithoutALevel_EndsAtTheDestination()
    {
      var result = Build(MarketingCatalogue(), Seeded(UserA));

      Assert.Equal("Last, \"Measure and sell\": what employers check before they hire, then your first digital marketing job.", result.OrderExplanation[^1]);
    }
    #endregion

    #region Migration, configuration and contract
    [Fact]
    public void Migration_AddsANullableRoleLevelColumn_AndTheSnapshotMatchesTheModel()
    {
      var migration = new ApplicationDb_Pathway_RoleLevel();
      var column = Assert.IsType<AddColumnOperation>(Assert.Single(migration.UpOperations));
      Assert.Equal(("Pathway", "Profile", "RoleLevel", "varchar(20)", true), (column.Schema, column.Table, column.Name, column.ColumnType, column.IsNullable));
      Assert.IsType<DropColumnOperation>(Assert.Single(migration.DownOperations));
      Assert.EndsWith("_ApplicationDb_Pathway_RoleLevel", typeof(ApplicationDb_Pathway_RoleLevel).GetCustomAttribute<MigrationAttribute>()!.Id);

      var options = new DbContextOptionsBuilder<ApplicationDbContext>().UseNpgsql("Host=localhost;Database=none", o => o.UseNetTopologySuite()).Options;
      using var context = new ApplicationDbContext(options);
      Assert.False(context.Database.HasPendingModelChanges(), "the model has changes no migration covers: add a migration");
    }

    private static string ApiAppSettings()
    {
      for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir != null; dir = dir.Parent)
      {
        var path = Path.Combine(dir.FullName, "src", "application", "Yoma.Core.Api", "appsettings.json");
        if (File.Exists(path)) return path;
      }

      throw new FileNotFoundException("API appsettings.json not found");
    }

    [Fact]
    public void AppSettings_CarriesTheRoleLevelsAndVariety_AsTheDefaults()
    {
      var configuration = new ConfigurationBuilder().AddJsonFile(ApiAppSettings()).Build();
      var bound = configuration.GetSection(PathwayOptions.Section).Get<PathwayOptions>()!;

      Assert.True(bound.Variety.Enabled);
      Assert.Equal(1.0m, bound.Variety.ScoreBand);

      var defaults = PathwayDefaults.RoleLevels();
      Assert.Equal(defaults.Count, bound.RoleLevels.Count);
      for (var index = 0; index < defaults.Count; index++)
      {
        var (expected, actual) = (defaults[index], bound.RoleLevels[index]);
        Assert.Equal((expected.Level, expected.Label, expected.Description, expected.Pattern, expected.JobsLabel, expected.MatchOrder, expected.PushDownBeginner),
          (actual.Level, actual.Label, actual.Description, actual.Pattern, actual.JobsLabel, actual.MatchOrder, actual.PushDownBeginner));
      }

      var configured = PathwayDefaults.Configured(new PathwayOptions { Variety = new PathwayVarietyOptions { Enabled = false, ScoreBand = -3 } });
      Assert.False(configured.Variety.Enabled);
      Assert.Equal(0, configured.Variety.ScoreBand);
    }

    private static string WebContract()
    {
      for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir != null; dir = dir.Parent)
      {
        var path = Path.Combine(dir.FullName, "src", "web", "src", "api", "models", "pathway.ts");
        if (File.Exists(path)) return File.ReadAllText(path);
      }

      throw new FileNotFoundException("src/web/src/api/models/pathway.ts not found");
    }

    [GeneratedRegex(@"export interface (\w+)(?: extends (\w+))? \{(.*?)\n\}", RegexOptions.Singleline)]
    private static partial Regex Interface();

    [GeneratedRegex(@"^  (\w+)\??:", RegexOptions.Multiline)]
    private static partial Regex Field();

    [Theory]
    [InlineData(typeof(PathwayProfileRequest), "PathwayProfileRequest")]
    [InlineData(typeof(PathwayProfile), "PathwayProfile")]
    [InlineData(typeof(PathwayCourse), "PathwayCourse")]
    [InlineData(typeof(PathwayJob), "PathwayJob")]
    [InlineData(typeof(MyYoma), "MyYoma")]
    public void Contract_TheWebFileHasEveryFieldTheApiSends(Type type, string name)
    {
      var interfaces = Interface().Matches(WebContract()).ToDictionary(o => o.Groups[1].Value, o => (Base: o.Groups[2].Value, Body: o.Groups[3].Value));

      HashSet<string> Fields(string interfaceName)
      {
        var (parent, body) = interfaces[interfaceName];
        var fields = Field().Matches(body).Select(o => o.Groups[1].Value).ToHashSet(StringComparer.Ordinal);
        if (parent.Length > 0) fields.UnionWith(Fields(parent));
        return fields;
      }

      // the API's JSON naming: Newtonsoft camel case, so "URL" is "url"
      var naming = new Newtonsoft.Json.Serialization.CamelCaseNamingStrategy();
      var api = type.GetProperties(BindingFlags.Public | BindingFlags.Instance).Select(o => naming.GetPropertyName(o.Name, false)).ToHashSet(StringComparer.Ordinal);
      Assert.Equal(api.Order(StringComparer.Ordinal), Fields(name).Order(StringComparer.Ordinal));
    }
    #endregion
  }
}
