import { app, type HttpRequest, type HttpResponseInit, type InvocationContext } from '@azure/functions'
import { krevBruker, uautorisert } from '../shared/auth.js'
import { profilesClient } from '../shared/tables.js'

// Per-bruker profil: foreloepig bare stjernefarge.
// GET /api/profile -> { farge }
// PUT /api/profile  body { farge }
app.http('profile', {
  methods: ['GET', 'PUT'],
  authLevel: 'anonymous',
  route: 'profile',
  handler: async (request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> => {
    const client = profilesClient()
    try {
      await client.createTable()
    } catch {
      /* finnes allerede */
    }
    const bruker = await krevBruker(request)
    if (!bruker) return uautorisert

    if (request.method === 'GET') {
      try {
        const e = await client.getEntity<Record<string, any>>('profile', bruker.epost)
        return { jsonBody: { farge: String(e.farge || ''), navn: bruker.navn } }
      } catch {
        return { jsonBody: { farge: '', navn: bruker.navn } }
      }
    }

    // PUT
    const body = (await request.json().catch(() => ({}))) as { farge?: string }
    const farge = String(body.farge || '').trim()
    // enkel validering av hex-farge
    if (!/^#[0-9a-fA-F]{6}$/.test(farge)) {
      return { status: 400, jsonBody: { error: 'Ugyldig farge (forventer #rrggbb).' } }
    }
    await client.upsertEntity({ partitionKey: 'profile', rowKey: bruker.epost, farge }, 'Replace')
    return { jsonBody: { farge } }
  }
})
