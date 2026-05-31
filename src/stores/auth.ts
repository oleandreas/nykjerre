import { reactive } from 'vue'

// Innlogging via Azure Static Web Apps sin innebygde EasyAuth (samme som
// VM-tipp). Brukeren hentes fra plattform-endepunktet /.auth/me.
export interface Bruker {
  lastet: boolean
  innlogget: boolean
  navn: string
  epost: string
  identitetsleverandor: string
}

export const auth = reactive<Bruker>({
  lastet: false,
  innlogget: false,
  navn: '',
  epost: '',
  identitetsleverandor: ''
})

export async function lastBruker(): Promise<void> {
  try {
    const res = await fetch('/.auth/me')
    const data = await res.json()
    const p = data?.clientPrincipal
    if (p) {
      const navnClaim = (p.claims || []).find((c: { typ?: string; val?: string }) =>
        /^name$/i.test(c.typ || '')
      )?.val
      auth.innlogget = true
      auth.epost = (p.userDetails || '').toLowerCase()
      auth.navn = navnClaim || p.userDetails || 'Innlogget'
      auth.identitetsleverandor = p.identityProvider || ''
    } else {
      auth.innlogget = false
      auth.navn = ''
      auth.epost = ''
    }
  } catch {
    // Lokalt uten SWA-emulator finnes ikke /.auth/me - behandle som utlogget.
    auth.innlogget = false
  } finally {
    auth.lastet = true
  }
}

export function loggInn(): void {
  const retur = window.location.pathname + window.location.search + window.location.hash
  window.location.href = `/.auth/login/aad?post_login_redirect_uri=${encodeURIComponent(retur)}`
}

export function loggUt(): void {
  window.location.href = `/.auth/logout?post_logout_redirect_uri=${encodeURIComponent('/')}`
}
