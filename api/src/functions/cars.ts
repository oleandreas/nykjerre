import { app, type HttpRequest, type HttpResponseInit, type InvocationContext } from '@azure/functions'
import { hentBruker } from '../shared/identity.js'
import { hentAnmeldelse } from '../shared/reviews.js'
import {
  carsClient,
  ratingsClient,
  sikreKlar,
  entityFraBil,
  bilFraEntity
} from '../shared/tables.js'

const TILLATTE_VERTER = /(^|\.)(nybiltester\.no|motor\.no|elbil\.no)$/

interface RatingDto {
  epost: string
  navn: string
  verdi: number
  notat: string
}

async function alleRatinger(): Promise<Map<string, RatingDto[]>> {
  const kart = new Map<string, RatingDto[]>()
  for await (const e of ratingsClient().listEntities<Record<string, any>>()) {
    const carId = String(e.partitionKey)
    const liste = kart.get(carId) || []
    liste.push({
      epost: String(e.rowKey),
      navn: String(e.navn || e.rowKey),
      verdi: Number(e.verdi) || 0,
      notat: String(e.notat || '')
    })
    kart.set(carId, liste)
  }
  return kart
}

function slugId(bil: Record<string, any>): string {
  return (
    `${bil.merke}-${bil.modell}-${bil.modellaar}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'bil'
  )
}

async function finnes(id: string): Promise<boolean> {
  try {
    await carsClient().getEntity('car', id)
    return true
  } catch {
    return false
  }
}

// GET /api/cars (liste) og POST /api/cars (opprett)
app.http('carsList', {
  methods: ['GET', 'POST'],
  authLevel: 'anonymous',
  route: 'cars',
  handler: async (request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> => {
    await sikreKlar()

    if (request.method === 'GET') {
      const ratingKart = await alleRatinger()
      const biler: Record<string, any>[] = []
      for await (const e of carsClient().listEntities<Record<string, any>>()) {
        const bil = bilFraEntity(e)
        bil.ratings = ratingKart.get(bil.id) || []
        biler.push(bil)
      }
      return { jsonBody: biler }
    }

    // POST
    const bruker = hentBruker(request)
    const body = (await request.json().catch(() => ({}))) as Record<string, any>
    if (!body.merke || !body.modell) {
      return { status: 400, jsonBody: { error: 'Merke og modell maa fylles ut.' } }
    }
    let id = slugId(body)
    let n = 2
    const base = id
    while (await finnes(id)) id = `${base}-${n++}`
    const entity = entityFraBil(id, body, bruker.epost, bruker.navn)
    await carsClient().createEntity(entity)
    const bil = bilFraEntity(entity)
    bil.ratings = []
    return { status: 201, jsonBody: bil }
  }
})

// PUT /api/cars/{id} (rediger) og DELETE /api/cars/{id} (fjern)
app.http('carItem', {
  methods: ['PUT', 'DELETE'],
  authLevel: 'anonymous',
  route: 'cars/{id}',
  handler: async (request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> => {
    await sikreKlar()
    const id = request.params.id

    if (request.method === 'DELETE') {
      try {
        await carsClient().deleteEntity('car', id)
      } catch {
        /* allerede borte */
      }
      // slett tilhoerende ratinger
      for await (const e of ratingsClient().listEntities<Record<string, any>>({
        queryOptions: { filter: `PartitionKey eq '${id.replace(/'/g, "''")}'` }
      })) {
        await ratingsClient().deleteEntity(id, String(e.rowKey))
      }
      return { status: 204 }
    }

    // PUT - behold opprinnelig addedBy og anmeldelser
    let addedByEmail = ''
    let addedByName = ''
    let reviewsJson = ''
    try {
      const eksisterende = await carsClient().getEntity<Record<string, any>>('car', id)
      addedByEmail = String(eksisterende.addedByEmail || '')
      addedByName = String(eksisterende.addedByName || '')
      reviewsJson = String(eksisterende.reviewsJson || '')
    } catch {
      return { status: 404, jsonBody: { error: 'Bilen finnes ikke.' } }
    }
    const body = (await request.json().catch(() => ({}))) as Record<string, any>
    const entity = entityFraBil(id, body, addedByEmail, addedByName)
    if (reviewsJson) entity.reviewsJson = reviewsJson
    await carsClient().upsertEntity(entity, 'Replace')
    const ratingKart = await alleRatinger()
    const bil = bilFraEntity(entity)
    bil.ratings = ratingKart.get(id) || []
    return { jsonBody: bil }
  }
})

// PUT /api/cars/{id}/rating - sett innlogget brukers vurdering
app.http('carRating', {
  methods: ['PUT'],
  authLevel: 'anonymous',
  route: 'cars/{id}/rating',
  handler: async (request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> => {
    await sikreKlar()
    const id = request.params.id
    if (!(await finnes(id))) return { status: 404, jsonBody: { error: 'Bilen finnes ikke.' } }

    const bruker = hentBruker(request)
    const body = (await request.json().catch(() => ({}))) as { verdi?: number; notat?: string }
    const verdi = Math.min(10, Math.max(1, Math.round(Number(body.verdi) || 0)))
    if (!verdi) return { status: 400, jsonBody: { error: 'Ugyldig vurdering (1-10).' } }

    await ratingsClient().upsertEntity(
      {
        partitionKey: id,
        rowKey: bruker.epost,
        verdi,
        notat: String(body.notat || ''),
        navn: bruker.navn
      },
      'Replace'
    )
    return { jsonBody: { epost: bruker.epost, navn: bruker.navn, verdi, notat: String(body.notat || '') } }
  }
})

// PUT /api/cars/{id}/review - lim inn en anmeldelses-lenke; henter dom og lagrer paa bilen
app.http('carReview', {
  methods: ['PUT'],
  authLevel: 'anonymous',
  route: 'cars/{id}/review',
  handler: async (request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> => {
    await sikreKlar()
    const id = request.params.id

    let eksisterende: Record<string, any>
    try {
      eksisterende = await carsClient().getEntity<Record<string, any>>('car', id)
    } catch {
      return { status: 404, jsonBody: { error: 'Bilen finnes ikke.' } }
    }

    const body = (await request.json().catch(() => ({}))) as { url?: string }
    let maal: URL
    try {
      maal = new URL(String(body.url || ''))
    } catch {
      return { status: 400, jsonBody: { error: 'Ugyldig URL.' } }
    }
    if (maal.protocol !== 'https:' || !TILLATTE_VERTER.test(maal.hostname)) {
      return { status: 400, jsonBody: { error: 'Bare lenker til nybiltester.no, motor.no eller elbil.no stoettes.' } }
    }

    let dom
    try {
      dom = await hentAnmeldelse(maal.toString())
    } catch (e) {
      context.error('anmeldelse-henting feilet', e)
      return { status: 502, jsonBody: { error: 'Kunne ikke hente anmeldelsen.' } }
    }

    let anmeldelser: any[] = []
    try {
      anmeldelser = eksisterende.reviewsJson ? JSON.parse(String(eksisterende.reviewsJson)) : []
    } catch {
      anmeldelser = []
    }
    anmeldelser = anmeldelser.filter((a) => a.kilde !== dom.kilde)
    anmeldelser.push(dom)
    eksisterende.reviewsJson = JSON.stringify(anmeldelser)
    await carsClient().upsertEntity(eksisterende as any, 'Replace')

    return { jsonBody: dom }
  }
})
