import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Wordmark } from "@/components/Wordmark";

export const metadata: Metadata = {
  title: "Regulamin — SkillPath",
  description: "Warunki korzystania z aplikacji SkillPath.",
};

const UPDATED = "13 lipca 2026";
const CONTACT = "d.ilnicki@icloud.com";

export default function TermsPage() {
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

      <article className="mx-auto max-w-3xl px-6 py-14">
        <p className="eyebrow text-primary">Dokument</p>
        <h1 className="display mt-4 text-4xl sm:text-5xl">Regulamin</h1>
        <p className="mt-4 text-muted-foreground">
          Warunki korzystania z usługi. Ostatnia aktualizacja: {UPDATED}. SkillPath jest
          projektem w fazie beta.
        </p>

        <Section title="1. Postanowienia ogólne">
          <p>
            Niniejszy regulamin określa zasady korzystania z aplikacji SkillPath
            (&bdquo;Usługa&rdquo;). Usługę prowadzi <strong>Dominik Ilnicki</strong>, osoba
            prywatna (&bdquo;Usługodawca&rdquo;). Kontakt:{" "}
            <a href={`mailto:${CONTACT}`} className="text-primary underline underline-offset-4">
              {CONTACT}
            </a>
            . Korzystając z Usługi, akceptujesz ten regulamin. Jeśli się z nim nie zgadzasz,
            nie korzystaj z Usługi.
          </p>
        </Section>

        <Section title="2. Opis usługi">
          <p>
            SkillPath na podstawie podanej przez Ciebie umiejętności przeprowadza krótki
            wywiad i buduje spersonalizowaną ścieżkę nauki złożoną z publicznie dostępnych
            filmów w serwisie YouTube, z możliwością śledzenia postępu. Filmy są odtwarzane
            wyłącznie przez oficjalny osadzony odtwarzacz YouTube — SkillPath nie hostuje ani
            nie udostępnia treści wideo.
          </p>
        </Section>

        <Section title="3. Konto użytkownika">
          <ul>
            <li>
              Wygenerowanie ścieżki nauki wymaga założenia bezpłatnego konta (e-mailem lub
              przez logowanie Google).
            </li>
            <li>Odpowiadasz za poufność danych logowania i za działania podejmowane na koncie.</li>
            <li>Podając dane, zobowiązujesz się, że są prawdziwe i aktualne.</li>
            <li>Konto możesz w każdej chwili usunąć, kontaktując się pod adresem podanym wyżej.</li>
          </ul>
        </Section>

        <Section title="4. Limity korzystania">
          <p>
            Usługa jest bezpłatna i objęta limitami użycia (np. ograniczoną liczbą ścieżek
            generowanych w danym okresie). Limity mają chronić Usługę przed nadużyciami i
            kontrolować koszty. Usługodawca może zmieniać wysokość limitów oraz wprowadzić w
            przyszłości płatne plany.
          </p>
        </Section>

        <Section title="5. Zasady dopuszczalnego korzystania">
          <p>Zobowiązujesz się nie:</p>
          <ul>
            <li>korzystać z Usługi w sposób niezgodny z prawem lub niniejszym regulaminem,</li>
            <li>
              podejmować prób obejścia limitów, automatycznego masowego generowania
              zapytań ani obciążania infrastruktury,
            </li>
            <li>
              zakłócać działania Usługi, prób nieuprawnionego dostępu do niej lub do danych
              innych użytkowników,
            </li>
            <li>wykorzystywać Usługi do tworzenia treści naruszających prawa osób trzecich.</li>
          </ul>
          <p>
            W razie naruszenia regulaminu Usługodawca może ograniczyć lub zablokować dostęp
            do Usługi.
          </p>
        </Section>

        <Section title="6. Treści YouTube">
          <p>
            Filmy prezentowane w ścieżkach pochodzą z serwisu YouTube i należą do ich
            twórców. Korzystając ze SkillPath, akceptujesz{" "}
            <a
              href="https://www.youtube.com/t/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-4"
            >
              Warunki korzystania z usługi YouTube
            </a>
            . SkillPath nie jest powiązany z YouTube ani Google i nie rości sobie praw do
            prezentowanych treści. Dostępność i treść filmów zależą od ich twórców oraz
            serwisu YouTube i mogą się zmieniać niezależnie od Usługodawcy.
          </p>
        </Section>

        <Section title="7. Własność intelektualna">
          <p>
            Nazwa, wygląd i oprogramowanie SkillPath należą do Usługodawcy. Ścieżki nauki
            wygenerowane dla Ciebie możesz wykorzystywać do własnych celów edukacyjnych.
            Prawa do samych filmów pozostają przy ich twórcach i YouTube.
          </p>
        </Section>

        <Section title="8. Wyłączenie gwarancji">
          <p>
            Usługa jest udostępniana &bdquo;taka, jaka jest&rdquo; (as-is), w fazie beta. Ścieżki nauki
            są generowane automatycznie z użyciem AI i mogą zawierać nietrafne dobory lub
            błędy. Usługodawca nie gwarantuje nieprzerwanej dostępności, poprawności ani
            przydatności materiałów do konkretnego celu. Korzystasz z Usługi na własną
            odpowiedzialność.
          </p>
        </Section>

        <Section title="9. Ograniczenie odpowiedzialności">
          <p>
            W zakresie dopuszczalnym przez prawo Usługodawca nie ponosi odpowiedzialności za
            szkody wynikające z korzystania lub niemożności korzystania z Usługi, w tym za
            treść, dostępność lub jakość filmów pochodzących z YouTube. Niniejsze
            postanowienie nie wyłącza ani nie ogranicza praw konsumenta wynikających z
            bezwzględnie obowiązujących przepisów.
          </p>
        </Section>

        <Section title="10. Dane osobowe">
          <p>
            Zasady przetwarzania danych osobowych opisuje{" "}
            <Link href="/prywatnosc" className="text-primary underline underline-offset-4">
              Polityka prywatności
            </Link>
            .
          </p>
        </Section>

        <Section title="11. Zmiany regulaminu i zakończenie">
          <p>
            Usługodawca może zmienić regulamin — istotne zmiany zostaną zasygnalizowane w
            aplikacji, a data aktualizacji widnieje na górze dokumentu. Usługodawca może też
            zawiesić lub zakończyć świadczenie Usługi. Możesz w każdej chwili przestać z niej
            korzystać i usunąć konto.
          </p>
        </Section>

        <Section title="12. Prawo właściwe">
          <p>
            W sprawach nieuregulowanych regulaminem stosuje się prawo polskie oraz właściwe
            przepisy prawa Unii Europejskiej.
          </p>
        </Section>
      </article>

      <footer className="border-t border-border/70">
        <div className="mx-auto flex max-w-3xl flex-col gap-3 px-6 py-10 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <Wordmark href={null} className="text-foreground" />
          <Link href="/" className="transition-colors hover:text-foreground">
            ← Wróć do SkillPath
          </Link>
        </div>
      </footer>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      <div className="mt-3 space-y-3 leading-relaxed text-muted-foreground [&_li]:ml-1 [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
        {children}
      </div>
    </section>
  );
}
