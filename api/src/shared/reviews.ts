const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'

export interface Dom {
  kilde: string // 'elbil' | 'nybiltester' | 'motor' | annet
  tittel: string
  score: number | null
  maks: number | null
  dom: string // kort oppsummering/ingress
  lenke: string
}

export interface ElbilInfo {
  funnet: boolean
  tittel: string
  sammendrag: string
  lenke: string
}

function stripTekst(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#8211;/g, '-')
    .replace(/&amp;/g, '&')
    .replace(/&aelig;/gi, 'ae')
    .replace(/\s+/g, ' ')
    .trim()
}

function meta(html: string, prop: string): string {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']*)["']`, 'i')
  const m = html.match(re) || html.match(
    new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${prop}["']`, 'i')
  )
  return m ? m[1].trim() : ''
}

function kildeFraHost(host: string): string {
  if (/nybiltester\.no$/.test(host)) return 'nybiltester'
  if (/motor\.no$/.test(host)) return 'motor'
  if (/elbil\.no$/.test(host)) return 'elbil'
  return host.replace(/^www\./, '')
}

// Henter ut en "dom" (terningkast/score + ingress) fra en anmeldelses-side.
export function parseDom(html: string, url: string): Dom {
  const host = new URL(url).hostname
  const tittel = meta(html, 'og:title') || (html.match(/<title>([^<]*)<\/title>/i)?.[1] || '').trim()
  const dom = meta(html, 'og:description') || meta(html, 'description')
  const text = stripTekst(html)

  let score: number | null = null
  let maks: number | null = null

  // 1) schema.org Review/aggregateRating
  const rv = html.match(/"ratingValue"\s*:\s*"?([0-9]+(?:[.,][0-9]+)?)"?/i)
  if (rv) {
    score = Number(rv[1].replace(',', '.'))
    const br = html.match(/"bestRating"\s*:\s*"?([0-9]+)"?/i)
    maks = br ? Number(br[1]) : null
  }
  // 2) terningkast (1-6)
  if (score === null) {
    const t = text.match(/terningkast[^0-9]{0,12}([1-6])/i)
    if (t) {
      score = Number(t[1])
      maks = 6
    }
  }
  // 3) "X av 6" / "X av 10"
  if (score === null) {
    const a = text.match(/\b([0-9]{1,2}(?:[.,][0-9])?)\s*av\s*(6|10)\b/i)
    if (a) {
      score = Number(a[1].replace(',', '.'))
      maks = Number(a[2])
    }
  }

  return {
    kilde: kildeFraHost(host),
    tittel: tittel || url,
    score,
    maks,
    dom: dom.slice(0, 280),
    lenke: url
  }
}

export async function hentAnmeldelse(url: string): Promise<Dom> {
  const res = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'nb-NO,nb;q=0.9' } })
  if (!res.ok) throw new Error(`Siden svarte ${res.status}.`)
  const html = await res.text()
  return parseDom(html, url)
}

// Slaar opp en modell paa elbil.no (WordPress) og henter sammendrag + lenke.
export async function hentElbil(slug: string, merke: string, modell: string): Promise<ElbilInfo> {
  const base = 'https://elbil.no/wp-json/wp/v2/car'
  const hoder = { 'user-agent': UA }
  const tom: ElbilInfo = { funnet: false, tittel: '', sammendrag: '', lenke: '' }

  async function hent(u: string): Promise<any[]> {
    try {
      const r = await fetch(u, { headers: hoder })
      if (!r.ok) return []
      return (await r.json()) as any[]
    } catch {
      return []
    }
  }

  let treff: any[] = []
  if (slug) treff = await hent(`${base}?slug=${encodeURIComponent(slug)}`)
  if (!treff.length && (merke || modell)) {
    treff = await hent(`${base}?search=${encodeURIComponent(`${merke} ${modell}`.trim())}&per_page=1`)
  }
  if (!treff.length) return tom

  const c = treff[0]
  const tekst = stripTekst(c.content?.rendered || '').replace(/^Lukk\s+/, '')
  // Foerste ~2 setninger / 480 tegn som sammendrag.
  let sammendrag = tekst.slice(0, 480)
  const sisteP = sammendrag.lastIndexOf('. ')
  if (sisteP > 200) sammendrag = sammendrag.slice(0, sisteP + 1)

  return {
    funnet: true,
    tittel: (c.title?.rendered || '').trim(),
    sammendrag,
    lenke: c.link || ''
  }
}
