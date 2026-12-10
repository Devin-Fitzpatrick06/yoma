import type { PathwayInsightsGoal } from "~/api/models/pathwayInsights";
import { funnelBars } from "./PathInsights.model";

// ─────────────────────────────────────────────────────────────────────────────
// One goal's funnel: everyone who had the path, then how many started each stage, with the share
// lost on the way. The biggest drop is named in words and marked with a badge and a border, so it
// never relies on the bar colour.
// ─────────────────────────────────────────────────────────────────────────────

const StageFunnel: React.FC<{
  goal: PathwayInsightsGoal;
  minimumGroupSize: number;
  headingLevel?: "h2" | "h3";
}> = ({ goal, minimumGroupSize, headingLevel = "h3" }) => {
  const Heading = headingLevel;
  const headingId = `path-insights-funnel-${goal.key}`;
  const bars = funnelBars(goal, minimumGroupSize);

  return (
    <section
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col gap-3 rounded-lg bg-white p-4 shadow-sm md:p-5"
    >
      <div className="flex flex-col gap-0.5">
        <Heading
          id={headingId}
          className="font-nunito text-lg font-black text-black"
        >
          {goal.label}
        </Heading>
        <p className="text-gray-dark text-sm">
          {goal.learners === 1
            ? "1 learner had this path."
            : `${goal.learners} learners had this path.`}{" "}
          Each bar is how many started at least one step of the stage.
        </p>
      </div>

      {goal.biggestDropNote && (
        <p className="border-orange bg-orange-light/40 rounded-md border-l-4 px-3 py-2 text-sm font-semibold text-black">
          {goal.biggestDropNote}
        </p>
      )}

      <ol className="flex flex-col gap-3" aria-label={`${goal.label} funnel`}>
        {bars.map((bar) => (
          <li
            key={bar.key}
            className={`flex flex-col gap-1 ${
              bar.isBiggestDrop ? "border-orange rounded-md border-2 p-2" : ""
            }`}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-sm">
              <span className="flex min-w-0 flex-wrap items-center gap-2 font-semibold text-black">
                <span className="break-words">{bar.label}</span>
                {bar.isBiggestDrop && (
                  <span className="bg-orange rounded-full px-2 py-0.5 text-xs font-bold text-black">
                    Biggest drop
                  </span>
                )}
              </span>
              <span className="text-gray-dark shrink-0">
                {bar.count === 1 ? "1 learner" : `${bar.count} learners`}
              </span>
            </div>
            <div
              className="bg-gray-light h-3 w-full overflow-hidden rounded-full"
              aria-hidden="true"
            >
              <div
                className={`h-full rounded-full ${
                  bar.isBiggestDrop ? "bg-orange" : "bg-blue"
                }`}
                style={{ width: `${bar.widthPercent}%` }}
              />
            </div>
            {bar.lostText && (
              <p className="text-gray-dark text-xs">{bar.lostText}</p>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
};

export default StageFunnel;
