import { useEffect, useId, useRef, useState } from "react";
import { FaChevronDown } from "react-icons/fa";
import type { MyYoma } from "~/api/models/pathway";
import { orderExplanation } from "~/lib/pathwayOrder";

// ─────────────────────────────────────────────────────────────────────────────
// "Why this order" (final sprint): a compact, collapsible card near the top of the path with one
// numbered line per stage. From the API's `orderExplanation`, or built from the stages when it is
// absent, so it always says something. Open the first time; closed on later visits in this browser.
// ─────────────────────────────────────────────────────────────────────────────

/** Local storage key: this browser has seen the card open once. */
export const WHY_ORDER_SEEN_KEY = "myYoma.whyThisOrderSeen";

const WhyThisOrder: React.FC<{
  myYoma: Pick<MyYoma, "stages" | "orderExplanation">;
}> = ({ myYoma }) => {
  const [open, setOpen] = useState(true);
  // runs once even though React's dev mode runs effects twice: a second run would see this visit's own
  // mark and close the card straight away
  const checked = useRef(false);
  const panelId = useId();
  const { items } = orderExplanation(myYoma);

  // open by default the first time; afterwards it starts closed
  useEffect(() => {
    if (checked.current) return;
    checked.current = true;
    try {
      if (window.localStorage.getItem(WHY_ORDER_SEEN_KEY)) setOpen(false);
      else window.localStorage.setItem(WHY_ORDER_SEEN_KEY, "1");
    } catch {
      // storage blocked: the card simply starts open
    }
  }, []);

  if (items.length === 0) return null;

  return (
    <section
      aria-labelledby={`${panelId}-title`}
      className="border-purple-tint rounded-2xl border bg-white shadow-sm"
    >
      <h2 id={`${panelId}-title`} className="m-0">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((o) => !o)}
          className="focus-visible:outline-purple flex min-h-11 w-full items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <span className="flex min-w-0 flex-col">
            <span className="font-nunito text-base font-black text-black">
              Why this order
            </span>
            {!open && (
              <span className="text-gray-dark text-xs">
                {items.length} {items.length === 1 ? "stage" : "stages"}, each
                building on the one before
              </span>
            )}
          </span>
          <FaChevronDown
            aria-hidden="true"
            className={`text-purple h-3 w-3 shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
          />
        </button>
      </h2>
      <div id={panelId} hidden={!open} className="px-4 pb-4">
        <ol className="flex flex-col gap-2.5">
          {items.map((item) => (
            <li key={item.number} className="flex gap-2.5">
              <span
                aria-hidden="true"
                className="bg-purple-tint text-purple font-nunito flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black"
              >
                {item.number}
              </span>
              <p className="min-w-0 text-sm leading-snug">
                <span className="sr-only">Stage {item.number}: </span>
                {item.stageName && (
                  <b className="text-black">{item.stageName}. </b>
                )}
                <span className="text-gray-dark">{item.text}</span>
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
};

export default WhyThisOrder;
