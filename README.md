# 🏢 Plugg: studiedashboard för fastighetsförvaltning

En samlad, modern dashboard för dig som pluggar **fastighetsförvaltning** (t.ex. en YH-utbildning). Kurser, deadlines, schema, fokustimer, anteckningar, flashcards, ordlista, fastighetskalkylatorer och budget finns på ett ställe.

- **Följer systemets färgtema.** Ljust eller mörkt läge byts automatiskt när ditt operativsystem byter. Du kan också välja tema och accentfärg själv.
- **All data stannar hos dig.** Allt sparas lokalt i webbläsaren (`localStorage`) och skickas aldrig till någon server.
- **Inga beroenden och inget byggsteg.** Det är ren HTML, CSS och JavaScript. Ladda ner och öppna `index.html`.
- **Fungerar offline och kan installeras** som app (PWA) när sidan körs via webben.

---

## Kom igång

### Alternativ 1: använd webbversionen
Öppna **https://robintranberg.github.io/plugg-fastighetsforvaltning/** och klicka på installera-ikonen i adressfältet om du vill ha den som app.

### Alternativ 2: ladda ner och kör lokalt
1. Klicka på **Code → Download ZIP** här på GitHub (eller kör `git clone https://github.com/robintranberg/plugg-fastighetsforvaltning.git`).
2. Packa upp mappen.
3. Dubbelklicka på `index.html`.

Allt fungerar direkt från filen. Offline-cache och installation som app kräver att sidan körs via `http(s)`, till exempel med `npx serve .` eller `python -m http.server`.

> **Tips:** Webbläsaren sparar datan per adress. Om du byter mellan filversionen och webbversionen, eller mellan datorer, flyttar du data med **Inställningar → Exportera/Importera backup**.

---

## Funktioner

| Vy | Vad den gör |
|---|---|
| **Översikt** | Hälsning, hur långt du kommit i utbildningen (tid, vecka, YH-poäng), studietid idag och denna vecka, kommande deadlines, dagens schema, diagram över de senaste 14 dagarna, snabbanteckning och dagens begrepp |
| **Kurser** | Kurser med YH-poäng, datum, status, betyg (IG/G/VG), färg och länk till lärplattformen. Visar framsteg per kurs och kan lägga in vanliga kursförslag |
| **Uppgifter** | Lista grupperad efter försenade, idag, veckan och senare, eller kanban-tavla med dra och släpp. Filter per kurs och export av deadlines till din kalender (`.ics`) |
| **Kalender & schema** | Månadskalender med deadlines, kursstarter och veckonummer. Veckoschema som går att bläddra i. **Import av kalendrar** (`.ics`) från fil eller webbadress, t.ex. TimeEdit, Schoolsoft, Google Kalender eller Outlook. Kalendrar från en webbadress uppdateras automatiskt |
| **Fokus & studietid** | Pomodoro-timer som loggar tiden per kurs, med notiser och ljud. Statistik per dag, vecka och kurs, sviter och veckomål |
| **Anteckningar** | Markdown-anteckningar per kurs med förhandsgranskning, sökning, fästa anteckningar och export till `.md` |
| **Flashcards** | Repetition med Leitner-systemet (lådor 1–5). Kortkommandon 1/2/3 och mellanslag. Ordlistan kan importeras som kortlekar |
| **Ordlista** | Cirka 70 centrala begrepp inom ekonomi, juridik, teknik och drift, förvaltning och hållbarhet. Sökbar, och varje begrepp kan bli ett flashcard |
| **Kalkylatorer** | Driftnetto och direktavkastning, avkastningsvärde med känslighetsanalys, lånekalkyl (annuitet/rak), belåningsgrad och räntetäckningsgrad, hyra per kvm, KPI-uppräkning och nuvärde/DCF |
| **Budget** | Inkomster och utgifter per månad, utgifter per kategori, netto över sex månader och kopiering av föregående månad |
| **Resurser & lagar** | Egna länkar samt myndigheter, branschorganisationer och de viktigaste lagarna (jordabalken, bostadsrättslagen, PBL m.fl.) |
| **Inställningar** | Profil, utbildningens datum och poäng, tema, accentfärg, timerinställningar samt backup och import |

**Kortkommandon:** `Ctrl+K` eller `/` söker och kör kommandon · `N` skapar en ny uppgift · `Alt+1–9` byter vy · `Mellanslag` startar eller pausar timern (i Fokus) och vänder kort (i Flashcards) · `Esc` stänger en dialog.

---

## Importera kalendrar

Gå till **Kalender & schema → Importera kalender**.

- **Från fil:** exportera schemat som `.ics` från ditt schemasystem och välj filen, eller dra och släpp den.
- **Från webbadress:** klistra in kalenderns iCal-länk (`https://…` eller `webcal://…`). Var du hittar den:
  - **TimeEdit:** gör en schemasökning och välj *Prenumerera*. Kopiera länken.
  - **Google Kalender:** *Inställningar → [kalendern] → Hemlig adress i iCal-format*.
  - **Outlook:** *Inställningar → Kalender → Delade kalendrar → Publicera en kalender*. Kopiera ICS-länken.

Kalendrar från en webbadress uppdateras automatiskt när sidan öppnas, sedan var sjätte timme. Du kan också uppdatera med knappen ↻. Händelserna syns i månadskalendern, veckoschemat, på översikten (*Dagens schema*) och i sökningen. Från en händelse kan du skapa en uppgift med ett klick.

Läsaren klarar tidszoner (även Outlooks Windows-namn), sommartid, heldagar och flerdagarshändelser. Den hanterar också återkommande händelser (dagligen, veckovis, månadsvis och årligen), undantag, flyttade tillfällen och inställda händelser. Händelser från ett år bakåt till två år framåt sparas.

### Kalenderproxy

De flesta kalendertjänster, till exempel Google och Outlook, tillåter av säkerhetsskäl inte att en webbsida hämtar en kalender direkt (CORS). Då behövs en liten proxy som hämtar kalendern åt sidan. Publika proxyer är opålitliga och skulle se dina privata kalenderlänkar. Därför följer ett eget proxyskript med som du kör gratis på Cloudflare. Det tar ungefär fem minuter och görs en gång.

1. Skapa ett gratis konto på [dash.cloudflare.com](https://dash.cloudflare.com).
2. Gå till **Workers & Pages → Create → Create Worker**. Ge den ett namn, t.ex. `plugg-kalender`, och klicka **Deploy**.
3. Klicka **Edit code**. Ersätt all kod med innehållet i [`proxy/cloudflare-worker.js`](proxy/cloudflare-worker.js).
4. Ändra `ALLOWED_ORIGINS` högst upp till adressen där din Plugg-sida ligger, t.ex. `https://ditt-namn.github.io`. Klicka **Deploy**.
5. Kopiera workerns adress, t.ex. `https://plugg-kalender.ditt-namn.workers.dev`.
6. Klistra in adressen i Plugg under **Inställningar → Kalenderimport**. Klicka **Spara** och sedan **Testa proxyn**.

Proxyn svarar bara de sidor du angett, släpper bara igenom riktiga kalenderfiler (så den kan inte användas som allmän proxy) och sparar eller loggar ingenting. Gratisnivån hos Cloudflare räcker gott (100 000 anrop per dag).

## Anpassa för en annan utbildning

Innehållet som är specifikt för fastighetsförvaltning ligger i [`js/data.js`](js/data.js):

- `glossary`: ordlistan, som också blir flashcards
- `links` och `laws`: resurser och lagar
- `courseSuggestions`: kursförslag
- `budgetCategories` och `quotes`

Byt ut innehållet där så passar dashboarden vilken utbildning som helst. Logiken ligger i [`js/app.js`](js/app.js) och utseendet i [`css/style.css`](css/style.css).

## Filstruktur

```
index.html            Startsida
css/style.css         All styling (ljust/mörkt läge via prefers-color-scheme)
js/data.js            Ordlista, länkar, lagar, kursförslag
js/ical.js            Kalenderläsare för .ics (RFC 5545)
js/app.js             Applikationen
proxy/                Valfri kalenderproxy för Cloudflare Workers
sw.js                 Service worker (offline)
manifest.webmanifest  PWA-manifest
icons/                Appikoner
```

## Ansvarsfriskrivning

Ordlistan och kalkylatorerna är studiehjälpmedel. Lagar, skattesatser och regler ändras. Kontrollera därför alltid mot kurslitteraturen och aktuell lagtext (till exempel på [riksdagen.se](https://www.riksdagen.se)) innan du använder uppgifterna i skarpa sammanhang.

## Licens

[MIT](LICENSE). Använd, ändra och dela fritt.
