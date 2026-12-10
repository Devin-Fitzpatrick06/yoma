import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { PathwayStage } from "~/api/models/pathway";
import { orderExplanation, whyHere } from "./pathwayOrder";

const stage = (
  order: number,
  name: string,
  why: string,
  leadsTo: string | null = null,
): PathwayStage => ({
  order,
  name,
  why,
  leadsTo,
  shortened: false,
  courses: [],
});

// out of order on purpose: the card follows `order`
const STAGES = [
  stage(2, "Learn sales", "Selling builds on talking to customers", null),
  stage(
    1,
    "Talk to customers",
    "Every later step is about customers.",
    "Learn sales",
  ),
];

describe("orderExplanation", () => {
  test("uses the API's sentences, tied to the stages in order", () => {
    const result = orderExplanation({
      stages: STAGES,
      orderExplanation: ["First, customers.", " Then sales. ", ""],
    });
    assert.equal(result.source, "api");
    assert.deepEqual(result.items, [
      { number: 1, stageName: "Talk to customers", text: "First, customers." },
      { number: 2, stageName: "Learn sales", text: "Then sales." },
    ]);
  });

  test("an extra API sentence has no stage name", () => {
    const result = orderExplanation({
      stages: STAGES.slice(0, 1),
      orderExplanation: ["One.", "Two."],
    });
    assert.equal(result.items[1]!.stageName, null);
  });

  test("falls back to the stages' why and what they lead to", () => {
    for (const explanation of [undefined, []]) {
      const result = orderExplanation({
        stages: STAGES,
        orderExplanation: explanation,
      });
      assert.equal(result.source, "stages");
      assert.deepEqual(result.items, [
        {
          number: 1,
          stageName: "Talk to customers",
          text: "Every later step is about customers. It prepares you to learn sales.",
        },
        {
          number: 2,
          stageName: "Learn sales",
          text: "Selling builds on talking to customers.",
        },
      ]);
    }
  });

  test("a stage without a why still says something", () => {
    const result = orderExplanation({
      stages: [stage(1, "Basics", ""), stage(2, "More", " ")],
    });
    assert.equal(
      result.items[0]!.text,
      "Basics comes first because the rest of the path builds on it.",
    );
    assert.equal(result.items[1]!.text, "More builds on the stage before it.");
  });

  test("no stages, nothing to show", () => {
    assert.deepEqual(orderExplanation({ stages: [] }).items, []);
  });
});

describe("whyHere", () => {
  test("trims and drops a 'Why here:' the API already wrote", () => {
    assert.equal(whyHere("  Builds on stage 1. "), "Builds on stage 1.");
    assert.equal(whyHere("Why here: builds on stage 1."), "builds on stage 1.");
    assert.equal(whyHere(""), null);
    assert.equal(whyHere(null), null);
  });
});
