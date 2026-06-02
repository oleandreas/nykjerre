import { reactive, watch, computed, ref } from 'vue'
import { type Car } from '../data/cars'
import { biler } from './biler'
import { auth } from './auth'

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
  { key: 'garanti', label: 'Lang garanti', hjelp: 'Gjenværende garanti i måneder', get: (c) => c.garantiMnd ?? 0, hoyereErBedre: true },
  { key: 'km', label: 'Lav kilometerstand', hjelp: 'Mindre kjoert gir hoeyere score', get: (c) => c.km, hoyereErBedre: false },
  { key: 'effekt', label: 'Hoey effekt', hjelp: 'Hestekrefter', get: (c) => c.effektHk, hoyereErBedre: true },
  { key: 'ladehastighet', label: 'Rask lading', hjelp: 'Maks DC-ladeeffekt (kW)', get: (c) => c.ladehastighetKw, hoyereErBedre: true },
  { key: 'bagasjerom', label: 'Stort bagasjerom', hjelp: 'Liter med setene oppe', get: (c) => c.bagasjeromL, hoyereErBedre: true },
  { key: 'hengervekt', label: 'Hoey hengervekt', hjelp: 'Maks tillatt tilhengervekt', get: (c) => c.hengervektKg, hoyereErBedre: true }
]

// Startvekting tilpasset Ole Andreas: mindre vekt paa kilometerstand og
// gjenvaerende garanti, mer paa effekt, rekkevidde, plass og lading.
export const standardVekter: Vekter = {
  pris: 5,
  rekkevidde: 8,
  garanti: 3,
  km: 3,
  effekt: 7,
  ladehastighet: 6,
  bagasjerom: 6,
  hengervekt: 3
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

// Reaktiv vekt-tilstand for INNLOGGET bruker (din egen, redigerbare vekting).
// Initieres raskt fra localStorage (cache), og synkroniseres med backend
// (/api/weights) slik at vektingen lagres for brukeren og foelger deg paa
// tvers av enheter.
export const vekter = reactive<Vekter>(lastInn())

// Alle brukeres vekting (epost -> { navn, vekter }), slik at man kan rangere
// etter hverandres vekting. Din egen ligger ogsaa her (peker paa `vekter`).
export interface VekterEier {
  epost: string
  navn: string
  vekter: Vekter
}
export const alleVekter = reactive<Record<string, VekterEier>>({})

// Hvem sin vekting som er aktiv for rangering/score. Tom = din egen.
export const aktivEier = ref<string>('')

// Den aktive vektingen: din egen (live) hvis du har valgt deg selv, ellers
// den andre brukerens lagrede vekting.
export const aktiveVekter = computed<Vekter>(() => {
  const e = aktivEier.value
  if (!e || !auth.epost || e.toLowerCase() === auth.epost.toLowerCase()) return vekter
  return alleVekter[e]?.vekter ?? standardVekter
})

// Liste over hvem man kan rangere etter (deg selv + andre med lagret vekting).
export const vekterEiere = computed<{ epost: string; navn: string; meg: boolean }[]>(() => {
  const liste: { epost: string; navn: string; meg: boolean }[] = []
  if (auth.epost) liste.push({ epost: auth.epost, navn: auth.navn || 'Meg', meg: true })
  for (const e of Object.values(alleVekter)) {
    if (!auth.epost || e.epost.toLowerCase() !== auth.epost.toLowerCase()) {
      liste.push({ epost: e.epost, navn: e.navn, meg: false })
    }
  }
  return liste
})

// Eiendomsform (genitiv) av aktiv eier til etiketter, f.eks. "din vekting",
// "Olgas vekting", "Ole Andreas' vekting".
export const aktivEierNavn = computed<string>(() => {
  const e = aktivEier.value
  if (!e || !auth.epost || e.toLowerCase() === auth.epost.toLowerCase()) return 'din'
  const navn = alleVekter[e]?.navn || 'annen'
  return navn + (/[sxz]$/i.test(navn) ? "'" : 's')
})

let lasterFraBackend = false
let lagreTimer: ReturnType<typeof setTimeout> | undefined

async function lagreVekter(v: Vekter): Promise<void> {
  await fetch('/api/weights', {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ vekter: { ...v } })
  })
}

// Hentes ved oppstart (etter innlogging) - backend vinner over localStorage.
export async function lastVekter(): Promise<void> {
  if (auth.epost && !aktivEier.value) aktivEier.value = auth.epost
  try {
    const res = await fetch('/api/weights')
    if (!res.ok) return
    const d = await res.json()
    if (d.vekter && typeof d.vekter === 'object') {
      lasterFraBackend = true
      Object.assign(vekter, standardVekter, d.vekter)
      lasterFraBackend = false
    }
    // Alle brukeres vekting (for rangerings-bytte). Din egen peker paa `vekter`
    // slik at den alltid speiler dine live-endringer.
    for (const item of (d.alle || []) as VekterEier[]) {
      if (!item?.epost) continue
      if (auth.epost && item.epost.toLowerCase() === auth.epost.toLowerCase()) continue
      alleVekter[item.epost] = {
        epost: item.epost,
        navn: item.navn || item.epost,
        vekter: { ...standardVekter, ...(item.vekter || {}) }
      }
    }
    if (auth.epost) {
      alleVekter[auth.epost] = { epost: auth.epost, navn: auth.navn || 'Meg', vekter }
    }
    // Har jeg ingen lagret vekting enda? Lagre naavaerende, slik at den andre
    // brukeren ser meg som et valg.
    if (!d.vekter && auth.epost) {
      lagreVekter(vekter).catch(() => {})
    }
  } catch {
    /* offline / ikke innlogget - behold localStorage-verdiene */
  }
}

// Naar innlogget bruker blir kjent (etter /.auth/me), velg din egen vekting som
// aktiv, og sorg for at du finnes i bytte-lista.
watch(
  () => auth.epost,
  (e) => {
    if (!e) return
    if (!aktivEier.value) aktivEier.value = e
    if (!alleVekter[e]) alleVekter[e] = { epost: e, navn: auth.navn || 'Meg', vekter }
  }
)

watch(
  vekter,
  (val) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(val))
    } catch {
      /* lagring kan feile i privat modus e.l. - ignorer */
    }
    if (lasterFraBackend) return // ikke skriv tilbake det vi nettopp lastet
    clearTimeout(lagreTimer)
    lagreTimer = setTimeout(() => {
      fetch('/api/weights', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ vekter: { ...val } })
      }).catch(() => {
        /* lagres uansett lokalt; backend kan feile midlertidig */
      })
    }, 600)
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

// Sterke og svake sider for en bil GITT den aktive vektingen. Leser den
// reaktive tilstanden, saa den oppdateres naar vektingen eller aktiv eier endres.
export function sterkeSvake(c: Car): { sterke: string[]; svake: string[] } {
  const v = aktiveVekter.value
  const med = kriterier
    .filter((k) => (v[k.key] ?? 0) > 0)
    .map((k) => ({ label: k.label, n: normalisert(c, k) }))
  const sterke = med
    .filter((x) => x.n >= 0.6)
    .sort((a, b) => b.n - a.n)
    .slice(0, 3)
    .map((x) => x.label)
  const svake = med
    .filter((x) => x.n <= 0.4)
    .sort((a, b) => a.n - b.n)
    .slice(0, 3)
    .map((x) => x.label)
  return { sterke, svake }
}

// Vektet totalscore 0-10. Vektet snitt av normaliserte kriterier. Bruker den
// aktive vektingen som standard (men kan overstyres, f.eks. paa vekting-siden
// der man alltid vil se sin egen redigerte vekting).
export function vektetScore(c: Car, v: Vekter = aktiveVekter.value): number {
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
