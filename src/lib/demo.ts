import type { Compendium, Interview, LearnerProfile, Level, Module, Path, VideoItem } from "./types";
import { DEMO_TOPICS, findDemoTopic, type DemoSlug } from "./demoTopics";

/**
 * Demo mode: four paths prepared by hand, so the whole flow can be clicked
 * through without API keys, accounts or a database.
 *
 * The videos are real. Titles and channels come from YouTube's oEmbed, checked
 * on 2026-12-29 together with whether each video can be embedded. View counts
 * go stale, so they are left out (0 hides them in the UI).
 *
 * A demo path is never stored. Its id says everything needed to rebuild it
 * (`demo-python-b5` = Python, beginner, 5 h a week), so shared links keep
 * working on any server instance.
 */

const video = (
  youtubeId: string,
  title: string,
  channel: string,
  minutes: number,
  seconds: number,
  whyThisVideo: string
): VideoItem => ({
  youtubeId,
  title,
  channel,
  durationSec: minutes * 60 + seconds,
  viewCount: 0,
  publishedAt: "",
  thumbnail: `https://i.ytimg.com/vi/${youtubeId}/mqdefault.jpg`,
  whyThisVideo,
});

interface DemoContent {
  summary: string;
  compendium: Compendium;
  modules: Omit<Module, "id" | "order">[];
}

const CONTENT: Record<DemoSlug, DemoContent> = {
  python: {
    summary: "Od pierwszej linijki kodu do czterech małych projektów, które napiszesz samodzielnie.",
    compendium: {
      overview:
        "Python to język, w którym szybko dochodzi się do działającego programu. Na początek wystarczy kilka elementów: zmienne, warunki, pętle, listy i funkcje. Resztę dobiera się do tego, co chcesz zbudować.",
      keyConcepts: [
        { term: "Zmienna", explanation: "Nazwa, pod którą program pamięta jakąś wartość." },
        { term: "Pętla", explanation: "Powtarza ten sam fragment kodu dla kolejnych danych." },
        { term: "Lista", explanation: "Uporządkowany zbiór wartości, do którego można dopisywać." },
        { term: "Funkcja", explanation: "Kawałek kodu z nazwą. Piszesz go raz, a używasz wiele razy." },
        { term: "Moduł", explanation: "Plik z gotowym kodem, który dołączasz poleceniem import." },
      ],
      howToLearn:
        "Kod z filmu przepisuj ręcznie, zamiast go kopiować. Potem zmień w nim jedną rzecz i sprawdź, czy dobrze przewidujesz wynik.",
    },
    modules: [
      {
        title: "Pierwszy program",
        learningGoal: "Zainstalujesz Pythona i uruchomisz własny kod.",
        keyPoints: [
          "Zmienne i typy danych: tekst to nie to samo co liczba.",
          "Wcięcia mają w Pythonie znaczenie, wyznaczają bloki kodu.",
          "Komunikat o błędzie czytaj od ostatniej linijki.",
        ],
        videos: [
          video("BVZHxKL14T0", "Python od podstaw (#1) Programowanie w Pythonie. Zaczynamy!", "Pasja informatyki", 29, 33, "Pierwszy odcinek serii od podstaw. Pół godziny wystarczy, żeby zacząć."),
          video("eB3r2NQwNi4", "Python od podstaw [2024]", "Kamil Brzeziński", 209, 14, "Długi kurs w jednym filmie. Możesz do niego wracać przy kolejnych modułach."),
        ],
      },
      {
        title: "Listy i funkcje",
        learningGoal: "Poukładasz dane i przestaniesz powtarzać ten sam kod.",
        keyPoints: [
          "Elementy listy numeruje się od zera.",
          "Funkcja może przyjmować argumenty i zwracać wynik.",
          "Jeśli wklejasz ten sam kod trzeci raz, zrób z niego funkcję.",
        ],
        videos: [
          video("42Of24vzAjQ", "7. Kurs Python 3 - lista", "Kanał o Wszystkim", 30, 8, "Cały odcinek tylko o listach."),
          video("DnRE_A_5FuU", "9. Kurs Python 3 - funkcje", "Kanał o Wszystkim", 22, 39, "Ta sama seria, więc styl i tempo już znasz."),
        ],
      },
      {
        title: "Praca z plikami",
        learningGoal: "Wczytasz dane z pliku i zapiszesz wynik.",
        keyPoints: [
          "Plik otwieraj przez with, wtedy zamknie się sam.",
          "CSV to tabela zapisana jako tekst, JSON przypomina słownik Pythona.",
          "Przy polskich znakach podaj kodowanie utf-8.",
        ],
        videos: [
          video("lg4Ttk10OcA", "Python od podstaw (#4) Współpraca z plikami: TXT, CSV, JSON", "Pasja informatyki", 62, 12, "Trzy formaty, które spotkasz najczęściej, w jednym filmie."),
        ],
      },
      {
        title: "Własne projekty",
        learningGoal: "Połączysz wszystko w programy, które coś robią.",
        keyPoints: [
          "Zacznij od najmniejszej wersji, która działa.",
          "Dodawaj po jednej rzeczy i za każdym razem uruchamiaj program.",
          "Zmień projekt z filmu tak, żeby przydał się Tobie.",
        ],
        videos: [
          video("DG3raDarjcE", "Python od podstaw – 4 praktyczne projekty dla początkujących!", "Kacper Sieradziński", 77, 19, "Cztery projekty zamiast jednego, więc możesz zacząć od najciekawszego."),
        ],
      },
    ],
  },

  davinci: {
    summary: "Od importu nagrań do filmu z poprawionym kolorem i czystym dźwiękiem.",
    compendium: {
      overview:
        "DaVinci Resolve łączy w jednym programie montaż, kolor, efekty i dźwięk. Podstawowa wersja jest darmowa. Program jest podzielony na strony, które odpowiadają kolejnym etapom pracy, więc można uczyć się ich po kolei.",
      keyConcepts: [
        { term: "Oś czasu", explanation: "Miejsce, w którym układasz ujęcia i dźwięk w kolejności." },
        { term: "Korekcja koloru", explanation: "Wyrównanie jasności, kontrastu i bieli między ujęciami." },
        { term: "Grading", explanation: "Nadanie filmowi nastroju kolorem, już po korekcji." },
        { term: "Fairlight", explanation: "Strona programu, na której pracujesz z dźwiękiem." },
        { term: "Render", explanation: "Zapisanie gotowego filmu do pliku, na stronie Deliver." },
      ],
      howToLearn:
        "Weź kilka własnych nagrań z telefonu i rób na nich każdy krok zaraz po obejrzeniu. Minutowy film skończony uczy więcej niż godzinny porzucony.",
    },
    modules: [
      {
        title: "Pierwszy montaż",
        learningGoal: "Zaimportujesz nagrania, przytniesz je i wyeksportujesz film.",
        keyPoints: [
          "Liczbę klatek projektu ustaw, zanim wrzucisz nagrania na oś czasu.",
          "Najpierw ułóż całość z grubsza, dopiero potem dopracuj cięcia.",
          "Wycinaj wszystko, bez czego historia dalej jest zrozumiała.",
        ],
        videos: [
          video("n1qIlRm-sYU", "DaVinci Resolve Poradnik dla Początkujących 2026", "Bartek Dziedzic TV", 50, 25, "Poradnik od zera, niecała godzina."),
          video("bmAJKgyKBCw", "Jak MONTOWAĆ w DAVINCI RESOLVE? *mega proste*", "Katzo", 19, 19, "Krótsza wersja, jeśli chcesz zacząć od razu."),
        ],
      },
      {
        title: "Cały program po kolei",
        learningGoal: "Poznasz resztę narzędzi i ułożysz własny sposób pracy.",
        keyPoints: [
          "Skróty klawiszowe oszczędzają najwięcej czasu przy cięciu.",
          "Porządek w folderach z materiałem przydaje się już przy drugim projekcie.",
          "Nie ucz się wszystkich efektów, wybierz te, których potrzebuje Twój film.",
        ],
        videos: [
          video("s9HxjrkW_jU", "Kompleksowy KURS DAVINCI RESOLVE - Poradnik edycji wideo w Resolve", "wideoninja", 106, 58, "Długi kurs. Oglądaj na raty i od razu próbuj."),
        ],
      },
      {
        title: "Kolor",
        learningGoal: "Wyrównasz ujęcia i nadasz filmowi jeden wygląd.",
        keyPoints: [
          "Najpierw korekcja, potem grading. W odwrotnej kolejności robisz to dwa razy.",
          "Patrz na wykresy, bo oko przyzwyczaja się do złego koloru.",
          "Sprawdź, czy skóra wygląda naturalnie.",
        ],
        videos: [
          video("xN_uacgYe_Y", "Korekcja kolorów i grading dla początkujących w Davinci Resolve", "Filmowanie z profitem", 26, 44, "Oba etapy w jednym filmie, dla początkujących."),
          video("y5k1Rl5nzSw", "Jak Poprawić Kolory w Filmie? Davinci Resolve Poradnik", "Bartek Dziedzic TV", 8, 56, "Krótka powtórka w innym wykonaniu."),
        ],
      },
      {
        title: "Dźwięk",
        learningGoal: "Usuniesz szum i wyrównasz głośność głosu.",
        keyPoints: [
          "Słuchaj w słuchawkach, głośniki laptopa ukrywają szum.",
          "Odszumiaj delikatnie, zbyt mocne ustawienie zniekształca głos.",
          "Muzykę ścisz tam, gdzie ktoś mówi.",
        ],
        videos: [
          video("WoKW_JsMrRM", "Jak poprawić dźwięk i odszumić głos w DaVinci Resolve (Fairlight)? Poradnik korekcji audio", "Filmowanie z profitem", 15, 41, "Kwadrans o czyszczeniu głosu z szumu, bez dodatkowych programów."),
        ],
      },
    ],
  },

  gitara: {
    summary: "Od pierwszych ćwiczeń na palce do szanty, którą zagrasz przy ognisku.",
    compendium: {
      overview:
        "Do zagrania pierwszych piosenek wystarczy kilka akordów i jedno bicie. Najtrudniejsza na początku jest płynna zmiana chwytów. Palce potrzebują na to kilku tygodni i to normalne.",
      keyConcepts: [
        { term: "Akord", explanation: "Kilka dźwięków zagranych razem. W śpiewniku zapisuje się go literą, na przykład C albo a." },
        { term: "Bicie", explanation: "Powtarzany wzór uderzeń w struny, w dół i w górę." },
        { term: "Próg", explanation: "Metalowa listwa na gryfie. Strunę dociska się tuż przed nią." },
        { term: "Metronom", explanation: "Odmierza równe tempo. Wystarczy darmowa aplikacja." },
      ],
      howToLearn:
        "Lepiej grać codziennie kwadrans niż raz w tygodniu dwie godziny. Zaczynaj tak wolno, żeby każdy dźwięk brzmiał czysto, i dopiero wtedy przyspieszaj.",
    },
    modules: [
      {
        title: "Pierwsze ćwiczenia",
        learningGoal: "Ustawisz dłonie i zagrasz czyste pojedyncze dźwięki.",
        keyPoints: [
          "Nastrój gitarę przed każdym graniem.",
          "Dociskaj strunę opuszką, tuż przed progiem.",
          "Jeśli boli nadgarstek, przerwij i popraw ułożenie ręki.",
        ],
        videos: [
          video("abEkTFfg96Q", "PODSTAWY GRY NA GITARZE - DOPIERO ZACZYNASZ? DOBRZE TRAFIŁEŚ!", "Naucz się grać", 14, 28, "Dla osób, które dopiero zaczynają."),
          video("Y6xy11GQSiw", "NIE zaczynaj gry na gitarze od akordów! Oto co ćwiczyć zamiast tego.", "Kwadrans dla Gitary", 8, 39, "Ćwiczenia, które przygotują palce do akordów."),
        ],
      },
      {
        title: "Akordy i ich zmiana",
        learningGoal: "Złapiesz podstawowe chwyty i przejdziesz między nimi bez zatrzymania.",
        keyPoints: [
          "Zagraj akord struna po strunie i znajdź tę, która nie brzmi.",
          "Ćwicz pary akordów, a nie wszystkie naraz.",
          "Szukaj palca, który przy zmianie może zostać na miejscu.",
        ],
        videos: [
          video("DQunDo1lNjo", "PROSTE Akordy gitarowe dla początkujących - LEKCJA 1 – To MUSISZ znać! 7 Podstawowych chwytów!", "Gitara w 20 godzin", 10, 4, "Siedem chwytów na start."),
          video("ft6neZsJd7Q", "Jak szybko zmieniać chwyty na gitarze", "Kwadrans dla Gitary", 8, 30, "O tym, co początkującym zajmuje najwięcej czasu."),
        ],
      },
      {
        title: "Bicie",
        learningGoal: "Zagrasz równy rytm, który pasuje do wielu piosenek.",
        keyPoints: [
          "Ręka porusza się cały czas, także wtedy, gdy omija struny.",
          "Najpierw ćwicz bicie na wytłumionych strunach.",
          "Licz na głos do czterech.",
        ],
        videos: [
          video("Elq1a5bI0sU", "Bicia gitarowe w 10 minut", "Kwadrans dla Gitary", 10, 45, "Kilka bić w jednym krótkim filmie."),
          video("D6ZMbrBx_us", "Zostań królem ogniska, czyli bicia na gitarze w 5 minut", "Guitar Way", 6, 5, "Jeszcze krócej, dobre do powtórki."),
        ],
      },
      {
        title: "Pierwsza piosenka",
        learningGoal: "Zagrasz cały utwór od początku do końca.",
        keyPoints: [
          "Graj wolniej niż w oryginale, ale bez przerw.",
          "Pomyłkę zignoruj i graj dalej.",
          "Dopiero gdy ręce grają same, dodaj śpiew.",
        ],
        videos: [
          video("4qv6TYoQbwk", "Morskie Opowieści - Najłatwiejsza Szanta na Gitarę", "Naucz się grać", 9, 8, "Prosta szanta, którą pewnie już znasz."),
        ],
      },
    ],
  },

  excel: {
    summary: "Od formuł do tabel przestawnych i pulpitu, który pokażesz w pracy.",
    compendium: {
      overview:
        "Analityk używa niewielkiej części Excela, ale tę część zna dobrze: czyste dane, funkcje wyszukiwania, tabele przestawne i czytelny wykres. Kolejność ma znaczenie, bo tabela przestawna zrobiona z bałaganu pokaże bałagan.",
      keyConcepts: [
        { term: "Adres bezwzględny", explanation: "Zapis $A$1. Nie zmienia się, gdy kopiujesz formułę." },
        { term: "X.WYSZUKAJ", explanation: "Znajduje wartość w jednej kolumnie i zwraca dane z innej. Działa w nowszych wersjach Excela." },
        { term: "Tabela przestawna", explanation: "Podsumowuje tysiące wierszy bez pisania formuł." },
        { term: "Fragmentator", explanation: "Przyciski, którymi filtrujesz tabelę przestawną." },
        { term: "Pulpit", explanation: "Jeden arkusz z najważniejszymi liczbami i wykresami." },
      ],
      howToLearn:
        "Ucz się na danych, które znasz, na przykład na własnych wydatkach. Od razu zauważysz, że wynik jest zły.",
    },
    modules: [
      {
        title: "Formuły i porządek w danych",
        learningGoal: "Policzysz to, czego potrzebujesz, i przygotujesz dane do analizy.",
        keyPoints: [
          "Jeden wiersz to jeden wpis, jedna kolumna to jedna cecha.",
          "Nie scalaj komórek w danych, bo utrudnia to sortowanie i filtrowanie.",
          "Zamień zakres na tabelę skrótem Ctrl+T.",
        ],
        videos: [
          video("jMNu_R77MuQ", "Excel Podstawy: Dla początkujących [Microsoft Excel w 60 minut]", "iNauka", 55, 34, "Podstawy w niecałą godzinę."),
        ],
      },
      {
        title: "Wyszukiwanie i łączenie danych",
        learningGoal: "Połączysz dwie tabele po wspólnej kolumnie.",
        keyPoints: [
          "WYSZUKAJ.PIONOWO szuka tylko w pierwszej kolumnie zakresu.",
          "X.WYSZUKAJ nie ma tego ograniczenia.",
          "Gdy wynik to #N/D!, sprawdź zbędne spacje i liczby zapisane jako tekst.",
        ],
        videos: [
          video("t2ZlVNuxeeY", "Funkcje wyszukiwania w Excelu - X.WYSZUKAJ, WYSZUKAJ.PIONOWO, INDEKS, PODAJ.POZYCJĘ", "Michał Kowalczyk - Excellent Work", 54, 34, "Wszystkie ważne funkcje wyszukiwania w jednym miejscu."),
          video("9H5W5toBiPY", "EXCEL genialna funkcja X.WYSZUKAJ czy zastąpi WYSZUKAJ.PIONOWO?", "Projekt Analityk Kamila Leśniak", 10, 5, "Krótkie porównanie starej i nowej funkcji."),
        ],
      },
      {
        title: "Tabele przestawne",
        learningGoal: "Podsumujesz duży zbiór danych w kilka minut.",
        keyPoints: [
          "Zacznij od pytania, na przykład o sprzedaż w każdym miesiącu.",
          "Po zmianie danych tabelę trzeba odświeżyć.",
          "Sprawdź, czy Excel sumuje wartości, a nie liczy wiersze.",
        ],
        videos: [
          video("ZaBNy9aNMek", "Excel - Tabela Przestawna ( Pivot Table ) - Jak Zrobić? Jak Działa? Kompletny Przewodnik", "KajoData", 21, 40, "Przewodnik po całym temacie."),
          video("Nq89Z_09QU4", "Tabele przestawne Excel - poradnik od podstaw krok po kroku", "PoczujExcel", 14, 33, "To samo krok po kroku, do odtworzenia u siebie."),
        ],
      },
      {
        title: "Pulpit z wynikami",
        learningGoal: "Pokażesz wyniki tak, żeby ktoś zrozumiał je bez Ciebie.",
        keyPoints: [
          "Najważniejszą liczbę umieść w lewym górnym rogu.",
          "Jeden wykres odpowiada na jedno pytanie.",
          "Usuń z wykresu wszystko, co niczego nie wyjaśnia.",
        ],
        videos: [
          video("ngzhNy0WmC0", "Dashboard w Excelu krok po kroku", "Marcel Hoffman", 47, 0, "Cały pulpit od początku do końca."),
          video("aypcKxvcnHU", "Excel - Mini dashboard/Pulpit menedżerski - jak zacząć budować pulpity menedżerskie.", "ImperiumSzkoleniowe", 14, 40, "Mniejszy przykład na rozgrzewkę."),
        ],
      },
    ],
  },
};

const LEVEL_CODES: Record<string, Level> = { b: "beginner", i: "intermediate", a: "advanced" };

/** id of the prepared path for this profile, or null when the topic has none */
export function demoPathId(profile: LearnerProfile): string | null {
  const topic = findDemoTopic(profile.skill);
  return topic ? `demo-${topic.slug}-${profile.level[0]}${profile.hoursPerWeek}` : null;
}

/** rebuild a demo path from its id; null when it isn't one of ours */
export function demoPath(id: string): Path | null {
  const m = id.match(/^demo-([a-z]+)-([bia])([1-9]\d?)$/);
  const topic = m && DEMO_TOPICS.find((t) => t.slug === m[1]);
  if (!m || !topic) return null;
  const { summary, compendium, modules } = CONTENT[topic.slug];
  return {
    id,
    createdAt: "2026-12-29T00:00:00.000Z",
    profile: {
      skill: topic.label,
      level: LEVEL_CODES[m[2]],
      goal: "",
      hoursPerWeek: Number(m[3]),
      language: "pl",
      preferences: [],
      responses: [],
    },
    summary,
    compendium,
    modules: modules.map((mod, i) => ({ ...mod, id: `m${i + 1}`, order: i })),
    resources: [],
    status: "ready",
    mock: true,
  };
}

export const DEMO_TOPIC_MISSING = `W demo są cztery gotowe ścieżki: ${DEMO_TOPICS.map((t) => t.label).join(", ")}.`;

export function demoInterview(skill: string): Interview {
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
        options: ["2 godziny", "5 godzin", "10 godzin", "15 godzin lub więcej"],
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
