import { reactive, computed, watch } from 'vue'
import { cars as standardBiler, type Car } from '../data/cars'

// Brukerens tilpasninger lagres som et "diff" mot standardlista, slik at nye
// standardbiler (lagt til i koden senere) fortsatt dukker opp automatisk.
interface Tilpasning {
  lagtTil: Car[]
  fjernet: string[] // id-er paa standardbiler som er skjult
}

const STORAGE_KEY = 'nykjerre-biler'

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

// Aktiv billiste: standardbiler (minus skjulte) + brukerlagt til.
export const biler = computed<Car[]>(() => [
  ...standardBiler.filter((c) => !tilpasning.fjernet.includes(c.id)),
  ...tilpasning.lagtTil
])

export const antallFjernet = computed(() => tilpasning.fjernet.length)
export const antallLagtTil = computed(() => tilpasning.lagtTil.length)
export const harTilpasning = computed(
  () => tilpasning.fjernet.length > 0 || tilpasning.lagtTil.length > 0
)

export function finnBil(id: string): Car | undefined {
  return biler.value.find((c) => c.id === id)
}

export function fjernBil(id: string): void {
  const idx = tilpasning.lagtTil.findIndex((c) => c.id === id)
  if (idx >= 0) {
    tilpasning.lagtTil.splice(idx, 1) // brukerlagt bil: slett helt
  } else if (!tilpasning.fjernet.includes(id)) {
    tilpasning.fjernet.push(id) // standardbil: marker som skjult
  }
}

export function leggTilBil(bil: Car): void {
  tilpasning.lagtTil.push(bil)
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

export const merker = computed<string[]>(() =>
  Array.from(new Set(biler.value.map((c) => c.merke))).sort()
)

export function modellerForMerke(merke: string): string[] {
  return Array.from(
    new Set(biler.value.filter((c) => !merke || c.merke === merke).map((c) => c.modell))
  ).sort()
}
