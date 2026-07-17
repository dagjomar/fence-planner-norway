# Gjerdeplan – Gammel-lina 16, 18 og 20

Enkelt, statisk planleggingsverktøy for erstatningsgjerde mellom og rundt
eiendommene **Gammel-lina 16, 18 og 20** i Trondheim.

Bygget med **React + TypeScript + Vite + TanStack Start + MapLibre GL JS +
Turf.js + Tailwind CSS + shadcn/ui**. Ingen backend eller innlogging.

## Kjøre lokalt

```bash
bun install
bun run dev
```

Åpne den viste URL-en i nettleseren.

## GitHub-integrasjon

Prosjektet er ment å synkroniseres til et GitHub-repo. Alle
prosjektdata redigeres direkte i repoet under `public/data/`.

## GitHub Pages-deploy

Arbeidsflyten `.github/workflows/deploy-pages.yml` bygger prosjektet på
`push` til `main` og publiserer på GitHub Pages. Vite kjøres med
`BASE_URL=/<repo-navn>/` slik at ressurser og datafiler under
`public/data/` fungerer på understi.

### Engangsoppsett (påkrevd)

Aktiver GitHub Pages i repo-innstillingene før første deploy:

1. Åpne **Settings → Pages** i GitHub-repoet.
2. Under **Build and deployment**, sett **Source** til **GitHub Actions**.
3. Kjør workflowen på nytt (eller push til `main`).

Uten dette feiler deploy-steget med `404 Not Found`, fordi GitHub ikke har
noe Pages-mål å publisere til.

Lokal Pages-build: `bun run build:pages` (bruker `vite.spa.config.ts`).

## Kart og API-nøkler

Alle standard-basiskart er **nøkkelfrie**:

| ID         | Kilde                                      | Bruk                          |
| ---------- | ------------------------------------------ | ----------------------------- |
| standard   | Kartverket topo (Norgeskart)               | Vanlig visning                |
| aerial     | Esri World Imagery                         | Flyfoto (høy zoom)            |
| print      | Kartverket topograatone (gråtone)          | Lyst kart for utskrift        |

Kartverket-tiles: `https://cache.kartverket.no/v1/wmts/1.0.0/{lag}/default/webmercator/{z}/{y}/{x}.png`
(maks z18; kartet overzoomes videre for gjerderedigering).

Toggle **Eiendomsgrenser** henter offisielle teiger fra
`https://api.norgeskart.no/v1/teiger/{kommunenr}-{gardsnr}-{bruksnr}-{festenr}-{seksjonsnr}/`
(konfigurert i `project.json` → `properties`).

For å bytte inn en kommersiell leverandør (f.eks. MapTiler):

1. Kopier `.env.example` til `.env.local`.
2. Sett `VITE_MAPTILER_KEY`.
3. Rediger `src/lib/mapConfig.ts` og legg til style-URL som bruker
   `import.meta.env.VITE_MAPTILER_KEY`.

Ikke commit private nøkler.

## Datafiler

Alle prosjektdata ligger under `public/data/` og redigeres direkte i GitHub.

### `project.json`

Konfig for tittel, status, sist oppdatert, kartsentrum og zoom.

### `fence-segments.geojson`

Én FeatureCollection med både gjerdesegmenter (`LineString`) og
notatpunkter (`Point`). Geometritypen avgjør hvilket properties-skjema som gjelder.

**LineString – gjerdesegment:**

| Felt                   | Type      | Beskrivelse |
| ---------------------- | --------- | ----------- |
| `name`                 | string    | Menneskelesbart navn |
| `segmentNumber`        | string    | Kort ID (f.eks. "16–18 A") |
| `ownerGroup`           | string    | F.eks. "GL16" eller "GL16/GL18" |
| `responsibleProperty`  | string    | Én av `GL16`, `GL18`, `GL20`, `Delt` |
| `category`             | string    | `property-boundary`, `road-side`, `other` |
| `status`               | string    | `existing`, `proposed`, `optional` |
| `fenceType`            | string    | F.eks. `vinyl-picket`, `wood-existing` |
| `installationType`     | string    | F.eks. `ground-mounted` |
| `heightCm`             | number    | Høyde i cm |
| `foundationType`       | string    | `to-be-decided`, `existing`, osv. |
| `lighting`             | boolean   | Stolpelys? |
| `lengthOverrideMetres` | number\|null | Offisiell målt lengde – overstyrer kartberegning |
| `description`          | string    | Kommentar |
| `supplierComment`      | string    | Notat til leverandør |
| `dovreComment`         | string    | Notat til/fra Dovre Entreprenør |
| `includeInQuote`       | boolean   | Skal med i prisforespørsel |

**Offisiell vs. kartberegnet lengde:** Kartgeometrien kan være omtrentlig.
Sett `lengthOverrideMetres` når du har en oppmålt verdi – da vises den som
offisiell lengde, og kartberegningen vises som sekundær informasjon.

**Point – notat:**

| Felt         | Type   | Beskrivelse |
| ------------ | ------ | ----------- |
| `title`      | string | Kort tittel |
| `text`       | string | Notattekst |
| `category`   | string | `terrain`, `gate`, `connection`, `foundation`, `existing-structure`, `clarification-needed`, `supplier`, `dovre-municipality` |
| `importance` | string | `low`, `medium`, `high` |

### `project.json` → `properties`

Matrikkel-teiger for toggle **Eiendomsgrenser**, f.eks.
`teigPath: "5001-101-58-0-0"` (kommune–gård–bruk–feste–seksjon).
Hentes live fra Norgeskart API når toggelen er på.

### `products.json`

Produktinformasjon vist i sidepanelet.

## Legge til / fjerne segmenter

1. Bruk skisselaget i appen, eller ekstern editor
   ([geojson.io](https://geojson.io)).
2. Eksporter som GeoJSON.
3. Kopier feature-objektene inn i `public/data/fence-segments.geojson`.
4. Fyll ut `properties`-skjemaet over.
5. Commit og push.

## Fra midlertidig skisse til permanent data

Skisselaget lagres kun i nettleseren (`localStorage`) og eksporteres som
GeoJSON. For å publisere det permanent:

1. Eksporter skisselaget fra appen.
2. Åpne GeoJSON-filen.
3. Legg til `properties`-feltene fra skjemaet over.
4. Flytt features inn i `public/data/fence-segments.geojson`.
5. Commit og push.

## Kjente begrensninger

- Kartmålinger er beregnet fra WGS84-koordinater med Turf.js og er
  tilstrekkelig nøyaktige for planlegging, men **ikke** for bestilling.
- Endelige mål må verifiseres på stedet med båndmål eller landmåler.
- `localStorage` er per nettleser og enhet.

## Testing

```bash
bunx vitest run
```

## Lisens

Intern bruk for eiendomseiere av Gammel-lina 16, 18 og 20.
