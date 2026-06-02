import { app, type HttpRequest, type HttpResponseInit, type InvocationContext } from '@azure/functions'
import { hentElbil, hentAnmeldelse } from '../shared/reviews.js'
import { krevBruker, uautorisert } from '../shared/auth.js'

const TILLATTE_VERTER = /(^|\.)(nybiltester\.no|motor\.no|elbil\.no)$/

// GET /api/elbil?slug=&merke=&modell= - automatisk oppslag mot elbil.no
app.http('elbil', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'elbil',
  handler: async (request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> => {
    if (!(await krevBruker(request))) return uautorisert
    const slug = request.query.get('slug') || ''
    const merke = request.query.get('merke') || ''
    const modell = request.query.get('modell') || ''
    try {
      const info = await hentElbil(slug, merke, modell)
      return { jsonBody: info }
    } catch (e) {
      context.error('elbil-oppslag feilet', e)
      return { status: 502, jsonBody: { error: 'Kunne ikke hente fra elbil.no.' } }
    }
  }
})

// GET /api/review?url= - henter dom/terningkast fra en anmeldelses-side
app.http('review', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'review',
  handler: async (request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> => {
    if (!(await krevBruker(request))) return uautorisert
    const url = request.query.get('url') || ''
    let maal: URL
    try {
      maal = new URL(url)
    } catch {
      return { status: 400, jsonBody: { error: 'Ugyldig URL.' } }
    }
    if (maal.protocol !== 'https:' || !TILLATTE_VERTER.test(maal.hostname)) {
      return {
        status: 400,
        jsonBody: { error: 'Bare https-lenker til nybiltester.no, motor.no eller elbil.no støttes.' }
      }
    }
    try {
      const dom = await hentAnmeldelse(maal.toString())
      return { jsonBody: dom }
    } catch (e) {
      context.error('anmeldelse-henting feilet', e)
      return { status: 502, jsonBody: { error: 'Kunne ikke hente anmeldelsen.' } }
    }
  }
})
