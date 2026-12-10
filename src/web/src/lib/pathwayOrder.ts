import type { MyYoma, PathwayStage } from "~/api/models/pathway";

// ─────────────────────────────────────────────────────────────────────────────
// My Yoma "Why this order" (final sprint): one line per stage, from the API's `orderExplanation`,
// or built from the stages' own `why` and `leadsTo` when the API does not send it, so the card
// always says something. Pure, so it is unit tested.
// ─────────────────────────────────────────────────────────────────────────────

export interface OrderExplanationItem {
  /** 1-based position on the path */
  number: number;
  /** the stage this line explains; `null` for an API sentence with no matching stage */
  stageName: string | null;
  text: string;
}

export interface OrderExplanation {
  items: OrderExplanationItem[];
  /** "api" when the API explained the order; "stages" when built from the stages */
  source: "api" | "stages";
}

const sortedStages = (stages: PathwayStage[]): PathwayStage[] =>
  [...stages].sort((a, b) => a.order - b.order);

const sentence = (text: string): string => {
  const t = text.trim();
  if (!t) return "";
  return /[.!?…]$/.test(t) ? t : `${t}.`;
};

const lowerFirst = (text: string): string =>
  text.charAt(0).toLowerCase() + text.slice(1);

/** A stage's own line: why it is here, and what it leads to. */
const stageLine = (stage: PathwayStage, isFirst: boolean): string => {
  const why = sentence(stage.why ?? "");
  const next = stage.leadsTo?.trim();
  const parts = [
    why ||
      (isFirst
        ? `${stage.name} comes first because the rest of the path builds on it.`
        : `${stage.name} builds on the stage before it.`),
    next ? `It prepares you to ${lowerFirst(next)}.` : "",
  ];
  return parts.filter(Boolean).join(" ");
};

export const orderExplanation = (
  myYoma: Pick<MyYoma, "stages" | "orderExplanation">,
): OrderExplanation => {
  const stages = sortedStages(myYoma.stages);
  const fromApi = (myYoma.orderExplanation ?? [])
    .map((line) => (typeof line === "string" ? line.trim() : ""))
    .filter(Boolean);

  if (fromApi.length > 0)
    return {
      source: "api",
      items: fromApi.map((text, i) => ({
        number: i + 1,
        stageName: stages[i]?.name ?? null,
        text,
      })),
    };

  return {
    source: "stages",
    items: stages.map((stage, i) => ({
      number: i + 1,
      stageName: stage.name,
      text: stageLine(stage, i === 0),
    })),
  };
};

/**
 * A course's reason for the "Why here:" line: trimmed, without a "Why here:" the API may already
 * have put in front (the card adds its own label); `null` when empty.
 */
export const whyHere = (reason: string | null | undefined): string | null => {
  const text = reason?.trim();
  if (!text) return null;
  return text.replace(/^why here\s*[:\-–]\s*/i, "");
};
