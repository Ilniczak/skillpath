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
      interview/route.ts     Claude: pytania wywiadu
      generate/route.ts      pipeline + rate limit per IP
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
