import type { PathwayInsights } from "~/api/models/pathwayInsights";
import CourseInsightsTable from "./CourseInsightsTable";
import {
  COLLECTING_TEXT,
  privacyHiddenText,
  syntheticNoteText,
} from "./PathInsights.model";
import StageFunnel from "./StageFunnel";

// ─────────────────────────────────────────────────────────────────────────────
// The Path insights report from the API's figures: the synthetic-data banner, the courses losing
// people, then each goal's funnel and all its courses. Used by the admin page and, with fixtures,
// by /ziqi-admin-preview.
// ─────────────────────────────────────────────────────────────────────────────

const Panel: React.FC<{
  id: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}> = ({ id, title, description, children }) => (
  <section aria-labelledby={id} className="flex min-w-0 flex-col gap-3">
    <div className="flex flex-col gap-0.5">
      <h2 id={id} className="font-nunito text-xl font-black text-black">
        {title}
      </h2>
      {description && <p className="text-gray-dark text-sm">{description}</p>}
    </div>
    {children}
  </section>
);

export const SyntheticDataBanner: React.FC<{ note: string | null }> = ({
  note,
}) => (
  <div
    role="note"
    className="border-yellow bg-yellow-tint flex flex-col gap-0.5 rounded-lg border-2 px-4 py-3 text-sm text-black"
  >
    <p className="font-bold">Demo data</p>
    <p>{syntheticNoteText(note)}</p>
  </div>
);

export const EmptyState: React.FC<{ title: string; body: string }> = ({
  title,
  body,
}) => (
  <div className="flex flex-col gap-1 rounded-lg bg-white p-4 text-sm shadow-sm md:p-5">
    <p className="font-semibold text-black">{title}</p>
    <p className="text-gray-dark">{body}</p>
  </div>
);

const PathInsightsView: React.FC<{ insights: PathwayInsights }> = ({
  insights,
}) => {
  const min = insights.minimumGroupSize;

  return (
    <div className="flex min-w-0 flex-col gap-6">
      {insights.isSyntheticData && <SyntheticDataBanner note={insights.note} />}

      <p className="text-gray-dark text-sm">{insights.privacyNote}</p>

      {!insights.hasData ? (
        <EmptyState
          title={insights.emptyNote ?? COLLECTING_TEXT}
          body="No youth has a My Yoma path in this period yet. Figures appear here as youth see, start and finish the steps on their paths."
        />
      ) : (
        <>
          <Panel
            id="path-insights-losing"
            title="Courses losing people"
            description="Courses well below their stage's completion rate come first, then the lowest completion rates. Open a course for its funnel and what learners said."
          >
            {insights.coursesLosingPeople.length > 0 ? (
              <CourseInsightsTable
                courses={insights.coursesLosingPeople}
                minimumGroupSize={min}
                caption="Courses losing people"
                idPrefix="losing"
                showGoal={true}
              />
            ) : (
              <EmptyState
                title={privacyHiddenText(min)}
                body={`No course has ${min} learners who started it yet, so no completion rate can be shown.`}
              />
            )}
          </Panel>

          {insights.goals.map((goal) => (
            <Panel
              key={goal.key}
              id={`path-insights-goal-${goal.key}`}
              title={`Path: ${goal.label}`}
            >
              <StageFunnel goal={goal} minimumGroupSize={min} />
              <details className="group rounded-lg bg-white p-4 shadow-sm md:p-5">
                <summary className="cursor-pointer text-sm font-semibold text-black">
                  All courses on this path (
                  {goal.stages.reduce(
                    (sum, stage) => sum + stage.courses.length,
                    0,
                  )}
                  )
                </summary>
                <div className="pt-3">
                  <CourseInsightsTable
                    courses={goal.stages.flatMap((stage) => stage.courses)}
                    minimumGroupSize={min}
                    caption={`All courses on the ${goal.label} path`}
                    idPrefix={`goal-${goal.key}`}
                  />
                </div>
              </details>
            </Panel>
          ))}

          {insights.unplacedSteps > 0 && (
            <p className="text-gray-dark text-xs">
              {insights.unplacedSteps === 1
                ? "1 step is"
                : `${insights.unplacedSteps} steps are`}{" "}
              left out: their goal or stage no longer exists.
            </p>
          )}
        </>
      )}
    </div>
  );
};

export default PathInsightsView;
