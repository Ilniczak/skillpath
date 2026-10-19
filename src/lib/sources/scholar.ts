import { cached, hashKey } from "../cache";
import type { Resource } from "../types";

/**
 * Scientific-article sources. Both APIs are free, keyless, and return real,
 * citable URLs (DOI links / arXiv abstract pages) — so nothing here is ever
 * hallucinated. Results are cached per query for a week (see cache.ts).
 *
 * Consistent with the rest of the pipeline: on any failure or no on-topic hit
 * we return [] rather than inventing filler.
 */

const TTL = 60 * 60 * 24 * 7; // 7 days
const UA = "SkillPath/1.0 (learning-path builder; mailto:hello@skillpath.app)";

/* --------------------------------- Crossref -------------------------------- */

interface CrossrefItem {
  DOI?: string;
  URL?: string;
  title?: string[];
  "container-title"?: string[];
  author?: { given?: string; family?: string }[];
  issued?: { "date-parts"?: number[][] };
  "is-referenced-by-count"?: number;
  type?: string;
  abstract?: string;
}

function crossrefToResource(it: CrossrefItem): Resource | null {
  const title = it.title?.[0]?.trim();
  const url = it.URL || (it.DOI ? `https://doi.org/${it.DOI}` : "");
  if (!title || !url) return null;

  const authors = (it.author ?? [])
    .slice(0, 3)
    .map((a) => [a.given, a.family].filter(Boolean).join(" "))
    .filter(Boolean)
    .join(", ");
  const year = it.issued?.["date-parts"]?.[0]?.[0];
  // Crossref abstracts arrive as JATS XML — strip tags for a plain summary
  const description = (it.abstract ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 400);

  return {
    kind: "article",
    title,
    url,
    source: it["container-title"]?.[0] ?? "Crossref",
    description,
    meta: {
      ...(authors ? { authors } : {}),
      ...(typeof year === "number" ? { year } : {}),
      ...(typeof it["is-referenced-by-count"] === "number"
        ? { citations: it["is-referenced-by-count"] }
        : {}),
    },
  };
}

async function crossref(query: string, limit: number): Promise<Resource[]> {
  const params = new URLSearchParams({
    query,
    rows: String(limit),
    // prefer well-cited scholarly work; journal-article filter drops junk
    filter: "type:journal-article",
    select: "DOI,URL,title,container-title,author,issued,is-referenced-by-count,type,abstract",
    sort: "relevance",
  });
  const res = await fetch(`https://api.crossref.org/works?${params}`, {
    headers: { "User-Agent": UA },
  });
  if (!res.ok) throw new Error(`Crossref ${res.status}`);
  const data = (await res.json()) as { message?: { items?: CrossrefItem[] } };
  return (data.message?.items ?? [])
    .map(crossrefToResource)
    .filter((r): r is Resource => r !== null);
}

/* ----------------------------------- arXiv --------------------------------- */

/** arXiv returns Atom XML; a light regex extraction is enough for our fields. */
function parseArxiv(xml: string): Resource[] {
  const entries = xml.split(/<entry>/).slice(1);
  const out: Resource[] = [];
  for (const raw of entries) {
    const entry = raw.split(/<\/entry>/)[0];
    const pick = (tag: string) =>
      entry
        .match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`))?.[1]
        ?.replace(/\s+/g, " ")
        .trim();
    const title = pick("title");
    // the <id> is the canonical abstract URL, e.g. http://arxiv.org/abs/1234.5678v1
    const url = pick("id");
    if (!title || !url) continue;
    const authors = [...entry.matchAll(/<name>([\s\S]*?)<\/name>/g)]
      .map((m) => m[1].trim())
      .slice(0, 3)
      .join(", ");
    const year = Number(pick("published")?.slice(0, 4)) || undefined;
    out.push({
      kind: "article",
      title,
      url: url.replace(/^http:/, "https:"),
      source: "arXiv",
      description: (pick("summary") ?? "").slice(0, 400),
      meta: {
        ...(authors ? { authors } : {}),
        ...(year ? { year } : {}),
      },
    });
  }
  return out;
}

async function arxiv(query: string, limit: number): Promise<Resource[]> {
  const params = new URLSearchParams({
    search_query: `all:${query}`,
    start: "0",
    max_results: String(limit),
    sortBy: "relevance",
  });
  const res = await fetch(`https://export.arxiv.org/api/query?${params}`, {
    headers: { "User-Agent": UA },
  });
  if (!res.ok) throw new Error(`arXiv ${res.status}`);
  return parseArxiv(await res.text());
}

/* --------------------------------- combined -------------------------------- */

/**
 * Find scholarly articles for a topic. Crossref (broad, cross-discipline) is
 * primary; arXiv backfills technical/scientific niches. De-duped by URL and
 * capped. Either source failing must not sink the other.
 */
export async function findArticles(query: string, limit = 6): Promise<Resource[]> {
  const key = `res:articles:${hashKey(query, limit)}`;
  return cached(key, TTL, async () => {
    const [cr, ax] = await Promise.allSettled([
      crossref(query, limit),
      arxiv(query, Math.ceil(limit / 2)),
    ]);
    const merged: Resource[] = [];
    const seen = new Set<string>();
    const add = (r: Resource) => {
      const k = r.url.toLowerCase();
      if (seen.has(k)) return;
      seen.add(k);
      merged.push(r);
    };
    if (cr.status === "fulfilled") cr.value.forEach(add);
    else console.error("Crossref lookup failed", cr.reason);
    if (ax.status === "fulfilled") ax.value.forEach(add);
    else console.error("arXiv lookup failed", ax.reason);
    return merged.slice(0, limit);
  });
}
