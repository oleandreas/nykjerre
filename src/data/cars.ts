// Bildata kommer naa fra den delte backend-en (/api/cars), ikke fra en statisk
// liste. Her bor kun typene som frontend bruker.

export interface Rating {
  epost: string
  navn: string
  notat: string
  farge: string
  interior: number
  multimedia: number
  eksterior: number
  kjoreopplevelse: number
  samlet: number // snitt av kategoriene
}

export interface Kategorier {
  interior: number
  multimedia: number
  eksterior: number
  kjoreopplevelse: number
  notat: string
}

export interface Anmeldelse {
  kilde: string // 'elbil' | 'nybiltester' | 'motor'
  tittel: string
  score: number | null
  maks: number | null
  dom: string
  lenke: string
}

export interface Car {
  id: string
  finnkode: string
  finnUrl: string
  merke: string
  modell: string
  variant: string
  modellaar: number
  km: number
  pris: number
  effektHk: number
  batteriKwh: number
  rekkeviddeWltpKm: number
  ladehastighetKw: number
  ladetid10til80Min: number
  hengervektKg: number
  bagasjeromL: number
  frunkL: number
  bagasjeromSeterNedL: number
  seter: number
  hjuldrift: string
  multimedia: string
  kjoreassistanse: string
  setemuligheter: string
  garantiMnd: number
  garantiKm: number
  garantiNotat: string
  addedByEmail: string
  addedByName: string
  ratings: Rating[]
  anmeldelser: Anmeldelse[]
}
