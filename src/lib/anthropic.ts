import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { env } from "./env";
import {
  InterviewSchema,
  CurriculumSchema,
  type Interview,
  type Curriculum,
  type LearnerProfile,
  type VideoCandidate,
  type Level,
} from "./types";

let client: Anthropic | null = null;
function getClient(): Anthropic {
  if (!client) client = new Anthropic({ apiKey: env.anthropicKey });
  return client;
}

/** Pull the first JSON object/array out of a model response and parse it. */
function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : text;
  const start = body.search(/[[{]/);
  if (start === -1) throw new Error("No JSON found in model response");
  // walk from the first bracket to its matching close
  const open = body[start];
  const close = open === "{" ? "}" : "]";
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < body.length; i++) {
    const ch = body[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) return JSON.parse(body.slice(start, i + 1));
    }
  }
  throw new Error("Unbalanced JSON in model response");
}

async function completeJson<T>(
  system: string,
  user: string,
  schema: z.ZodType<T>,
  maxTokens = 2000,
  model: string = env.anthropicModel
): Promise<T> {
  const res = await getClient().messages.create({
    model,
    max_tokens: maxTokens,
    system: `${system}\n\nOdpowiadaj wyłącznie surowym obiektem JSON — bez markdown, bez komentarza, bez tekstu przed ani po.`,
    messages: [{ role: "user", content: user }],
  });
  const text = res.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
  return schema.parse(extractJson(text));
}

/* --------------------------------- interview -------------------------------- */

export async function generateInterview(
  skill: string,
  language: string
): Promise<Interview> {
  const system = `Jesteś doradcą edukacyjnym. Twoim zadaniem jest zadać 3–5 krótkich pytań, które pozwolą spersonalizować ścieżkę nauki umiejętności podanej przez użytkownika.
Zasady:
- Pytania mają być klikalne (single_select) tam gdzie to możliwe; użyj type "text" tylko dla celu nauki.
- Każde pytanie MUSI mieć pole "maps" o jednej z wartości: "level", "goal", "hoursPerWeek", "preferences".
- Dokładnie jedno pytanie z maps="level" i jedno z maps="goal".
- Opcje muszą być krótkie (1–4 słowa).
- Odpowiadaj wyłącznie w języku o kodzie "${language}".
- Zwróć TYLKO obiekt JSON, bez komentarza.`;

  const user = `Umiejętność: "${skill}".
Zwróć JSON w formacie:
{"questions":[{"id":"level","text":"...","type":"single_select","options":["...","..."],"maps":"level"}]}`;

  return completeJson(system, user, InterviewSchema, 1500, env.anthropicInterviewModel);
}

/* -------------------------------- curriculum -------------------------------- */

export async function generateCurriculum(
  profile: LearnerProfile
): Promise<Curriculum> {
  const system = `Jesteś projektantem programów nauczania. Na podstawie profilu ucznia zaprojektuj curriculum z 4–8 modułów w logicznej kolejności (od podstaw do zaawansowanych zagadnień, dopasowane do poziomu).
KLUCZOWE: dla każdego modułu podaj DOKŁADNIE 2 ZAPYTANIA WYSZUKIWANIA do YouTube (searchQueries) — NIE podawaj linków ani nazw konkretnych filmów. Zapytania po języku profilu, takie jakie realnie wpisałby uczeń:
1. pierwsze — konkretne zapytanie o temat tego modułu,
2. drugie — nastawione na znalezienie OBSZERNEGO, PEŁNEGO kursu obejmującego temat (użyj fraz typu "pełny kurs", "kompletny kurs", "od podstaw", "cały kurs").
Zwróć TYLKO obiekt JSON.`;

  const user = `Profil ucznia:
${JSON.stringify(profile, null, 2)}

Zwróć JSON:
{"summary":"jedno zdanie o ścieżce","modules":[{"title":"...","learningGoal":"...","searchQueries":["...","..."],"targetDurationMin":60,"difficulty":"beginner"}]}`;

  return completeJson(system, user, CurriculumSchema, 2500);
}

/* --------------------------------- re-ranking ------------------------------- */

const RerankSchema = z.object({
  picks: z
    .array(
      z.object({
        youtubeId: z.string(),
        whyThisVideo: z.string(),
      })
    )
    .min(1),
});

export async function rerankVideos(
  learningGoal: string,
  language: string,
  candidates: VideoCandidate[],
  count: number,
  context?: { skill?: string; difficulty?: Level; targetDurationMin?: number }
): Promise<{ youtubeId: string; whyThisVideo: string }[]> {
  const pairRoles =
    count === 2
      ? `
Dobierasz PARĘ o dwóch różnych rolach — filmy MUSZĄ się uzupełniać, nie dublować:
1. GŁÓWNY: obszerny, kompleksowy materiał pokrywający cały temat modułu — preferuj zdecydowanie dłuższe filmy (idealnie 60+ minut, pełny kurs/wykład). To fundament modułu.
2. UZUPEŁNIAJĄCY: wyraźnie krótszy materiał (kilka–kilkanaście minut) o innym charakterze: podsumowanie, ćwiczenie praktyczne, projekt do samodzielnego wykonania, szybka powtórka lub typowe błędy.
Zwróć picks w tej kolejności: najpierw GŁÓWNY, potem UZUPEŁNIAJĄCY. Nigdy nie wybieraj dwóch filmów o niemal identycznym zakresie i formie — jeśli kandydaci nie pozwalają zbudować dobrej pary, wybierz jeden najlepszy film zamiast dwóch podobnych.`
      : "";

  const skillGuard = context?.skill
    ? `
NAJWAŻNIEJSZA ZASADA: uczeń uczy się umiejętności "${context.skill}". ODRZUĆ każdego kandydata, który nie dotyczy tej umiejętności — nawet jeśli jego tytuł zawiera słowa pasujące do celu modułu (np. film o innym narzędziu, systemie czy dziedzinie, który przypadkiem używa podobnych słów). Lepiej zwrócić jeden film albo żadnego niż film nie na temat.`
    : "";

  const system = `Jesteś kuratorem materiałów edukacyjnych. Wybierasz najlepsze filmy YouTube dla konkretnego celu nauki.${skillGuard}
Kryteria: trafność do celu, jakość dydaktyczna, aktualność, popularność (proxy jakości).
Zwróć szczególną uwagę na dopasowanie do poziomu ucznia (nie wybieraj materiału zbyt zaawansowanego dla początkującego ani zbyt podstawowego dla zaawansowanego).${pairRoles}
Wybierz maksymalnie ${count} filmów (mniej, jeśli lista jest krótsza, nie da się zbudować zróżnicowanej pary lub część kandydatów jest nie na temat). Dla każdego napisz jedno zdanie uzasadnienia w języku "${language}" ("dlaczego ten film").
Używaj wyłącznie youtubeId z listy kandydatów. Zwróć TYLKO JSON.`;

  const list = candidates
    .map(
      (c, i) =>
        `${i + 1}. id=${c.youtubeId} | "${c.title}" | kanał: ${c.channel} | ${Math.round(
          c.durationSec / 60
        )} min | ${c.viewCount} wyśw. | ${c.publishedAt.slice(0, 10)}\n   opis: ${c.description.slice(0, 200)}`
    )
    .join("\n");

  const targetLine = context?.targetDurationMin
    ? `\nDocelowy czas na moduł: ok. ${context.targetDurationMin} min.`
    : "";
  const difficultyLine = context?.difficulty
    ? `\nPoziom ucznia dla tego modułu: ${context.difficulty}.`
    : "";

  const skillLine = context?.skill ? `\nUmiejętność (nadrzędny temat): "${context.skill}".` : "";

  const user = `Cel nauki modułu: "${learningGoal}"${skillLine}${difficultyLine}${targetLine}

Kandydaci:
${list}

Zwróć JSON: {"picks":[{"youtubeId":"...","whyThisVideo":"..."}]}`;

  const res = await completeJson(system, user, RerankSchema, 1800);
  return res.picks;
}
