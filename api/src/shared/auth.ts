import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import type { HttpRequest } from '@azure/functions'
import { sessionsClient, usersClient } from './tables.js'
import { hentSwaBruker, type Bruker } from './identity.js'

export const COOKIE = 'nk_session'

// Microsoft-kontoer som er godkjent uten registrering (Ole bruker jobb-Entra).
const GODKJENTE_MS = ['ole.andreas.myhre.olsen@vitecsoftware.com']

// I produksjon (https) settes Secure paa cookien. Lokalt over http droppes den.
const ER_PROD = !!process.env.WEBSITE_HOSTNAME

// --- Passord (scrypt + salt) ---
export function lagPassord(passord: string): { salt: string; hash: string } {
  const salt = randomBytes(16).toString('hex')
  const hash = scryptSync(passord, salt, 64).toString('hex')
  return { salt, hash }
}

export function sjekkPassord(passord: string, salt: string, hash: string): boolean {
  try {
    const a = scryptSync(passord, salt, 64)
    const b = Buffer.from(hash, 'hex')
    return a.length === b.length && timingSafeEqual(a, b)
  } catch {
    return false
  }
}

// --- Cookie ---
export function lesCookie(request: HttpRequest, navn: string): string {
  const raw = request.headers.get('cookie') || ''
  for (const del of raw.split(';')) {
    const i = del.indexOf('=')
    if (i < 0) continue
    if (del.slice(0, i).trim() === navn) return decodeURIComponent(del.slice(i + 1).trim())
  }
  return ''
}

export function settCookie(token: string, maxAgeSek: number | null): string {
  const attrs = [`${COOKIE}=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Lax']
  if (ER_PROD) attrs.push('Secure')
  if (maxAgeSek != null) attrs.push(`Max-Age=${maxAgeSek}`)
  return attrs.join('; ')
}

export function slettCookie(): string {
  const attrs = [`${COOKIE}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0']
  if (ER_PROD) attrs.push('Secure')
  return attrs.join('; ')
}

// --- Oekter ---
const NAA = () => new Date()

// Lager en oekt og returnerer token. varighetSek styrer levetid ("husk meg").
export async function lagOkt(bruker: Bruker, varighetSek: number): Promise<string> {
  const klient = sessionsClient()
  try {
    await klient.createTable()
  } catch {
    /* finnes */
  }
  const token = randomBytes(32).toString('hex')
  const utlop = new Date(NAA().getTime() + varighetSek * 1000).toISOString()
  await klient.upsertEntity(
    { partitionKey: 'sess', rowKey: token, epost: bruker.epost, navn: bruker.navn, utlop },
    'Replace'
  )
  return token
}

export async function slettOkt(token: string): Promise<void> {
  if (!token) return
  try {
    await sessionsClient().deleteEntity('sess', token)
  } catch {
    /* allerede borte */
  }
}

async function brukerFraOkt(token: string): Promise<Bruker | null> {
  if (!token) return null
  try {
    const e = await sessionsClient().getEntity<Record<string, any>>('sess', token)
    if (new Date(String(e.utlop)).getTime() < NAA().getTime()) {
      await slettOkt(token)
      return null
    }
    return { epost: String(e.epost), navn: String(e.navn || e.epost) }
  } catch {
    return null
  }
}

async function erRegistrert(epost: string): Promise<boolean> {
  try {
    await usersClient().getEntity('user', epost.toLowerCase())
    return true
  } catch {
    return false
  }
}

// Henter og GODKJENNER innlogget bruker. Returnerer null hvis ikke innlogget
// eller ikke godkjent. To veier:
//  1) Egen oekt-cookie (e-post/passord-brukere) -> alltid godkjent (registrert).
//  2) Microsoft via SWA (x-ms-client-principal) -> godkjent hvis e-posten staar
//     paa GODKJENTE_MS eller finnes som registrert bruker.
export async function krevBruker(request: HttpRequest): Promise<Bruker | null> {
  const oktBruker = await brukerFraOkt(lesCookie(request, COOKIE))
  if (oktBruker) return oktBruker

  const ms = hentSwaBruker(request)
  if (ms && ms.epost) {
    const e = ms.epost.toLowerCase()
    if (GODKJENTE_MS.includes(e) || (await erRegistrert(e))) return ms
  }
  return null
}

export const uautorisert = { status: 401, jsonBody: { error: 'Ikke innlogget.' } }
