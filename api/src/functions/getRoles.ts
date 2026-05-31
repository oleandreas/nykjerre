import { app, type HttpRequest, type HttpResponseInit, type InvocationContext } from '@azure/functions'

// Tilgangsliste: kun disse e-postene faar rollen "godkjent" (og dermed tilgang
// til appen). Resten blir innlogget, men uten rollen -> 403 -> /ingen-tilgang.
const TILLATTE_EPOSTER = new Set<string>([
  'ole.andreas.myhre.olsen@vitecsoftware.com',
  'olga.odegard@gjensidige.no'
])

interface RollerKropp {
  identityProvider?: string
  userId?: string
  userDetails?: string
  claims?: Array<{ typ?: string; type?: string; val?: string }>
}

// Henter ut alle e-post-aktige verdier fra identiteten SWA sender inn.
export function epostFraIdentitet(body: RollerKropp): string[] {
  const e = new Set<string>()
  if (body.userDetails) e.add(String(body.userDetails).toLowerCase())
  for (const c of body.claims || []) {
    const t = (c.typ || c.type || '').toLowerCase()
    if (c.val && /(email|emailaddress|upn|preferred_username)/.test(t)) {
      e.add(String(c.val).toLowerCase())
    }
  }
  return [...e]
}

export function rollerFor(body: RollerKropp): string[] {
  return epostFraIdentitet(body).some((e) => TILLATTE_EPOSTER.has(e)) ? ['godkjent'] : []
}

// Azure SWA kaller dette endepunktet etter innlogging (rolesSource i
// staticwebapp.config.json) for aa hente brukerens egendefinerte roller.
app.http('GetRoles', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: async (request: HttpRequest, _context: InvocationContext): Promise<HttpResponseInit> => {
    let body: RollerKropp = {}
    try {
      body = (await request.json()) as RollerKropp
    } catch {
      /* tom kropp -> ingen roller (fail-closed) */
    }
    return { jsonBody: { roles: rollerFor(body) } }
  }
})
