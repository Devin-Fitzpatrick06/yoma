using FluentValidation;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Abstractions;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Mvc.ModelBinding;
using Microsoft.AspNetCore.Mvc.Routing;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Moq;
using System.Reflection;
using Xunit;
using Yoma.Core.Api.Attributes;
using Yoma.Core.Api.Controllers;
using Yoma.Core.Domain;
using Yoma.Core.Domain.Core;
using Yoma.Core.Domain.Core.Interfaces;
using Yoma.Core.Domain.CourseQuality.Models;
using Yoma.Core.Domain.Entity.Models;
using Yoma.Core.Domain.MyOpportunity.Interfaces;
using Yoma.Core.Domain.MyOpportunity.Models.Lookups;
using Yoma.Core.Domain.Pathway.Interfaces;
using Yoma.Core.Domain.Pathway.Models;
using Yoma.Core.Domain.Pathway.Services;
using MyOpportunityModel = Yoma.Core.Domain.MyOpportunity.Models.MyOpportunity;
using OpportunityModel = Yoma.Core.Domain.Opportunity.Models.Opportunity;

namespace Yoma.Core.Test.Pathway
{
  /// <summary>
  /// Admin "Path insights": the funnel per goal, stage and course, the privacy floor, the biggest drop between stages, the "less
  /// engaging than its peers" flag, the courses losing people, the synthetic label, the service's filters and the endpoint's switch
  /// and role.
  /// </summary>
  public class PathwayInsightsTests
  {
    #region Helpers
    private static readonly DateTimeOffset Start = new(2026, 11, 1, 9, 0, 0, TimeSpan.Zero);

    private static readonly List<PathwayGoalOptions> Goals =
    [
      new()
      {
        Key = "marketing", Label = "Digital marketer", Blurb = "b", JobsPattern = "market",
        Stages =
        [
          new() { Name = "Get confident online", Why = "w", Pattern = "digital literacy" },
          new() { Name = "Learn how marketing works", Why = "w", Pattern = "^marketing$" },
          new() { Name = "Master the digital channels", Why = "w", Pattern = "social media" }
        ]
      },
      new() { Key = "data", Label = "Data analyst", Blurb = "b", JobsPattern = "data", Stages = [new() { Name = "Spreadsheets first", Why = "w", Pattern = "excel" }] }
    ];

    private static readonly List<Guid> Users = [.. Enumerable.Range(0, 60).Select(_ => Guid.NewGuid())];

    /// <summary>
    /// Learners [0, onPath) have the course on their path; the first <paramref name="started"/> of them started it and the first
    /// <paramref name="completed"/> completed it.
    /// </summary>
    private static IEnumerable<PathwayInsightsStepRow> Course(Guid opportunityId, int stage, int onPath, int started, int completed, string goal = "marketing",
      int skip = 0, bool stageOnEvents = true) =>
      Enumerable.Range(skip, onPath).Select(i => new PathwayInsightsStepRow(Users[i], opportunityId, goal,
        stageOnEvents ? stage : null, Start.AddDays(stage), i - skip < started, i - skip < completed, false));

    private static PathwayInsights Compute(PathwayInsightsInput input, string? note = null, string? goal = null) =>
      PathwayInsightsEngine.Compute(input, Goals, 20, note, goal);

    private static PathwayInsightsCourse Find(PathwayInsights insights, Guid opportunityId) =>
      insights.Goals.SelectMany(o => o.Stages).SelectMany(o => o.Courses).Single(o => o.OpportunityId == opportunityId);
    #endregion

    #region Aggregation
    [Fact]
    public void Compute_CountsTheFunnelPerCourseAndStage()
    {
      var first = Guid.NewGuid();
      var second = Guid.NewGuid();
      var input = new PathwayInsightsInput
      {
        Steps = [.. Course(first, 1, 40, 30, 24), .. Course(second, 2, 40, 21, 10)],
        Titles = new() { [first] = "Digital Literacy", [second] = "Marketing 101" }
      };

      var insights = Compute(input);

      var goal = Assert.Single(insights.Goals);
      Assert.True(insights.HasData);
      Assert.Equal(40, goal.Learners);
      Assert.Equal([1, 2, 3], goal.Stages.Select(o => o.Order));

      var course = Find(insights, first);
      Assert.Equal("Digital Literacy", course.Title);
      Assert.Equal((40, 30, 30, 24), (course.OnPath, course.Viewed, course.Started, course.Completed));
      Assert.Equal(0.75m, course.StartRate.Value);
      Assert.Equal(0.8m, course.CompletionRate.Value);
      // 24 completed the first course; learners 0..20 started stage 2, so 3 of the 24 never did
      Assert.Equal(0.13m, course.DropOffToNextStage.Value);
      Assert.Equal(24, course.DropOffToNextStage.Base);

      var stage1 = goal.Stages[0];
      Assert.Equal((40, 30, 24), (stage1.Learners, stage1.Reached, stage1.Completed));
      Assert.Equal(0.25m, stage1.LostFromPrevious.Value);
      Assert.Equal(0.3m, goal.Stages[1].LostFromPrevious.Value);
      Assert.Equal(0, goal.Stages[2].Reached);
      Assert.Null(goal.Stages[2].LostFromPrevious.Value);
    }

    [Fact]
    public void Compute_ProgressCountsOnlyFromWhenTheStepReachedThePath()
    {
      var course = Guid.NewGuid();
      var steps = Course(course, 1, 25, 0, 0).ToList();
      var activities = new List<PathwayInsightsActivityRow>
      {
        // completed before it was on the path: left out of the step
        new(Users[0], course, PathwayInsightsActivityKind.Completed, Start.AddDays(-5)),
        // opened the listing after: viewed; left for it after: started
        new(Users[1], course, PathwayInsightsActivityKind.Viewed, Start.AddDays(2)),
        new(Users[2], course, PathwayInsightsActivityKind.Started, Start.AddDays(2)),
        // verified complete after: completed (and so started and viewed)
        new(Users[3], course, PathwayInsightsActivityKind.Completed, Start.AddDays(3)),
        // a view before the path is not counted
        new(Users[4], course, PathwayInsightsActivityKind.Viewed, Start.AddDays(-1)),
        // after the period's end: not counted
        new(Users[5], course, PathwayInsightsActivityKind.Started, Start.AddDays(30))
      };

      var result = Find(Compute(new PathwayInsightsInput { Steps = steps, Activities = activities, To = Start.AddDays(10) }), course);

      Assert.Equal((24, 3, 2, 1), (result.OnPath, result.Viewed, result.Started, result.Completed));
    }

    [Fact]
    public void Compute_ShownOnlySteps_TakeTheStageTheirCourseMatches_OtherwiseUnplaced()
    {
      var matched = Guid.NewGuid();
      var unknown = Guid.NewGuid();
      var input = new PathwayInsightsInput
      {
        Steps = [.. Course(matched, 2, 20, 0, 0, stageOnEvents: false), .. Course(unknown, 1, 5, 0, 0, stageOnEvents: false),
          .. Course(Guid.NewGuid(), 1, 3, 0, 0, goal: "retired-goal")],
        CatalogueStages = new() { [("marketing", matched)] = 2 }
      };

      var insights = Compute(input);

      Assert.Equal(2, Find(insights, matched).StageOrder);
      Assert.Equal(8, insights.UnplacedSteps);
    }

    [Fact]
    public void Compute_SummarisesGradeAndFeedback()
    {
      var course = Guid.NewGuid();
      var feedback = Enumerable.Range(0, 22).Select(i => new PathwayInsightsFeedbackRow(course, CourseFeedbackAnswer.Taken, i < 20 ? 4 : null, i < 15,
        i < 4 ? $"Comment {i} " + new string('x', i == 3 ? 300 : 3) : null, Start.AddDays(i))).ToList();
      feedback.AddRange(Enumerable.Range(0, 3).Select(_ => new PathwayInsightsFeedbackRow(course, CourseFeedbackAnswer.NotTaken, null, null, null, Start)));
      var input = new PathwayInsightsInput
      {
        Steps = [.. Course(course, 1, 20, 20, 10)],
        Grades = new() { [course] = new(course, CourseQualityStatus.Verified, CourseGrade.B, "Good") },
        Feedback = feedback
      };

      var result = Find(Compute(input), course);

      Assert.Equal(("Verified", "B", "Good"), (result.Quality.Status, result.Quality.Grade, result.Quality.GradeLabel));
      Assert.Equal((22, 20, 4.0m), (result.Feedback.Responses, result.Feedback.Ratings, result.Feedback.AverageRating));
      Assert.Equal(0.68m, result.Feedback.WouldRecommend.Value);
      Assert.Equal(0.88m, result.Feedback.TookIt.Value);
      Assert.Equal(3, result.Feedback.RecentComments.Count);
      Assert.StartsWith("Comment 3", result.Feedback.RecentComments[0]);
      Assert.Equal(PathwayInsightsEngine.CommentMaxLength, result.Feedback.RecentComments[0].Length);
      Assert.EndsWith("…", result.Feedback.RecentComments[0]);
    }

    [Fact]
    public void Compute_NoEvents_IsCollecting()
    {
      var insights = Compute(new PathwayInsightsInput());

      Assert.False(insights.HasData);
      Assert.Equal(StepDropOff.CollectingNote, insights.EmptyNote);
      Assert.Empty(insights.Goals);
      Assert.Equal(["marketing", "data"], insights.GoalOptions.Select(o => o.Key));
    }

    [Fact]
    public void Compute_GoalFilter_KeepsOnlyThatGoal()
    {
      var input = new PathwayInsightsInput { Steps = [.. Course(Guid.NewGuid(), 1, 20, 20, 10), .. Course(Guid.NewGuid(), 1, 20, 20, 10, goal: "data")] };

      var insights = Compute(input, goal: "data");

      Assert.Equal("data", Assert.Single(insights.Goals).Key);
    }
    #endregion

    #region Privacy floor
    [Fact]
    public void Rate_BelowTheMinimumGroupSize_IsHiddenWithAReason()
    {
      var hidden = PathwayInsightsEngine.Rate(5, 19, 20);
      var shown = PathwayInsightsEngine.Rate(5, 20, 20);

      Assert.Null(hidden.Value);
      Assert.Equal("Fewer than 20 learners", hidden.HiddenReason);
      Assert.Equal(19, hidden.Base);
      Assert.Equal(0.25m, shown.Value);
      Assert.Null(shown.HiddenReason);
    }

    [Fact]
    public void Compute_SmallCourse_HidesEveryRate()
    {
      var course = Guid.NewGuid();

      var result = Find(Compute(new PathwayInsightsInput { Steps = [.. Course(course, 1, 19, 15, 10)] }), course);

      Assert.Equal(19, result.OnPath);
      Assert.All(new[] { result.StartRate, result.CompletionRate, result.DropOffToNextStage, result.Feedback.WouldRecommend, result.Feedback.TookIt },
        o => Assert.Null(o.Value));
      Assert.Equal("Fewer than 20 learners", result.CompletionRate.HiddenReason);
      Assert.False(result.IsLessEngaging);
    }

    [Fact]
    public void Contract_NeverCarriesAYouth()
    {
      var types = typeof(PathwayInsights).Assembly.GetTypes().Where(o => o.Namespace == typeof(PathwayInsights).Namespace && o.Name.StartsWith("PathwayInsights"));

      Assert.All(types.SelectMany(o => o.GetProperties()), o => Assert.DoesNotContain("User", o.Name, StringComparison.Ordinal));
    }
    #endregion

    #region Biggest drop and peers
    [Fact]
    public void Compute_FlagsTheBiggestDropBetweenStages()
    {
      // stage 1: 40 of 44 start (9% lost); stage 2: 36 of 40 (10%); stage 3: 18 of 36 (50%)
      var input = new PathwayInsightsInput
      {
        Steps = [.. Course(Guid.NewGuid(), 1, 44, 40, 38), .. Course(Guid.NewGuid(), 2, 44, 36, 30), .. Course(Guid.NewGuid(), 3, 44, 18, 9)]
      };

      var goal = Assert.Single(Compute(input).Goals);

      Assert.Equal(3, goal.BiggestDropStageOrder);
      Assert.Equal([false, false, true], goal.Stages.Select(o => o.IsBiggestDrop));
      Assert.Equal(0.5m, goal.Stages[2].LostFromPrevious.Value);
      Assert.Equal("Biggest drop: 50% of learners who started stage 2 never started stage 3, Master the digital channels", goal.BiggestDropNote);
    }

    [Fact]
    public void Compute_NoLossThatCanBeShown_FlagsNoDrop()
    {
      var goal = Assert.Single(Compute(new PathwayInsightsInput { Steps = [.. Course(Guid.NewGuid(), 1, 10, 5, 2)] }).Goals);

      Assert.Null(goal.BiggestDropStageOrder);
      Assert.Null(goal.BiggestDropNote);
      Assert.All(goal.Stages, o => Assert.False(o.IsBiggestDrop));
    }

    [Fact]
    public void Compute_FlagsACourseWellBelowItsStageMedian()
    {
      var good = Guid.NewGuid();
      var fine = Guid.NewGuid();
      var weak = Guid.NewGuid();
      var borderline = Guid.NewGuid();
      // completion 0.8, 0.7, 0.4 and 0.56: median 0.63; flagged below 0.48
      var input = new PathwayInsightsInput
      {
        Steps = [.. Course(good, 1, 30, 30, 24), .. Course(fine, 1, 30, 30, 21), .. Course(weak, 1, 30, 30, 12), .. Course(borderline, 1, 25, 25, 14)],
        Titles = new() { [weak] = "Weak" }
      };

      var insights = Compute(input);
      var stage = insights.Goals[0].Stages[0];

      Assert.Equal(0.63m, stage.MedianCompletionRate);
      Assert.True(Find(insights, weak).IsLessEngaging);
      Assert.Equal("Less engaging than its peers", Find(insights, weak).EngagementFlag);
      Assert.Equal(0.63m, Find(insights, weak).StageMedianCompletionRate);
      Assert.False(Find(insights, borderline).IsLessEngaging);
      Assert.Null(Find(insights, good).EngagementFlag);

      // the worst first, at most five
      Assert.Equal(weak, insights.CoursesLosingPeople[0].OpportunityId);
      Assert.Equal(4, insights.CoursesLosingPeople.Count);
    }

    [Fact]
    public void Compute_PeerFlag_NeedsEnoughPeersAndLearners()
    {
      var weak = Guid.NewGuid();
      var small = Guid.NewGuid();
      // two courses with a rate is too few peers; the third has too few starters to count
      var input = new PathwayInsightsInput
      {
        Steps = [.. Course(Guid.NewGuid(), 1, 30, 30, 27), .. Course(weak, 1, 30, 30, 6), .. Course(small, 1, 30, 10, 0)]
      };

      var insights = Compute(input);

      Assert.False(Find(insights, weak).IsLessEngaging);
      Assert.False(Find(insights, small).IsLessEngaging);
      Assert.Null(Find(insights, small).CompletionRate.Value);
      Assert.DoesNotContain(insights.CoursesLosingPeople, o => o.OpportunityId == small);
    }

    [Fact]
    public void CoursesLosingPeople_AtMostFive()
    {
      var steps = Enumerable.Range(0, 8).SelectMany(i => Course(Guid.NewGuid(), 1 + (i % 3), 30, 30, 10 + i)).ToList();

      var insights = Compute(new PathwayInsightsInput { Steps = steps });

      Assert.Equal(PathwayInsightsEngine.MaxCoursesLosingPeople, insights.CoursesLosingPeople.Count);
    }

    [Fact]
    public void Median_OddAndEven()
    {
      Assert.Null(PathwayInsightsEngine.Median([]));
      Assert.Equal(0.5m, PathwayInsightsEngine.Median([0.9m, 0.5m, 0.1m]));
      Assert.Equal(0.55m, PathwayInsightsEngine.Median([0.4m, 0.5m, 0.6m, 0.9m]));
    }
    #endregion

    #region Synthetic label
    [Fact]
    public void Compute_DemoDataNote_MarksTheDataSynthetic()
    {
      var synthetic = Compute(new PathwayInsightsInput(), "Demo data: synthetic learners.");
      var real = Compute(new PathwayInsightsInput());

      Assert.True(synthetic.IsSyntheticData);
      Assert.Equal("Demo data: synthetic learners.", synthetic.Note);
      Assert.False(real.IsSyntheticData);
      Assert.Null(real.Note);
    }
    #endregion

    #region Service
    private sealed class ServiceHarness
    {
      public static readonly Guid ViewedId = Guid.NewGuid();
      public static readonly Guid NavigatedId = Guid.NewGuid();
      public static readonly Guid VerificationId = Guid.NewGuid();
      public static readonly Guid CompletedId = Guid.NewGuid();

      public PathwayStepServiceTests.MemoryRepository<PathwayStepEventRecord> Events { get; } = new(_ => { });
      public List<MyOpportunityModel> MyOpportunities { get; } = [];
      public List<User> Users { get; } = [];
      public List<OpportunityModel> Opportunities { get; } = [];
      public string? DemoDataNote { get; set; }

      public PathwayInsightsService Service()
      {
        var myOpportunities = new Mock<IRepositoryBatchedWithNavigationAndCustomFieldFilter<MyOpportunityModel>>();
        myOpportunities.Setup(o => o.Query()).Returns(() => MyOpportunities.AsQueryable());
        var users = new Mock<IRepositoryValueContainsWithNavigation<User>>();
        users.Setup(o => o.Query()).Returns(() => Users.AsQueryable());
        var opportunities = new Mock<IRepositoryBatchedValueContainsWithNavigationAndCustomFieldFilter<OpportunityModel>>();
        opportunities.Setup(o => o.Query()).Returns(() => Opportunities.AsQueryable());
        var grades = new Mock<IRepositoryBatched<CourseQualityGradeRecord>>();
        grades.Setup(o => o.Query()).Returns(() => new List<CourseQualityGradeRecord>().AsQueryable());
        var feedback = new PathwayStepServiceTests.MemoryRepository<CourseQualityLearnerFeedbackRecord>(_ => { });

        var actions = new Mock<IMyOpportunityActionService>();
        actions.Setup(o => o.GetByName("Viewed")).Returns(new MyOpportunityAction { Id = ViewedId, Name = "Viewed" });
        actions.Setup(o => o.GetByName("NavigatedExternalLink")).Returns(new MyOpportunityAction { Id = NavigatedId, Name = "NavigatedExternalLink" });
        actions.Setup(o => o.GetByName("Verification")).Returns(new MyOpportunityAction { Id = VerificationId, Name = "Verification" });
        var statuses = new Mock<IMyOpportunityVerificationStatusService>();
        statuses.Setup(o => o.GetByName(It.IsAny<string>())).Returns(new MyOpportunityVerificationStatus { Id = CompletedId, Name = "Completed" });

        var catalogue = new Mock<IPathwayCatalogueService>();
        catalogue.Setup(o => o.Get()).Returns(new PathwayCatalogue());

        return new PathwayInsightsService(Options.Create(new PathwayOptions { Goals = Goals, DemoDataNote = DemoDataNote }),
          new MemoryCache(new MemoryCacheOptions()), catalogue.Object, Events, myOpportunities.Object, actions.Object, statuses.Object,
          users.Object, opportunities.Object, grades.Object, feedback);
      }

      public void Add(Guid user, Guid opportunity, PathwayStepEventType type, DateTimeOffset date, int? stage = 1, string goal = "marketing") =>
        Events.Items.Add(new PathwayStepEventRecord { Id = Guid.NewGuid(), UserId = user, OpportunityId = opportunity, GoalKey = goal, StageOrder = stage, Event = type, DateCreated = date });
    }

    private static (ServiceHarness Harness, Guid Course) Seeded()
    {
      var harness = new ServiceHarness();
      var course = Guid.NewGuid();
      harness.Opportunities.Add(new OpportunityModel { Id = course, Title = "Digital Literacy" });
      var za = Guid.NewGuid();
      for (var i = 0; i < 30; i++)
      {
        harness.Users.Add(new User { Id = Users[i], CountryId = i < 25 ? za : null });
        harness.Add(Users[i], course, PathwayStepEventType.Shown, Start, stage: null);
        if (i < 24) harness.Add(Users[i], course, PathwayStepEventType.Started, Start.AddDays(1));
      }

      // left Yoma for it after it was on the path: started, from Yoma's own records
      for (var i = 24; i < 27; i++)
        harness.MyOpportunities.Add(new MyOpportunityModel
        {
          UserId = Users[i],
          OpportunityId = course,
          ActionId = ServiceHarness.NavigatedId,
          DateCreated = Start.AddDays(2),
          DateModified = Start.AddDays(2)
        });

      // completed through verification
      for (var i = 0; i < 12; i++)
        harness.MyOpportunities.Add(new MyOpportunityModel
        {
          UserId = Users[i],
          OpportunityId = course,
          ActionId = ServiceHarness.VerificationId,
          VerificationStatusId = ServiceHarness.CompletedId,
          DateCreated = Start.AddDays(3),
          DateModified = Start.AddDays(4),
          DateCompleted = Start.AddDays(4)
        });

      harness.Users.Add(new User { Id = Guid.NewGuid(), CountryId = za });
      return (harness, course);
    }

    [Fact]
    public void Service_AggregatesEventsAndYomaActivity()
    {
      var (harness, course) = Seeded();
      harness.DemoDataNote = "Demo data: synthetic learners.";

      var insights = harness.Service().Get(new PathwayInsightsFilter());

      var result = Find(insights, course);
      Assert.Equal("Digital Literacy", result.Title);
      Assert.Equal(1, result.StageOrder);
      Assert.Equal((30, 27, 27, 12), (result.OnPath, result.Viewed, result.Started, result.Completed));
      Assert.Equal(0.44m, result.CompletionRate.Value);
      Assert.True(insights.IsSyntheticData);
    }

    [Fact]
    public void Service_FiltersByCountryAndPeriod()
    {
      var (harness, course) = Seeded();
      var za = harness.Users[0].CountryId;

      var byCountry = harness.Service().Get(new PathwayInsightsFilter { CountryId = za });
      var beforeAny = harness.Service().Get(new PathwayInsightsFilter { To = Start.AddDays(-1) });

      Assert.Equal(25, Find(byCountry, course).OnPath);
      Assert.False(beforeAny.HasData);
    }

    [Fact]
    public void Service_UnknownGoalOrBackwardsPeriod_IsAValidationError()
    {
      var service = new ServiceHarness().Service();

      Assert.Throws<ValidationException>(() => service.Get(new PathwayInsightsFilter { Goal = "astronaut" }));
      Assert.Throws<ValidationException>(() => service.Get(new PathwayInsightsFilter { From = Start, To = Start.AddDays(-1) }));
      Assert.False(service.Get(new PathwayInsightsFilter { Goal = "MARKETING" }).HasData);
    }
    #endregion

    #region Database
    /// <summary>
    /// Read only, against a real database (COURSE_QUALITY_TEST_DB, like the Course Quality database tests): every query translates
    /// to SQL, with every filter.
    /// </summary>
    [Fact]
    public void Database_LoadsInsightsWithEveryFilter()
    {
      var connectionString = System.Environment.GetEnvironmentVariable("COURSE_QUALITY_TEST_DB");
      Assert.SkipWhen(string.IsNullOrEmpty(connectionString), "COURSE_QUALITY_TEST_DB is not set");

      using var context = new Infrastructure.Database.Context.ApplicationDbContext(
        new Microsoft.EntityFrameworkCore.DbContextOptionsBuilder<Infrastructure.Database.Context.ApplicationDbContext>()
          .UseNpgsql(connectionString, o => o.UseNetTopologySuite()).Options);

      var actions = new Mock<IMyOpportunityActionService>();
      actions.Setup(o => o.GetByName(It.IsAny<string>())).Returns((string name) =>
        new MyOpportunityAction { Id = context.Set<Infrastructure.Database.MyOpportunity.Entities.Lookups.MyOpportunityAction>().Single(o => o.Name == name).Id, Name = name });
      var statuses = new Mock<IMyOpportunityVerificationStatusService>();
      statuses.Setup(o => o.GetByName(It.IsAny<string>())).Returns((string name) =>
        new MyOpportunityVerificationStatus { Id = context.Set<Infrastructure.Database.MyOpportunity.Entities.Lookups.MyOpportunityVerificationStatus>().Single(o => o.Name == name).Id, Name = name });
      var catalogue = new Mock<IPathwayCatalogueService>();
      catalogue.Setup(o => o.Get()).Returns(new PathwayCatalogue());

      var service = new PathwayInsightsService(Options.Create(new PathwayOptions()), new MemoryCache(new MemoryCacheOptions()), catalogue.Object,
        new Infrastructure.Database.Pathway.Repositories.PathwayStepEventRepository(context),
        new Infrastructure.Database.MyOpportunity.Repositories.MyOpportunityRepository(context), actions.Object, statuses.Object,
        new Infrastructure.Database.Entity.Repositories.UserRepository(context),
        new Infrastructure.Database.Opportunity.Repositories.OpportunityRepository(context),
        new Infrastructure.Database.CourseQuality.Repositories.CourseQualityGradeRepository(context),
        new Infrastructure.Database.CourseQuality.Repositories.CourseQualityLearnerFeedbackRepository(context));

      var all = service.Get(new PathwayInsightsFilter());
      var filtered = service.Get(new PathwayInsightsFilter
      {
        Goal = "marketing",
        CountryId = context.Set<Infrastructure.Database.Lookups.Entities.Country>().Select(o => o.Id).First(),
        From = DateTimeOffset.UtcNow.AddYears(-1),
        To = DateTimeOffset.UtcNow
      });

      Assert.Equal(context.Set<Infrastructure.Database.Pathway.Entities.PathwayStepEvent>().Any(o => o.GoalKey != null), all.HasData);
      Assert.All(all.Goals.SelectMany(o => o.Stages).SelectMany(o => o.Courses), o => Assert.NotEqual("Course no longer listed", o.Title));
      Assert.All(filtered.Goals, o => Assert.Equal("marketing", o.Key));
    }
    #endregion

    #region Endpoint
    [Fact]
    public void Endpoint_IsAdminOnly_AtPathwayInsights()
    {
      var method = typeof(PathwayInsightsController).GetMethod(nameof(PathwayInsightsController.GetInsights))!;
      var http = method.GetCustomAttributes<HttpMethodAttribute>().Single();

      Assert.Contains("GET", http.HttpMethods);
      Assert.Equal("insights", http.Template);
      Assert.Equal(Constants.Role_Admin, method.GetCustomAttribute<AuthorizeAttribute>()!.Roles);
      Assert.Null(method.GetCustomAttribute<AllowAnonymousAttribute>());
      Assert.Null(typeof(PathwayInsightsController).GetCustomAttribute<AllowAnonymousAttribute>());
      Assert.Equal("api/v3/pathway", typeof(PathwayInsightsController).GetCustomAttribute<RouteAttribute>()!.Template);
    }

    [Theory]
    [InlineData(false, 404)]
    [InlineData(true, null)]
    public void Endpoint_SwitchOff_Answers404(bool enabled, int? status)
    {
      Assert.NotNull(typeof(PathwayInsightsController).GetCustomAttribute<PathwayEnabledAttribute>());

      var services = new ServiceCollection();
      services.Configure<PathwayOptions>(o => o.Enabled = enabled);
      var http = new DefaultHttpContext { RequestServices = services.BuildServiceProvider() };
      var context = new ResourceExecutingContext(new ActionContext(http, new RouteData(), new ActionDescriptor()), [], new List<IValueProviderFactory>());

      new PathwayEnabledAttribute().OnResourceExecuting(context);

      Assert.Equal(status, (context.Result as StatusCodeResult)?.StatusCode);
    }

    [Fact]
    public void Endpoint_ReturnsTheServiceResult()
    {
      var service = new Mock<IPathwayInsightsService>();
      var expected = new PathwayInsights { PrivacyNote = "p" };
      service.Setup(o => o.Get(It.IsAny<PathwayInsightsFilter>())).Returns(expected);
      var controller = new PathwayInsightsController(Microsoft.Extensions.Logging.Abstractions.NullLogger<PathwayInsightsController>.Instance, service.Object);

      var result = Assert.IsType<ObjectResult>(controller.GetInsights(new PathwayInsightsFilter { Goal = "marketing" }));

      Assert.Equal(200, result.StatusCode);
      Assert.Same(expected, result.Value);
    }

    [Fact]
    public void Domain_RegistersTheInsightsService()
    {
      var services = new ServiceCollection();
      services.ConfigureServices_DomainServices();

      Assert.Contains(services, o => o.ServiceType == typeof(IPathwayInsightsService) && o.ImplementationType == typeof(PathwayInsightsService));
    }
    #endregion
  }
}
