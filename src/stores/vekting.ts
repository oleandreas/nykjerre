import { reactive, watch, computed } from 'vue'
import { type Car } from '../data/cars'
import { biler } from './biler'

// Vekter for hvert kriterium (0-10). Hoeyere vekt = teller mer i totalscoren.
export interface Vekter {
  pris: number
  rekkevidde: number
  garanti: number
  km: number
  effekt: number
  ladehastighet: number
  bagasjerom: number
  hengervekt: number
}

export interface Kriterium {
  key: keyof Vekter
  label: string
  hjelp: string
  get: (c: Car) => number
  hoyereErBedre: boolean
}

// Rekkefoelgen her styrer rekkefoelgen paa innstillingssiden.
export const kriterier: Kriterium[] = [
  { key: 'pris', label: 'Lav pris', hjelp: 'Billigere bil gir hoeyere score', get: (c) => c.pris, hoyereErBedre: false },
  { key: 'rekkevidde', label: 'Lang rekkevidde', hjelp: 'WLTP-rekkevidde', get: (c) => c.rekkeviddeWltpKm, hoyereErBedre: true },
  { key: 'garanti', label: 'Lang garanti', hjelp: 'Gjenvaerende garanti i maaneder', get: (c) => c.garantiMnd ?? 0, hoyereErBedre: true },
  { key: 'km', label: 'Lav kilometerstand', hjelp: 'Mindre kjoert gir hoeyere score', get: (c) => c.km, hoyereErBedre: false },
  { key: 'effekt', label: 'Hoey effekt', hjelp: 'Hestekrefter', get: (c) => c.effektHk, hoyereErBedre: true },
  { key: 'ladehastighet', label: 'Rask lading', hjelp: 'Maks DC-ladeeffekt (kW)', get: (c) => c.ladehastighetKw, hoyereErBedre: true },
  { key: 'bagasjerom', label: 'Stort bagasjerom', hjelp: 'Liter med setene oppe', get: (c) => c.bagasjeromL, hoyereErBedre: true },
  { key: 'hengervekt', label: 'Hoey hengervekt', hjelp: 'Maks tillatt tilhengervekt', get: (c) => c.hengervektKg, hoyereErBedre: true }
]

export const standardVekter: Vekter = {
  pris: 7,
  rekkevidde: 6,
  garanti: 6,
  km: 5,
  effekt: 3,
  ladehastighet: 4,
  bagasjerom: 4,
  hengervekt: 2
}

const STORAGE_KEY = 'nykjerre-vekter'

function lastInn(): Vekter {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return { ...standardVekter, ...JSON.parse(raw) }
  } catch {
    /* ignorer ugyldig lagret verdi */
  }
  return { ...standardVekter }
}

// Delt, reaktiv vekt-tilstand. Alle komponenter som leser denne oppdateres
// automatisk naar verdiene endres, og endringene lagres i localStorage.
export const vekter = reactive<Vekter>(lastInn())

watch(
  vekter,
  (val) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(val))
    } catch {
      /* lagring kan feile i privat modus e.l. - ignorer */
    }
  },
  { deep: true }
)

export function nullstillVekter(): void {
  Object.assign(vekter, standardVekter)
}

// Min/maks per kriterium beregnes mot den aktive bil-lista, slik at scoren
// renormaliseres naar biler legges til eller fjernes.
const omrader = computed<Record<keyof Vekter, { min: number; max: number }>>(() => {
  const r = {} as Record<keyof Vekter, { min: number; max: number }>
  for (const k of kriterier) {
    const verdier = biler.value.map(k.get)
    r[k.key] = verdier.length
      ? { min: Math.min(...verdier), max: Math.max(...verdier) }
      : { min: 0, max: 0 }
  }
  return r
})

// Normaliser et kriterium til 0-1, retningsbestemt (1 = best).
function normalisert(c: Car, k: Kriterium): number {
  const { min, max } = omrader.value[k.key]
  if (max === min) return 1
  const v = (k.get(c) - min) / (max - min)
  return k.hoyereErBedre ? v : 1 - v
}

// Vektet totalscore 0-10. Vektet snitt av normaliserte kriterier.
export function vektetScore(c: Car, v: Vekter = vekter): number {
  let sum = 0
  let vektSum = 0
  for (const k of kriterier) {
    const w = v[k.key] ?? 0
    if (w <= 0) continue
    sum += w * normalisert(c, k)
    vektSum += w
  }
  if (vektSum === 0) return 0
  return Math.round((sum / vektSum) * 100) / 10
}
