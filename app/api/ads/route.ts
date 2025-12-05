import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const requestSchema = z.object({
  query: z.string().min(2, "Query must be at least 2 characters."),
  searchMode: z.enum(["keyword", "page"]),
  country: z
    .array(z.string().length(2, "Use two letter country codes."))
    .max(5)
    .optional(),
  limit: z.number().min(1).max(50).optional(),
  includeInactive: z.boolean().optional(),
});

const FIELDS =
  [
    "ad_creative_body",
    "ad_creative_link_title",
    "ad_creative_link_description",
    "ad_creative_link_caption",
    "ad_delivery_start_time",
    "ad_delivery_stop_time",
    "impressions",
    "spend",
    "page_id",
    "page_name",
    "ad_snapshot_url",
    "currency",
    "region_distribution",
  ].join(",");

interface FacebookAd {
  ad_creative_body?: string;
  ad_delivery_start_time?: string;
  ad_delivery_stop_time?: string;
  ad_snapshot_url?: string;
  ad_creative_link_title?: string;
  ad_creative_link_description?: string;
  ad_creative_link_caption?: string;
  page_id?: string;
  page_name?: string;
  impressions?: string;
  spend?: string;
  currency?: string;
  region_distribution?: Array<{ region: string; percentage: number }>;
}

const GRAPH_ENDPOINT = "https://graph.facebook.com/v19.0/ads_archive";

function extractKeywords(text: string | undefined, take = 5) {
  if (!text) return [];
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 4);

  const frequency = new Map<string, number>();
  for (const word of words) {
    frequency.set(word, (frequency.get(word) ?? 0) + 1);
  }

  return Array.from(frequency.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, take)
    .map(([keyword]) => keyword);
}

function pickDominantRegions(
  distribution: FacebookAd["region_distribution"] | undefined,
  take = 3,
) {
  if (!distribution) return [];
  return [...distribution]
    .sort((a, b) => b.percentage - a.percentage)
    .slice(0, take)
    .map((region) => region.region);
}

function buildSuggestion(
  ad: FacebookAd | undefined,
  preferredKeywords: string[],
) {
  const fallback = {
    headline: "Outperform the competition with an engaging offer",
    primaryText:
      "Showcase your unique value proposition, focus on one high-impact benefit, and use social proof to build confidence.",
    callToAction: "Learn More",
    rationale:
      "Competitor ads emphasize clarity and urgency. Keep the copy tight, highlight one compelling benefit, and pair it with a confident CTA.",
  };

  if (!ad) return fallback;

  const pageName = ad.page_name ?? "your competitor";
  const copy = ad.ad_creative_body ?? "";
  const firstSentence = copy.split(/[.!?]/).map((s) => s.trim())[0];
  const hook = preferredKeywords[0]
    ? preferredKeywords[0].replace(/\b\w/, (c) => c.toUpperCase())
    : "value";

  return {
    headline: `Beat ${pageName} with a ${hook}-first message`,
    primaryText:
      firstSentence && firstSentence.length > 20
        ? `Your audience is searching for ${hook}. Lead with a bold promise, quickly validate it with proof, and close with a confident CTA.`
        : `Lead with your strongest benefit, reinforce it with proof, and tell viewers exactly what comes next. Mirror ${pageName}'s pacing but deliver a sharper hook.`,
    callToAction:
      ad.ad_creative_link_title?.toUpperCase() === ad.ad_creative_link_title
        ? ad.ad_creative_link_title
        : "Learn More",
    rationale: `This suggestion mirrors the framing used by ${pageName} while centering your own differentiator. Focus on ${preferredKeywords
      .slice(0, 3)
      .join(", ")} and create assets that match the tone but push a clearer promise.`,
  };
}

export async function POST(req: NextRequest) {
  let payload: z.infer<typeof requestSchema>;
  try {
    payload = requestSchema.parse(await req.json());
  } catch (error) {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 },
    );
  }

  const accessToken = process.env.FACEBOOK_AD_LIBRARY_TOKEN;
  if (!accessToken) {
    return NextResponse.json(
      {
        error:
          "Missing FACEBOOK_AD_LIBRARY_TOKEN environment variable. Add it to your deployment to enable the agent.",
      },
      { status: 500 },
    );
  }

  const params = new URLSearchParams({
    access_token: accessToken,
    fields: FIELDS,
    limit: String(payload.limit ?? 12),
  });

  if (payload.includeInactive) {
    params.set("ad_active_status", "ALL");
  } else {
    params.set("ad_active_status", "ACTIVE");
  }

  if (payload.searchMode === "keyword") {
    params.set("search_terms", payload.query);
  } else {
    params.set("search_page_ids", payload.query);
  }

  if (payload.country?.length) {
    params.set("ad_reached_countries", payload.country.join(","));
  }

  params.set("ad_type", "ALL");

  const response = await fetch(`${GRAPH_ENDPOINT}?${params.toString()}`);

  if (!response.ok) {
    const errorBody = await response.text();
    return NextResponse.json(
      {
        error: "Failed to query Facebook Ad Library.",
        details: errorBody,
      },
      { status: 502 },
    );
  }

  const result = (await response.json()) as {
    data?: FacebookAd[];
  };

  const ads = result.data ?? [];
  const sortedAds = [...ads].sort((a, b) => {
    const leftTime = a.ad_delivery_start_time
      ? Date.parse(a.ad_delivery_start_time)
      : 0;
    const rightTime = b.ad_delivery_start_time
      ? Date.parse(b.ad_delivery_start_time)
      : 0;
    return rightTime - leftTime;
  });

  const enriched = sortedAds
    .map((ad) => {
      const keywords = extractKeywords(ad.ad_creative_body, 6);
      return {
        id: `${ad.page_id ?? "unknown"}-${ad.ad_delivery_start_time ?? "na"}`,
        pageName: ad.page_name ?? "Unknown page",
      body: ad.ad_creative_body ?? "",
      headline: ad.ad_creative_link_title ?? "",
      description: ad.ad_creative_link_description ?? "",
      caption: ad.ad_creative_link_caption ?? "",
      startTime: ad.ad_delivery_start_time ?? "",
      stopTime: ad.ad_delivery_stop_time ?? "",
      snapshotUrl: ad.ad_snapshot_url ?? "",
      impressions: ad.impressions ?? "",
      spend: ad.spend ?? "",
      currency: ad.currency ?? "",
      keywords,
      dominantRegions: pickDominantRegions(ad.region_distribution),
    };
    })
    .sort((left, right) => {
      const leftTime = left.startTime ? Date.parse(left.startTime) : 0;
      const rightTime = right.startTime ? Date.parse(right.startTime) : 0;
      return rightTime - leftTime;
    });

  const allKeywords = enriched.flatMap((item) => item.keywords);
  const keywordFrequency = new Map<string, number>();
  for (const keyword of allKeywords) {
    keywordFrequency.set(keyword, (keywordFrequency.get(keyword) ?? 0) + 1);
  }
  const aggregatedKeywords = Array.from(keywordFrequency.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([keyword, count]) => ({ keyword, count }));

  const suggestedAd = buildSuggestion(
    sortedAds[0],
    aggregatedKeywords.map((k) => k.keyword),
  );

  return NextResponse.json({
    ads: enriched,
    insights: {
      totalAds: enriched.length,
      keywords: aggregatedKeywords,
      firstSeen: enriched[0]?.startTime ?? null,
      topRegions: enriched[0]?.dominantRegions ?? [],
    },
    suggestedAd,
  });
}
