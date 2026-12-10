import ApiClient from "~/lib/axiosClient";
import type {
  PathwayInsights,
  PathwayInsightsFilter,
} from "../models/pathwayInsights";

export const PATHWAY_INSIGHTS_QUERY_KEY = ["pathway", "insights"] as const;

/** Admin: the path insights for the filter (empty fields are left out of the query). */
export const getPathwayInsights = async (
  filter: PathwayInsightsFilter = {},
): Promise<PathwayInsights> => {
  const params = new URLSearchParams();
  if (filter.goal) params.append("goal", filter.goal);
  if (filter.countryId) params.append("countryId", filter.countryId);
  if (filter.from) params.append("from", filter.from);
  if (filter.to) params.append("to", filter.to);

  const instance = await ApiClient;
  const query = params.toString();
  const { data } = await instance.get<PathwayInsights>(
    query ? `/pathway/insights?${query}` : "/pathway/insights",
  );
  return data;
};
