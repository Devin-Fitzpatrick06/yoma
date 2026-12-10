// Prints SYNTHETIC My Yoma step events (Pathway.StepEvent) for the admin "Path insights" page, for psql. Demo data only: no
// youth did any of this. Every event belongs to one of the 50 synthetic demo learners (demo.learnerNN@example.org, the same
// learners as the other seeds), and the API labels the page "Demo data" through Pathway__DemoDataNote in demo.env.
//
// What it writes, per goal (marketing: all 50 learners; data: learners 01 to 36; web: learners 01 to 24):
//   - a path built in SQL from the goal's stages: per stage the active listings whose title or a skill matches the stage's
//     pattern. Impact actions come first on the practice stage, then titles matching at a word start, then courses Ziqi graded
//     (on stage 2: courses with learner feedback, so the less engaging one has ratings and comments; no demo course has both),
//     then those the demo learners completed least (the API leaves a learner who completed a course before it reached their
//     path out of that step), then a fixed hash;
//   - Shown events (no stage, as the web sends them) for stages 1 and 2 when the path is first opened, and for each later stage
//     once the learner reached the stage before it;
//   - Started and Completed events, with the stage, along a funnel with one notably leakier stage per goal (see `goals` below);
//   - on each goal's second stage, one course notably less engaging than its peers: the one with the lowest learner rating, which
//     learners start as often but finish far less, and swap for an alternative more often.
// All dates fall after the demo learners' last other activity (the API counts Yoma activity only from when a step reached the
// path) and before now. Idempotent: it first deletes every step event of the demo learners (they are synthetic, so none is real),
// then inserts with ids derived from the learner, step and event, so running it twice leaves the same rows.
//
// The goals and stages are the API's own (Pathway:Goals in appsettings.json when configured there); with none configured the
// API uses PathwayDefaults.Goals, of which the three below are a copy of the stage names and patterns.
import { existsSync, readFileSync } from "node:fs";

const quote = (value) => (value === null || value === undefined ? "NULL" : `'${String(value).replaceAll("'", "''")}'`);
// .NET regex to PostgreSQL: a word boundary is \y there (\b is a backspace)
const pgPattern = (pattern) => pattern.replaceAll("\\b", "\\y");

// learners: how many demo learners have this goal's path. reach[s]: of those who reached the stage before (stage 1: who had the
// path), the share who start stage s. Each goal has one leakier stage.
const goals = [
  { key: "marketing", learners: 50, reach: [0.9, 0.86, 0.5, 0.82, 0.76] },
  { key: "data", learners: 36, reach: [0.88, 0.84, 0.78, 0.5, 0.75] },
  { key: "web", learners: 24, reach: [0.86, 0.8, 0.55, 0.8, 0.7] },
];

// PathwayDefaults.Goals (src/api/.../Pathway/Models/PathwayDefaults.cs) for these three goals: stage name, pattern, practice.
const defaultStages = {
  marketing: [
    ["Get confident online", "digital literacy|communication|writing|english language|microsoft office"],
    ["Learn how marketing works", "^marketing$|marketing strategy|branding|consumer behavio"],
    ["Master the digital channels", "digital marketing|social media|search engine optimi|seo|content marketing|email marketing"],
    ["Practise on a real campaign", "social media campaign|community engagement|content creation|copywriting|storytelling|blog|advocacy|volunteer", true],
    ["Measure and sell", "analytics|google analytics|sales|e-commerce|advertising"],
  ],
  data: [
    ["Spreadsheets first", "excel|spreadsheet"],
    ["Think like an analyst", "statistic|data analysis|analytics|mathemat"],
    ["Query and code", "sql|python|data science|database"],
    ["Collect real data", "data collection|survey|research|data entry|volunteer", true],
    ["Show what the data says", "visuali|power bi|tableau|machine learning|business intelligence"],
  ],
  web: [
    ["Computer foundations", "digital literacy|computer|information technology|internet"],
    ["Build your first web pages", "html|css|web development|web design"],
    ["Learn to program", "javascript|python|software development|programming"],
    ["Build something real", "website|web design|open source|github|project|volunteer", true],
    ["Ship real projects", "database|\\bsql\\b|\\bgit\\b|software testing|\\bapi\\b|react|php|laravel"],
  ],
};

const settingsPaths = ["/appsettings.json", new URL("../../../src/api/src/application/Yoma.Core.Api/appsettings.json", import.meta.url)];
const settingsPath = settingsPaths.find((p) => existsSync(p));
const configured = settingsPath ? (JSON.parse(readFileSync(settingsPath)).Pathway?.Goals ?? []) : [];

const stages = goals.flatMap((goal) => {
  const fromSettings = configured.find((g) => g.Key === goal.key);
  const list = fromSettings
    ? fromSettings.Stages.map((s) => [s.Name, s.Pattern, (s.Types ?? []).some((t) => t !== "Learning")])
    : defaultStages[goal.key];
  return list.map(([name, pattern, practice], i) => {
    const order = i + 1;
    const steps = practice ? 2 : order === 1 ? 2 : 3;
    return `(${quote(goal.key)}, ${order}, ${quote(name)}, ${quote(pgPattern(pattern))}, ${practice ? "TRUE" : "FALSE"}, ${steps}, ${goal.reach[i] ?? 0.7})`;
  });
});
const goalRows = goals.map((g, i) => `(${quote(g.key)}, ${i}, ${g.learners})`);

console.log(String.raw`\set ON_ERROR_STOP on
BEGIN;
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TEMP TABLE ins_goal(goal text, goal_order int, learners int) ON COMMIT DROP;
INSERT INTO ins_goal VALUES
${goalRows.join(",\n")};
CREATE TEMP TABLE ins_stage(goal text, stage int, name text, pattern text, practice boolean, steps int, reach numeric) ON COMMIT DROP;
INSERT INTO ins_stage VALUES
${stages.join(",\n")};

CREATE TEMP TABLE ins_learner ON COMMIT DROP AS
  SELECT u."Id" AS uid, u."Email" AS email, substring(u."Email" from 'demo\.learner(\d+)@')::int AS n
  FROM "Entity"."User" u WHERE u."Email" ~ '^demo\.learner\d+@example\.org$';

-- every candidate listing, with what makes a path pick it
CREATE TEMP TABLE ins_opp ON COMMIT DROP AS
  SELECT o."Id" AS opp, o."Title" AS title, t."Name" AS type,
    EXISTS (SELECT 1 FROM "CourseQuality"."Grade" g WHERE g."OpportunityId" = o."Id") AS graded,
    (SELECT count(*) FROM "Opportunity"."MyOpportunity" mo JOIN ins_learner l ON l.uid = mo."UserId"
      WHERE mo."OpportunityId" = o."Id" AND mo."ActionId" = (SELECT "Id" FROM "Opportunity"."MyOpportunityAction" WHERE "Name"='Verification')) AS demo_done,
    (SELECT avg(f."Rating") FROM "CourseQuality"."LearnerFeedback" f WHERE f."OpportunityId" = o."Id" AND f."Answer" = 'Taken') AS rating
  FROM "Opportunity"."Opportunity" o JOIN "Opportunity"."OpportunityType" t ON t."Id" = o."TypeId"
  WHERE t."Name" IN ('Learning', 'ImpactAction') AND o."Hidden" IS NOT TRUE
    AND o."StatusId" = (SELECT "Id" FROM "Opportunity"."OpportunityStatus" WHERE "Name"='Active');

CREATE TEMP TABLE ins_match ON COMMIT DROP AS
  SELECT s.goal, s.stage, o.title ~* ('\m(' || s.pattern || ')') AS by_title, o.* FROM ins_stage s JOIN ins_opp o ON o.title ~* s.pattern
    OR EXISTS (SELECT 1 FROM "Opportunity"."OpportunitySkills" os JOIN "Lookup"."Skill" k ON k."Id" = os."SkillId" WHERE os."OpportunityId" = o.opp AND k."Name" ~* s.pattern);

CREATE TEMP TABLE ins_step(goal text, stage int, pos int, opp uuid, weak boolean DEFAULT FALSE) ON COMMIT DROP;
CREATE TEMP TABLE ins_event(id uuid, uid uuid, opp uuid, goal text, stage int, event text, at timestamptz) ON COMMIT DROP;

DO $$
DECLARE
  s record; g record; l record; st record;
  base timestamptz; span interval; now_ timestamptz := CURRENT_TIMESTAMP;
  reached int[]; prev_reached boolean; this_reached boolean; started boolean; completed boolean;
  shown_at timestamptz; at timestamptz; r numeric; finish numeric;
BEGIN
  -- the path: per stage, listings not already on the goal's path; impact actions first on a practice stage
  FOR s IN SELECT * FROM ins_stage ORDER BY goal, stage LOOP
    INSERT INTO ins_step(goal, stage, pos, opp)
      SELECT s.goal, s.stage, row_number() OVER (), m.opp FROM (
        SELECT m.opp FROM ins_match m
        WHERE m.goal = s.goal AND m.stage = s.stage AND (s.practice OR m.type = 'Learning')
          AND NOT EXISTS (SELECT 1 FROM ins_step x WHERE x.goal = s.goal AND x.opp = m.opp)
        ORDER BY (s.practice AND m.type = 'ImpactAction') DESC, m.by_title DESC,
          CASE WHEN s.stage = 2 THEN m.rating IS NOT NULL ELSE m.graded END DESC, m.rating IS NOT NULL DESC, m.graded DESC, m.demo_done, md5(s.goal || m.opp::text)
        LIMIT s.steps) m;
  END LOOP;

  -- the less engaging course: on each goal's second stage, the lowest rated by learners
  UPDATE ins_step x SET weak = TRUE FROM (
    SELECT DISTINCT ON (p.goal) p.goal, p.opp FROM ins_step p JOIN ins_opp o ON o.opp = p.opp
    WHERE p.stage = 2 ORDER BY p.goal, o.rating ASC NULLS LAST, md5(p.opp::text)) w
  WHERE x.goal = w.goal AND x.opp = w.opp;

  -- after the demo learners' last other activity, so none of it counts as path progress
  SELECT GREATEST(COALESCE(max(mo."DateModified"), now_ - interval '30 days'), now_ - interval '40 days') + interval '1 hour' INTO base
    FROM "Opportunity"."MyOpportunity" mo JOIN ins_learner dl ON dl.uid = mo."UserId";
  IF base > now_ - interval '2 days' THEN base := now_ - interval '2 days'; END IF;
  span := now_ - base - interval '10 minutes';

  FOR g IN SELECT * FROM ins_goal ORDER BY goal_order LOOP
    FOR l IN SELECT * FROM ins_learner WHERE n <= g.learners ORDER BY n LOOP
      shown_at := base + span * (0.12 * (abs(hashtext(l.email || g.goal || 'shown')) % 1000) / 1000.0);
      prev_reached := TRUE;
      FOR s IN SELECT * FROM ins_stage WHERE goal = g.goal ORDER BY stage LOOP
        -- stages 1 and 2 show when the path opens; a later one once the stage before it was reached
        IF s.stage <= 2 OR prev_reached THEN
          INSERT INTO ins_event SELECT NULL, l.uid, p.opp, g.goal, NULL, 'Shown', shown_at + (s.stage - 1) * interval '1 minute'
            FROM ins_step p WHERE p.goal = g.goal AND p.stage = s.stage;
        END IF;
        r := (abs(hashtext(l.email || g.goal || 'reach' || s.stage)) % 1000) / 1000.0;
        this_reached := prev_reached AND r < s.reach;
        IF this_reached THEN
          at := base + span * (0.15 + 0.7 * (s.stage - 1) / 5.0 + 0.1 * (abs(hashtext(l.email || g.goal || 'at' || s.stage)) % 1000) / 1000.0);
          FOR st IN SELECT * FROM ins_step WHERE goal = g.goal AND stage = s.stage ORDER BY pos LOOP
            r := (abs(hashtext(l.email || st.opp::text || 'start')) % 1000) / 1000.0;
            -- the first step of a reached stage is always started; the others by most
            started := st.pos = 1 OR r < 0.82;
            IF started THEN
              INSERT INTO ins_event VALUES (NULL, l.uid, st.opp, g.goal, s.stage, 'Started', at + st.pos * interval '2 hours');
              -- most finish what they start; the less engaging course loses most of them
              finish := CASE WHEN st.weak THEN 0.3 ELSE 0.74 + 0.16 * (abs(hashtext(st.opp::text || 'finish')) % 100) / 100.0 END;
              completed := (abs(hashtext(l.email || st.opp::text || 'done')) % 1000) / 1000.0 < finish;
              IF completed THEN
                INSERT INTO ins_event VALUES (NULL, l.uid, st.opp, g.goal, s.stage, 'Completed', at + st.pos * interval '2 hours' + span * 0.08);
              END IF;
            ELSIF st.weak AND r > 0.86 THEN
              INSERT INTO ins_event VALUES (NULL, l.uid, st.opp, g.goal, s.stage, 'Swapped', at + interval '30 minutes');
            END IF;
          END LOOP;
        END IF;
        prev_reached := this_reached;
      END LOOP;
    END LOOP;
  END LOOP;
END $$;

-- the same row gets the same id on every run
UPDATE ins_event SET id = (substr(md5('insights-demo|' || uid || '|' || opp || '|' || goal || '|' || event), 1, 8) || '-' ||
  substr(md5('insights-demo|' || uid || '|' || opp || '|' || goal || '|' || event), 9, 4) || '-4' ||
  substr(md5('insights-demo|' || uid || '|' || opp || '|' || goal || '|' || event), 14, 3) || '-8' ||
  substr(md5('insights-demo|' || uid || '|' || opp || '|' || goal || '|' || event), 18, 3) || '-' ||
  substr(md5('insights-demo|' || uid || '|' || opp || '|' || goal || '|' || event), 21, 12))::uuid;

DELETE FROM "Pathway"."StepEvent" e USING ins_learner l WHERE e."UserId" = l.uid;
INSERT INTO "Pathway"."StepEvent"("Id","UserId","OpportunityId","GoalKey","StageOrder","Event","DateCreated")
  SELECT id, uid, opp, goal, stage, event, LEAST(at, CURRENT_TIMESTAMP - interval '1 minute') FROM ins_event
  ON CONFLICT ("Id") DO NOTHING;

SELECT p.goal, p.stage, p.opp, left(o.title, 60) AS title, p.weak FROM ins_step p JOIN ins_opp o ON o.opp = p.opp ORDER BY p.goal, p.stage, p.pos;
SELECT goal, event, count(*) FROM ins_event GROUP BY 1, 2 ORDER BY 1, 2;
COMMIT;`);
console.error(`Synthetic path insights: step events for ${goals.map((g) => `${g.key} (${g.learners} demo learners)`).join(", ")}.`);
