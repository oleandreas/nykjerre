<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  biler,
  merker,
  modellerForMerke,
  fjernBil,
  gjenopprettStandard,
  antallFjernet,
  importerBiler
} from '../stores/biler'
import { vektetScore, kriterier } from '../stores/vekting'
import StarRating from '../components/StarRating.vue'

const valgtMerke = ref('')
const valgtModell = ref('')
// 'vektet' | 'vurdering' | en kriterium-noekkel (pris, rekkevidde, ...)
const sortering = ref<string>('vektet')

const filInput = ref<HTMLInputElement | null>(null)
const importMelding = ref('')

const tilgjengeligeModeller = computed(() => modellerForMerke(valgtMerke.value))

function nullstill() {
  valgtMerke.value = ''
  valgtModell.value = ''
}

function eksporter() {
  const data = JSON.stringify(biler.value, null, 2)
  const blob = new Blob([data], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'nykjerre-biler.json'
  a.click()
  URL.revokeObjectURL(url)
}

function importer(e: Event) {
  const fil = (e.target as HTMLInputElement).files?.[0]
  ;(e.target as HTMLInputElement).value = '' // tillat ny import av samme fil
  if (!fil) return
  const leser = new FileReader()
  leser.onload = () => {
    try {
      const antall = importerBiler(JSON.parse(String(leser.result)))
      importMelding.value = `Importerte ${antall} biler.`
    } catch (err) {
      importMelding.value = 'Import feilet: ' + (err as Error).message
    }
  }
  leser.onerror = () => {
    importMelding.value = 'Kunne ikke lese filen.'
  }
  leser.readAsText(fil)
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
    if (sortering.value === 'vurdering') return b.vurdering - a.vurdering
    if (kriterium) {
      const diff = kriterium.get(a) - kriterium.get(b)
      return kriterium.hoyereErBedre ? -diff : diff
    }
    return vektetScore(b) - vektetScore(a)
  })
  return liste
})

function garantiTekst(mnd: number | null, kmGr: number | null): string {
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
        <option value="vektet">Beste kjop (din vekting)</option>
        <option value="vurdering">Redaksjonell vurdering</option>
        <option v-for="k in kriterier" :key="k.key" :value="k.key">{{ k.label }}</option>
      </select>
    </div>
    <button class="reset" @click="nullstill">Nullstill</button>
    <RouterLink :to="{ name: 'add' }" class="reset" style="text-decoration: none">➕ Ny bil</RouterLink>
    <RouterLink :to="{ name: 'settings' }" class="reset" style="text-decoration: none">⚖️ Tilpass vekting</RouterLink>
    <button class="reset" title="Last ned billista som JSON" @click="eksporter">⬇️ Eksporter</button>
    <button class="reset" title="Erstatt billista fra en JSON-fil" @click="filInput?.click()">⬆️ Importer</button>
    <input ref="filInput" type="file" accept="application/json,.json" hidden @change="importer" />
    <button v-if="antallFjernet > 0" class="reset" @click="gjenopprettStandard">
      ↺ Gjenopprett {{ antallFjernet }} fjernet
    </button>
    <span class="result-count">{{ filtrerte.length }} biler</span>
  </section>

  <p v-if="importMelding" class="import-melding">{{ importMelding }}</p>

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
        <span class="score-pill" :title="'Vektet totalscore basert paa din vekting'">
          {{ vektetScore(car).toFixed(1) }}<span class="score-pill-max">/10</span>
        </span>
        <span class="score-label">din vekting</span>
        <StarRating :value="car.vurdering" />
      </div>

      <div class="specs">
        <div class="spec"><span class="k">Rekkevidde</span><span>{{ car.rekkeviddeWltpKm }} km</span></div>
        <div class="spec"><span class="k">Lading</span><span>~{{ car.ladehastighetKw }} kW</span></div>
        <div class="spec"><span class="k">Effekt</span><span>{{ car.effektHk }} hk</span></div>
        <div class="spec"><span class="k">Hengervekt</span><span>{{ car.hengervektKg }} kg</span></div>
        <div class="spec"><span class="k">Bagasjerom</span><span>{{ car.bagasjeromL }} L</span></div>
        <div class="spec"><span class="k">Garanti</span><span>{{ garantiTekst(car.garantiMnd, car.garantiKm) }}</span></div>
      </div>

      <div class="card-actions">
        <RouterLink class="btn" :to="{ name: 'detail', params: { id: car.id } }">Detaljer</RouterLink>
        <a v-if="car.finnUrl" class="btn secondary" :href="car.finnUrl" target="_blank" rel="noopener">FINN</a>
        <button class="btn-remove" :title="'Fjern ' + car.merke + ' ' + car.modell + ' fra lista'" @click="fjernBil(car.id)">✕</button>
      </div>
    </article>
  </section>

  <p v-if="filtrerte.length === 0" class="note">Ingen biler matcher filteret.</p>
</template>
