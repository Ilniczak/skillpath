import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { env, MOCK_MODE } from "../env";
import { cacheGet, cached, hashKey } from "../cache";
import { getClient, extractJson } from "../anthropic";
import { ResourceSchema, type Resource, type ResourceKind } from "../types";

/**
 * Web-search-backed resources (websites/blogs and course/documentary series).
 *
 * Grounding rule — the heart of this module: Claude runs the Anthropic
 * `web_search` server tool, and we keep ONLY resources whose URL literally
 * appeared in a real `web_search_tool_result`. Anything the model writes with a
 * URL we didn't actually see returned by search is dropped. This preserves the
 * project-wide "never hand out a link we didn't verify" guarantee for the soft
 * categories, exactly as YouTube grounds the video links.
 *
 * Web search is a paid feature, so callers use this lazily (on demand) and the
 * results are cached per (skill, language, kind).
 */

const TTL = 60 * 60 * 24 * 7; // 7 days
const MAX_TOOL_TURNS = 4; // guard against pause_turn loops

const DEFAULT_LIMIT = 6;

/** whether the paid web-search path is enabled at all (never in demo mode) */
export const webSearchEnabled =
  env.webSearch && env.anthropicKey.length > 0 && !MOCK_MODE;

const cacheKey = (skill: string, language: string, kind: ResourceKind, limit: number) =>
  `res:web:${hashKey(kind, skill, language, limit)}`;

/** Already-paid-for results, or null. Lets the route serve them without
 *  spending anyone's daily allowance. */
export function peekWebResources(
  skill: string,
  language: string,
  kind: "website" | "series"
): Promise<Resource[] | null> {
  return cacheGet<Resource[]>(cacheKey(skill, language, kind, DEFAULT_LIMIT));
}

const WebPickSchema = z.object({
  items: z
    .array(
      z.object({
        title: z.string(),
        url: z.string(),
        source: z.string().default(""),
        description: z.string().default(""),
      })
    )
    .default([]),
});

function promptFor(kind: ResourceKind, skill: string, language: string) {
  const common = `Uczysz się umiejętności: "${skill}". Odpowiadaj po ${language}. Używaj narzędzia web_search, aby ZNALEŹĆ prawdziwe, aktualne źródła. NIGDY nie wymyślaj adresów URL — używaj wyłącznie linków, które faktycznie zwróciło wyszukiwanie.`;
  if (kind === "series") {
    return `${common}
Znajdź wartościowe SERIE i USTRUKTURYZOWANE KURSY o tym temacie: wieloczęściowe cykle, kursy online (np. platformy edukacyjne), serie artykułów lub odcinków prowadzące krok po kroku. Preferuj renomowane, kompletne materiały.`;
  }
  return `${common}
Znajdź najlepsze STRONY i BLOGI o tym temacie warte regularnego odwiedzania: dokumentacje, portale branżowe, blogi ekspertów, bazy wiedzy. Preferuj aktywne, wiarygodne źródła — nie przypadkowe pojedyncze artykuły.`;
}

/** Collect every URL that actually came back from a web_search_tool_result. */
function realUrlsFrom(content: Anthropic.ContentBlock[]): Set<string> {
  const urls = new Set<string>();
  for (const block of content) {
    if (block.type !== "web_search_tool_result") continue;
    const c = block.content;
    if (Array.isArray(c)) {
      for (const r of c) if (r.type === "web_search_result" && r.url) urls.add(r.url);
    }
  }
  return urls;
}

function textFrom(content: Anthropic.ContentBlock[]): string {
  return content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
}

/** Normalise for comparison so a trailing slash doesn't reject a real hit. */
const normUrl = (u: string) => u.trim().replace(/\/+$/, "").toLowerCase();

export async function findWebResources(
  skill: string,
  language: string,
  kind: "website" | "series",
  limit = DEFAULT_LIMIT
): Promise<Resource[]> {
  if (!webSearchEnabled) return [];
  return cached(cacheKey(skill, language, kind, limit), TTL, async () => {
    const client = getClient();
    const messages: Anthropic.MessageParam[] = [
      {
        role: "user",
        content: `${promptFor(kind, skill, language)}

Gdy zbierzesz wyniki, zwróć WYŁĄCZNIE surowy JSON (bez markdown, bez komentarza) w formacie:
{"items":[{"title":"...","url":"<dokładny URL z wyników wyszukiwania>","source":"nazwa strony/wydawcy","description":"jedno zdanie po ${language}, dlaczego warto"}]}
Maksymalnie ${limit} pozycji. Jeśli nic wartościowego nie znaleziono, zwróć {"items":[]}.`,
      },
    ];

    const seenUrls = new Set<string>();
    let finalText = "";
    for (let turn = 0; turn < MAX_TOOL_TURNS; turn++) {
      const res = await client.messages.create({
        model: env.anthropicModel,
        max_tokens: 4000,
        tools: [{ type: "web_search_20260209", name: "web_search", max_uses: 5 }],
        messages,
      });
      for (const u of realUrlsFrom(res.content)) seenUrls.add(normUrl(u));
      finalText = textFrom(res.content);
      // server-tool loop paused mid-search → resume by echoing the turn back
      if (res.stop_reason === "pause_turn") {
        messages.push({ role: "assistant", content: res.content });
        continue;
      }
      break;
    }

    let picks: z.infer<typeof WebPickSchema>;
    try {
      picks = WebPickSchema.parse(extractJson(finalText));
    } catch (err) {
      console.error(`Web-resource JSON parse failed for "${skill}" (${kind})`, err);
      return [];
    }

    // grounding gate: keep only links that really came back from search
    const out: Resource[] = [];
    const added = new Set<string>();
    for (const p of picks.items) {
      const norm = normUrl(p.url);
      if (!seenUrls.has(norm) || added.has(norm)) continue;
      const parsed = ResourceSchema.safeParse({
        kind,
        title: p.title,
        url: p.url,
        source: p.source,
        description: p.description,
        meta: {},
      });
      if (!parsed.success) continue;
      added.add(norm);
      out.push(parsed.data);
      if (out.length >= limit) break;
    }
    return out;
  });
}
