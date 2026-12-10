import type { Country } from "~/api/models/lookups";
import type { PathwayInsightsGoalOption } from "~/api/models/pathwayInsights";
import { BTN_SECONDARY } from "~/components/Common/buttonStyles";
import { periodError, type PathInsightsQuery } from "./PathInsights.model";

// ─────────────────────────────────────────────────────────────────────────────
// Goal, country and period for Path insights. Every change applies at once; the page keeps the
// filters in the querystring.
// ─────────────────────────────────────────────────────────────────────────────

const PathInsightsFilters: React.FC<{
  value: PathInsightsQuery;
  goals: PathwayInsightsGoalOption[];
  countries: Country[];
  onChange: (value: PathInsightsQuery) => void;
}> = ({ value, goals, countries, onChange }) => {
  const error = periodError(value);
  const isFiltered = !!(
    value.goal ||
    value.countryId ||
    value.from ||
    value.to
  );

  return (
    <form
      aria-label="Filter path insights"
      className="flex flex-col gap-3 rounded-lg bg-white p-4 shadow-sm md:flex-row md:flex-wrap md:items-end"
      onSubmit={(e) => e.preventDefault()}
    >
      <label className="flex min-w-0 flex-col gap-1 text-sm md:w-56">
        <span className="font-semibold">Goal</span>
        <select
          className="select select-sm w-full"
          value={value.goal ?? ""}
          onChange={(e) => onChange({ ...value, goal: e.target.value || null })}
        >
          <option value="">All goals</option>
          {goals.map((goal) => (
            <option key={goal.key} value={goal.key}>
              {goal.label}
            </option>
          ))}
        </select>
      </label>

      <label className="flex min-w-0 flex-col gap-1 text-sm md:w-56">
        <span className="font-semibold">Country</span>
        <select
          className="select select-sm w-full"
          value={value.countryId ?? ""}
          onChange={(e) =>
            onChange({ ...value, countryId: e.target.value || null })
          }
        >
          <option value="">All countries</option>
          {countries.map((country) => (
            <option key={country.id} value={country.id}>
              {country.name}
            </option>
          ))}
        </select>
      </label>

      <label className="flex min-w-0 flex-col gap-1 text-sm md:w-44">
        <span className="font-semibold">From</span>
        <input
          type="date"
          className="input input-sm w-full"
          value={value.from ?? ""}
          max={value.to ?? undefined}
          aria-describedby={error ? "path-insights-period-error" : undefined}
          onChange={(e) => onChange({ ...value, from: e.target.value || null })}
        />
      </label>

      <label className="flex min-w-0 flex-col gap-1 text-sm md:w-44">
        <span className="font-semibold">To</span>
        <input
          type="date"
          className="input input-sm w-full"
          value={value.to ?? ""}
          min={value.from ?? undefined}
          aria-describedby={error ? "path-insights-period-error" : undefined}
          onChange={(e) => onChange({ ...value, to: e.target.value || null })}
        />
      </label>

      {isFiltered && (
        <button
          type="button"
          className={`${BTN_SECONDARY} md:mb-0.5`}
          onClick={() =>
            onChange({ goal: null, countryId: null, from: null, to: null })
          }
        >
          Clear filters
        </button>
      )}

      {error && (
        <p
          id="path-insights-period-error"
          role="alert"
          className="text-error w-full text-sm font-semibold"
        >
          {error}
        </p>
      )}
    </form>
  );
};

export default PathInsightsFilters;
