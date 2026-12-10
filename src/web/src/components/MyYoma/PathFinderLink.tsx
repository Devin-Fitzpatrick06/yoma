import { useQuery } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState } from "react";
import { FaWhatsapp } from "react-icons/fa";
import { IoChatbubblesOutline, IoInformationCircle } from "react-icons/io5";
import type { PathwayQuestion } from "~/api/models/pathway";
import { getPathwayQuestions } from "~/api/services/pathway";
import { BTN_PRIMARY, BTN_SECONDARY } from "~/components/Common/buttonStyles";
import {
  FROM_PATHFINDER,
  HALIMA_CODE,
  HALIMA_WHATSAPP,
  PATHFINDER_MOCK_LABEL,
  PATHFINDER_SAMPLE_LABEL,
  lookupPathFinderPlan,
  parsePathFinderId,
  pathFinderImport,
  type PathFinderImport,
  type PathFinderPlan,
} from "~/lib/pathfinderLink";
import type { OnboardingAnswers } from "~/lib/pathway";

// ─────────────────────────────────────────────────────────────────────────────
// Before the My Yoma questions (final sprint, MOCK-UP): "Already planning on WhatsApp with
// PathFinder? Link it" or "Answer a few questions here instead". Linking asks for the WhatsApp
// number (or a PathFinder code), "finds" the plan with a mocked lookup (no network, about a
// second), and shows what it will bring in, each answer tagged "From PathFinder", with "Use these
// answers" and "Change an answer". The parent decides what happens next.
// ─────────────────────────────────────────────────────────────────────────────

type Step = "choice" | "number" | "looking" | "review";

const MockLabel: React.FC = () => (
  <p className="bg-yellow-tint flex items-start gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-black">
    <IoInformationCircle
      aria-hidden="true"
      className="text-yellow mt-px h-4 w-4 shrink-0"
    />
    <span>{PATHFINDER_MOCK_LABEL}</span>
  </p>
);

const FromTag: React.FC = () => (
  <span className="bg-blue-light text-blue-dark inline-block rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap">
    {FROM_PATHFINDER}
  </span>
);

const PathFinderLink: React.FC<{
  questions: PathwayQuestion[];
  /** the answers so far (from Yoma's preferences), which the plan's answers are added to */
  baseAnswers: OnboardingAnswers;
  onAnswerHere: () => void;
  onUse: (result: PathFinderImport) => void;
  onChange: (result: PathFinderImport) => void;
  /** back to the intro */
  onBack: () => void;
  isSaving?: boolean;
  /** a save failure after "Use these answers" */
  error?: React.ReactNode;
  /** the lookup's wait; the preview and tests can shorten it */
  lookupMs?: number;
}> = ({
  questions,
  baseAnswers,
  onAnswerHere,
  onUse,
  onChange,
  onBack,
  isSaving,
  error,
  lookupMs,
}) => {
  const [step, setStep] = useState<Step>("choice");
  const [value, setValue] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const [plan, setPlan] = useState<PathFinderPlan | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);
  const live = useRef(true);
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();

  // set on every mount: React's dev mode mounts twice, and a ref left false would drop the lookup's result
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  // focus the new step's heading so screen readers follow (not on first load)
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (step !== "looking") headingRef.current?.focus();
  }, [step]);

  // the full question list: the API hides questions Yoma's preferences answer, but the plan's skills
  // and hours need their options to map onto (and then win over those preferences)
  const { data: allQuestions } = useQuery({
    queryKey: ["Pathway", "Questions", "all"],
    queryFn: () => getPathwayQuestions(true),
    enabled: step !== "choice",
    staleTime: Infinity,
    retry: false,
  });
  const importQuestions = allQuestions?.questions.length
    ? allQuestions.questions
    : questions;
  const result = plan
    ? pathFinderImport(plan, importQuestions, baseAnswers)
    : null;

  const onFind = (event: React.FormEvent) => {
    event.preventDefault();
    const id = parsePathFinderId(value);
    if (!id) {
      setInputError(
        "Enter the WhatsApp number linked to PathFinder (with the country code), or your PathFinder code.",
      );
      return;
    }
    setInputError(null);
    setStep("looking");
    void lookupPathFinderPlan(id, lookupMs).then((found) => {
      if (!live.current) return;
      setPlan(found);
      setStep("review");
    });
  };

  const heading =
    "font-nunito text-xl font-black text-black outline-none md:text-3xl";

  return (
    <section
      aria-labelledby="pathfinder-link-title"
      aria-busy={step === "looking"}
      className="mx-auto flex w-full max-w-2xl flex-col gap-4 overflow-hidden rounded-2xl bg-white p-5 shadow-xl md:p-8"
    >
      <MockLabel />

      {step === "choice" && (
        <>
          <div>
            <h2
              id="pathfinder-link-title"
              ref={headingRef}
              tabIndex={-1}
              className={heading}
            >
              How do you want to start?
            </h2>
            <p className="text-gray-dark mt-1 text-sm">
              Bring your answers from PathFinder, or tell us here. Either way
              takes about a minute.
            </p>
          </div>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => setStep("number")}
              className="border-gray bg-gray-light hover:border-purple-light focus-visible:outline-purple flex min-h-14 w-full items-start gap-3 rounded-2xl border-2 px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <FaWhatsapp
                aria-hidden="true"
                className="text-green mt-0.5 h-6 w-6 shrink-0"
              />
              <span className="flex min-w-0 flex-col">
                <span className="font-semibold text-black">
                  Already planning on WhatsApp with PathFinder? Link it
                </span>
                <span className="text-gray-dark text-sm">
                  We bring in your goal, starting point, skills and time, so you
                  answer less.
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={onAnswerHere}
              className="border-gray bg-gray-light hover:border-purple-light focus-visible:outline-purple flex min-h-14 w-full items-start gap-3 rounded-2xl border-2 px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <IoChatbubblesOutline
                aria-hidden="true"
                className="text-purple mt-0.5 h-6 w-6 shrink-0"
              />
              <span className="flex min-w-0 flex-col">
                <span className="font-semibold text-black">
                  No phone or WhatsApp? Answer a few questions here instead
                </span>
                <span className="text-gray-dark text-sm">
                  A few taps, one question at a time.
                </span>
              </span>
            </button>
          </div>
          <div>
            <button type="button" className={BTN_SECONDARY} onClick={onBack}>
              Back
            </button>
          </div>
        </>
      )}

      {(step === "number" || step === "looking") && (
        <form onSubmit={onFind} noValidate className="flex flex-col gap-4">
          <div>
            <h2
              id="pathfinder-link-title"
              ref={headingRef}
              tabIndex={-1}
              className={heading}
            >
              Link your PathFinder plan
            </h2>
            <p className="text-gray-dark mt-1 text-sm">
              Use the WhatsApp number you chat to PathFinder on, or the code
              PathFinder sent you.
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={inputId}
              className="text-sm font-semibold text-black"
            >
              WhatsApp number or PathFinder code
            </label>
            <input
              id={inputId}
              type="text"
              inputMode="text"
              autoComplete="tel"
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                if (inputError) setInputError(null);
              }}
              disabled={step === "looking"}
              aria-invalid={inputError ? true : undefined}
              aria-describedby={`${hintId}${inputError ? ` ${errorId}` : ""}`}
              placeholder={HALIMA_WHATSAPP}
              className={`input input-bordered focus-visible:outline-purple w-full rounded-xl bg-white text-base focus-visible:outline-2 focus-visible:outline-offset-2 ${
                inputError ? "border-pink" : "border-gray"
              }`}
            />
            <p id={hintId} className="text-gray-dark text-xs">
              For the demo, Halima&apos;s number is {HALIMA_WHATSAPP} (or code{" "}
              {HALIMA_CODE}). Any other number shows a sample plan.
            </p>
            {inputError && (
              <p id={errorId} role="alert" className="text-pink text-sm">
                {inputError}
              </p>
            )}
          </div>
          {step === "looking" && (
            <p
              role="status"
              className="text-purple flex items-center gap-2 text-sm font-semibold"
            >
              <span
                aria-hidden="true"
                className="loading loading-spinner loading-sm"
              />
              Looking for your PathFinder plan…
            </p>
          )}
          <div className="flex flex-wrap justify-between gap-2.5">
            <button
              type="button"
              className={BTN_SECONDARY}
              onClick={() => setStep("choice")}
              disabled={step === "looking"}
            >
              Back
            </button>
            <button
              type="submit"
              className={BTN_PRIMARY}
              disabled={step === "looking"}
            >
              {step === "looking" ? "Looking…" : "Find my plan"}
            </button>
          </div>
        </form>
      )}

      {step === "review" && plan && result && (
        <>
          <div>
            {plan.sample && (
              <p className="text-orange mb-1 text-xs font-bold tracking-wide uppercase">
                {PATHFINDER_SAMPLE_LABEL}
              </p>
            )}
            <h2
              id="pathfinder-link-title"
              ref={headingRef}
              tabIndex={-1}
              className={heading}
            >
              {plan.sample
                ? "We found a PathFinder plan"
                : `We found ${plan.personName ?? "your"}'s PathFinder plan`}
            </h2>
            <p className="text-gray-dark mt-1 text-sm">
              {result.rows.length > 0
                ? "My Yoma will use these answers and skip those questions."
                : "This plan has no answers My Yoma can use. Answer the questions here instead."}
            </p>
          </div>

          {result.rows.length > 0 && (
            <dl className="border-gray divide-gray flex flex-col divide-y rounded-xl border">
              {result.rows.map((row) => (
                <div
                  key={row.questionId}
                  className="flex flex-col gap-0.5 px-3.5 py-2.5"
                >
                  <dt className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-gray-dark text-xs font-semibold tracking-wide uppercase">
                      {row.label}
                    </span>
                    <FromTag />
                  </dt>
                  <dd className="flex flex-col gap-0.5">
                    <span className="font-semibold text-black">
                      {row.value}
                    </span>
                    {row.pathFinderValue && (
                      <span className="text-gray-dark text-xs">
                        On PathFinder: {row.pathFinderValue}
                      </span>
                    )}
                    {row.note && (
                      <span className="text-gray-dark text-xs">{row.note}</span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          {error && <div role="alert">{error}</div>}

          <div className="flex flex-wrap justify-between gap-2.5">
            <button
              type="button"
              className={BTN_SECONDARY}
              onClick={() => onChange(result)}
              disabled={isSaving}
            >
              Change an answer
            </button>
            <button
              type="button"
              className={BTN_PRIMARY}
              onClick={() =>
                result.rows.length > 0 ? onUse(result) : onAnswerHere()
              }
              disabled={isSaving}
            >
              {result.rows.length === 0
                ? "Answer here"
                : isSaving
                  ? "Building your path…"
                  : "Use these answers"}
            </button>
          </div>
        </>
      )}
    </section>
  );
};

export default PathFinderLink;
