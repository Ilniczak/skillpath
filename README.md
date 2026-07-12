# SkillPath

Wpisz umiejętność → AI przeprowadza krótki wywiad → dostajesz spersonalizowaną
ścieżkę nauki zbudowaną z **prawdziwych, sprawdzonych filmów YouTube**, ze
śledzeniem postępu.

Stack: **Next.js 16 (App Router) + TypeScript + Tailwind v4**, Anthropic (Claude),
YouTube Data API v3, opcjonalnie Upstash Redis (cache + rate limit).

Klucze API działają **wyłącznie po stronie serwera** — nigdy nie trafiają do przeglądarki.

## Szybki start (tryb demo, bez kluczy)

```bash
npm install
npm run dev
```

Wejdź na http://localhost:3000. Bez kluczy aplikacja działa w **trybie demo** —
cały flow (wywiad → generowanie → playlista → postęp) działa na danych przykładowych.

## Uruchomienie na prawdziwych danych

1. Skopiuj konfigurację i uzupełnij klucze:
   ```bash
   cp .env.example .env.local
   ```
2. **Anthropic** — https://console.anthropic.com → API Keys → wklej do `ANTHROPIC_API_KEY`.
3. **YouTube Data API v3** — https://console.cloud.google.com:
   - nowy projekt → „APIs & Services" → włącz **YouTube Data API v3**
   - „Credentials" → Create credentials → API key → wklej do `YOUTUBE_API_KEY`
   - (zalecane) ogranicz klucz tylko do YouTube Data API
4. (opcjonalnie) **Upstash Redis** — https://console.upstash.com → utwórz bazę →
   skopiuj REST URL i token. Bez tego cache/rate-limit działają w pamięci procesu.
5. Restart: `npm run dev`.

### Konta użytkowników (Supabase)

Bez konfiguracji funkcje kont są ukryte, a aplikacja działa tylko w trybie demo —
**generowanie prawdziwych ścieżek wymaga zalogowanego użytkownika**, więc na
produkcji Supabase jest obowiązkowy. Aby włączyć konta:

1. https://supabase.com → **New project** (region EU, np. Frankfurt).
2. **SQL Editor** → wklej zawartość [`supabase/setup.sql`](supabase/setup.sql) → **Run**
   (tworzy tabelę `saved_paths` z politykami RLS — każdy użytkownik widzi tylko swoje).
3. **Settings → API** → skopiuj do `.env.local` (i do env vars na Vercelu):
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...   # albo starsze: NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   ```
   To klucze publiczne (bezpieczne w przeglądarce) — dane chroni RLS.
4. **Authentication → URL Configuration**:
   - **Site URL**: adres produkcyjny (np. `https://skillpath-xxxx.vercel.app`)
   - **Redirect URLs**: dodaj `http://localhost:3000/auth/callback` oraz
     `https://<twoja-domena>/auth/callback` — bez tego link z maila i powrót z
     Google zostaną odrzucone.
5. Restart. W nagłówku pojawi się „Zaloguj się", na stronie ścieżki „Zapisz w profilu",
   a pod `/moje` — lista zapisanych kursów z synchronizacją postępu.

Zapisany kurs przechowuje pełną kopię ścieżki w Postgresie, więc nie znika po
wygaśnięciu 90-dniowego TTL anonimowych ścieżek w Redis.

### Limity użycia (ochrona tokenów)

- **Generowanie ścieżek** — tylko dla zalogowanych, `PATHS_PER_MONTH` (domyślnie 3)
  na użytkownika w miesiącu kalendarzowym.
- **Wywiad** — otwarty dla wszystkich, ale `INTERVIEWS_PER_DAY` (domyślnie 10) na IP
  dziennie; wynik dla tej samej umiejętności i języka jest cache'owany 7 dni, więc
  popularne hasła nie kosztują tokenów. Wywiad używa tańszego modelu
  (`ANTHROPIC_INTERVIEW_MODEL`, domyślnie Haiku).
- **Bezpiecznik globalny** — `GLOBAL_PATHS_PER_DAY` (domyślnie 200) generacji na dobę
  łącznie dla całego serwisu; po przekroczeniu API odpowiada 429 do końca dnia.

#### Potwierdzanie e-maili
**Authentication → Sign In / Providers → Email** → włącz **„Confirm email"**.
Po rejestracji użytkownik dostaje link (kieruje na `/auth/callback`), a aplikacja
pokazuje ekran „Sprawdź skrzynkę". Bez tego konto aktywuje się od razu.

#### Logowanie przez Google
1. [Google Cloud Console](https://console.cloud.google.com) → **APIs & Services →
   OAuth consent screen** (typ „External", uzupełnij nazwę + e-mail).
2. **Credentials → Create credentials → OAuth client ID** → typ **Web application**.
   W **Authorized redirect URIs** wklej adres z panelu Supabase
   (**Authentication → Providers → Google** pokazuje go jako „Callback URL",
   format `https://<projekt>.supabase.co/auth/v1/callback`).
3. Skopiuj **Client ID** i **Client secret** → wklej w Supabase (Providers → Google)
   i przełącz provider na **Enabled**.
4. Gotowe — przycisk „Kontynuuj z Google" zadziała bez zmian w kodzie.

> Wskazówka: ustaw `SKILLPATH_MOCK=1` w `.env.local`, by wymusić tryb demo nawet z kluczami
> (przydatne przy pracy nad UI, oszczędza quota).

## Jak działa pipeline (serce produktu)

`src/lib/pipeline.ts` orkiestruje kroki z planu:

1. **Wywiad** (`anthropic.ts`) — Claude zwraca 3–5 pytań (structured JSON, zod).
2. **Curriculum** (`anthropic.ts`) — Claude generuje 4–8 modułów, każdy z *zapytaniami
   wyszukiwania* (nie linkami → zero halucynacji URL-i).
3. **Wyszukiwanie** (`youtube.ts`) — `search.list` + `videos.list`, cache w Redis (TTL 7 dni).
4. **Twarde filtry** (`youtube.ts`) — długość, wyświetlenia, wiek, `embeddable` (kod, nie AI).
5. **Re-ranking** (`anthropic.ts`) — Claude wybiera 1–2 najlepsze filmy + uzasadnienie.
6. **Prezentacja** — oficjalny YouTube IFrame Player, postęp w `localStorage`, shareable URL.

Ścieżki zapisywane są server-side pod krótkim ID (`store.ts`) → działa udostępnianie linkiem.

## Struktura

```
src/
  app/
    page.tsx                 landing + input skilla
    interview/page.tsx       wywiad (klikalne opcje, „pomiń")
    path/[id]/page.tsx       playlista + player + postęp
    api/
      interview/route.ts     Claude: pytania wywiadu (cache + limit IP)
      generate/route.ts      pipeline + auth + limit miesięczny/globalny
      path/[id]/route.ts     odczyt zapisanej ścieżki
  lib/
    types.ts    schematy zod + typy       anthropic.ts  klient + prompty
    youtube.ts  search/videos + filtry    pipeline.ts   orkiestracja 2–5
    cache.ts    Redis cache + rate limit  store.ts      zapis/odczyt ścieżek
    redis.ts    klient + fallback in-mem  env.ts        konfiguracja + MOCK_MODE
    mock.ts     dane trybu demo
  components/ui/  prymitywy (button, card, input, badge, progress, skeleton)
  components/VideoRow.tsx     wiersz filmu z playerem
  hooks/useProgress.ts        postęp w localStorage
```

## Skrypty

| polecenie | opis |
|---|---|
| `npm run dev` | serwer deweloperski (http://localhost:3000) |
| `npm run build` | build produkcyjny |
| `npm run lint` | ESLint |

## Deploy

Push na GitHub → import w [Vercel](https://vercel.com) → dodaj zmienne środowiskowe
z `.env.local` w ustawieniach projektu. Reszta działa out-of-the-box.

## Roadmapa (z planu produktu)

- **v1:** konta (Supabase Auth) + sync postępu, Stripe + paywall, „zamień film", regeneracja modułu.
- **v1.5:** quizy po modułach (AI), programowe SEO (publiczne, prekomputowane ścieżki).
