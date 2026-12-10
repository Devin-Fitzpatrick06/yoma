using Yoma.Core.Domain.Pathway.Models;

namespace Yoma.Core.Domain.Pathway.Interfaces
{
  /// <summary>
  /// Admin "Path insights": per goal, stage and course, how many youth had a step on their path, opened, started and completed it, where
  /// they fall off between stages and which courses are less engaging than their peers, with Ziqi's grade and learner feedback.
  /// Aggregates only, behind the minimum group size.
  /// </summary>
  public interface IPathwayInsightsService
  {
    /// <summary>
    /// Throws ValidationException for an unknown goal or a period that ends before it starts.
    /// </summary>
    PathwayInsights Get(PathwayInsightsFilter filter);
  }
}
