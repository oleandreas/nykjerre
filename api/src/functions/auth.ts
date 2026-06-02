import { app, type HttpRequest, type HttpResponseInit, type InvocationContext } from '@azure/functions'
import { invitesClient, usersClient } from '../shared/tables.js'
import { hentSwaBruker } from '../shared/identity.js'
import {
  COOKIE,
  krevBruker,
  lagOkt,
  lagPassord,
  lesCookie,
  settCookie,
  sjekkPassord,
  slettCookie,
  slettOkt
} from '../shared/auth.js'

const HUSK_SEK = 30 * 24 * 3600 // 30 dager
const OKT_SEK = 12 * 3600 // 12 timer
const EPOST_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

async function lesJson(request: HttpRequest): Promise<Record<string, any>> {
  return (await request.json().catch(() => ({}))) as Record<string, any>
}

// POST /api/auth/register  { token, epost, passord, navn, huskMeg }
// Loeses inn en 6-timers engangslenke: oppretter bruker (e-post + passord),
// markerer invitasjonen brukt og logger inn.
app.http('authRegister', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'auth/register',
  handler: async (request: HttpRequest): Promise<HttpResponseInit> => {
    const inv = invitesClient()
    const users = usersClient()
    try {
      await inv.createTable()
    } catch {
      /* finnes */
    }
    try {
      await users.createTable()
    } catch {
      /* finnes */
    }

    const body = await lesJson(request)
    const token = String(body.token || '').trim()
    const epost = String(body.epost || '').trim().toLowerCase()
    const passord = String(body.passord || '')
    const navn = String(body.navn || '').trim() || epost.split('@')[0]
    const huskMeg = body.huskMeg === true || body.huskMeg === 'true'

    if (!token) return { status: 400, jsonBody: { error: 'Mangler lenke-token.' } }
    if (!EPOST_RE.test(epost)) return { status: 400, jsonBody: { error: 'Ugyldig e-postadresse.' } }
    if (passord.length < 6) return { status: 400, jsonBody: { error: 'Passordet må være minst 6 tegn.' } }

    // Sjekk invitasjon.
    let invEnt: Record<string, any>
    try {
      invEnt = await inv.getEntity<Record<string, any>>('invite', token)
    } catch {
      return { status: 400, jsonBody: { error: 'Ugyldig eller utløpt lenke.' } }
    }
    if (invEnt.brukt) return { status: 400, jsonBody: { error: 'Lenken er allerede brukt.' } }
    if (new Date(String(invEnt.utlop)).getTime() < Date.now()) {
      return { status: 400, jsonBody: { error: 'Lenken er utløpt. Be om en ny.' } }
    }
    // Hvis lenken er laast til en e-post, maa den stemme.
    if (invEnt.epost && String(invEnt.epost).toLowerCase() !== epost) {
      return { status: 400, jsonBody: { error: 'Lenken er knyttet til en annen e-postadresse.' } }
    }

    // Finnes brukeren fra foer?
    try {
      await users.getEntity('user', epost)
      return { status: 409, jsonBody: { error: 'Det finnes allerede en bruker med denne e-posten. Logg inn i stedet.' } }
    } catch {
      /* ok – ny bruker */
    }

    const { salt, hash } = lagPassord(passord)
    await users.upsertEntity(
      { partitionKey: 'user', rowKey: epost, navn, salt, hash, opprettet: new Date().toISOString() },
      'Replace'
    )
    await inv.upsertEntity({ partitionKey: 'invite', rowKey: token, brukt: true, brukAv: epost }, 'Merge')

    const sekunder = huskMeg ? HUSK_SEK : OKT_SEK
    const okt = await lagOkt({ epost, navn }, sekunder)
    return {
      jsonBody: { innlogget: true, epost, navn, metode: 'epost' },
      headers: { 'Set-Cookie': settCookie(okt, huskMeg ? HUSK_SEK : null) }
    }
  }
})

// POST /api/auth/login  { epost, passord, huskMeg }
app.http('authLogin', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'auth/login',
  handler: async (request: HttpRequest): Promise<HttpResponseInit> => {
    const users = usersClient()
    try {
      await users.createTable()
    } catch {
      /* finnes */
    }
    const body = await lesJson(request)
    const epost = String(body.epost || '').trim().toLowerCase()
    const passord = String(body.passord || '')
    const huskMeg = body.huskMeg === true || body.huskMeg === 'true'

    const feil = { status: 401, jsonBody: { error: 'Feil e-post eller passord.' } }
    let ent: Record<string, any>
    try {
      ent = await users.getEntity<Record<string, any>>('user', epost)
    } catch {
      return feil
    }
    if (!sjekkPassord(passord, String(ent.salt), String(ent.hash))) return feil

    const navn = String(ent.navn || epost)
    const okt = await lagOkt({ epost, navn }, huskMeg ? HUSK_SEK : OKT_SEK)
    return {
      jsonBody: { innlogget: true, epost, navn, metode: 'epost' },
      headers: { 'Set-Cookie': settCookie(okt, huskMeg ? HUSK_SEK : null) }
    }
  }
})

// POST /api/auth/logout
app.http('authLogout', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'auth/logout',
  handler: async (request: HttpRequest): Promise<HttpResponseInit> => {
    await slettOkt(lesCookie(request, COOKIE))
    return { jsonBody: { innlogget: false }, headers: { 'Set-Cookie': slettCookie() } }
  }
})

// GET /api/auth/me -> { innlogget, epost, navn, metode }
app.http('authMe', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'auth/me',
  handler: async (request: HttpRequest, _context: InvocationContext): Promise<HttpResponseInit> => {
    const bruker = await krevBruker(request)
    if (!bruker) return { jsonBody: { innlogget: false } }
    // Skille mellom egen oekt (e-post) og Microsoft, til riktig utlogging i UI.
    const harOkt = !!lesCookie(request, COOKIE)
    const metode = harOkt ? 'epost' : hentSwaBruker(request) ? 'microsoft' : 'epost'
    return { jsonBody: { innlogget: true, epost: bruker.epost, navn: bruker.navn, metode } }
  }
})
