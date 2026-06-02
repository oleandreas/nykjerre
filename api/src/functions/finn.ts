import { app, type HttpRequest, type HttpResponseInit, type InvocationContext } from '@azure/functions'
import { krevBruker, uautorisert } from '../shared/auth.js'

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'

export interface FinnBil {
  finnkode: string
  finnUrl: string
  merke: string
  modell: string
  variant: string
  modellaar: number
  km: number
  pris: number
  effektHk: number
  batteriKwh: number | null
  rekkeviddeWltpKm: number
  hjuldrift: string
  garantiMnd: number
  garantiKm: number
  bildeUrl: string
}

function tekstAvHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
}

function tall(s: string | undefined | null): number {
  if (!s) return 0
  const n = Number(String(s).replace(/[^\d]/g, ''))
  return Number.isFinite(n) ? n : 0
}

// Parser ut bildata fra en FINN-annonse: ld+json (Product) for merke/modell/
// pris/bilde, og spec-tabellen (stripet tekst) for aar/km/effekt/batteri/
// rekkevidde/hjuldrift. Eksportert for enhetstesting.
export function parseFinn(html: string, url: string): FinnBil {
  const kode = (url.match(/\/item\/(\d+)/) || [])[1] || (url.match(/(\d{6,})/) || [])[1] || ''

  let produkt: Record<string, any> = {}
  const re = /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g
  let m: RegExpExecArray | null
  while ((m = re.exec(html))) {
    try {
      const j = JSON.parse(m[1].trim())
      if (j && j['@type'] === 'Product') {
        produkt = j
        break
      }
    } catch {
      /* hopp over ugyldig blokk */
    }
  }

  const text = tekstAvHtml(html)
  const grab = (r: RegExp): string => {
    const mm = text.match(r)
    return mm ? mm[1].trim() : ''
  }

  // Rekkevidde: verdien ligger etter en tooltip-tekst, saa vi soeker i et
  // vindu like etter etiketten.
  let rekkevidde = 0
  const ri = text.indexOf('Rekkevidde (WLTP)')
  if (ri >= 0) {
    const rm = text.slice(ri, ri + 400).match(/(\d{2,4})\s*km/)
    if (rm) rekkevidde = tall(rm[1])
  }

  const batteri = tall(grab(/Batterikapasitet\s*(\d+)\s*kWh/))
  // FINN sitt strukturerte garantifelt: "Garantiens varighet N maaneder" + "Garanti inntil N km"
  const garantiMnd = tall(grab(/Garantiens varighet\s*(\d+)\s*m/i))
  const garantiKm = tall(grab(/Garanti inntil\s*([\d\s ]+?)\s*km/i))

  return {
    finnkode: kode,
    finnUrl: kode ? `https://www.finn.no/mobility/item/${kode}` : url,
    merke: (produkt.brand && produkt.brand.name) || '',
    modell: produkt.model || '',
    variant: '',
    modellaar: tall(grab(/Modellår\s*(\d{4})/)),
    km: tall(grab(/Kilometerstand\s*([\d\s ]+?)\s*km/)),
    pris: (produkt.offers && tall(String(produkt.offers.price))) || tall(grab(/Totalpris\s*([\d\s ]+)/)),
    effektHk: tall(grab(/Effekt\s*(\d+)\s*hk/)),
    batteriKwh: batteri || null,
    rekkeviddeWltpKm: rekkevidde,
    hjuldrift: grab(/Hjuldrift\s*([A-Za-zæøåÆØÅ]+)/),
    garantiMnd,
    garantiKm,
    bildeUrl: Array.isArray(produkt.image) ? produkt.image[0]?.contentUrl || '' : ''
  }
}

app.http('finn', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: async (request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> => {
    if (!(await krevBruker(request))) return uautorisert
    const url = request.query.get('url') || ''

    let maal: URL
    try {
      maal = new URL(url)
    } catch {
      return { status: 400, jsonBody: { error: 'Ugyldig URL.' } }
    }
    // SSRF-vern: tillat kun finn.no.
    if (maal.protocol !== 'https:' || !/(^|\.)finn\.no$/.test(maal.hostname)) {
      return { status: 400, jsonBody: { error: 'Bare https-lenker til finn.no støttes.' } }
    }

    try {
      const res = await fetch(maal.toString(), {
        headers: { 'user-agent': BROWSER_UA, 'accept-language': 'nb-NO,nb;q=0.9' }
      })
      if (!res.ok) {
        return { status: 502, jsonBody: { error: `FINN svarte ${res.status}.` } }
      }
      const html = await res.text()
      const bil = parseFinn(html, maal.toString())
      if (!bil.merke || !bil.modell) {
        return { status: 422, jsonBody: { error: 'Klarte ikke lese bildata fra annonsen.' } }
      }
      return { status: 200, jsonBody: bil }
    } catch (e) {
      context.error('FINN-henting feilet', e)
      return { status: 502, jsonBody: { error: 'Kunne ikke hente annonsen.' } }
    }
  }
})
