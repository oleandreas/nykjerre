import type { HttpRequest } from '@azure/functions'

export interface Bruker {
  epost: string
  navn: string
}

interface ClientPrincipal {
  identityProvider?: string
  userId?: string
  userDetails?: string
  userRoles?: string[]
  claims?: Array<{ typ?: string; val?: string }>
}

// Lokal fallback-bruker naar appen kjoeres uten SWA-plattformen (func + Azurite).
const LOKAL_BRUKER: Bruker = {
  epost: 'ole.andreas.myhre.olsen@vitecsoftware.com',
  navn: 'Ole Andreas (lokal)'
}

// Leser innlogget bruker fra SWA-headeren x-ms-client-principal.
export function hentBruker(request: HttpRequest): Bruker {
  const header = request.headers.get('x-ms-client-principal')
  if (!header) return LOKAL_BRUKER
  try {
    const p: ClientPrincipal = JSON.parse(Buffer.from(header, 'base64').toString('utf8'))
    const epost = (p.userDetails || finnClaim(p, /(email|emailaddress|upn|preferred_username)/) || '').toLowerCase()
    const navn = finnClaim(p, /^name$|givenname|displayname/) || p.userDetails || 'Bruker'
    return { epost, navn }
  } catch {
    return LOKAL_BRUKER
  }
}

function finnClaim(p: ClientPrincipal, m: RegExp): string {
  for (const c of p.claims || []) {
    if (c.val && m.test((c.typ || '').toLowerCase())) return c.val
  }
  return ''
}
