# Nederlandsk på 5 uker

Treningsapp for å lære nok nederlandsk til en reise som er fem uker unna.
Målet er ikke CEFR-nivå A1, men **sterk turist-nederlandsk**: rundt 300 ord og
vendinger du kan si selv, rundt 600 du forstår, i åtte hverdagssituasjoner.

Bygget for en norsktalende, som er et uvanlig utgangspunkt: du får mye gratis på
lesing og ordstilling, men nesten ingenting på uttale.

Ingen backend, ingen innlogging. All fremgang ligger i `localStorage`, alt
innhold i redigerbare JSON-filer.

Første versjon er bare nederlandsk. Repoet er navngitt bredere med vilje, og
[hva som skal til for å legge til flere språk](#hvis-du-vil-legge-til-flere-språk-senere)
står lenger ned.

## Kom i gang

```bash
npm install
npm run dev
```

Appen kjører på http://localhost:5173. `bun`, `pnpm` og `yarn` fungerer også.

| Kommando             | Hva den gjør                    |
| -------------------- | ------------------------------- |
| `npm run dev`        | Utviklingsserver                |
| `npm run build`      | Typesjekk og produksjonsbygg    |
| `npm run preview`    | Server produksjonsbygget lokalt |
| `npm test`           | Kjør testene én gang            |
| `npm run test:watch` | Testene i overvåkningsmodus     |
| `npm run typecheck`  | Bare typesjekk                  |
| `npm run lint`       | ESLint                          |
| `npm run format`     | Prettier                        |

## Hvorfor opplegget ser slik ut

Hele begrunnelsen med kilder ligger i [`docs/RESEARCH.md`](docs/RESEARCH.md).
Selve planen ligger i [`docs/5-UKERS-PLAN.md`](docs/5-UKERS-PLAN.md). De fire
funnene som styrte mest:

**A1 er utenfor rekkevidde, og det er greit.** A1 i nederlandsk anslås til
80–120 veiledede timer. 45 minutter daglig i 35 dager gir rundt 26. Derfor er
målet snevret inn til de situasjonene du faktisk havner i, framfor et pensum du
uansett ikke rekker gjennom.

**300 ord er et ekte mål for nederlandsk.** Rundt 300 ord dekker 80 % av _talt_
nederlandsk, mot 2 500 for skrevet. Det er et uvanlig lavt tall, og det er
grunnen til at appen prioriterer tale framfor tekst og hele fraser framfor
enkeltord.

**Norsk hjelper skjevt.** Stor fordel for lesing og ordstilling, nesten ingen
for uttale — nederlandsk har lyder norsk mangler helt. Derfor ligger uttale i
uke 1 i stedet for å utsettes. Motsatt er `eu` og `uu` gratis for deg: nesten
alle nederlandskressurser er skrevet for engelsktalende og bruker mye tid på
fremre rundede vokaler som norsk `ø` og `y` allerede dekker. De minuttene er
flyttet til `ui`.

**AI-rollespill virker, men bare strukturert.** Målrettet rollespill med et mål
gir tydelig effekt på taleferdighet og språkangst; åpen prat gir klart mindre.
Tutor-skillen er derfor bygget rundt scenarioer, ikke fri samtale.

## Den fristbevisste planleggeren

Dette er den delen som skiller appen fra en vanlig Anki-kortstokk, og den ligger
i [`src/lib/dutch/scheduler.ts`](src/lib/dutch/scheduler.ts).

FSRS slår SM-2 med 20–30 % færre repetisjoner, men bare på modne kortstokker med
tusenvis av loggede repetisjoner. På 300 kort over fem uker er forskjellen støy.

Det som derimot betyr noe er noe _ingen_ av dem gjør: begge optimaliserer for
varig hukommelse over en åpen horisont. Med en fast avreisedato vil et
21-dagers intervall gitt 12 dager før turen gjemme kortet nettopp i perioden det
gjaldt.

Planleggeren er derfor SM-2 med Anki-aktige læringssteg, pluss et intervalltak
knyttet til avreisedatoen, slik at hvert kort garantert dukker opp igjen før du
drar. Taket løftes automatisk etter avreise, så kortstokken fungerer som en
vanlig kortstokk hvis du fortsetter.

## Hva som er med

- **Oversikt** — nedtelling, dager på rad, beredskap i prosent, fremgang per
  situasjon, aktivitet siste to uker, og en vurdering av om du ligger foran
  eller bak skjema
- **Øv** — retningen på kortet følger hva kortet er til for: fraser du skal
  kunne _si_ spørres andre veien enn ord du bare skal kjenne igjen. Lyd,
  tastaturgradering, og forventet intervall på hver knapp
- **Uttale** — drill sortert etter hva som faktisk koster en norsktalende, med
  egne opptak
- **Fraser** — søkbar kortstokk
- **Plan** — fem ukesmoduler med avkryssing
- **Grammatikk** — åtte mønstre, ikke mer
- **Innstillinger** — avreisedato, daglig mengde, talehastighet, eksport/import

To bevisste utelatelser, begge begrunnet i forskningsnotatet: ingen automatisk
uttalescore, fordi talegjenkjenning ikke kan bære den påstanden ærlig — du
sammenligner egne opptak mot referansen i stedet. Og ingen norsk stemme som
reserve når nederlandsk stemme mangler, siden det ville trent inn feil lyder.
Chrome, Edge og Safari har nederlandsk innebygd; Firefox på desktop mangler det.

## Innholdet

Alt læringsinnhold ligger som JSON under `public/data/nederlandsk/` og kan
redigeres uten å røre kode:

| Fil                  | Innhold                               |
| -------------------- | ------------------------------------- |
| `deck.json`          | Kortstokken: ord, fraser, skilt, tall |
| `plan.json`          | Femukersplanen og den daglige rutinen |
| `pronunciation.json` | Lyder, minimale par, tungekrøll       |
| `grammar.json`       | De åtte mønstrene                     |

Filene er dekket av tester som fanger duplikate id-er, manglende felter og
brutte referanser mellom filene, slik at en skrivefeil dukker opp i testene
framfor midt i en øvingsøkt.

## AI-skills

To skills ligger under `.cursor/skills/` i det åpne Agent Skills-formatet, så de
virker i både Cursor og Claude Code:

- **`nederlandsk-tutor`** — strukturert rollespill. Retter til slutt, maks tre
  ting, og bygger alltid bro fra norsk.
- **`nederlandsk-kortstokk`** — legger til og retter kort direkte i
  `deck.json` i riktig format.

## Hvis du vil legge til flere språk senere

Denne første versjonen er bevisst bare nederlandsk. Ingenting er bygget for å
være flerspråklig ennå, men motoren er det allerede uten at det var et mål:
`scheduler.ts`, `progress.ts`, `chart.ts`, `format.ts`, `tabs.ts` og `types.ts`
inneholder ingen spor av nederlandsk. Planleggeren teller kort og dager, ikke
ord.

Det som må røres er avgrenset til tre moduler pluss tekst og innhold:

| Hva                              | Hvor                                                    |
| -------------------------------- | ------------------------------------------------------- |
| Talespråk og stemmesøk (`nl-NL`) | `src/lib/dutch/speech.ts`                               |
| Sti til datafilene               | `src/lib/dutch/paths.ts`                                |
| Nøkkel i localStorage            | `src/lib/dutch/storage.ts`                              |
| Innholdet                        | `public/data/nederlandsk/`                              |
| Tekst i grensesnittet            | `App.tsx` og komponentene under `src/components/dutch/` |

Én ting er verdt å vite på forhånd, fordi den bryter det opplagte oppsettet:
**uttaledelen hører til et språkpar, ikke til et språk.** Innholdet i
`pronunciation.json` er valgt ut fra hva som er vanskelig _for en norsktalende_ —
og hva som er gratis, som `eu` og `uu`. De samme drillene ville vært feil for en
engelsktalende som lærer nederlandsk. Skal repoet støtte flere språk, må uttale
indekseres på par (fra-språk, til-språk), mens kortstokk og grammatikk kan
indekseres på målspråket alene.

## Publisering

Appen er statisk og kan serveres fra hva som helst. Poenget med å publisere den
er å slippe å starte en utviklingsserver hver morgen — en daglig vane er lettere
å holde fra mobilen.

`.github/workflows/deploy.yml` ruller ut til GitHub Pages ved hver push til
`main`, etter at testene har passert. Slå på Pages under **Settings → Pages →
Source: GitHub Actions** første gang. Merk at Pages fra et privat repo krever et
betalt GitHub-abonnement; på gratisplanen må repoet være offentlig.

Skal du publisere et annet sted, er det bare én ting å passe på: Pages serverer
fra en understi, og bygget må vite om den.

```bash
BASE_PATH=/<repo>/ npm run build
```

Både ressursene og datafilene under `public/` hentes via
`import.meta.env.BASE_URL`, så de følger prefikset. Uten det laster siden, men
kortstokken kommer aldri.

Fremgangen ligger i `localStorage` og følger nettleseren, ikke kontoen din.
Bytter du mellom mobil og maskin, bruk eksport og import under Innstillinger.
