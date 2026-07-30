---
name: nederlandsk-kortstokk
description: Legger til, redigerer eller reviderer nederlandske kort i public/data/nederlandsk/deck.json for læringsappen. Bruk når brukeren vil utvide kortstokken med nye ord, fraser eller scenarioer (for eksempel legebesøk, jobbmøte, barn, treningssenter), vil ha kort for en spesifikk situasjon i Nederland, ber om å oversette en ordliste til kortformat, eller vil rette eller fjerne eksisterende kort.
---

# Utvid den nederlandske kortstokken

Kortstokken ligger i `public/data/nederlandsk/deck.json` og lastes direkte av
appen. Endrer du filen, endrer du appen – ingen kodeendring trengs.

## Skjema

Hvert element i `items` har denne formen:

```json
{
  "id": "be-025",
  "nl": "Mag ik de kaart?",
  "no": "Kan jeg få menyen?",
  "unit": 2,
  "scenario": "bestilling",
  "kind": "phrase",
  "mode": "productive",
  "article": "de",
  "hint": "uttalehjelp",
  "note": "bruksnotat"
}
```

| Felt       | Påkrevd | Verdier                                                                   |
| ---------- | ------- | ------------------------------------------------------------------------- |
| `id`       | ja      | `<prefiks>-<løpenummer>`, unikt i hele filen                              |
| `nl`       | ja      | Nederlandsk. Substantiv skrives med artikkel: `de fiets`                  |
| `no`       | ja      | Norsk (bokmål)                                                            |
| `unit`     | ja      | 1–5, hvilken uke kortet introduseres                                      |
| `scenario` | ja      | Én av nøklene i `scenarioLabels` i `plan.json`                            |
| `kind`     | ja      | `phrase`, `word`, `number`, `sign`                                        |
| `mode`     | ja      | `productive` (skal kunne sies) eller `receptive` (skal kunne gjenkjennes) |
| `article`  | nei     | `de` eller `het`, kun for substantiv                                      |
| `hint`     | nei     | Uttalehjelp, kun der lyden er en kjent felle for nordmenn                 |
| `note`     | nei     | Register, falsk venn eller praktisk kontekst                              |

Prefikser i bruk: `hi` hilsen, `ho` høflighet, `re` redning, `ta` tall,
`be` bestilling, `ma` mat, `ha` handel, `ve` vei, `rs` reise, `ti` tid,
`pr` presentasjon, `sm` småprat, `ke` kjerneord, `sp` spørreord, `vb` verb,
`sk` skilt, `sl` sluttspurt. Nytt tema får nytt tokstavsprefiks.

## Regler for godt innhold

**Fraser før løsord.** Brukeren har uker, ikke måneder. `Mag ik een koffie,
alstublieft?` er én enhet å hente fram under press; fem løsord er det ikke.
Løsord er greit for kjernevokabular og substantiv, ikke for handlinger.

**Alltid artikkel på substantiv.** Skriv `de fiets`, aldri `fiets`. `de`/`het`
er vilkårlig og må læres sammen med ordet, ikke etterpå.

**Sett `mode` ærlig.** Skilt, kunngjøringer og svar brukeren vil _høre_ skal
være `receptive`. Det å merke noe `productive` betyr at brukeren skal drilles på
å produsere det fra norsk, og det er dyrt. Vær streng.

**Hint kun der det trengs.** Legg til `hint` når ordet inneholder `g`/`ch`,
`ui`, `ij`/`ei`, `sch` eller `oe`. Ikke legg til hint for `eu`/`uu` – norsk ø og
y dekker dem, og støy i kortene stjeler oppmerksomhet fra de faktiske fellene.

**Notater skal ha nytteverdi.** Bruk `note` til register (`u` mot `je`), falske
venner, eller praktisk norsk-relevant kontekst. Ikke gjenta oversettelsen.

**Riktig `unit`.** Nytt materiale hører hjemme i uken der scenarioet trenes.
Legger brukeren til kort sent i løpet, sett `unit` til inneværende uke, ellers
dukker de aldri opp.

## Framgangsmåte

1. Les `deck.json` og finn høyeste løpenummer for prefikset du skal bruke.
2. Sjekk om noe tilsvarende allerede finnes – duplikater i en kortstokk med
   spredt repetisjon er direkte skadelige, siden begge kortene må vedlikeholdes.
3. Legg de nye elementene inn i `items`, gruppert sammen med relaterte kort.
4. Valider JSON-en og at ingen `id` går igjen.
5. Rapporter hvor mange kort som ble lagt til og i hvilken uke de dukker opp.

## Validering

```bash
node -e "const d=require('./public/data/nederlandsk/deck.json');const s=new Set();for(const i of d.items){if(s.has(i.id))throw new Error('duplikat id: '+i.id);s.add(i.id);for(const f of ['nl','no','unit','scenario','kind','mode'])if(i[f]===undefined)throw new Error('mangler '+f+' i '+i.id)}console.log(d.items.length+' kort OK')"
```

## Nederlandsk kvalitet

Ved tvil, foretrekk det nederlendere faktisk sier framfor det som er
lærebokriktig. `Kan ik pinnen?` er mer nyttig enn `Kan ik met een bankpas
betalen?`. Diminutiv er standard ved bestilling: `een biertje`, ikke `een bier`.
Er du usikker på om en formulering er naturlig, si det i stedet for å gjette.
