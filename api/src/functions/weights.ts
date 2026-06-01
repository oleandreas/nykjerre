import { app, type HttpRequest, type HttpResponseInit, type InvocationContext } from '@azure/functions'
import { hentBruker } from '../shared/identity.js'
import { weightsClient } from '../shared/tables.js'

// Vekting lagres per bruker, slik at den foelger deg paa tvers av enheter.
// GET /api/weights -> { vekter: {...} | null }
// PUT /api/weights  body { vekter: {...} }
app.http('weights', {
  methods: ['GET', 'PUT'],
  authLevel: 'anonymous',
  route: 'weights',
  handler: async (request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> => {
    const client = weightsClient()
    try {
      await client.createTable()
    } catch {
      /* finnes allerede */
    }
    const bruker = hentBruker(request)

    if (request.method === 'GET') {
      try {
        const e = await client.getEntity<Record<string, any>>('weights', bruker.epost)
        return { jsonBody: { vekter: e.json ? JSON.parse(String(e.json)) : null } }
      } catch {
        return { jsonBody: { vekter: null } }
      }
    }

    // PUT
    const body = (await request.json().catch(() => ({}))) as { vekter?: Record<string, number> }
    const vekter = body.vekter && typeof body.vekter === 'object' ? body.vekter : {}
    await client.upsertEntity(
      { partitionKey: 'weights', rowKey: bruker.epost, json: JSON.stringify(vekter) },
      'Replace'
    )
    return { jsonBody: { ok: true } }
  }
})
