import { keepPreviousData, useQuery } from "@tanstack/react-query";
import axios from "axios";
import { type GetServerSidePropsContext } from "next";
import { getServerSession } from "next-auth";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useMemo } from "react";
import type { ReactElement } from "react";
import { IoArrowBack } from "react-icons/io5";
import { getCountries } from "~/api/services/lookups";
import {
  getPathwayInsights,
  PATHWAY_INSIGHTS_QUERY_KEY,
} from "~/api/services/pathwayInsights";
import { BTN_SECONDARY } from "~/components/Common/buttonStyles";
import {
  ListPageBody,
  ListPageHeader,
  ListPageShell,
} from "~/components/Common/ListPage/ListPageHeader";
import MainLayout from "~/components/Layout/Main";
import {
  buildPathInsightsHref,
  parsePathInsightsQuery,
  periodError,
  toApiFilter,
  type PathInsightsQuery,
} from "~/components/PathInsights/PathInsights.model";
import PathInsightsFilters from "~/components/PathInsights/PathInsightsFilters";
import PathInsightsView, {
  EmptyState,
} from "~/components/PathInsights/PathInsightsView";
import { InternalServerError } from "~/components/Status/InternalServerError";
import { Unauthenticated } from "~/components/Status/Unauthenticated";
import { Unauthorized } from "~/components/Status/Unauthorized";
import { env } from "~/env.mjs";
import { ROLE_ADMIN, THEME_BLUE } from "~/lib/constants";
import { type NextPageWithLayout } from "~/pages/_app";
import { authOptions } from "~/server/auth";

// ─────────────────────────────────────────────────────────────────────────────
// Path insights (admin): where young people fall off their My Yoma paths, and which courses lose
// them. Counts and rates only, from GET /pathway/insights; rates from fewer than the minimum group
// size are hidden by the API. Behind NEXT_PUBLIC_PATHWAY_ENABLED like the Pathway health panel.
// ─────────────────────────────────────────────────────────────────────────────

const BASE_PATH = "/admin/course-quality/insights";
const QUEUE_PATH = "/admin/course-quality";

// ⚠️ SSR
export async function getServerSideProps(context: GetServerSidePropsContext) {
  const session = await getServerSession(context.req, context.res, authOptions);
  if (!session) return { props: { error: 401 } };
  if (!session.user?.roles?.includes(ROLE_ADMIN))
    return { props: { error: 403 } };
  return {
    props: {
      error: null,
      pathwayEnabled: env.NEXT_PUBLIC_PATHWAY_ENABLED === true,
    },
  };
}

const PathInsightsPage: NextPageWithLayout<{
  error?: number;
  pathwayEnabled?: boolean;
}> = ({ error, pathwayEnabled = false }) => {
  const router = useRouter();
  const query = useMemo(
    () => parsePathInsightsQuery(router.query),
    [router.query],
  );
  const invalidPeriod = periodError(query) != null;
  const enabled = !error && pathwayEnabled && !invalidPeriod;

  const {
    data: insights,
    error: insightsError,
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: [...PATHWAY_INSIGHTS_QUERY_KEY, query],
    queryFn: () => getPathwayInsights(toApiFilter(query)),
    enabled,
    placeholderData: keepPreviousData,
  });

  const { data: countries } = useQuery({
    queryKey: ["countries", "excludeWorldwide"],
    queryFn: () => getCountries(true),
    enabled: enabled,
    staleTime: Infinity,
  });

  const status = axios.isAxiosError(insightsError)
    ? insightsError.response?.status
    : null;

  if (error === 401 || status === 401) return <Unauthenticated />;
  if (error === 403 || status === 403) return <Unauthorized />;
  if (error) return <InternalServerError />;

  const onFilter = (next: PathInsightsQuery) =>
    void router.push(buildPathInsightsHref(BASE_PATH, next), undefined, {
      scroll: false,
    });

  return (
    <>
      <Head>
        <title>Yoma | Path insights</title>
      </Head>
      <ListPageShell>
        <ListPageHeader
          title="Path insights"
          description="Where young people fall off their My Yoma paths, and which courses lose them"
        >
          <Link
            href={QUEUE_PATH}
            className="inline-flex items-center gap-1 text-sm font-semibold text-white hover:underline"
          >
            <IoArrowBack aria-hidden="true" className="h-4 w-4" />
            Ziqi reviewer queue
          </Link>
        </ListPageHeader>

        <ListPageBody>
          {!pathwayEnabled || status === 404 ? (
            <EmptyState
              title="My Yoma is switched off"
              body="Path insights come from My Yoma paths. They appear here once My Yoma (Pathway:Enabled) is switched on."
            />
          ) : (
            <>
              <PathInsightsFilters
                value={query}
                goals={insights?.goalOptions ?? []}
                countries={countries ?? []}
                onChange={onFilter}
              />

              {invalidPeriod ? null : insightsError && !insights ? (
                <div
                  role="alert"
                  className="flex flex-wrap items-center gap-3 rounded-lg bg-white p-4 text-sm shadow-sm"
                >
                  Path insights could not be loaded.
                  <button
                    type="button"
                    className={BTN_SECONDARY}
                    onClick={() => void refetch()}
                  >
                    Try again
                  </button>
                </div>
              ) : isLoading || !insights ? (
                <p className="text-gray-dark text-sm" role="status">
                  Loading path insights...
                </p>
              ) : (
                <div aria-busy={isFetching}>
                  <PathInsightsView insights={insights} />
                </div>
              )}
            </>
          )}
        </ListPageBody>
      </ListPageShell>
    </>
  );
};

PathInsightsPage.getLayout = function getLayout(page: ReactElement) {
  return <MainLayout>{page}</MainLayout>;
};

PathInsightsPage.theme = function getTheme() {
  return THEME_BLUE;
};

export default PathInsightsPage;
