import { Fragment, useState } from "react";
import { IoChevronDown, IoChevronForward } from "react-icons/io5";
import type { PathwayInsightsCourse } from "~/api/models/pathwayInsights";
import CourseDrilldown from "./CourseDrilldown";
import {
  completionVsMedian,
  engagementText,
  feedbackText,
  gradeText,
} from "./PathInsights.model";

// ─────────────────────────────────────────────────────────────────────────────
// Courses with their completion rate against the stage median, Ziqi grade, feedback and the
// engagement flag. Each row opens to the course's drill-down. The table scrolls inside its own
// container on a phone, so the page never scrolls sideways.
// ─────────────────────────────────────────────────────────────────────────────

const CourseInsightsTable: React.FC<{
  courses: PathwayInsightsCourse[];
  minimumGroupSize: number;
  caption: string;
  /** keeps row ids unique when the page shows several tables */
  idPrefix: string;
  showGoal?: boolean;
}> = ({ courses, minimumGroupSize, caption, idPrefix, showGoal = false }) => {
  const [open, setOpen] = useState<string | null>(null);
  const columns = showGoal ? 7 : 6;

  return (
    <div
      className="w-full overflow-x-auto rounded-lg bg-white shadow-sm"
      role="region"
      aria-label={caption}
      tabIndex={0}
    >
      <table className="w-full min-w-[760px] border-collapse text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-gray-light text-gray-dark text-xs">
          <tr>
            <th scope="col" className="px-3 py-2 font-semibold">
              Course
            </th>
            {showGoal && (
              <th scope="col" className="px-3 py-2 font-semibold">
                Path
              </th>
            )}
            <th scope="col" className="px-3 py-2 font-semibold">
              Stage
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Completed, of those who started
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Ziqi grade
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Rating and feedback
            </th>
            <th scope="col" className="px-3 py-2 font-semibold">
              Flag
            </th>
          </tr>
        </thead>
        <tbody>
          {courses.map((course) => {
            const rowKey = `${course.goalKey}-${course.stageOrder}-${course.opportunityId}`;
            const detailId = `${idPrefix}-${rowKey}`;
            const isOpen = open === rowKey;
            return (
              <Fragment key={rowKey}>
                <tr className="border-gray-light border-t align-top">
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      className="flex items-start gap-1 text-left font-semibold text-black hover:underline"
                      aria-expanded={isOpen}
                      aria-controls={detailId}
                      onClick={() => setOpen(isOpen ? null : rowKey)}
                    >
                      {isOpen ? (
                        <IoChevronDown
                          aria-hidden="true"
                          className="mt-0.5 h-4 w-4 shrink-0"
                        />
                      ) : (
                        <IoChevronForward
                          aria-hidden="true"
                          className="mt-0.5 h-4 w-4 shrink-0"
                        />
                      )}
                      <span className="break-words">{course.title}</span>
                      <span className="sr-only">
                        {isOpen ? ", hide details" : ", show details"}
                      </span>
                    </button>
                  </td>
                  {showGoal && (
                    <td className="px-3 py-2">{course.goalLabel}</td>
                  )}
                  <td className="px-3 py-2">
                    {course.stageOrder}. {course.stageName}
                  </td>
                  <td className="px-3 py-2">
                    {completionVsMedian(course, minimumGroupSize)}
                  </td>
                  <td className="px-3 py-2">{gradeText(course.quality)}</td>
                  <td className="px-3 py-2">{feedbackText(course.feedback)}</td>
                  <td className="px-3 py-2">
                    {course.isLessEngaging ? (
                      <span className="border-orange inline-flex rounded-full border-2 px-2 py-0.5 text-xs font-bold text-black">
                        {engagementText(course)}
                      </span>
                    ) : (
                      <span className="text-gray-dark">
                        {engagementText(course)}
                      </span>
                    )}
                  </td>
                </tr>
                {isOpen && (
                  <tr id={detailId} className="bg-gray-light/40">
                    <td colSpan={columns} className="px-3 py-3">
                      <CourseDrilldown
                        course={course}
                        minimumGroupSize={minimumGroupSize}
                      />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default CourseInsightsTable;
