import { useId, useState } from "react";
import type { PathwayRoleLevel } from "~/api/models/pathway";
import {
  ROLE_LEVEL_LABELS,
  ROLE_LEVEL_QUESTION_TITLE,
  ROLE_LEVELS,
} from "~/lib/pathwayRoleLevel";

// ─────────────────────────────────────────────────────────────────────────────
// For a path saved before the role-level question (final sprint): a small inline prompt on My Yoma
// that asks it once and saves the profile. One tap saves; "Not now" hides it for this visit.
// ─────────────────────────────────────────────────────────────────────────────

const RoleLevelPrompt: React.FC<{
  onSave: (level: PathwayRoleLevel) => Promise<void>;
}> = ({ onSave }) => {
  const [saving, setSaving] = useState<PathwayRoleLevel | null>(null);
  const [saved, setSaved] = useState<PathwayRoleLevel | null>(null);
  const [error, setError] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const titleId = useId();

  if (dismissed) return null;

  if (saved)
    return (
      <p
        role="status"
        className="bg-green-light text-green rounded-xl px-4 py-3 text-sm font-semibold"
      >
        Saved: {ROLE_LEVEL_LABELS[saved].toLowerCase()}. The jobs at the end of
        your path now match this level.
      </p>
    );

  const choose = (level: PathwayRoleLevel) => {
    setSaving(level);
    setError(false);
    onSave(level)
      .then(() => setSaved(level))
      .catch(() => setError(true))
      .finally(() => setSaving(null));
  };

  return (
    <section
      aria-labelledby={titleId}
      className="bg-yellow-tint flex flex-col gap-2.5 rounded-2xl px-4 py-3.5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2
            id={titleId}
            className="font-nunito text-base font-black text-black"
          >
            {ROLE_LEVEL_QUESTION_TITLE}
          </h2>
          <p className="text-gray-dark text-xs">
            One tap. We use it to show jobs at your level at the end of your
            path.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          disabled={saving !== null}
          className="text-gray-dark focus-visible:outline-purple rounded text-xs underline hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          Not now
        </button>
      </div>
      <div
        role="group"
        aria-labelledby={titleId}
        className="grid grid-cols-1 gap-2 sm:grid-cols-2"
      >
        {ROLE_LEVELS.map((level) => (
          <button
            key={level}
            type="button"
            onClick={() => choose(level)}
            disabled={saving !== null}
            aria-busy={saving === level}
            className="border-gray hover:border-purple-light focus-visible:outline-purple min-h-11 rounded-xl border-2 bg-white px-3 py-2 text-left text-sm font-semibold text-black transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60"
          >
            {saving === level ? "Saving…" : ROLE_LEVEL_LABELS[level]}
          </button>
        ))}
      </div>
      {error && (
        <p role="alert" className="text-pink text-xs">
          Could not save. Try again.
        </p>
      )}
    </section>
  );
};

export default RoleLevelPrompt;
