# Handoff: Path insights (admin drop-off, course quality and feedback) — 2026-12-10

## Meta

- **Feature**: Path insights: where young people fall off their My Yoma paths, and which courses lose them (admin)
- **Epic**: [course-quality-judger](../README.md)
- **Date**: 2026-12-10
- **Session by**: full-stack engineer agent (Claude Code), for the lead
- **Agent used**: Claude Code
- **Branch**: `final/insights` (local, from `feature/course-quality-judger` at `29bd279`; not pushed)
- **Previous handoff**: `2026-11-28-j2.md`

## What Was Done

Commits (branch SHAs, verified with `git cat-file -e`; re-point at the squashed commit before the PR merges):

- `5c93f63` feat: admin path insights endpoint (GET /pathway/insights)
- `b69df67` chore: synthetic path insights step events for the demo learners
- `b3355af` test: path insights queries against Postgres when COURSE_QUALITY_TEST_DB is set
- `8ff23ea` chore: insights seed prefers word-start title matches, graded and rated courses
- `32d436c` feat: admin Path insights page with stage funnels and courses losing people
- the commit carrying this handoff and the `LIVE-RULES-MOCKED.md` rows

Kept out of the files the parallel Pathway (API) and My Yoma (web) work owns. Edits to existing files: one DI line in
`Domain/Startup.cs`, one link on `pages/admin/course-quality/index.tsx` (under Pathway health), one preview section on
`pages/ziqi-admin-preview.tsx`, one step and one printed URL in `scripts/course-quality-demo/start.sh`.

**API** (`GET /api/v3/pathway/insights`, Admin, `[PathwayEnabled]` so 404 when `Pathway:Enabled` is off; query `goal`,
`countryId`, `from`, `to`):

- `Pathway/Models/PathwayInsightsContract.cs`: `PathwayInsights` → `Goals[]` → `Stages[]` → `Courses[]`, plus
  `CoursesLosingPeople` (worst five), `GoalOptions` (filter), `IsSyntheticData` + `Note`, `MinimumGroupSize`, `PrivacyNote`,
  `HasData` + `EmptyNote` ("Collecting from the pilot"), `UnplacedSteps`. Every rate is a `PathwayInsightsRate`
  `{ value, base, hiddenReason }`; under `Pathway:MinimumGroupSize` (20) it is `null` with "Fewer than 20 learners".
  No property carries a youth (a test checks the contract).
- Per course: on the path / viewed / started / completed / swapped out, start rate (started ÷ on path), completion rate
  (completed ÷ started), drop-off to the next stage (completed it, never started a step of the next stage), stage median,
  `IsLessEngaging` / "Less engaging than its peers" (rate < median − 0.15, at least 3 courses with a rate in the stage),
  Ziqi grade (`CourseQuality.Grade`: status, grade, label) and feedback (`LearnerFeedback`: taken count, ratings, average,
  would-recommend and took-it rates behind the floor, up to 3 newest comments shortened to 160 characters; course-wide,
  not filtered).
- Per stage: learners, reached (started any step), completed, `LostFromPrevious` (share of the previous bar, stage 1
  against everyone with the path, who never started this stage), median, `IsBiggestDrop`; per goal `BiggestDropNote` in words.
- `Pathway/Services/PathwayInsightsEngine.cs` (pure) and `PathwayInsightsService.cs` (loads: step events grouped per youth and
  step in SQL, then MyOpportunity Viewed/NavigatedExternalLink/Verification for those youth and steps, titles, grades,
  feedback; cached per filter for min(CacheInMinutes, 5) minutes). Controller `PathwayInsightsController.cs` (new file,
  same route prefix as the other pathway controllers).
- Rules: youth activity counts only from when the step first reached their path; a youth who completed the course before
  that is left out of the step. The stage of a step comes from its Started/Completed/Swapped events (Shown carries none),
  else the first stage of the goal its catalogue course matches. Synthetic label: `Pathway:DemoDataNote`, the same setting
  the outcome notes use (set in `demo.env`), so no new configuration.
- Tests: `src/test/Yoma.Core.Test/Pathway/PathwayInsightsTests.cs`, 25 (aggregation, progress window, stage resolution,
  feedback summary, privacy floor, biggest drop, peer flag and its minimums, worst five, synthetic label, service filters and
  validation, admin-only route, switch off → 404, DI registration, plus one Postgres test skipped unless
  `COURSE_QUALITY_TEST_DB` is set; it passed against the sandbox database).

**Demo data** (`scripts/course-quality-demo/seed/generate-insights-sql.mjs`, run by `start.sh` on every start after the
journey step, when `Pathway.StepEvent` exists): deletes the demo learners' step events and writes new ones for
marketing (all 50 demo learners), data (01–36) and web (01–24), with deterministic ids. Courses per stage are picked in SQL
from the stage patterns (a copy of `PathwayDefaults` for these three goals, or `Pathway:Goals` from `appsettings.json` when
configured). Applied to the sandbox (`yoma-course-quality-demo-postgres-1`, `yoma-dev`): 2,349 events, dated 2026-11-26 to
2026-12-09. What the API returns from it today:

- Marketing (50): 48 → 44 → 20 → 17 → 11; biggest drop "55% of learners who started stage 2 never started stage 3, Master
  the digital channels"; stage 5's loss hidden (17 learners). Less engaging: "Basics of Email Marketing", 32% against a stage
  median of 91% (feedback 1.5 from 2 ratings).
- Data (36): biggest drop 30% before stage 4, "Collect real data"; less engaging "Stata Level 1: Fundamentals of Data
  Analysis", 37% against 67%.
- Web (24): nearly every rate hidden by the floor, which shows the privacy state.

**Web**: `src/web/src/pages/admin/course-quality/insights.tsx` (Admin, `NEXT_PUBLIC_PATHWAY_ENABLED`; filters in the
querystring), `src/web/src/components/PathInsights/` (view, stage funnel, course table with expandable drill-down, filters,
pure model with 13 tests, fixtures), `src/web/src/api/models/pathwayInsights.ts`, `src/web/src/api/services/pathwayInsights.ts`.
Biggest drop and the flag are named in words, with a badge and border besides colour; tables scroll inside their own
container (checked at 390 px on `/ziqi-admin-preview`, no page overflow). Preview section "Admin: Path insights" on
`/ziqi-admin-preview` (fixtures: data and empty).

## Current State

- Build: passing, 0 errors; the 4 warnings are the existing NU1903 advisory on `Microsoft.AspNetCore.Mvc.NewtonsoftJson`
  10.0.0 (also on `29bd279`). `dotnet format --verify-no-changes`: clean.
- Tests: `-namespace Pathway* CourseQuality* Handover*` 1,482 total, 30 failed, 12 skipped. The same 30 fail on the base
  commit `29bd279` (diffed): `RealResolver_RefusesLocalTargets("http://localhost./")`, 27 in `CourseQualityServiceTests` and
  2 in `CourseQualityListingTypesTests` (they throw "Course quality card … does not exist"; not looked into, likely
  date-dependent fixtures). Web: `tsc` clean, `pnpm lint` clean, `pnpm test` 595 passed.
- Migrations: none.
- Uncommitted work: none. Local only, not committed: `src/web/.env.local` and `next-env.d.ts` (both gitignored) used for the
  preview check on port 3107.
- Sandbox: the Docker daemon was down; I started it and only `yoma-course-quality-demo-postgres-1` (no API or web container
  was running, so the page itself was not opened against the sandbox; the endpoint's queries were run against its database
  through the Postgres test).

## Next Steps

1. Open `/admin/course-quality/insights` on a running demo (`start.sh` adds the data) and check the banner, funnels and
   drill-down signed in as admin.
2. Decide whether Path insights should show the drop-off before `Pathway:DropOffAvailable` in production: today it is
   admin-only and behind `Pathway:Enabled` only.
3. The web's Shown events carry no stage; insights resolve it from other events or the catalogue. If the step events get the
   stage at source, `CatalogueStages` can go.

## Gotchas

- The seed deletes **every** step event of `demo.learnerNN@example.org`; other users' events are untouched.
- Feedback in the demo sits on ungraded courses only (no demo course has both a grade and feedback), so the seed prefers rated
  courses on stage 2 and graded ones elsewhere.
- Stage-pattern matches can be loose ("excel" matches "Healthcare Administration Excellence"): the seed uses the API's own
  patterns.
- The date filter selects steps first put on a path in the period; feedback and grades are course-wide.

## Open Questions

- Should feedback figures (average rating with few ratings) also sit behind the floor? Today only its rates do, like the
  reviewer card, which shows the average from any number of answers.
