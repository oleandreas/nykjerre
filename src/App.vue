<script setup lang="ts">
import { onMounted, watch } from 'vue'
import { RouterView, RouterLink, useRoute } from 'vue-router'
import { auth, lastBruker, loggUt } from './stores/auth'
import { lastBiler } from './stores/biler'
import { lastVekter } from './stores/vekting'
import { lastProfil, minFarge, settFarge } from './stores/profil'
import { vekterEiere, aktivEier } from './stores/vekting'
import LoginView from './views/LoginView.vue'

const route = useRoute()

let lastet = false
function lastData() {
  if (lastet) return
  lastet = true
  lastBiler()
  lastVekter()
  lastProfil()
}

onMounted(lastBruker)

// Last data så snart bruker er innlogget (ved oppstart eller etter innlogging).
watch(
  () => auth.innlogget,
  (på) => {
    if (på) lastData()
  },
  { immediate: true }
)
</script>

<template>
  <!-- Laster innloggingsstatus -->
  <main v-if="!auth.lastet" class="container">
    <p class="note">Laster…</p>
  </main>

  <!-- Registrering via invitasjonslenke (tilgjengelig uten innlogging) -->
  <main v-else-if="route.name === 'sett-passord' && !auth.innlogget" class="container">
    <RouterView />
  </main>

  <!-- Innloggingsskjerm -->
  <LoginView v-else-if="!auth.innlogget" />

  <!-- Selve appen -->
  <template v-else>
    <header class="app-header">
      <div class="container">
        <div class="header-top">
          <h1>⚡ Ny kjerre – elbil-oversikt</h1>
          <div class="bruker">
            <span class="bruker-navn" :title="'Innlogget' + (auth.metode === 'microsoft' ? ' med Microsoft' : '')">👤 {{ auth.navn }}</span>
            <label v-if="vekterEiere.length > 1" class="vekting-velg" title="Rangér bilene etter hvem sin vekting">
              ⚖️
              <select v-model="aktivEier">
                <option v-for="e in vekterEiere" :key="e.epost" :value="e.epost">
                  {{ e.meg ? 'Min vekting' : e.navn + 's vekting' }}
                </option>
              </select>
            </label>
            <label class="farge-velg" title="Din stjernefarge">
              <span class="farge-stjerne" :style="{ color: minFarge }">★</span>
              <input type="color" :value="minFarge" @change="settFarge(($event.target as HTMLInputElement).value)" />
            </label>
            <button class="nav-link" @click="loggUt">Logg ut</button>
          </div>
        </div>
        <p>Aktuelle kandidater fra FINN-favorittene. Filtrer på merke og modell, og se vurderingen (1–10⭐, der 10 = beste kjøp).</p>
        <nav class="app-nav">
          <RouterLink :to="{ name: 'list' }" class="nav-link">Oversikt</RouterLink>
          <RouterLink :to="{ name: 'settings' }" class="nav-link">⚖️ Vekting</RouterLink>
          <RouterLink :to="{ name: 'add' }" class="nav-link">➕ Ny bil</RouterLink>
          <RouterLink :to="{ name: 'terning' }" class="nav-link">🎲 Terning</RouterLink>
        </nav>
      </div>
    </header>
    <main class="container">
      <RouterView :key="$route.fullPath" />
    </main>
  </template>
</template>
