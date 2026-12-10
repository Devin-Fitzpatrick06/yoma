import { useState } from "react";
import type { PathwayRoleLevel } from "~/api/models/pathway";
import {
  JOURNEY_ACTIVE,
  JOURNEY_LISTING_HREF,
} from "~/components/Journey/journeyConfig";
import { PathFinderBridgeCard } from "~/components/Journey/PathFinderBridgeCard";
import type { JourneyMapProps } from "~/components/MyYoma/JourneyMap/types";
import JourneyMap from "~/components/MyYoma/JourneyMap/JourneyMap";
import LearnerBadges from "./LearnerBadges";
import RoleLevelPrompt from "./RoleLevelPrompt";
import WhyThisOrder from "./WhyThisOrder";
import YoIdSummaryCard from "./YoIdSummaryCard";

// ─────────────────────────────────────────────────────────────────────────────
// My Yoma with a path (iteration 4): the YoID card above the journey map, the learner badges
// below it. The map is W1's `JourneyMap`; this view only frames it and passes the page's wiring.
// Connected journey (demo, NEXT_PUBLIC_JOURNEY_ENABLED): the PathFinder card ends the route.
// Final sprint: "Why this order" above the map, and for a path saved before the role-level
// question, a one-time inline prompt that asks it.
// ─────────────────────────────────────────────────────────────────────────────

const MyYomaMapView: React.FC<
  JourneyMapProps & {
    /** Connected journey only: the youth has saved the journey listing. */
    journeySaved?: boolean;
    /** Saves the role level on a profile that has none; without it the prompt is not shown. */
    onSaveRoleLevel?: (level: PathwayRoleLevel) => Promise<void>;
  }
> = ({ journeySaved = false, onSaveRoleLevel, ...props }) => {
  const { myYoma } = props;
  const goal = myYoma.goalLabel || myYoma.profile.goalLabel;
  // decided once, so the prompt can say "Saved" after the path reloads with the new level
  const [askLevel] = useState(() => !myYoma.profile.roleLevel);

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-gray-dark max-w-xl text-sm md:text-base">
          A path from where you are now to {goal.toLowerCase()}, built from
          courses, practice and jobs on Yoma.
        </p>
        {/* "Change my answers" lives in the journey map's own header */}
      </div>

      <YoIdSummaryCard yoId={myYoma.yoId} profile={myYoma.profile} />

      {askLevel && onSaveRoleLevel && (
        <RoleLevelPrompt onSave={onSaveRoleLevel} />
      )}

      <WhyThisOrder myYoma={myYoma} />

      <JourneyMap {...props} />

      {JOURNEY_ACTIVE && JOURNEY_LISTING_HREF && (
        <PathFinderBridgeCard
          saved={journeySaved}
          listingHref={JOURNEY_LISTING_HREF}
        />
      )}

      <LearnerBadges badges={myYoma.badges} />
    </div>
  );
};

export default MyYomaMapView;
