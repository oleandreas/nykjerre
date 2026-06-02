import { TableClient } from '@azure/data-tables'
import { seedCars } from '../seed/cars.js'

const CONN =
  process.env.TABLES_CONNECTION || process.env.AzureWebJobsStorage || 'UseDevelopmentStorage=true'

export const CARS_TABLE = 'Cars'
export const RATINGS_TABLE = 'Ratings'
export const WEIGHTS_TABLE = 'Weights'
export const PROFILES_TABLE = 'Profiles'
export const USERS_TABLE = 'Brukere'
export const SESSIONS_TABLE = 'Okter'
export const INVITES_TABLE = 'Invitasjoner'

const OLE = { epost: 'ole.andreas.myhre.olsen@vitecsoftware.com', navn: 'Ole Andreas' }

const NUM_FELT = [
  'modellaar', 'km', 'pris', 'effektHk', 'batteriKwh', 'rekkeviddeWltpKm', 'ladehastighetKw',
  'ladetid10til80Min', 'hengervektKg', 'bagasjeromL', 'frunkL', 'bagasjeromSeterNedL', 'seter',
  'garantiMnd', 'garantiKm'
] as const
const STR_FELT = [
  'finnkode', 'finnUrl', 'merke', 'modell', 'variant', 'hjuldrift', 'multimedia',
  'kjoreassistanse', 'setemuligheter', 'garantiNotat'
] as const

export function carsClient(): TableClient {
  return TableClient.fromConnectionString(CONN, CARS_TABLE)
}
export function ratingsClient(): TableClient {
  return TableClient.fromConnectionString(CONN, RATINGS_TABLE)
}
export function weightsClient(): TableClient {
  return TableClient.fromConnectionString(CONN, WEIGHTS_TABLE)
}
export function profilesClient(): TableClient {
  return TableClient.fromConnectionString(CONN, PROFILES_TABLE)
}
export function usersClient(): TableClient {
  return TableClient.fromConnectionString(CONN, USERS_TABLE)
}
export function sessionsClient(): TableClient {
  return TableClient.fromConnectionString(CONN, SESSIONS_TABLE)
}
export function invitesClient(): TableClient {
  return TableClient.fromConnectionString(CONN, INVITES_TABLE)
}

const tall = (v: unknown): number => {
  const n = Number(v)
  return Number.isFinite(n) ? n : 0
}
const tekst = (v: unknown): string => (v == null ? '' : String(v))

type Entity = { partitionKey: string; rowKey: string; [k: string]: unknown }

// Bil-objekt (fra klient/seed) -> tabell-entitet.
export function entityFraBil(
  id: string,
  bil: Record<string, any>,
  addedByEmail: string,
  addedByName: string
): Entity {
  const e: Entity = { partitionKey: 'car', rowKey: id, addedByEmail, addedByName }
  for (const f of NUM_FELT) e[f] = tall(bil[f])
  for (const f of STR_FELT) e[f] = tekst(bil[f])
  return e
}

// Tabell-entitet -> bil-DTO (uten ratings).
export function bilFraEntity(e: Record<string, any>): Record<string, any> {
  const bil: Record<string, any> = {
    id: e.rowKey,
    addedByEmail: e.addedByEmail || '',
    addedByName: e.addedByName || ''
  }
  for (const f of NUM_FELT) bil[f] = tall(e[f])
  for (const f of STR_FELT) bil[f] = tekst(e[f])
  try {
    bil.anmeldelser = e.reviewsJson ? JSON.parse(e.reviewsJson) : []
  } catch {
    bil.anmeldelser = []
  }
  return bil
}

let klarPromise: Promise<void> | null = null

// Sikrer at tabellene finnes og seeder startdata + Oles ratinger en gang.
export async function sikreKlar(): Promise<void> {
  if (!klarPromise) {
    klarPromise = (async () => {
      const cars = carsClient()
      const ratings = ratingsClient()
      await cars.createTable()
      await ratings.createTable()

      let harBiler = false
      for await (const _ of cars.listEntities()) {
        harBiler = true
        break
      }
      if (!harBiler) {
        // Seeder kun bil-spesifikasjonene. Ratinger bygges opp av brukerne selv
        // (ingen seedede vurderinger).
        for (const bil of seedCars) {
          await cars.upsertEntity(entityFraBil(String(bil.id), bil, OLE.epost, OLE.navn), 'Replace')
        }
      }
    })().catch((e) => {
      klarPromise = null
      throw e
    })
  }
  return klarPromise
}
