import { logger } from "../lib/logger";

export interface RawSignal {
  platform: "reddit" | "twitter" | "product_hunt" | "google_trends" | "web";
  url: string;
  title: string;
  content: string;
  author?: string;
  engagement: number;
  scrapedAt: string;
}

const REDDIT_USER_AGENT = "IdeaFlow/1.0 (startup idea discovery bot)";

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: { "User-Agent": REDDIT_USER_AGENT },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

async function scrapeSubredditSearch(subreddit: string, query: string, sort = "new", time = "week"): Promise<RawSignal[]> {
  try {
    const encoded = encodeURIComponent(query);
    const url = `https://www.reddit.com/r/${subreddit}/search.json?q=${encoded}&sort=${sort}&t=${time}&limit=50&restrict_sr=1`;
    const data = await fetchJson(url) as { data?: { children?: { data: { title: string; selftext: string; permalink: string; author: string; score: number; url: string } }[] } };
    const children = data?.data?.children ?? [];
    return children.map((c) => ({
      platform: "reddit" as const,
      url: `https://www.reddit.com${c.data.permalink}`,
      title: c.data.title,
      content: c.data.selftext?.slice(0, 500) || c.data.title,
      author: c.data.author,
      engagement: c.data.score,
      scrapedAt: new Date().toISOString(),
    }));
  } catch (err) {
    logger.error({ err, subreddit, query }, "Reddit search scrape failed");
    return [];
  }
}

async function scrapeSubredditNew(subreddit: string): Promise<RawSignal[]> {
  try {
    const url = `https://www.reddit.com/r/${subreddit}/new.json?limit=50`;
    const data = await fetchJson(url) as { data?: { children?: { data: { title: string; selftext: string; permalink: string; author: string; score: number } }[] } };
    const children = data?.data?.children ?? [];
    return children.map((c) => ({
      platform: "reddit" as const,
      url: `https://www.reddit.com${c.data.permalink}`,
      title: c.data.title,
      content: c.data.selftext?.slice(0, 500) || c.data.title,
      author: c.data.author,
      engagement: c.data.score,
      scrapedAt: new Date().toISOString(),
    }));
  } catch (err) {
    logger.error({ err, subreddit }, "Reddit new scrape failed");
    return [];
  }
}

async function scrapeProductHunt(): Promise<RawSignal[]> {
  try {
    const url = "https://www.producthunt.com/feed";
    const res = await fetch(url, { headers: { "User-Agent": REDDIT_USER_AGENT } });
    if (!res.ok) return [];
    const xml = await res.text();
    const items: RawSignal[] = [];
    const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
    for (const item of itemMatches.slice(0, 20)) {
      const titleMatch = item.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>/) || item.match(/<title>(.*?)<\/title>/);
      const linkMatch = item.match(/<link>(.*?)<\/link>/);
      const descMatch = item.match(/<description><!\[CDATA\[(.*?)\]\]><\/description>/) || item.match(/<description>(.*?)<\/description>/);
      if (titleMatch && linkMatch) {
        items.push({
          platform: "product_hunt",
          url: linkMatch[1].trim(),
          title: titleMatch[1].trim(),
          content: descMatch?.[1]?.replace(/<[^>]+>/g, "").slice(0, 500) || titleMatch[1].trim(),
          engagement: 0,
          scrapedAt: new Date().toISOString(),
        });
      }
    }
    return items;
  } catch (err) {
    logger.error({ err }, "Product Hunt scrape failed");
    return [];
  }
}

export async function collectSignals(): Promise<RawSignal[]> {
  logger.info("Starting signal collection from all sources");

  const jobs: Promise<RawSignal[]>[] = [
    scrapeSubredditNew("SomebodyMakeThis"),
    scrapeSubredditNew("startupideas"),
    scrapeSubredditSearch("entrepreneur", "I wish there was", "hot", "week"),
    scrapeSubredditSearch("startups", "nobody has built", "hot", "week"),
    scrapeSubredditSearch("smallbusiness", "there should be an app", "new", "week"),
    scrapeSubredditSearch("technology", "I hate that there is no", "hot", "week"),
    scrapeSubredditSearch("productivity", "I wish someone would make", "hot", "week"),
    scrapeSubredditSearch("SomebodyMakeThis", "", "hot", "month"),
    scrapeSubredditSearch("startupideas", "", "hot", "month"),
    scrapeProductHunt(),
  ];

  const results = await Promise.allSettled(jobs);
  const signals: RawSignal[] = [];

  for (const result of results) {
    if (result.status === "fulfilled") {
      signals.push(...result.value);
    }
  }

  logger.info({ count: signals.length }, "Signal collection complete");
  return signals;
}
