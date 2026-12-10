import { jobLevelChip } from "~/lib/pathwayRoleLevel";

/** A job's role-level chip ("Internship", "Entry-level" …); nothing when the level is unknown. */
const JobLevelChip: React.FC<{ level: unknown }> = ({ level }) => {
  const label = jobLevelChip(level);
  if (!label) return null;
  return (
    <span className="bg-purple-tint text-purple my-0.5 inline-block self-start rounded-full px-2 py-0.5 text-[11px] leading-4 font-semibold whitespace-nowrap">
      <span className="sr-only">Level: </span>
      {label}
    </span>
  );
};

export default JobLevelChip;
