# SkillPath

Wpisujesz, czego chcesz się nauczyć, odpowiadasz na kilka pytań i dostajesz plan nauki ułożony
z filmów, które naprawdę są na YouTube. Plan ma moduły, opis najważniejszych pojęć, dodatkowe
materiały i pasek postępu.

*SkillPath turns "I want to learn X" into a study plan built from real YouTube videos. The interface
is in Polish; videos can be in Polish or English.*

![Strona główna SkillPath: hasło „Opanuj każdą umiejętność bez przepłacania” i przykładowa ścieżka nauki Pythona](docs/start.png)

## Wypróbuj u siebie

Potrzebujesz Node.js 20.9 lub nowszego. Bez żadnych kluczy aplikacja działa w trybie demo: przejdziesz
cały wywiad i dostaniesz jedną z czterech ścieżek przygotowanych wcześniej z prawdziwych filmów
(Python, DaVinci Resolve, gitara, Excel). Odpowiedzi z wywiadu jeszcze jej nie zmieniają.

```bash
git clone https://github.com/Ilniczak/skillpath.git
cd skillpath
npm install
npm run dev
```

Potem otwórz http://localhost:3000.

## Skąd biorą się filmy

Model językowy, zapytany o linki do kursów, potrafi je zmyślić. Dlatego SkillPath w ogóle go o nie
nie prosi. Model układa plan i zapytania do wyszukiwarki, a filmy zwraca YouTube.

1. **Wywiad.** Claude zadaje kilka pytań o poziom, cel i czas. Każde można pominąć.
2. **Plan.** Z odpowiedzi powstaje od 4 do 8 modułów. Każdy ma cel i zapytania do wyszukiwarki.
3. **Wyszukiwanie.** YouTube Data API zwraca filmy i ich dane.
4. **Filtry w kodzie.** Odpadają filmy za krótkie, za stare, z małą liczbą wyświetleń i takie, których
   nie da się osadzić.
5. **Wybór.** Claude wskazuje najwyżej dwa filmy na moduł, najlepiej długi kurs i krótkie
   uzupełnienie, i pisze, dlaczego akurat te. Film spoza listy z YouTube jest odrzucany.
6. **Kontrola całości.** Puste moduły znikają. Jeśli filmy znalazły się dla mniej niż 60% modułów,
   aplikacja mówi, że temat jest zbyt niszowy, zamiast pokazać dziurawy plan.

Artykuły naukowe pochodzą z Crossref i arXiv, a podcasty z iTunes. Strony i kursy znajduje
wyszukiwarka internetowa Claude'a, a kod przepuszcza tylko adresy, które rzeczywiście pojawiły się
w jej wynikach.

## Prawdziwe ścieżki

Skopiuj `.env.example` do `.env.local` i uzupełnij:

| Usługa | Zmienne | Po co |
|---|---|---|
| [Anthropic](https://console.anthropic.com) | `ANTHROPIC_API_KEY` | wywiad, plan, wybór filmów (płatne) |
| [YouTube Data API v3](https://console.cloud.google.com) | `YOUTUBE_API_KEY` | wyszukiwanie filmów |
| [Supabase](https://supabase.com) | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | konta i zapisane kursy |
| [Upstash Redis](https://console.upstash.com) | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | pamięć podręczna i limity (opcjonalne lokalnie) |

Prawdziwą ścieżkę może wygenerować tylko zalogowana osoba, więc Supabase jest tu potrzebny:

1. W **SQL Editor** uruchom [`supabase/setup.sql`](supabase/setup.sql). Powstanie tabela zapisanych
   kursów, w której każdy widzi tylko swoje wiersze.
2. W **Authentication → URL Configuration** dodaj `http://localhost:3000/auth/callback` i ten sam
   adres dla swojej domeny.
3. Logowanie przez Google włączysz w **Authentication → Providers**.

Klucze Anthropic, YouTube i Upstash zostają na serwerze. Do przeglądarki trafiają tylko publiczne dane
Supabase. `SKILLPATH_MOCK=1` włącza tryb demo także wtedy, gdy klucze są ustawione. Demo nie używa wtedy kont,
bazy ani płatnych zapytań. Po zmianie tej wartości zbuduj aplikację od nowa.

## Limity

Każda ścieżka kosztuje, więc publiczna instalacja ma ograniczenia. Zmienisz je w `.env.local`.

| Co | Domyślnie |
|---|---|
| ścieżki na osobę | 3 na miesiąc |
| ścieżki w całym serwisie | 200 na dobę |
| wywiady z jednego adresu IP | 10 na dobę |
| wyszukiwania stron i kursów z jednego adresu IP | 10 na dobę |
| wyszukiwania stron i kursów w całym serwisie | 100 na dobę |

Wyniki zapisane w pamięci podręcznej nie zużywają limitów wywiadów ani wyszukiwań. Bez Upstash liczniki
żyją w pamięci procesu, więc na serwerze ustaw Redis.

## Kod

Next.js 16, TypeScript i Tailwind 4.

| Plik | Co robi |
|---|---|
| [`src/lib/pipeline.ts`](src/lib/pipeline.ts) | składa całą ścieżkę |
| [`src/lib/anthropic.ts`](src/lib/anthropic.ts) | pytania, plan i wybór filmów |
| [`src/lib/youtube.ts`](src/lib/youtube.ts) | wyszukiwanie, filtry i punktacja |
| [`src/lib/sources/`](src/lib/sources) | artykuły, podcasty, strony i kursy |
| [`src/app/api/`](src/app/api) | adresy API, logowanie i limity |
