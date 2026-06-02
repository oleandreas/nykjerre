<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  biler,
  lastet,
  feil,
  merker,
  modellerForMerke,
  fjernBil,
  snittRating
} from '../stores/biler'
import { vektetScore, kriterier, aktivEierNavn } from '../stores/vekting'
import type { Car, Rating } from '../data/cars'
import StarRating from '../components/StarRating.vue'

// Brukernes egne stjerne-vurderinger paa en bil (kun de som har gitt samlet > 0).
function vurderte(c: Car): Rating[] {
  return (c.ratings || []).filter((r) => r.samlet > 0)
}

const valgtMerke = ref('')
const valgtModell = ref('')
// 'vektet' | 'snitt' | en kriterium-noekkel (pris, rekkevidde, ...)
const sortering = ref<string>('vektet')

const tilgjengeligeModeller = computed(() => modellerForMerke(valgtMerke.value))

function nullstill() {
  valgtMerke.value = ''
  valgtModell.value = ''
}

function onMerkeEndret() {
  valgtModell.value = ''
}

const kr = (n: number) => n.toLocaleString('no-NO') + ' kr'
const km = (n: number) => n.toLocaleString('no-NO') + ' km'

const filtrerte = computed(() => {
  let liste = biler.value.filter((c) => {
    if (valgtMerke.value && c.merke !== valgtMerke.value) return false
    if (valgtModell.value && c.modell !== valgtModell.value) return false
    return true
  })
  const kriterium = kriterier.find((k) => k.key === sortering.value)
  liste = [...liste].sort((a, b) => {
    if (sortering.value === 'snitt') return (snittRating(b) ?? -1) - (snittRating(a) ?? -1)
    if (kriterium) {
      const diff = kriterium.get(a) - kriterium.get(b)
      return kriterium.hoyereErBedre ? -diff : diff
    }
    return vektetScore(b) - vektetScore(a)
  })
  return liste
})

async function fjern(car: Car) {
  try {
    await fjernBil(car.id)
  } catch (e) {
    feil.value = (e as Error).message
  }
}

function garantiTekst(mnd: number, kmGr: number): string {
  if (!mnd) return 'Se annonse'
  const aar = Math.floor(mnd / 12)
  const restMnd = mnd % 12
  const tid = aar > 0 ? aar + ' år' + (restMnd ? ' ' + restMnd + ' md' : '') : mnd + ' md'
  return kmGr ? tid + ' / ' + kmGr.toLocaleString('no-NO') + ' km' : tid
}
</script>

<template>
  <section class="filters">
    <div class="filter-field">
      <label for="merke">Merke</label>
      <select id="merke" v-model="valgtMerke" @change="onMerkeEndret">
        <option value="">Alle merker</option>
        <option v-for="m in merker" :key="m" :value="m">{{ m }}</option>
      </select>
    </div>
    <div class="filter-field">
      <label for="modell">Modell</label>
      <select id="modell" v-model="valgtModell">
        <option value="">Alle modeller</option>
        <option v-for="m in tilgjengeligeModeller" :key="m" :value="m">{{ m }}</option>
      </select>
    </div>
    <div class="filter-field">
      <label for="sort">Sorter etter</label>
      <select id="sort" v-model="sortering">
        <option value="vektet">Beste kjøp (din vekting)</option>
        <option value="snitt">Snitt-vurdering</option>
        <option v-for="k in kriterier" :key="k.key" :value="k.key">{{ k.label }}</option>
      </select>
    </div>
    <button class="reset" @click="nullstill">Nullstill</button>
    <RouterLink :to="{ name: 'add' }" class="reset" style="text-decoration: none">➕ Ny bil</RouterLink>
    <RouterLink :to="{ name: 'settings' }" class="reset" style="text-decoration: none">⚖️ Tilpass vekting</RouterLink>
    <span class="result-count">{{ filtrerte.length }} biler</span>
  </section>

  <p v-if="feil" class="form-error" style="margin-bottom: 16px">{{ feil }}</p>
  <p v-if="!lastet" class="note">Laster biler…</p>

  <section class="grid">
    <article v-for="car in filtrerte" :key="car.id" class="card">
      <div class="card-top">
        <div>
          <h2>{{ car.merke }} {{ car.modell }}</h2>
          <div class="sub">{{ car.variant }} · {{ car.modellaar }} · {{ km(car.km) }}</div>
        </div>
        <div class="price">{{ kr(car.pris) }}</div>
      </div>

      <div class="rating">
        <span class="score-pill" :title="'Vektet totalscore basert på ' + aktivEierNavn + ' vekting'">
          {{ vektetScore(car).toFixed(1) }}<span class="score-pill-max">/10</span>
        </span>
        <span class="score-label">{{ aktivEierNavn }} vekting</span>
        <span v-if="snittRating(car) !== null" class="score-label">· snitt {{ snittRating(car)!.toFixed(1) }}</span>
      </div>

      <div class="bruker-stjerner">
        <template v-if="vurderte(car).length">
          <div v-for="r in vurderte(car)" :key="r.epost" class="bruker-stjerne-rad">
            <span class="vurderer">{{ r.navn }}</span>
            <StarRating :value="Math.round(r.samlet)" :color="r.farge" />
            <span class="score-label">{{ r.samlet.toFixed(1) }}</span>
          </div>
        </template>
        <span v-else class="score-label">Ingen vurdering enda</span>
      </div>

      <div class="specs">
        <div class="spec"><span class="k">Rekkevidde</span><span>{{ car.rekkeviddeWltpKm }} km</span></div>
        <div class="spec"><span class="k">Lading</span><span>~{{ car.ladehastighetKw }} kW</span></div>
        <div class="spec"><span class="k">Effekt</span><span>{{ car.effektHk }} hk</span></div>
        <div class="spec"><span class="k">Hengervekt</span><span>{{ car.hengervektKg }} kg</span></div>
        <div class="spec"><span class="k">Bagasjerom</span><span>{{ car.bagasjeromL }} L</span></div>
        <div class="spec"><span class="k">Garanti</span><span>{{ garantiTekst(car.garantiMnd, car.garantiKm) }}</span></div>
      </div>

      <div v-if="car.addedByName" class="lagt-til-av">Lagt til av {{ car.addedByName }}</div>

      <div class="card-actions">
        <RouterLink class="btn" :to="{ name: 'detail', params: { id: car.id } }">Detaljer</RouterLink>
        <a v-if="car.finnUrl" class="btn secondary" :href="car.finnUrl" target="_blank" rel="noopener">FINN</a>
        <button class="btn-remove" :title="'Fjern ' + car.merke + ' ' + car.modell" @click="fjern(car)">✕</button>
      </div>
    </article>
  </section>

  <p v-if="lastet && filtrerte.length === 0 && !feil" class="note">Ingen biler matcher filteret.</p>
</template>
