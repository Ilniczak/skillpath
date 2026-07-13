import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Wordmark } from "@/components/Wordmark";

export const metadata: Metadata = {
  title: "Polityka prywatności — SkillPath",
  description:
    "Jakie dane zbiera SkillPath, w jakim celu, komu je powierza i jakie masz prawa.",
};

const UPDATED = "13 lipca 2026";
const CONTACT = "d.ilnicki@icloud.com";

export default function PrivacyPage() {
  return (
    <main className="flex-1">
      <div className="border-b border-border/70">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <Wordmark />
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            Strona główna
          </Link>
        </div>
      </div>

      <article className="prose-policy mx-auto max-w-3xl px-6 py-14">
        <p className="eyebrow text-primary">Dokument</p>
        <h1 className="display mt-4 text-4xl sm:text-5xl">Polityka prywatności</h1>
        <p className="mt-4 text-muted-foreground">
          Ostatnia aktualizacja: {UPDATED}. SkillPath jest projektem w fazie beta.
        </p>

        <Section title="1. Administrator danych">
          <p>
            Administratorem Twoich danych osobowych jest <strong>Dominik Ilnicki</strong>,
            osoba prywatna prowadząca projekt SkillPath. We wszystkich sprawach
            dotyczących danych osobowych i prywatności skontaktuj się pod adresem:{" "}
            <a href={`mailto:${CONTACT}`} className="text-primary underline underline-offset-4">
              {CONTACT}
            </a>
            .
          </p>
        </Section>

        <Section title="2. Czym jest SkillPath">
          <p>
            SkillPath to aplikacja edukacyjna. Na podstawie umiejętności, której chcesz się
            nauczyć, przeprowadza krótki wywiad i buduje spersonalizowaną, ustrukturyzowaną
            ścieżkę nauki złożoną z publicznie dostępnych filmów w serwisie YouTube. Filmy
            są odtwarzane wyłącznie przez oficjalny, osadzony odtwarzacz YouTube — nie
            pobieramy ani nie hostujemy treści wideo.
          </p>
        </Section>

        <Section title="3. Jakie dane zbieramy">
          <h3>3.1. Dane konta (dla zalogowanych użytkowników)</h3>
          <p>
            Konta obsługuje dostawca Supabase. Podczas rejestracji lub logowania
            przetwarzane są: adres e-mail i hasło (przechowywane w postaci zahaszowanej po
            stronie Supabase) albo — przy logowaniu przez Google — Twój adres e-mail i
            identyfikator konta Google. Token sesji jest przechowywany w pamięci lokalnej
            (localStorage) Twojej przeglądarki, aby utrzymać zalogowanie.
          </p>

          <h3>3.2. Dane o nauce</h3>
          <p>
            Gdy tworzysz ścieżkę, przetwarzamy podane przez Ciebie informacje: nazwę
            umiejętności, poziom zaawansowania, cel nauki (tekst, który wpisujesz),
            deklarowaną liczbę godzin tygodniowo oraz preferencje. Zapisujemy również
            wygenerowaną ścieżkę i Twój postęp (które filmy oznaczyłeś jako obejrzane).
          </p>
          <ul>
            <li>
              Dla <strong>zalogowanych</strong> użytkowników zapisane kursy i postęp
              przechowywane są w bazie danych (Supabase/PostgreSQL), powiązane z Twoim
              kontem. Widzisz i modyfikujesz wyłącznie własne dane (mechanizm RLS).
            </li>
            <li>
              Dla <strong>niezalogowanych</strong> wygenerowana ścieżka zapisywana jest
              tymczasowo w pamięci podręcznej (Upstash Redis) i automatycznie usuwana po 90
              dniach. Postęp oglądania takiej ścieżki zapisujemy w pamięci lokalnej Twojej
              przeglądarki.
            </li>
          </ul>

          <h3>3.3. Dane techniczne</h3>
          <p>
            Aby chronić usługę przed nadużyciami i kontrolować limity użycia, tymczasowo
            przechowujemy Twój adres IP jako element licznika zapytań (w Upstash Redis).
            Dane te są przechowywane tylko przez czas trwania okna limitu (od jednego do
            kilku dni) i następnie automatycznie usuwane.
          </p>
        </Section>

        <Section title="4. Cele i podstawy prawne przetwarzania">
          <ul>
            <li>
              <strong>Świadczenie usługi</strong> (budowanie i zapisywanie ścieżek, obsługa
              konta) — art. 6 ust. 1 lit. b RODO (wykonanie umowy/usługi na Twoje żądanie).
            </li>
            <li>
              <strong>Ochrona usługi przed nadużyciami</strong> i egzekwowanie limitów
              (adres IP) — art. 6 ust. 1 lit. f RODO (nasz prawnie uzasadniony interes).
            </li>
            <li>
              <strong>Logowanie przez Google</strong> — art. 6 ust. 1 lit. a RODO (Twoja
              zgoda wyrażona przez wybór tej metody logowania).
            </li>
          </ul>
        </Section>

        <Section title="5. Komu powierzamy dane (podmioty przetwarzające)">
          <p>Aby dostarczyć usługę, korzystamy z następujących dostawców:</p>
          <ul>
            <li>
              <strong>Supabase</strong> — uwierzytelnianie kont i baza danych zapisanych
              kursów.
            </li>
            <li>
              <strong>Upstash (Redis)</strong> — pamięć podręczna, liczniki limitów (w tym
              adres IP) oraz tymczasowe ścieżki użytkowników niezalogowanych.
            </li>
            <li>
              <strong>Anthropic (Claude)</strong> — usługa AI, która projektuje program
              nauki i dobiera filmy. Przekazujemy jej wyłącznie dane o nauce (umiejętność,
              cel, poziom, godziny, preferencje). <em>Nie</em> przekazujemy Twojego adresu
              e-mail ani identyfikatora konta.
            </li>
            <li>
              <strong>Google — YouTube Data API</strong> — wyszukiwanie filmów i pobieranie
              ich metadanych. Przekazywane są zapytania wyszukiwania utworzone na podstawie
              Twojego profilu nauki.
            </li>
            <li>
              <strong>Vercel</strong> — hosting aplikacji.
            </li>
          </ul>
          <p>
            Część z tych podmiotów może przetwarzać dane poza Europejskim Obszarem
            Gospodarczym (np. w USA). W takich przypadkach transfer odbywa się na podstawie
            mechanizmów przewidzianych w RODO, w szczególności standardowych klauzul
            umownych.
          </p>
        </Section>

        <Section title="6. Korzystanie z YouTube API Services">
          <p>
            SkillPath korzysta z <strong>YouTube API Services</strong> do wyszukiwania
            filmów, pobierania ich publicznych metadanych oraz odtwarzania ich przez
            osadzony odtwarzacz.
          </p>
          <ul>
            <li>
              Korzystając ze SkillPath, akceptujesz{" "}
              <a
                href="https://www.youtube.com/t/terms"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline underline-offset-4"
              >
                Warunki korzystania z usługi YouTube
              </a>
              .
            </li>
            <li>
              Zachęcamy do zapoznania się z{" "}
              <a
                href="https://policies.google.com/privacy"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline underline-offset-4"
              >
                Polityką prywatności Google
              </a>
              , która opisuje, jak Google przetwarza dane.
            </li>
            <li>
              Za pośrednictwem YouTube API Services pobieramy wyłącznie publiczne metadane
              filmów (tytuł, kanał, długość, liczba wyświetleń, data publikacji, miniatura)
              na podstawie zapytań utworzonych z Twojego profilu nauki. Nie uzyskujemy
              dostępu do Twojego konta Google ani konta YouTube.
            </li>
            <li>
              Pobrane metadane przechowujemy w pamięci podręcznej nie dłużej niż 7 dni,
              po czym są automatycznie odświeżane lub usuwane. Nie budujemy trwałego profilu
              na podstawie danych z YouTube.
            </li>
            <li>
              Filmy odtwarzane są przez oficjalny osadzony odtwarzacz YouTube w trybie
              prywatności (youtube-nocookie.com).
            </li>
          </ul>
        </Section>

        <Section title="7. Pliki cookie i pamięć przeglądarki">
          <p>
            SkillPath <strong>nie korzysta z narzędzi analitycznych ani śledzących</strong>{" "}
            i nie ustawia własnych plików cookie w celach marketingowych. Używamy wyłącznie:
          </p>
          <ul>
            <li>
              pamięci lokalnej i sesyjnej przeglądarki (localStorage / sessionStorage) — do
              utrzymania sesji logowania, zapamiętania wpisanej umiejętności oraz postępu
              nauki;
            </li>
            <li>
              osadzonego odtwarzacza YouTube w trybie prywatności (domena
              youtube-nocookie.com), który ogranicza ustawianie plików cookie do momentu
              odtworzenia filmu.
            </li>
          </ul>
        </Section>

        <Section title="8. Okres przechowywania danych">
          <ul>
            <li>Dane konta i zapisane kursy — do czasu usunięcia konta lub kursu przez Ciebie.</li>
            <li>Ścieżki użytkowników niezalogowanych — do 90 dni.</li>
            <li>Pamięć podręczna wyszukiwań i wywiadów — do 7 dni.</li>
            <li>Adres IP w licznikach limitów — od 1 do kilku dni (czas trwania okna limitu).</li>
          </ul>
        </Section>

        <Section title="9. Twoje prawa">
          <p>Zgodnie z RODO masz prawo do:</p>
          <ul>
            <li>dostępu do swoich danych i uzyskania ich kopii,</li>
            <li>sprostowania danych,</li>
            <li>usunięcia danych (&bdquo;prawo do bycia zapomnianym&rdquo;),</li>
            <li>ograniczenia przetwarzania,</li>
            <li>przenoszenia danych,</li>
            <li>sprzeciwu wobec przetwarzania opartego na prawnie uzasadnionym interesie,</li>
            <li>wycofania zgody w dowolnym momencie (nie wpływa to na zgodność z prawem wcześniejszego przetwarzania).</li>
          </ul>
          <p>
            Zalogowany użytkownik może samodzielnie usunąć zapisane kursy w aplikacji.
            Aby usunąć konto lub skorzystać z pozostałych praw, napisz na{" "}
            <a href={`mailto:${CONTACT}`} className="text-primary underline underline-offset-4">
              {CONTACT}
            </a>
            . Masz też prawo wniesienia skargi do Prezesa Urzędu Ochrony Danych Osobowych
            (UODO).
          </p>
        </Section>

        <Section title="10. Dane dzieci">
          <p>
            SkillPath nie jest kierowany do dzieci poniżej 16. roku życia i nie zbieramy
            świadomie ich danych.
          </p>
        </Section>

        <Section title="11. Zmiany polityki">
          <p>
            Możemy aktualizować tę politykę. Istotne zmiany zasygnalizujemy w aplikacji,
            a datę ostatniej aktualizacji znajdziesz na górze tego dokumentu.
          </p>
        </Section>
      </article>

      <footer className="border-t border-border/70">
        <div className="mx-auto flex max-w-3xl flex-col gap-3 px-6 py-10 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <Wordmark href={null} className="text-foreground" />
          <span className="flex gap-4">
            <Link href="/regulamin" className="transition-colors hover:text-foreground">
              Regulamin
            </Link>
            <Link href="/" className="transition-colors hover:text-foreground">
              ← Wróć do SkillPath
            </Link>
          </span>
        </div>
      </footer>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      <div className="mt-3 space-y-3 leading-relaxed text-muted-foreground [&_h3]:mt-5 [&_h3]:font-medium [&_h3]:text-foreground [&_li]:ml-1 [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
        {children}
      </div>
    </section>
  );
}
