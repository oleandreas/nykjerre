import { ref, computed } from 'vue'
import type { Car, Rating, Anmeldelse, Kategorier } from '../data/cars'
import { minFarge } from './profil'

// Delt billiste fra backend (/api/cars). Alle endringer gaar via API-et slik at
// baade du og Olga ser samme data, ratinger og hvem som la til hver bil.
export const biler = ref<Car[]>([])
export const lastet = ref(false)
export const feil = ref('')

async function lesFeil(res: Response): Promise<string> {
  try {
    const d = await res.json()
    return d?.error || `Feil (${res.status})`
  } catch {
    return `Feil (${res.status})`
  }
}

export async function lastBiler(): Promise<void> {
  try {
    const res = await fetch('/api/cars')
    if (!res.ok) throw new Error(await lesFeil(res))
    biler.value = await res.json()
    feil.value = ''
  } catch (e) {
    feil.value = (e as Error).message
  } finally {
    lastet.value = true
  }
}

export function finnBil(id: string): Car | undefined {
  return biler.value.find((c) => c.id === id)
}

export async function leggTilBil(data: Record<string, unknown>): Promise<Car> {
  const res = await fetch('/api/cars', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(data)
  })
  if (!res.ok) throw new Error(await lesFeil(res))
  const bil: Car = await res.json()
  biler.value.push(bil)
  return bil
}

export async function oppdaterBil(id: string, data: Record<string, unknown>): Promise<Car> {
  const res = await fetch(`/api/cars/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(data)
  })
  if (!res.ok) throw new Error(await lesFeil(res))
  const bil: Car = await res.json()
  const i = biler.value.findIndex((c) => c.id === id)
  if (i >= 0) biler.value[i] = bil
  return bil
}

export async function fjernBil(id: string): Promise<void> {
  const res = await fetch(`/api/cars/${encodeURIComponent(id)}`, { method: 'DELETE' })
  if (!res.ok && res.status !== 204) throw new Error(await lesFeil(res))
  biler.value = biler.value.filter((c) => c.id !== id)
}

export async function settRating(id: string, kat: Kategorier): Promise<void> {
  const res = await fetch(`/api/cars/${encodeURIComponent(id)}/rating`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(kat)
  })
  if (!res.ok) throw new Error(await lesFeil(res))
  const r: Rating = await res.json()
  r.farge = minFarge.value // egen farge umiddelbart i visningen
  const bil = finnBil(id)
  if (bil) {
    const idx = bil.ratings.findIndex((x) => x.epost === r.epost)
    if (idx >= 0) bil.ratings[idx] = r
    else bil.ratings.push(r)
  }
}

// Lim inn en anmeldelses-lenke (nybiltester/motor/elbil) -> backend henter dom og lagrer paa bilen.
export async function settAnmeldelse(id: string, url: string): Promise<Anmeldelse> {
  const res = await fetch(`/api/cars/${encodeURIComponent(id)}/review`, {
    method: 'PUT',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ url })
  })
  if (!res.ok) throw new Error(await lesFeil(res))
  const a: Anmeldelse = await res.json()
  const bil = finnBil(id)
  if (bil) {
    bil.anmeldelser = (bil.anmeldelser || []).filter((x) => x.kilde !== a.kilde)
    bil.anmeldelser.push(a)
  }
  return a
}

export function anmeldelseFor(c: Car, kilde: string): Anmeldelse | undefined {
  return (c.anmeldelser || []).find((a) => a.kilde === kilde)
}

// Snitt av brukernes samlet-vurderinger paa en bil (null hvis ingen har vurdert).
export function snittRating(c: Car): number | null {
  const s = (c.ratings || []).map((r) => r.samlet).filter((v) => v > 0)
  if (!s.length) return null
  return s.reduce((a, b) => a + b, 0) / s.length
}

export function ratingFor(c: Car, epost: string): Rating | undefined {
  return c.ratings?.find((r) => r.epost.toLowerCase() === epost.toLowerCase())
}

export const merker = computed<string[]>(() =>
  Array.from(new Set(biler.value.map((c) => c.merke))).sort()
)

export function modellerForMerke(merke: string): string[] {
  return Array.from(
    new Set(biler.value.filter((c) => !merke || c.merke === merke).map((c) => c.modell))
  ).sort()
}
