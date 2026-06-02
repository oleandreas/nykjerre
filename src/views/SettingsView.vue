<script setup lang="ts">
import { computed } from 'vue'
import { biler } from '../stores/biler'
import { vekter, kriterier, nullstillVekter, standardVekter, vektetScore } from '../stores/vekting'

// Live-rangering: oppdateres automatisk naar en vekt endres eller biler
// legges til/fjernes, fordi den leser de reaktive storene.
// Bruker alltid DIN egen vekting (`vekter`) her, slik at forhaandsvisningen
// speiler det du redigerer - uavhengig av hvem som er valgt aktiv i headeren.
const rangert = computed(() =>
  [...biler.value]
    .map((c) => ({ car: c, score: vektetScore(c, vekter) }))
    .sort((a, b) => b.score - a.score)
)

const erEndret = computed(() =>
  kriterier.some((k) => vekter[k.key] !== standardVekter[k.key])
)
</script>

<template>
  <RouterLink class="back-link" :to="{ name: 'list' }">← Tilbake til oversikten</RouterLink>

  <div class="vekting-layout">
    <section class="detail vekting-panel">
      <div class="card-top">
        <div>
          <h1>⚖️ Vekting</h1>
          <div class="sub">Bestem hva som skal telle mest. Rangeringen oppdateres mens du drar.</div>
        </div>
        <button class="reset" :disabled="!erEndret" @click="nullstillVekter">Tilbakestill</button>
      </div>

      <div class="sliders">
        <div v-for="k in kriterier" :key="k.key" class="slider-row">
          <div class="slider-head">
            <label :for="'v-' + k.key">{{ k.label }}</label>
            <span class="slider-val" :class="{ off: vekter[k.key] === 0 }">{{ vekter[k.key] }}</span>
          </div>
          <input
            :id="'v-' + k.key"
            v-model.number="vekter[k.key]"
            type="range"
            min="0"
            max="10"
            step="1"
          />
          <div class="slider-help">{{ k.hjelp }}</div>
        </div>
      </div>

      <p class="note">
        Hver vekt går fra 0 (ignoreres) til 10 (teller mest). Totalscoren er et vektet snitt der hver
        egenskap normaliseres mot de andre bilene i utvalget, slik at 10 tilsvarer det beste og 0 det
        svakeste på den egenskapen. Vektingen er din egen og lagres for brukeren din (følger deg på tvers av enheter).
      </p>
    </section>

    <section class="detail vekting-panel">
      <h1 style="font-size: 22px">Rangering</h1>
      <div class="sub" style="margin-bottom: 14px">Basert på vektingen din</div>
      <ol class="rangering">
        <li v-for="(rad, i) in rangert" :key="rad.car.id" class="rang-rad">
          <span class="rang-nr">{{ i + 1 }}</span>
          <span class="rang-navn">
            <RouterLink :to="{ name: 'detail', params: { id: rad.car.id } }">
              {{ rad.car.merke }} {{ rad.car.modell }}
            </RouterLink>
            <span class="rang-variant">{{ rad.car.variant }}</span>
          </span>
          <span class="rang-bar-wrap">
            <span class="rang-bar" :style="{ width: rad.score * 10 + '%' }"></span>
          </span>
          <span class="rang-score">{{ rad.score.toFixed(1) }}</span>
        </li>
      </ol>
    </section>
  </div>
</template>
