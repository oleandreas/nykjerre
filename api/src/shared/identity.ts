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

// Leser Microsoft/SWA-innlogget bruker fra headeren x-ms-client-principal.
// Returnerer null hvis ingen SWA-prinsipal finnes. (Godkjenning skjer i auth.ts.)
export function hentSwaBruker(request: HttpRequest): Bruker | null {
  const header = request.headers.get('x-ms-client-principal')
  if (!header) {
    // Lokal dev-fallback (kun naar eksplisitt slaatt paa) – aldri i produksjon.
    if (process.env.LOKAL_BRUKER === '1') {
      return { epost: 'ole.andreas.myhre.olsen@vitecsoftware.com', navn: 'Ole Andreas (lokal)' }
    }
    return null
  }
  try {
    const p: ClientPrincipal = JSON.parse(Buffer.from(header, 'base64').toString('utf8'))
    const epost = (
      p.userDetails || finnClaim(p, /(email|emailaddress|upn|preferred_username)/) || ''
    ).toLowerCase()
    const navn = finnClaim(p, /^name$|givenname|displayname/) || p.userDetails || 'Bruker'
    if (!epost) return null
    return { epost, navn }
  } catch {
    return null
  }
}

function finnClaim(p: ClientPrincipal, m: RegExp): string {
  for (const c of p.claims || []) {
    if (c.val && m.test((c.typ || '').toLowerCase())) return c.val
  }
  return ''
}
