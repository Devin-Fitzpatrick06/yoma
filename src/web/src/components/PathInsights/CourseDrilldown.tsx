import type { PathwayInsightsCourse } from "~/api/models/pathwayInsights";
import {
  courseFunnel,
  feedbackText,
  gradeText,
  rateText,
} from "./PathInsights.model";

// ─────────────────────────────────────────────────────────────────────────────
// A course's drill-down, inside an expanded row: its own funnel (on the path, opened, started,
// completed), the rates behind them, and what learners said. Comments are shown to admins only.
// ─────────────────────────────────────────────────────────────────────────────

const Fact: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex min-w-0 flex-col">
    <dt className="text-gray-dark text-xs">{label}</dt>
    <dd className="text-sm font-semibold break-words text-black">{value}</dd>
  </div>
);

const CourseDrilldown: React.FC<{
  course: PathwayInsightsCourse;
  minimumGroupSize: number;
}> = ({ course, minimumGroupSize }) => {
  const steps = courseFunnel(course);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-2">
        <p className="text-sm font-semibold text-black">
          This course on learners&apos; paths
        </p>
        <ol className="flex flex-col gap-2">
          {steps.map((step) => (
            <li key={step.key} className="flex flex-col gap-1">
              <div className="flex justify-between gap-3 text-sm">
                <span>{step.label}</span>
                <span className="text-gray-dark">
                  {step.count === 1 ? "1 learner" : `${step.count} learners`}
                </span>
              </div>
              <div
                className="bg-gray-light h-2 w-full overflow-hidden rounded-full"
                aria-hidden="true"
              >
                <div
                  className="bg-blue h-full rounded-full"
                  style={{ width: `${step.widthPercent}%` }}
                />
              </div>
            </li>
          ))}
        </ol>
        <dl className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
          <Fact
            label="Started, of those with it on their path"
            value={rateText(course.startRate, minimumGroupSize)}
          />
          <Fact
            label="Completed, of those who started"
            value={rateText(course.completionRate, minimumGroupSize)}
          />
          <Fact
            label="Completed it, never started the next stage"
            value={rateText(course.dropOffToNextStage, minimumGroupSize)}
          />
          <Fact
            label="Swapped it for an alternative"
            value={
              course.swappedOut === 1
                ? "1 learner"
                : `${course.swappedOut} learners`
            }
          />
        </dl>
      </div>

      <div className="flex min-w-0 flex-col gap-2">
        <p className="text-sm font-semibold text-black">
          Ziqi and learner feedback
        </p>
        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Fact label="Ziqi grade" value={gradeText(course.quality)} />
          <Fact label="Feedback" value={feedbackText(course.feedback)} />
          <Fact
            label="Would recommend it"
            value={rateText(course.feedback.wouldRecommend, minimumGroupSize)}
          />
          <Fact
            label="Said they took it, of those asked"
            value={rateText(course.feedback.tookIt, minimumGroupSize)}
          />
        </dl>
        {course.feedback.recentComments.length > 0 ? (
          <div className="flex flex-col gap-1">
            <p className="text-gray-dark text-xs">
              Recent comments (admins only)
            </p>
            <ul className="flex flex-col gap-1">
              {course.feedback.recentComments.map((comment, index) => (
                <li
                  key={`${course.opportunityId}-comment-${index}`}
                  className="bg-gray-light rounded-md px-3 py-2 text-sm break-words"
                >
                  &ldquo;{comment}&rdquo;
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-gray-dark text-xs">No comments yet.</p>
        )}
      </div>
    </div>
  );
};

export default CourseDrilldown;
