import { reactive, computed, watch } from 'vue'
import { cars as standardBiler, type Car } from '../data/cars'

// Brukerens tilpasninger lagres som et "diff" mot standardlista, slik at nye
// standardbiler (lagt til i koden senere) fortsatt dukker opp automatisk.
// Redigering av en standardbil lagres som en overstyring i lagtTil med samme
// id; den opprinnelige skjules da av dedup-logikken under.
interface Tilpasning {
  lagtTil: Car[]
  fjernet: string[] // id-er paa standardbiler som er skjult
}

const STORAGE_KEY = 'nykjerre-biler'
const standardIds = new Set(standardBiler.map((c) => c.id))

function lastInn(): Tilpasning {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const d = JSON.parse(raw)
      return {
        lagtTil: Array.isArray(d.lagtTil) ? d.lagtTil : [],
        fjernet: Array.isArray(d.fjernet) ? d.fjernet : []
      }
    }
  } catch {
    /* ignorer ugyldig lagret verdi */
  }
  return { lagtTil: [], fjernet: [] }
}

const tilpasning = reactive<Tilpasning>(lastInn())

watch(
  tilpasning,
  (val) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(val))
    } catch {
      /* lagring kan feile i privat modus e.l. */
    }
  },
  { deep: true }
)

// Aktiv billiste: standardbiler (minus skjulte og minus de som er overstyrt),
// pluss brukerlagt til / overstyringer.
export const biler = computed<Car[]>(() => {
  const lagtTilIds = new Set(tilpasning.lagtTil.map((c) => c.id))
  const standard = standardBiler.filter(
    (c) => !tilpasning.fjernet.includes(c.id) && !lagtTilIds.has(c.id)
  )
  return [...standard, ...tilpasning.lagtTil]
})

export const antallFjernet = computed(() => tilpasning.fjernet.length)
export const harTilpasning = computed(
  () => tilpasning.fjernet.length > 0 || tilpasning.lagtTil.length > 0
)

export function finnBil(id: string): Car | undefined {
  return biler.value.find((c) => c.id === id)
}

export function erStandardbil(id: string): boolean {
  return standardIds.has(id)
}

export function fjernBil(id: string): void {
  const i = tilpasning.lagtTil.findIndex((c) => c.id === id)
  if (i >= 0) tilpasning.lagtTil.splice(i, 1)
  if (standardIds.has(id) && !tilpasning.fjernet.includes(id)) {
    tilpasning.fjernet.push(id)
  }
}

export function leggTilBil(bil: Car): void {
  tilpasning.lagtTil.push(bil)
}

// Oppdaterer en eksisterende bil (standard eller brukerlagt) via id.
export function oppdaterBil(bil: Car): void {
  const i = tilpasning.lagtTil.findIndex((c) => c.id === bil.id)
  if (i >= 0) {
    tilpasning.lagtTil[i] = bil
  } else {
    // overstyring av en standardbil
    tilpasning.lagtTil.push(bil)
    const f = tilpasning.fjernet.indexOf(bil.id)
    if (f >= 0) tilpasning.fjernet.splice(f, 1)
  }
}

// Henter skjulte standardbiler tilbake (brukerlagt til beholdes).
export function gjenopprettStandard(): void {
  tilpasning.fjernet = []
}

// Lager en unik id basert paa merke/modell/aar.
export function lagId(merke: string, modell: string, modellaar: number): string {
  const base =
    `${merke}-${modell}-${modellaar}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'bil'
  let id = base
  let n = 2
  while (biler.value.some((c) => c.id === id)) {
    id = `${base}-${n++}`
  }
  return id
}

// Konverterer et raatt objekt (f.eks. fra import) til en gyldig Car.
function tilCar(raw: unknown, brukteIds: Set<string>): Car | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const tekst = (v: unknown) => (v == null ? '' : String(v)).trim()
  const tall = (v: unknown) => {
    const n = Number(v)
    return Number.isFinite(n) ? n : 0
  }
  const tallEllerNull = (v: unknown) => {
    if (v == null || v === '') return null
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }

  const merke = tekst(r.merke)
  const modell = tekst(r.modell)
  if (!merke || !modell) return null

  let id = tekst(r.id) || lagId(merke, modell, tall(r.modellaar))
  if (brukteIds.has(id)) {
    const base = id
    let n = 2
    while (brukteIds.has(`${base}-${n}`)) n++
    id = `${base}-${n}`
  }

  const vurdering = tall(r.vurdering)
  return {
    id,
    finnkode: tekst(r.finnkode),
    finnUrl: tekst(r.finnUrl),
    merke,
    modell,
    variant: tekst(r.variant),
    modellaar: tall(r.modellaar),
    km: tall(r.km),
    pris: tall(r.pris),
    effektHk: tall(r.effektHk),
    batteriKwh: tallEllerNull(r.batteriKwh),
    rekkeviddeWltpKm: tall(r.rekkeviddeWltpKm),
    ladehastighetKw: tall(r.ladehastighetKw),
    ladetid10til80Min: tall(r.ladetid10til80Min),
    hengervektKg: tall(r.hengervektKg),
    bagasjeromL: tall(r.bagasjeromL),
    frunkL: tall(r.frunkL),
    bagasjeromSeterNedL: tall(r.bagasjeromSeterNedL),
    seter: tall(r.seter) || 5,
    hjuldrift: tekst(r.hjuldrift) || 'Ukjent',
    multimedia: tekst(r.multimedia),
    kjoreassistanse: tekst(r.kjoreassistanse),
    setemuligheter: tekst(r.setemuligheter),
    garantiMnd: tallEllerNull(r.garantiMnd),
    garantiKm: tallEllerNull(r.garantiKm),
    garantiNotat: tekst(r.garantiNotat),
    vurdering: vurdering ? Math.min(10, Math.max(1, vurdering)) : 5,
    vurderingBegrunnelse: tekst(r.vurderingBegrunnelse)
  }
}

// Erstatter hele lista med en importert liste (standardbiler skjules).
export function importerBiler(raa: unknown): number {
  if (!Array.isArray(raa)) throw new Error('Filen maa inneholde en liste med biler.')
  const brukte = new Set<string>()
  const liste: Car[] = []
  for (const r of raa) {
    const c = tilCar(r, brukte)
    if (c) {
      brukte.add(c.id)
      liste.push(c)
    }
  }
  if (!liste.length) throw new Error('Fant ingen gyldige biler i filen.')
  tilpasning.lagtTil = liste
  tilpasning.fjernet = standardBiler.map((c) => c.id)
  return liste.length
}

export const merker = computed<string[]>(() =>
  Array.from(new Set(biler.value.map((c) => c.merke))).sort()
)

export function modellerForMerke(merke: string): string[] {
  return Array.from(
    new Set(biler.value.filter((c) => !merke || c.merke === merke).map((c) => c.modell))
  ).sort()
}
