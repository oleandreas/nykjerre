<script setup lang="ts">
import { computed, ref } from 'vue'

type Deltaker = { navn: string; sum: number; kast: number }

const deltakere = ref<Deltaker[]>([])
const nyttNavn = ref('')
const aktivIndex = ref(0)
const terninger = ref<[number, number]>([1, 1])
const kaster = ref(false)
const harKastet = ref(false)

const aktiv = computed(() => deltakere.value[aktivIndex.value] ?? null)
const sisteSum = computed(() => terninger.value[0] + terninger.value[1])

const pips: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8]
}

function terningTall(): number {
  return Math.floor(Math.random() * 6) + 1
}

function leggTil() {
  const navn = nyttNavn.value.trim()
  if (!navn) return
  deltakere.value.push({ navn, sum: 0, kast: 0 })
  nyttNavn.value = ''
}

function fjern(index: number) {
  deltakere.value.splice(index, 1)
  if (aktivIndex.value >= deltakere.value.length) {
    aktivIndex.value = 0
  }
}

function nesteTur() {
  if (deltakere.value.length === 0) return
  aktivIndex.value = (aktivIndex.value + 1) % deltakere.value.length
  harKastet.value = false
}

function kast() {
  if (kaster.value) return
  kaster.value = true
  harKastet.value = false

  let runder = 0
  const interval = setInterval(() => {
    terninger.value = [terningTall(), terningTall()]
    runder++
    if (runder >= 10) {
      clearInterval(interval)
      kaster.value = false
      harKastet.value = true
      const spiller = aktiv.value
      if (spiller) {
        spiller.kast = sisteSum.value
        spiller.sum += sisteSum.value
      }
    }
  }, 60)
}
</script>

<template>
  <section class="terning">
    <h1>🎲 Terningkast</h1>
    <p class="ingress">Skriv inn deltakerne, så holder appen styr på hvem sin tur det er.</p>

    <div class="terning-layout">
      <div class="panel deltaker-panel">
        <h2>Deltakere</h2>
        <form class="legg-til" @submit.prevent="leggTil">
          <input v-model="nyttNavn" type="text" placeholder="Navn på deltaker" maxlength="30" />
          <button type="submit" class="btn">Legg til</button>
        </form>

        <p v-if="deltakere.length === 0" class="note">Ingen deltakere ennå.</p>
        <ul v-else class="deltaker-liste">
          <li v-for="(d, i) in deltakere" :key="i" :class="{ aktiv: i === aktivIndex }">
            <span class="tur-merke">{{ i === aktivIndex ? '👉' : '' }}</span>
            <span class="navn">{{ d.navn }}</span>
            <span class="sum" title="Total sum">{{ d.sum }}</span>
            <button class="fjern" type="button" title="Fjern" @click="fjern(i)">✕</button>
          </li>
        </ul>
      </div>

      <div class="panel kast-panel">
        <p v-if="aktiv" class="tur-status">
          Det er <strong>{{ aktiv.navn }}</strong> sin tur
        </p>
        <p v-else class="tur-status muted">Legg til minst én deltaker for å begynne</p>

        <div class="terninger" :class="{ ruller: kaster }">
          <div v-for="(verdi, t) in terninger" :key="t" class="terning-brikke">
            <span v-for="celle in 9" :key="celle" class="celle">
              <span v-if="pips[verdi].includes(celle - 1)" class="pip"></span>
            </span>
          </div>
        </div>

        <p v-if="harKastet && !kaster" class="resultat">
          {{ aktiv?.navn }} kastet <strong>{{ sisteSum }}</strong>
        </p>

        <div class="kast-knapper">
          <button class="btn" type="button" :disabled="!aktiv || kaster" @click="kast">
            {{ kaster ? 'Kaster…' : '🎲 Kast' }}
          </button>
          <button
            class="btn secondary"
            type="button"
            :disabled="deltakere.length < 2 || kaster"
            @click="nesteTur"
          >
            Neste tur →
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.terning h1 {
  margin: 0 0 4px;
}

.ingress {
  color: var(--muted);
  margin: 0 0 24px;
}

.terning-layout {
  display: grid;
  grid-template-columns: 320px 1fr;
  gap: 24px;
  align-items: start;
}

@media (max-width: 760px) {
  .terning-layout {
    grid-template-columns: 1fr;
  }
}

.panel {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 22px;
  box-shadow: var(--shadow);
}

.panel h2 {
  margin: 0 0 16px;
  font-size: 18px;
}

.legg-til {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}

.legg-til input {
  flex: 1;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: 9px;
  padding: 9px 12px;
  color: var(--text);
  font-size: 14px;
}

.legg-til .btn {
  flex: 0 0 auto;
}

.deltaker-liste {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.deltaker-liste li {
  display: flex;
  align-items: center;
  gap: 10px;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 10px 12px;
}

.deltaker-liste li.aktiv {
  border-color: var(--accent);
  box-shadow: 0 0 0 1px var(--accent);
}

.tur-merke {
  width: 20px;
  text-align: center;
}

.deltaker-liste .navn {
  flex: 1;
  font-weight: 600;
}

.deltaker-liste .sum {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

.fjern {
  background: transparent;
  border: none;
  color: var(--muted);
  cursor: pointer;
  font-size: 14px;
  padding: 2px 6px;
}

.fjern:hover {
  color: #ff6b6b;
}

.kast-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 20px;
}

.tur-status {
  font-size: 20px;
  margin: 0;
}

.tur-status strong {
  color: var(--accent);
}

.tur-status.muted {
  color: var(--muted);
  font-size: 16px;
}

.terninger {
  display: flex;
  gap: 20px;
}

.terning-brikke {
  width: 88px;
  height: 88px;
  background: #f4f6fb;
  border-radius: 16px;
  padding: 10px;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  grid-template-rows: repeat(3, 1fr);
  box-shadow: inset 0 -4px 8px rgba(0, 0, 0, 0.12), 0 4px 10px rgba(0, 0, 0, 0.3);
}

.terninger.ruller .terning-brikke {
  animation: rist 0.18s infinite;
}

@keyframes rist {
  0%, 100% { transform: rotate(-6deg); }
  50% { transform: rotate(6deg); }
}

.celle {
  display: flex;
  align-items: center;
  justify-content: center;
}

.pip {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #1a1d24;
}

.resultat {
  margin: 0;
  font-size: 16px;
  color: var(--muted);
}

.resultat strong {
  color: var(--accent-2);
  font-size: 20px;
}

.kast-knapper {
  display: flex;
  gap: 12px;
}

.kast-knapper .btn {
  flex: 0 0 auto;
  padding: 11px 22px;
  cursor: pointer;
  border: none;
}

.btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
</style>
