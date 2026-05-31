<script setup lang="ts">
import { reactive, ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import type { Car } from '../data/cars'
import { leggTilBil, oppdaterBil, lagId, finnBil } from '../stores/biler'

const props = defineProps<{ id?: string }>()
const router = useRouter()
const feil = ref('')

const eksisterende = props.id ? finnBil(props.id) : undefined
const erRedigering = computed(() => !!eksisterende)

// Standardverdier. 0 paa tallfelt og tom streng tolkes som "ukjent" i visningen.
const s = reactive({
  merke: eksisterende?.merke ?? '',
  modell: eksisterende?.modell ?? '',
  variant: eksisterende?.variant ?? '',
  modellaar: eksisterende?.modellaar ?? 2025,
  km: eksisterende?.km ?? 0,
  pris: eksisterende?.pris ?? 0,
  effektHk: eksisterende?.effektHk ?? 0,
  batteriKwh: eksisterende?.batteriKwh ?? 0,
  rekkeviddeWltpKm: eksisterende?.rekkeviddeWltpKm ?? 0,
  ladehastighetKw: eksisterende?.ladehastighetKw ?? 0,
  ladetid10til80Min: eksisterende?.ladetid10til80Min ?? 0,
  hengervektKg: eksisterende?.hengervektKg ?? 0,
  bagasjeromL: eksisterende?.bagasjeromL ?? 0,
  frunkL: eksisterende?.frunkL ?? 0,
  bagasjeromSeterNedL: eksisterende?.bagasjeromSeterNedL ?? 0,
  seter: eksisterende?.seter ?? 5,
  hjuldrift: eksisterende?.hjuldrift ?? 'Firehjulsdrift',
  multimedia: eksisterende?.multimedia ?? '',
  kjoreassistanse: eksisterende?.kjoreassistanse ?? '',
  setemuligheter: eksisterende?.setemuligheter ?? '',
  garantiMnd: eksisterende?.garantiMnd ?? 0,
  garantiKm: eksisterende?.garantiKm ?? 0,
  garantiNotat: eksisterende?.garantiNotat ?? '',
  finnkode: eksisterende?.finnkode ?? '',
  finnUrl: eksisterende?.finnUrl ?? '',
  vurdering: eksisterende?.vurdering ?? 5,
  vurderingBegrunnelse: eksisterende?.vurderingBegrunnelse ?? ''
})

function lagre() {
  if (!s.merke.trim() || !s.modell.trim()) {
    feil.value = 'Merke og modell maa fylles ut.'
    return
  }
  const finnkode = s.finnkode.trim()
  const id = eksisterende ? eksisterende.id : lagId(s.merke.trim(), s.modell.trim(), s.modellaar)
  const bil: Car = {
    id,
    finnkode,
    finnUrl: s.finnUrl.trim() || (finnkode ? `https://www.finn.no/mobility/item/${finnkode}` : ''),
    merke: s.merke.trim(),
    modell: s.modell.trim(),
    variant: s.variant.trim(),
    modellaar: s.modellaar,
    km: s.km,
    pris: s.pris,
    effektHk: s.effektHk,
    batteriKwh: s.batteriKwh || null,
    rekkeviddeWltpKm: s.rekkeviddeWltpKm,
    ladehastighetKw: s.ladehastighetKw,
    ladetid10til80Min: s.ladetid10til80Min,
    hengervektKg: s.hengervektKg,
    bagasjeromL: s.bagasjeromL,
    frunkL: s.frunkL,
    bagasjeromSeterNedL: s.bagasjeromSeterNedL,
    seter: s.seter,
    hjuldrift: s.hjuldrift,
    multimedia: s.multimedia.trim(),
    kjoreassistanse: s.kjoreassistanse.trim(),
    setemuligheter: s.setemuligheter.trim(),
    garantiMnd: s.garantiMnd || null,
    garantiKm: s.garantiKm || null,
    garantiNotat: s.garantiNotat.trim(),
    vurdering: Math.min(10, Math.max(1, s.vurdering)),
    vurderingBegrunnelse: s.vurderingBegrunnelse.trim()
  }
  if (erRedigering.value) {
    oppdaterBil(bil)
  } else {
    leggTilBil(bil)
  }
  router.push({ name: 'detail', params: { id } })
}
</script>

<template>
  <RouterLink class="back-link" :to="{ name: 'list' }">← Tilbake til oversikten</RouterLink>

  <div class="detail">
    <h1>{{ erRedigering ? '✏️ Rediger bil' : '➕ Ny bil' }}</h1>
    <div class="sub">
      {{ erRedigering
        ? 'Endre opplysningene under. Endringen lagres lokalt i nettleseren.'
        : 'Legg til en egen bil. Den lagres lokalt i nettleseren og blir med i vekting og rangering.' }}
    </div>

    <form class="bil-form" @submit.prevent="lagre">
      <fieldset>
        <legend>Grunnleggende</legend>
        <div class="form-grid">
          <label class="form-field">Merke *<input v-model="s.merke" type="text" required /></label>
          <label class="form-field">Modell *<input v-model="s.modell" type="text" required /></label>
          <label class="form-field">Variant<input v-model="s.variant" type="text" /></label>
          <label class="form-field">Modellår<input v-model.number="s.modellaar" type="number" /></label>
          <label class="form-field">Kilometerstand<input v-model.number="s.km" type="number" min="0" /></label>
          <label class="form-field">Pris (kr)<input v-model.number="s.pris" type="number" min="0" /></label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Ytelse</legend>
        <div class="form-grid">
          <label class="form-field">Effekt (hk)<input v-model.number="s.effektHk" type="number" min="0" /></label>
          <label class="form-field">
            Hjuldrift
            <select v-model="s.hjuldrift">
              <option>Firehjulsdrift</option>
              <option>Bakhjulsdrift</option>
              <option>Forhjulsdrift</option>
            </select>
          </label>
          <label class="form-field">Hengervekt (kg)<input v-model.number="s.hengervektKg" type="number" min="0" /></label>
          <label class="form-field">Seter<input v-model.number="s.seter" type="number" min="1" /></label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Batteri &amp; lading</legend>
        <div class="form-grid">
          <label class="form-field">Batteri (kWh)<input v-model.number="s.batteriKwh" type="number" min="0" /></label>
          <label class="form-field">Rekkevidde WLTP (km)<input v-model.number="s.rekkeviddeWltpKm" type="number" min="0" /></label>
          <label class="form-field">Ladehastighet (kW)<input v-model.number="s.ladehastighetKw" type="number" min="0" /></label>
          <label class="form-field">Ladetid 10–80 % (min)<input v-model.number="s.ladetid10til80Min" type="number" min="0" /></label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Bagasje</legend>
        <div class="form-grid">
          <label class="form-field">Bagasjerom (L)<input v-model.number="s.bagasjeromL" type="number" min="0" /></label>
          <label class="form-field">Frunk (L)<input v-model.number="s.frunkL" type="number" min="0" /></label>
          <label class="form-field">Seter nedfelt (L)<input v-model.number="s.bagasjeromSeterNedL" type="number" min="0" /></label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Garanti</legend>
        <div class="form-grid">
          <label class="form-field">Garanti (måneder)<input v-model.number="s.garantiMnd" type="number" min="0" /></label>
          <label class="form-field">Garanti (km)<input v-model.number="s.garantiKm" type="number" min="0" /></label>
          <label class="form-field wide">Garantinotat<input v-model="s.garantiNotat" type="text" /></label>
        </div>
      </fieldset>

      <fieldset>
        <legend>Utstyr (fritekst)</legend>
        <div class="form-grid">
          <label class="form-field wide">Multimedia<textarea v-model="s.multimedia" rows="2"></textarea></label>
          <label class="form-field wide">Kjøreassistanse<textarea v-model="s.kjoreassistanse" rows="2"></textarea></label>
          <label class="form-field wide">Setemuligheter<textarea v-model="s.setemuligheter" rows="2"></textarea></label>
        </div>
      </fieldset>

      <fieldset>
        <legend>FINN &amp; vurdering</legend>
        <div class="form-grid">
          <label class="form-field">FINN-kode<input v-model="s.finnkode" type="text" /></label>
          <label class="form-field">FINN-URL (valgfritt)<input v-model="s.finnUrl" type="text" placeholder="fylles ut fra FINN-kode" /></label>
          <label class="form-field">Vurdering (1–10)<input v-model.number="s.vurdering" type="number" min="1" max="10" /></label>
          <label class="form-field wide">Begrunnelse<input v-model="s.vurderingBegrunnelse" type="text" /></label>
        </div>
      </fieldset>

      <p v-if="feil" class="form-error">{{ feil }}</p>

      <div class="detail-actions">
        <button type="submit" class="btn" style="max-width: 220px">{{ erRedigering ? 'Lagre endringer' : 'Lagre bil' }}</button>
        <RouterLink class="btn secondary" :to="{ name: 'list' }" style="max-width: 160px; text-align: center">Avbryt</RouterLink>
      </div>
    </form>
  </div>
</template>
