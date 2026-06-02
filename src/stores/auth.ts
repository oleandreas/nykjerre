import { reactive } from 'vue'

// Dobbel innlogging:
//  - Microsoft (Azure SWA EasyAuth) for Ole.
//  - Egen e-post/passord (eget API) for Olga m.fl.
// Innlogget bruker hentes fra /api/auth/me (som dekker begge).
export interface Bruker {
  lastet: boolean
  innlogget: boolean
  navn: string
  epost: string
  metode: 'microsoft' | 'epost' | ''
}

export const auth = reactive<Bruker>({
  lastet: false,
  innlogget: false,
  navn: '',
  epost: '',
  metode: ''
})

function settInnlogget(d: { epost?: string; navn?: string; metode?: string }) {
  auth.innlogget = true
  auth.epost = (d.epost || '').toLowerCase()
  auth.navn = d.navn || d.epost || 'Innlogget'
  auth.metode = d.metode === 'microsoft' ? 'microsoft' : 'epost'
}

function settUtlogget() {
  auth.innlogget = false
  auth.navn = ''
  auth.epost = ''
  auth.metode = ''
}

export async function lastBruker(): Promise<void> {
  try {
    const res = await fetch('/api/auth/me')
    const d = await res.json()
    if (d?.innlogget) settInnlogget(d)
    else settUtlogget()
  } catch {
    settUtlogget()
  } finally {
    auth.lastet = true
  }
}

// Microsoft (Ole)
export function loggInnMicrosoft(): void {
  const retur = window.location.pathname + window.location.search + window.location.hash
  window.location.href = `/.auth/login/aad?post_login_redirect_uri=${encodeURIComponent(retur)}`
}

// E-post/passord (Olga m.fl.)
export async function loggInnEpost(epost: string, passord: string, huskMeg: boolean): Promise<void> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ epost, passord, huskMeg })
  })
  const d = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(d?.error || 'Innlogging feilet.')
  settInnlogget(d)
}

export async function registrer(
  token: string,
  epost: string,
  passord: string,
  navn: string,
  huskMeg: boolean
): Promise<void> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token, epost, passord, navn, huskMeg })
  })
  const d = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(d?.error || 'Registrering feilet.')
  settInnlogget(d)
}

export async function loggUt(): Promise<void> {
  if (auth.metode === 'microsoft') {
    window.location.href = `/.auth/logout?post_logout_redirect_uri=${encodeURIComponent('/')}`
    return
  }
  try {
    await fetch('/api/auth/logout', { method: 'POST' })
  } catch {
    /* uansett logget ut lokalt */
  }
  settUtlogget()
}
