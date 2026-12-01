# PROJEKTY K F – wersja serwerowa

Ta sama aplikacja co w Claude, ale na Twoim serwerze. Przycisk **„Generuj wizualizację”** tworzy fotorealistyczny projekt (elewacja, ogród, oświetlenie, wieczór/dzień) bezpośrednio w aplikacji – bez kopiowania poleceń.

Jak to działa:
1. **Claude** (Anthropic API) rozpoznaje budynek na zdjęciu, projektuje warianty, ogród i oświetlenie oraz pisze polecenie dla generatora.
2. **Generator obrazów** (OpenAI lub Google Gemini) tworzy wizualizację z oryginalnego zdjęcia.
3. Aplikacja sprawdza geometrię (porównanie z oryginałem), zapisuje wynik w projekcie i dodaje go do prezentacji PDF.

Klucze API są tylko na serwerze – nigdy w przeglądarce.

## Czego potrzebujesz

- Klucz **Anthropic**: https://console.anthropic.com → API Keys
- Klucz **OpenAI** (https://platform.openai.com) **albo** **Google Gemini** (https://aistudio.google.com)
- Konto hostingowe z Node.js 20+ (np. Render, Railway, własny serwer VPS)

## Uruchomienie (dowolny serwer z Node.js 20+)

Brak zależności – nie trzeba `npm install`.

```
cp .env.example .env    # uzupełnij klucze i hasło
export $(grep -v '^#' .env | xargs)
npm start               # http://localhost:3000
```

## Wdrożenie na Render (przykład)

1. Wrzuć ten folder do repozytorium GitHub.
2. Render → New → Web Service → wybierz repozytorium.
3. Runtime: Node, Build command: *(puste)*, Start command: `npm start`.
4. W zakładce Environment dodaj zmienne z `.env.example` (minimum: `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` lub `GEMINI_API_KEY` + `IMAGE_PROVIDER`, `APP_PASSWORD`).
5. Otwórz adres usługi na iPhonie w Safari → Udostępnij → „Do ekranu początkowego”.

## Wdrożenie na Vercel

Folder zawiera gotowe funkcje w `api/`. Generowanie obrazu trwa zwykle 30–120 s – sprawdź limit czasu funkcji w swoim planie Vercel (w `vercel.json` ustawiono 300 s, ale niższe plany mogą go obcinać). Jeśli generowanie przerywa się po ~60 s, użyj Render lub VPS.

## Zmienne

| Zmienna | Opis |
|---|---|
| `ANTHROPIC_API_KEY` | klucz Claude (projekt AI, rozpoznanie, polecenia) |
| `ANTHROPIC_MODEL` / `ANTHROPIC_MODEL_COMPLEX` | modele Claude (domyślnie `claude-sonnet-5-5` / `claude-opus-5-5`) |
| `IMAGE_PROVIDER` | `openai` albo `gemini` |
| `OPENAI_API_KEY`, `OPENAI_IMAGE_MODEL`, `OPENAI_IMAGE_QUALITY` | generator OpenAI (domyślnie `gpt-image-2`, `high`) |
| `GEMINI_API_KEY`, `GEMINI_IMAGE_MODEL` | generator Google (domyślnie `gemini-3.1-flash-image`) |
| `APP_PASSWORD` | **ustaw koniecznie** – bez hasła każdy z adresem może generować na Twój koszt |
| `DAILY_IMAGE_LIMIT`, `DAILY_TEXT_LIMIT` | dzienne limity wywołań (ochrona kosztów) |

**Nazwy modeli sprawdź w dokumentacji dostawcy przed startem** – zmieniają się często. Jeśli serwer zwróci błąd „model not found”, wpisz aktualną nazwę w zmiennej.

## Koszty (orientacyjnie)

Jedna wizualizacja = 1 obraz z generatora (kilka–kilkanaście groszy do ok. 0,30 zł zależnie od modelu i jakości) + kilka zapytań do Claude (rozpoznanie zdjęcia, projekt, polecenie). Aktualne ceny: cenniki OpenAI, Google i Anthropic.

## Ograniczenia

- Generator może zmienić okna lub kadr – aplikacja to wykrywa i ostrzega, ale wynik zawsze porównaj z oryginałem (suwak / tryb „Różnice”).
- Projekty i zdjęcia są zapisywane w przeglądarce urządzenia (jak w wersji w Claude). Rób kopie: Projekty → ⋯ → Eksportuj.
- Limity dzienne są liczone w pamięci serwera (zerują się po restarcie).
