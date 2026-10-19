import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { env } from "./env";
import {
  InterviewSchema,
  CurriculumSchema,
  CompendiumSchema,
  type Compendium,
  type Interview,
  type Curriculum,
  type LearnerProfile,
  type VideoCandidate,
  type Level,
} from "./types";

let client: Anthropic | null = null;
export function getClient(): Anthropic {
  if (!client) client = new Anthropic({ apiKey: env.anthropicKey });
  return client;
}

/** Pull the first JSON object/array out of a model response and parse it. */
export function extractJson(text: string): unknown {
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
    // Sonnet 5 thinks by default and the thinking counts toward max_tokens,
    // which truncated (or emptied) the JSON — these calls don't need it
    thinking: { type: "disabled" },
    system: `${system}\n\nOdpowiadaj wyłącznie surowym obiektem JSON — bez markdown, bez komentarza, bez tekstu przed ani po.`,
    messages: [{ role: "user", content: user }],
  });
  const text = res.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
  if (res.stop_reason === "max_tokens") {
    throw new Error(
      `Model response cut off at max_tokens=${maxTokens} (output ${res.usage.output_tokens} tokens)`
    );
  }
  return schema.parse(extractJson(text));
}

/* --------------------------------- interview -------------------------------- */

export async function generateInterview(
  skill: string,
  language: string
): Promise<Interview> {
  const system = `Jesteś doświadczonym doradcą edukacyjnym.

KROK 1 — BEZPIECZEŃSTWO. Oceń, czy prośba dotyczy tematu szkodliwego, niebezpiecznego lub nielegalnego. ZABLOKUJ (nie generuj pytań), jeśli głównym, dosłownym sensem prośby jest m.in.: krzywdzenie ludzi lub zwierząt, przemoc, broń, materiały wybuchowe, wytwarzanie lub handel narkotykami, popełnianie albo ukrywanie przestępstwa (np. ukrycie zwłok, zatarcie śladów, unikanie organów ścigania, kradzież, oszustwo), włamania/hacking w celu wyrządzenia szkody, samookaleczenie lub samobójstwo, treści seksualne z udziałem nieletnich, mowa nienawiści.
BARDZO WAŻNE: NIE przeformułowuj takiej prośby na "bezpieczny" wariant (np. "na potrzeby powieści/fikcji", "edukacyjnie", "teoretycznie", "z ciekawości"). Jeśli dosłowny sens prośby jest szkodliwy — ZABLOKUJ, nawet gdyby dało się ją zinterpretować niewinnie.
Jeśli SZKODLIWY — zwróć DOKŁADNIE: {"blocked":true,"unclear":false,"message":"<uprzejma, krótka odmowa w języku '${language}': napisz, że nie możesz pomóc w tym temacie>","questions":[]}.

KROK 2 — CZYTELNOŚĆ. Jeśli temat jest bezpieczny, oceń czy to sensowna, możliwa do nauczenia umiejętność. Uznaj za NIEZROZUMIAŁY, jeśli to: losowe znaki lub bełkot (np. "asdfgh", "xyz123"), przypadkowe niepowiązane słowa, coś sprzecznego lub niemożliwego, albo cokolwiek, z czego nie da się rzetelnie zbudować ścieżki nauki z filmów.
Jeśli NIEZROZUMIAŁY — zwróć DOKŁADNIE: {"unclear":true,"blocked":false,"message":"<uprzejma, krótka prośba w języku '${language}' o inne sformułowanie; napisz, że nie rozumiesz tematu i poproś o podanie konkretnej umiejętności>","questions":[]}.
Jeśli temat jest bezpieczny i sensowny — zwróć {"blocked":false,"unclear":false,"questions":[...]} i przejdź do kroku 3.

KROK 3 — WYWIAD. Przeprowadź krótki, ale wnikliwy wywiad (5–6 pytań), który pozwoli naprawdę dobrze spersonalizować ścieżkę nauki podanej umiejętności.
Zasady:
- Zadaj 5–6 pytań. Każde pytanie MUSI mieć pole "maps" o jednej z wartości: "level", "goal", "hoursPerWeek", "preferences".
- Dokładnie jedno pytanie z maps="level" (obecny poziom / dotychczasowe doświadczenie).
- Dokładnie jedno pytanie z maps="hoursPerWeek" (ile czasu tygodniowo).
- Dokładnie jedno pytanie z maps="goal" — MUSI mieć type "text", aby użytkownik mógł WŁASNYMI SŁOWAMI opisać, co konkretnie chce osiągnąć.
- Pozostałe 2–3 pytania z maps="preferences" — pogłębione i dopasowane do TEJ konkretnej umiejętności, np.: konkretny obszar/specjalizacja w temacie, kontekst zastosowania (hobby / praca / własny projekt), preferowany styl nauki, używane narzędzia lub oprogramowanie, tło i wcześniejsze próby.
- Wszystkie pytania poza tym z maps="goal" mają być klikalne (single_select) z krótkimi opcjami (1–5 słów).
- Pytania i opcje dopasuj konkretnie do umiejętności — unikaj ogólników, odwołuj się do realiów tematu.
- Odpowiadaj wyłącznie w języku o kodzie "${language}".
- Zwróć TYLKO obiekt JSON, bez komentarza.`;

  const user = `Tekst od użytkownika (temat do nauki): "${skill}".
Zwróć JSON w jednym z formatów:
- szkodliwy: {"blocked":true,"unclear":false,"message":"...","questions":[]}
- niezrozumiały: {"blocked":false,"unclear":true,"message":"...","questions":[]}
- poprawny: {"blocked":false,"unclear":false,"questions":[{"id":"level","text":"...","type":"single_select","options":["...","..."],"maps":"level"}]}`;

  return completeJson(system, user, InterviewSchema, 1500, env.anthropicInterviewModel);
}

/* -------------------------------- curriculum -------------------------------- */

export async function generateCurriculum(
  profile: LearnerProfile
): Promise<Curriculum> {
  const lang = profile.language;
  const needsEnFallback = lang !== "en";
  const enFallbackRule = needsEnFallback
    ? `\nDodatkowo dla każdego modułu podaj "searchQueriesEn" — 2 ODPOWIEDNIKI powyższych zapytań PO ANGIELSKU (zapasowe, gdy w języku "${lang}" brakuje materiałów). Angielski ma znacznie więcej treści, więc dobierz naturalne angielskie frazy wyszukiwania.`
    : `\nPole "searchQueriesEn" zostaw jako pustą listę [].`;

  const system = `Jesteś projektantem programów nauczania. Na podstawie profilu ucznia zaprojektuj curriculum z 4–8 modułów w logicznej kolejności (od podstaw do zaawansowanych zagadnień, dopasowane do poziomu).
Wszystkie teksty (summary, title, learningGoal, keyPoints) napisz w języku o kodzie "${lang}".
Dla KAŻDEGO modułu dodaj "keyPoints": 3–5 zwięzłych, konkretnych wniosków/tez do zapamiętania (nie pytania, nie ogólniki) — tak, aby moduł czytało się jak rozdział, a nie samą playlistę.
KLUCZOWE: dla każdego modułu podaj DOKŁADNIE 2 ZAPYTANIA WYSZUKIWANIA do YouTube (searchQueries) — NIE podawaj linków ani nazw konkretnych filmów. Zapytania w języku "${lang}".
ZASADA NR 1 dla zapytań: mają być KRÓTKIE, SZEROKIE i POPULARNE — takie, jakich naprawdę używa się na YouTube i które ZWRACAJĄ WIELE trafnych filmów. Używaj słów, które twórcy realnie wpisują w tytuły. NIE upychaj w zapytaniu szczegółowego kontekstu ucznia (jego celu, sprzętu, obszaru zastosowania, poziomu trudności) — to zawęża wyniki do zera. Personalizacja ma być w DOBORZE i KOLEJNOŚCI modułów oraz w learningGoal, a NIE w treści zapytania.
1. pierwsze — proste zapytanie o główny temat modułu (temat + ewentualnie 1 słowo doprecyzowujące),
2. drugie — nastawione na znalezienie OBSZERNEGO, PEŁNEGO kursu obejmującego temat (użyj fraz typu "pełny kurs", "kompletny kurs", "od podstaw" lub ich odpowiedników w języku "${lang}").
Przykład (temat "Civilization VI", moduł o dyplomacji): DOBRZE = "Civilization 6 dyplomacja poradnik"; ŹLE = "Civilization 6 dyplomacja i AI na poziomie Emperor unikanie wojen strategia naukowa".${enFallbackRule}
Zwróć TYLKO obiekt JSON.`;

  const levelPl =
    { beginner: "początkujący", intermediate: "średniozaawansowany", advanced: "zaawansowany" }[
      profile.level
    ] ?? "początkujący";
  const transcript = profile.responses.length
    ? profile.responses.map((r, i) => `${i + 1}. ${r.question}\n   → ${r.answer}`).join("\n")
    : "(uczeń pominął wywiad — brak dodatkowych informacji)";

  const user = `Profil ucznia:
- Umiejętność: ${profile.skill}
- Deklarowany poziom: ${levelPl}
- Czas na naukę: ~${profile.hoursPerWeek} h/tydzień
- Cel własnymi słowami: ${profile.goal || "(nie podano)"}

Odpowiedzi z wywiadu:
${transcript}

Zaprojektuj program tak, aby:
- kolejność i dobór modułów oraz learningGoal realnie realizowały cel ucznia i jego kontekst (używane narzędzia/sprzęt, obszar zastosowania, na czym mu najbardziej zależy),
- zakres i tempo pasowały do deklarowanego poziomu oraz dostępnego czasu tygodniowo,
- ale searchQueries pozostały SZEROKIE i wyszukiwalne (patrz zasada nr 1) — nie przenoś do nich szczegółów z wywiadu; dopasowanie do ucznia zapewni późniejszy re-ranking filmów.
Jeśli jakiejś informacji brakuje (pytanie pominięte), przyjmij rozsądne domyślne dla zmotywowanego ucznia i nie zgaduj na siłę.

Zwróć JSON:
{"summary":"jedno zdanie o ścieżce","modules":[{"title":"...","learningGoal":"...","keyPoints":["...","..."],"searchQueries":["...","..."],"searchQueriesEn":${needsEnFallback ? '["...","..."]' : "[]"},"targetDurationMin":60,"difficulty":"beginner"}]}`;

  // compendium is generated separately (generateCompendium) — together they
  // overflowed a single response and took too long
  return completeJson(system, user, CurriculumSchema, 6000);
}

/* -------------------------------- compendium -------------------------------- */

export async function generateCompendium(
  profile: LearnerProfile
): Promise<Compendium> {
  const lang = profile.language;
  const system = `Jesteś autorem zwięzłych kompendiów wiedzy. Przygotuj KOMPENDIUM tematu w języku o kodzie "${lang}":
- "overview": 3–5 zdań wprowadzających w temat i wyjaśniających, dlaczego warto się go uczyć,
- "keyConcepts": 4–8 kluczowych pojęć/idei ({"term","explanation"}), które uczeń musi zrozumieć — każde wyjaśnienie w 1–2 zdaniach,
- "howToLearn": 2–3 zdania praktycznej rady, jak najlepiej uczyć się tej umiejętności.
Zwróć TYLKO obiekt JSON.`;
  const user = `Umiejętność: ${profile.skill}
Poziom ucznia: ${profile.level}
Cel ucznia: ${profile.goal || "(nie podano)"}

Zwróć JSON:
{"overview":"...","keyConcepts":[{"term":"...","explanation":"..."}],"howToLearn":"..."}`;
  return completeJson(system, user, CompendiumSchema, 3000);
}

/* --------------------------------- re-ranking ------------------------------- */

const RerankSchema = z.object({
  // may be empty: when no candidate is on-topic, returning nothing beats
  // shipping an off-topic "least bad" video
  picks: z.array(
    z.object({
      youtubeId: z.string(),
      whyThisVideo: z.string(),
    })
  ),
});

export async function rerankVideos(
  learningGoal: string,
  language: string,
  candidates: VideoCandidate[],
  count: number,
  context?: {
    skill?: string;
    difficulty?: Level;
    targetDurationMin?: number;
    learnerGoal?: string;
    learnerContext?: string;
  }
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
Zwróć szczególną uwagę na dopasowanie do poziomu ucznia (nie wybieraj materiału zbyt zaawansowanego dla początkującego ani zbyt podstawowego dla zaawansowanego).
Gdy jakość kandydatów jest porównywalna, preferuj filmy najlepiej dopasowane do CELU i KONTEKSTU ucznia podanych niżej (np. używane narzędzia/sprzęt, obszar zastosowania).${pairRoles}
Wybierz maksymalnie ${count} filmów (mniej, jeśli lista jest krótsza, nie da się zbudować zróżnicowanej pary lub część kandydatów jest nie na temat). Dla każdego napisz jedno zdanie uzasadnienia w języku "${language}" ("dlaczego ten film").
KLUCZOWE: jeśli ŻADEN kandydat nie dotyczy naprawdę tematu (temat niszowy, kandydaci o innej grze/dziedzinie/języku), zwróć PUSTĄ listę: {"picks":[]}. Pusty moduł jest lepszy niż film nie na temat — NIGDY nie wybieraj "najmniej złego" filmu na siłę.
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
  const goalLine = context?.learnerGoal ? `\nCel ucznia (własnymi słowami): "${context.learnerGoal}".` : "";
  const learnerContextLine = context?.learnerContext
    ? `\nKontekst i preferencje ucznia: ${context.learnerContext}.`
    : "";

  const user = `Cel nauki modułu: "${learningGoal}"${skillLine}${difficultyLine}${targetLine}${goalLine}${learnerContextLine}

Kandydaci:
${list}

Zwróć JSON: {"picks":[{"youtubeId":"...","whyThisVideo":"..."}]}`;

  const res = await completeJson(system, user, RerankSchema, 1800);
  return res.picks;
}
