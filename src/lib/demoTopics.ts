/**
 * The topics that have a hand-prepared path in demo mode. Kept apart from the
 * path content (demo.ts) so the browser only downloads this short list.
 */

/** true when the site was built without API keys or with SKILLPATH_MOCK=1
 *  (see next.config.ts) — readable in both the browser and on the server */
export const DEMO = process.env.NEXT_PUBLIC_DEMO === "1";

export const DEMO_TOPICS = [
  {
    slug: "davinci",
    label: "montaż w DaVinci Resolve",
    match: /da ?vinci|resolve|monta[żz]\S* (wideo|film)/i,
  },
  { slug: "python", label: "podstawy Pythona", match: /python/i },
  { slug: "gitara", label: "gra na gitarze", match: /gitar/i },
  { slug: "excel", label: "Excel dla analityków", match: /excel/i },
] as const;

export type DemoTopic = (typeof DEMO_TOPICS)[number];
export type DemoSlug = DemoTopic["slug"];

/** the prepared topic a typed skill refers to, if there is one */
export function findDemoTopic(skill: string): DemoTopic | undefined {
  return DEMO_TOPICS.find((t) => t.match.test(skill));
}
