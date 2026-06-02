import { app, type HttpRequest, type HttpResponseInit, type InvocationContext } from '@azure/functions'
import { krevBruker, uautorisert } from '../shared/auth.js'
import { weightsClient } from '../shared/tables.js'

// Vekting lagres per bruker, slik at den foelger deg paa tvers av enheter.
// GET /api/weights -> { vekter: {...} | null, alle: [{ epost, navn, vekter }] }
//   (alle = alle brukeres vekting, slik at man kan rangere etter hverandres vekting)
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
    const bruker = await krevBruker(request)
    if (!bruker) return uautorisert

    if (request.method === 'GET') {
      let mine: Record<string, number> | null = null
      const alle: Array<{ epost: string; navn: string; vekter: Record<string, number> }> = []
      try {
        for await (const e of client.listEntities<Record<string, any>>({
          queryOptions: { filter: "PartitionKey eq 'weights'" }
        })) {
          let v: Record<string, number> = {}
          try {
            v = e.json ? JSON.parse(String(e.json)) : {}
          } catch {
            v = {}
          }
          const epost = String(e.rowKey)
          alle.push({ epost, navn: String(e.navn || epost), vekter: v })
          if (epost.toLowerCase() === bruker.epost.toLowerCase()) mine = v
        }
      } catch {
        /* tom tabell e.l. */
      }
      return { jsonBody: { vekter: mine, alle } }
    }

    // PUT
    const body = (await request.json().catch(() => ({}))) as { vekter?: Record<string, number> }
    const vekter = body.vekter && typeof body.vekter === 'object' ? body.vekter : {}
    await client.upsertEntity(
      { partitionKey: 'weights', rowKey: bruker.epost, navn: bruker.navn, json: JSON.stringify(vekter) },
      'Replace'
    )
    return { jsonBody: { ok: true } }
  }
})
