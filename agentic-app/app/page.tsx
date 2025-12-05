'use client';

import { FormEvent, useMemo, useState } from "react";
import styles from "./page.module.css";

type EnrichedAd = {
  id: string;
  pageName: string;
  body: string;
  headline: string;
  description: string;
  caption: string;
  startTime: string;
  stopTime: string;
  snapshotUrl: string;
  impressions: string;
  spend: string;
  currency: string;
  keywords: string[];
  dominantRegions: string[];
};

type InsightResponse = {
  totalAds: number;
  keywords: { keyword: string; count: number }[];
  firstSeen: string | null;
  topRegions: string[];
};

type SuggestedAd = {
  headline: string;
  primaryText: string;
  callToAction: string;
  rationale: string;
};

type ApiResponse = {
  ads: EnrichedAd[];
  insights: InsightResponse;
  suggestedAd: SuggestedAd;
};

const getCountryList = (input: string) =>
  input
    .split(",")
    .map((code) => code.trim().toUpperCase())
    .filter((code) => code.length === 2);

const formatDate = (input?: string) => {
  if (!input) return "—";
  const date = new Date(input);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

export default function Home() {
  const [query, setQuery] = useState("");
  const [searchMode, setSearchMode] = useState<"keyword" | "page">("keyword");
  const [countries, setCountries] = useState("");
  const [includeInactive, setIncludeInactive] = useState(false);
  const [limit, setLimit] = useState(12);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ApiResponse | null>(null);

  const keywordSummary = useMemo(() => {
    if (!result) return "";
    if (!result.insights.keywords.length) return "No strong keyword pattern yet.";
    const top = result.insights.keywords
      .slice(0, 3)
      .map((item) => `${item.keyword} (${item.count})`);
    return `Most repeated hooks: ${top.join(", ")}`;
  }, [result]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch("/api/ads", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          query,
          searchMode,
          country: getCountryList(countries),
          limit,
          includeInactive,
        }),
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.error ?? "Request failed.");
      }

      const payload = (await response.json()) as ApiResponse;
      setResult(payload);
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Unknown error occurred.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <header className={styles.header}>
          <div>
            <h1>Competitor Ad Intelligence</h1>
            <p>
              Track live Facebook Ad Library entries for rival brands and turn
              their best hooks into ready-to-test copy.
            </p>
          </div>
          <div className={styles.tag}>FB Ads Agent</div>
        </header>

        <section className={styles.panel}>
          <form className={styles.form} onSubmit={handleSubmit}>
            <div className={styles.fieldGroup}>
              <label htmlFor="query">
                Search query
                <span>
                  {searchMode === "keyword"
                    ? " (brand, product, promise...)"
                    : " (page ID from Facebook)"}
                </span>
              </label>
              <input
                id="query"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={
                  searchMode === "keyword"
                    ? "e.g. running shoes, acme fitness"
                    : "e.g. 123456789101112"
                }
                required
              />
            </div>

            <div className={styles.row}>
              <div className={styles.fieldGroup}>
                <label htmlFor="mode">Mode</label>
                <select
                  id="mode"
                  value={searchMode}
                  onChange={(event) =>
                    setSearchMode(event.target.value as "keyword" | "page")
                  }
                >
                  <option value="keyword">Keyword</option>
                  <option value="page">Page ID</option>
                </select>
              </div>
              <div className={styles.fieldGroup}>
                <label htmlFor="countries">
                  Country filters <span>(comma separated)</span>
                </label>
                <input
                  id="countries"
                  value={countries}
                  onChange={(event) => setCountries(event.target.value)}
                  placeholder="US, CA, AU"
                />
              </div>
              <div className={styles.fieldGroup}>
                <label htmlFor="limit">Max ads</label>
                <input
                  id="limit"
                  type="number"
                  min={1}
                  max={50}
                  value={limit}
                  onChange={(event) => setLimit(Number(event.target.value))}
                />
              </div>
            </div>

            <label className={styles.checkbox}>
              <input
                type="checkbox"
                checked={includeInactive}
                onChange={(event) => setIncludeInactive(event.target.checked)}
              />
              Include inactive ads
            </label>

            <button
              type="submit"
              className={styles.submit}
              disabled={loading || !query.trim()}
            >
              {loading ? "Scanning…" : "Scan competitor ads"}
            </button>
          </form>

          {error && <div className={styles.error}>{error}</div>}
        </section>

        {result && (
          <>
            <section className={styles.overview}>
              <div>
                <h2>Signals</h2>
                <ul>
                  <li>
                    <strong>{result.insights.totalAds}</strong> ads in scope
                  </li>
                  <li>{keywordSummary}</li>
                  <li>
                    First seen: {formatDate(result.insights.firstSeen ?? "")}
                  </li>
                  <li>
                    Focus regions:{" "}
                    {result.insights.topRegions.length
                      ? result.insights.topRegions.join(", ")
                      : "n/a"}
                  </li>
                </ul>
              </div>
              <div className={styles.suggestion}>
                <h3>Ready-to-Test Idea</h3>
                <p className={styles.suggestionHeadline}>
                  {result.suggestedAd.headline}
                </p>
                <p>{result.suggestedAd.primaryText}</p>
                <div className={styles.callout}>
                  CTA: <span>{result.suggestedAd.callToAction}</span>
                </div>
                <p className={styles.rationale}>
                  Why this works: {result.suggestedAd.rationale}
                </p>
              </div>
            </section>

            <section className={styles.grid}>
              {result.ads.map((ad) => (
                <article key={ad.id} className={styles.card}>
                  <header>
                    <h4>{ad.pageName}</h4>
                    <time>{formatDate(ad.startTime)}</time>
                  </header>
                  {ad.headline && <h5>{ad.headline}</h5>}
                  <p>{ad.body || "No primary text provided."}</p>
                  <dl className={styles.meta}>
                    {ad.impressions && (
                      <div>
                        <dt>Impressions range</dt>
                        <dd>{ad.impressions}</dd>
                      </div>
                    )}
                    {ad.spend && (
                      <div>
                        <dt>Spend range</dt>
                        <dd>
                          {ad.spend} {ad.currency}
                        </dd>
                      </div>
                    )}
                    {ad.dominantRegions.length > 0 && (
                      <div>
                        <dt>Top regions</dt>
                        <dd>{ad.dominantRegions.join(", ")}</dd>
                      </div>
                    )}
                  </dl>
                  <footer className={styles.footer}>
                    <div className={styles.keywords}>
                      {ad.keywords.length
                        ? ad.keywords.map((keyword) => (
                            <span key={keyword}>{keyword}</span>
                          ))
                        : "No signals yet"}
                    </div>
                    {ad.snapshotUrl && (
                      <a
                        href={ad.snapshotUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        View snapshot
                      </a>
                    )}
                  </footer>
                </article>
              ))}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
