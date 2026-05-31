# nykjerre

Oversikt og vurdering av aktuelle elbiler fra en FINN-favorittliste. Filtrer paa merke og modell, sorter, og se en subjektiv vurdering fra 1-10 stjerner per bil (10 = beste kjop).

Bygget med Vue 3 + TypeScript + Vue Router (Vite), hostet paa **Azure Static Web Apps** med en Azure Functions-backend (`api/`) og Microsoft-innlogging via SWA EasyAuth.

## Funksjoner

- Microsoft-innlogging (Entra ID) via Azure SWA
- Legg til biler ved aa lime inn en **FINN-lenke** (backend henter og parser annonsen), eller fyll inn manuelt
- Rediger og fjern biler; tilpasningene lagres lokalt i nettleseren
- Egen **vekting-side**: bestem hva som teller mest, og se rangeringen oppdateres live
- Filtrering paa merke/modell og sortering paa vektet score eller hvert enkelt kriterium
- Detaljside per bil med full spesifikasjon og stjernevurdering 1-10

## Struktur

- `src/`, `index.html`, `vite.config.ts` - Vue-frontend (app_location `.`)
- `api/` - Azure Functions (Node/TypeScript). `GET /api/finn?url=` henter og parser en FINN-annonse
- `public/staticwebapp.config.json` - SWA-ruting og Entra ID-auth

## Komme i gang (lokalt)

Frontend alene:

```bash
npm install
npm run dev
```

Med backend (FINN-henting) - krever Azure Functions Core Tools (`func`):

```bash
# i ett vindu: start API-et
cd api && npm install && npm run build && func start --port 7071
# i et annet: start frontend (proxer /api til func)
npm run dev
```

Eller hele SWA-stacken med Static Web Apps CLI: `swa start`.

Bygg for produksjon: `npm run build` (frontend) og `cd api && npm run build` (API).

## Data og kilder

Bildataene ligger i src/data/cars.ts. Pris, aarsmodell, km, effekt, batteri, WLTP-rekkevidde, hengervekt, bagasjerom og garanti er hentet fra FINN-annonsene. Felt merket med tilde (~) i appen (ladehastighet, ladetid, frunk-volum og volum med seter nedfelt) er modelltypiske tall, da FINN-annonsene ikke oppgir disse konsekvent. Sjekk alltid den enkelte annonsen for endelig spesifikasjon.

Vurderingene er en subjektiv totalvurdering av pris mot verdi, gjenvaerende garanti, rekkevidde, praktiske egenskaper og kilometerstand - ment som et utgangspunkt, ikke en fasit.
