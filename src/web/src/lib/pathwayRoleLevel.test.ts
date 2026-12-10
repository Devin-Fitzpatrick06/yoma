import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { PathwayProfile, PathwayQuestion } from "~/api/models/pathway";
import { answersFromProfile } from "./pathway";
import {
  ROLE_LEVEL_FALLBACK_QUESTION,
  destinationKicker,
  isRoleLevel,
  jobLevelChip,
  jobsHeading,
  profileRequestWithRoleLevel,
  withRoleLevelQuestion,
} from "./pathwayRoleLevel";

const q = (id: PathwayQuestion["id"], keys: string[] = ["a"]) =>
  ({
    id,
    title: id,
    hint: "",
    multiSelect: false,
    options: keys.map((key) => ({ key, label: key, description: null })),
  }) satisfies PathwayQuestion;

const ids = (list: PathwayQuestion[]) => list.map((x) => x.id);

describe("withRoleLevelQuestion", () => {
  test("adds the local question right after the goal when the API sends none", () => {
    const list = withRoleLevelQuestion([
      q("goal"),
      q("background"),
      q("country"),
    ]);
    assert.deepEqual(ids(list), ["goal", "roleLevel", "background", "country"]);
    assert.equal(list[1], ROLE_LEVEL_FALLBACK_QUESTION);
    assert.deepEqual(
      list[1]!.options.map((o) => o.label),
      [
        "Internship or learnership",
        "Entry-level or trainee",
        "Experienced or associate",
        "Supervisor or manager",
      ],
    );
  });

  test("keeps the API's question, moved after the goal", () => {
    const api = q("roleLevel", ["Internship", "Manager"]);
    const list = withRoleLevelQuestion([q("background"), q("goal"), api]);
    assert.deepEqual(ids(list), ["background", "goal", "roleLevel"]);
    assert.equal(list[2], api);
  });

  test("an API question without options gets the local options", () => {
    const list = withRoleLevelQuestion([q("goal"), q("roleLevel", [])]);
    assert.equal(list[1]!.options.length, 4);
  });

  test("goes first when there is no goal question", () => {
    assert.deepEqual(ids(withRoleLevelQuestion([q("country")])), [
      "roleLevel",
      "country",
    ]);
  });
});

describe("level wording", () => {
  test("titles the jobs by level", () => {
    assert.equal(
      jobsHeading("Internship"),
      "Internships you could apply to next",
    );
    assert.equal(
      jobsHeading("EntryLevel"),
      "Entry-level roles you could apply to next",
    );
    assert.equal(
      jobsHeading("Associate"),
      "Experienced roles you could apply to next",
    );
    assert.equal(
      jobsHeading("Manager"),
      "Supervisor and manager roles you could apply to next",
    );
    assert.equal(jobsHeading(null), "Jobs you could apply to next");
    assert.equal(jobsHeading(undefined), "Jobs you could apply to next");
  });

  test("a chip only for a known level", () => {
    assert.equal(jobLevelChip("EntryLevel"), "Entry-level");
    assert.equal(jobLevelChip("Manager"), "Supervisor or manager");
    assert.equal(jobLevelChip(null), null);
    assert.equal(jobLevelChip("Chief"), null);
    assert.equal(isRoleLevel("Associate"), true);
    assert.equal(isRoleLevel(3), false);
  });

  test("the map's end reads 'Next role' for experienced levels", () => {
    assert.equal(destinationKicker("Internship"), "First job");
    assert.equal(destinationKicker(null), "First job");
    assert.equal(destinationKicker("Associate"), "Next role");
    assert.equal(destinationKicker("Manager"), "Next role");
  });
});

describe("saving the level on an existing profile", () => {
  const profile: PathwayProfile = {
    goalKey: "sales",
    background: "FinishedSchool",
    knownSkillKeys: ["customer-service"],
    hoursPerWeek: 10,
    countryId: "c-ng",
    goalLabel: "Sales & customer service",
    countryName: "Nigeria",
    dateCreated: "2026-12-01T00:00:00Z",
    dateModified: "2026-12-01T00:00:00Z",
  };

  test("keeps every answer and adds the level, without the read-only fields", () => {
    assert.deepEqual(profileRequestWithRoleLevel(profile, "Associate"), {
      goalKey: "sales",
      background: "FinishedSchool",
      knownSkillKeys: ["customer-service"],
      hoursPerWeek: 10,
      countryId: "c-ng",
      roleLevel: "Associate",
    });
  });

  test("a saved level prefills the slide; none leaves it empty", () => {
    const questions = withRoleLevelQuestion([q("goal", ["sales"])]);
    assert.deepEqual(
      answersFromProfile({ ...profile, roleLevel: "Manager" }, questions)
        .roleLevel,
      ["Manager"],
    );
    assert.deepEqual(answersFromProfile(profile, questions).roleLevel, []);
  });
});
