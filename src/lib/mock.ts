import type {
  Compendium,
  Interview,
  LearnerProfile,
  Module,
  ResourceGroup,
  VideoItem,
} from "./types";

/**
 * Realistic canned data so the full flow works before any API keys are set.
 * Uses long-lived, popular, embeddable YouTube course IDs purely as
 * placeholders — a real generation replaces these with curated results.
 */

export function mockInterview(skill: string): Interview {
  return {
    unclear: false,
    blocked: false,
    message: "",
    questions: [
      {
        id: "level",
        text: `Jaki jest Twój obecny poziom w temacie „${skill}”?`,
        type: "single_select",
        options: ["Zaczynam od zera", "Coś już umiem", "Jestem zaawansowany"],
        maps: "level",
      },
      {
        id: "hours",
        text: "Ile czasu możesz poświęcić na naukę tygodniowo?",
        type: "single_select",
        options: ["1–2 godziny", "3–5 godzin", "6–10 godzin", "10+ godzin"],
        maps: "hoursPerWeek",
      },
      {
        id: "context",
        text: "W jakim kontekście chcesz to wykorzystać?",
        type: "single_select",
        options: ["Hobby", "Praca", "Własny projekt", "Studia / szkoła"],
        maps: "preferences",
      },
      {
        id: "goal",
        text: `Co konkretnie chcesz osiągnąć w temacie „${skill}”? Opisz własnymi słowami.`,
        type: "text",
        options: [],
        maps: "goal",
      },
      {
        id: "prefs",
        text: "Jak wolisz się uczyć?",
        type: "single_select",
        options: ["Krótkie filmy", "Pełne kursy", "Praktyczne projekty", "Bez różnicy"],
        maps: "preferences",
      },
    ],
  };
}

const VIDEO_POOL: Omit<VideoItem, "whyThisVideo">[] = [
  { youtubeId: "rfscVS0vtbw", title: "Kurs wprowadzający — pełne podstawy", channel: "freeCodeCamp", durationSec: 15600, viewCount: 42_000_000, publishedAt: "2019-02-18T00:00:00Z", thumbnail: "https://i.ytimg.com/vi/rfscVS0vtbw/hqdefault.jpg" },
  { youtubeId: "PkZNo7MFNFg", title: "Kompletny kurs dla początkujących", channel: "freeCodeCamp", durationSec: 12480, viewCount: 15_000_000, publishedAt: "2018-12-10T00:00:00Z", thumbnail: "https://i.ytimg.com/vi/PkZNo7MFNFg/hqdefault.jpg" },
  { youtubeId: "W6NZfCO5SIk", title: "Szybkie wprowadzenie w praktyce", channel: "Programming with Mosh", durationSec: 3600, viewCount: 11_000_000, publishedAt: "2018-07-05T00:00:00Z", thumbnail: "https://i.ytimg.com/vi/W6NZfCO5SIk/hqdefault.jpg" },
  { youtubeId: "kqtD5dpn9C8", title: "Poziom średniozaawansowany krok po kroku", channel: "Programming with Mosh", durationSec: 21600, viewCount: 9_000_000, publishedAt: "2020-09-16T00:00:00Z", thumbnail: "https://i.ytimg.com/vi/kqtD5dpn9C8/hqdefault.jpg" },
  { youtubeId: "zJSY8tbf_ys", title: "Praktyczny projekt od podstaw", channel: "freeCodeCamp", durationSec: 7200, viewCount: 6_500_000, publishedAt: "2021-01-11T00:00:00Z", thumbnail: "https://i.ytimg.com/vi/zJSY8tbf_ys/hqdefault.jpg" },
  { youtubeId: "Ke90Tje7VS0", title: "Zaawansowane wzorce i dobre praktyki", channel: "Programming with Mosh", durationSec: 5400, viewCount: 4_200_000, publishedAt: "2020-11-18T00:00:00Z", thumbnail: "https://i.ytimg.com/vi/Ke90Tje7VS0/hqdefault.jpg" },
];

const MODULE_TITLES = [
  "Fundamenty i konfiguracja",
  "Podstawowe pojęcia w praktyce",
  "Pierwszy realny projekt",
  "Poziom średniozaawansowany",
  "Dobre praktyki i wzorce",
  "Projekt końcowy",
];

export function mockModules(skill: string): Module[] {
  return MODULE_TITLES.map((title, i) => {
    const base = VIDEO_POOL[i % VIDEO_POOL.length];
    return {
      id: `m${i + 1}`,
      title,
      learningGoal: `Opanuj: ${title.toLowerCase()} w kontekście „${skill}”.`,
      keyPoints: [
        `Najważniejsza idea modułu „${title}” w praktyce.`,
        "Typowy błąd początkujących i jak go uniknąć.",
        "Jedno ćwiczenie utrwalające materiał.",
      ],
      order: i,
      videos: [
        {
          ...base,
          whyThisVideo:
            "Wybrany jako demonstracja — po dodaniu kluczy API film zostanie dobrany realnie pod ten cel.",
        },
      ],
    };
  });
}

export function mockSummary(skill: string): string {
  return `Przykładowa ścieżka nauki „${skill}” w 6 modułach — od podstaw do projektu końcowego.`;
}

export function mockCompendium(skill: string): Compendium {
  return {
    overview: `„${skill}” to temat, który najlepiej opanować łącząc uporządkowaną teorię z praktyką. To przykładowe kompendium — po dodaniu kluczy API zostanie wygenerowane realnie pod Twój profil i cel.`,
    keyConcepts: [
      { term: "Fundamenty", explanation: "Podstawowe pojęcia, bez których dalsze moduły nie mają sensu." },
      { term: "Praktyka", explanation: "Nauka przez robienie — projekty ważniejsze niż bierne oglądanie." },
      { term: "Iteracja", explanation: "Regularne, krótkie sesje biją rzadkie maratony nauki." },
    ],
    howToLearn:
      "Ucz się po kolei, po każdym module wykonaj małe ćwiczenie, a co tydzień wracaj do wcześniejszego materiału, aby go utrwalić.",
  };
}

export function mockResources(skill: string): ResourceGroup[] {
  return [
    {
      kind: "article",
      items: [
        {
          kind: "article",
          title: `Przykładowy artykuł naukowy o „${skill}”`,
          url: "https://doi.org/10.0000/example",
          source: "Journal of Examples",
          description: "Demonstracyjna pozycja — realne artykuły pochodzą z Crossref/arXiv.",
          meta: { authors: "A. Kowalski, B. Nowak", year: 2023, citations: 42 },
        },
      ],
    },
    {
      kind: "podcast",
      items: [
        {
          kind: "podcast",
          title: `Podcast o „${skill}”`,
          url: "https://podcasts.apple.com/example",
          source: "Example Media",
          description: "Demonstracyjna pozycja — realne podcasty pochodzą z iTunes.",
          meta: { durationLabel: "120 odcinków" },
        },
      ],
    },
  ];
}

export const MOCK_PROFILE_DEFAULT: Omit<LearnerProfile, "skill"> = {
  level: "beginner",
  goal: "",
  hoursPerWeek: 5,
  language: "pl",
  preferences: [],
  responses: [],
};
