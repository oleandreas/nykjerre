<script setup lang="ts">
import { onMounted } from 'vue'
import { RouterView, RouterLink } from 'vue-router'
import { auth, lastBruker, loggInn, loggUt } from './stores/auth'
import { lastBiler } from './stores/biler'
import { lastVekter } from './stores/vekting'
import { lastProfil, minFarge, settFarge } from './stores/profil'
import { vekterEiere, aktivEier } from './stores/vekting'

onMounted(() => {
  lastBruker()
  lastBiler()
  lastVekter()
  lastProfil()
})
</script>

<template>
  <header class="app-header">
    <div class="container">
      <div class="header-top">
        <h1>⚡ Ny kjerre – elbil-oversikt</h1>
        <div class="bruker" v-if="auth.lastet">
          <template v-if="auth.innlogget">
            <span class="bruker-navn" :title="'Innlogget med ' + auth.identitetsleverandor">👤 {{ auth.navn }}</span>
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
          </template>
          <button v-else class="nav-link" @click="loggInn">Logg inn med Microsoft</button>
        </div>
      </div>
      <p>Aktuelle kandidater fra FINN-favorittene. Filtrer på merke og modell, og se vurderingen (1–10⭐, der 10 = beste kjøp).</p>
      <nav class="app-nav">
        <RouterLink :to="{ name: 'list' }" class="nav-link">Oversikt</RouterLink>
        <RouterLink :to="{ name: 'settings' }" class="nav-link">⚖️ Vekting</RouterLink>
        <RouterLink :to="{ name: 'add' }" class="nav-link">➕ Ny bil</RouterLink>
      </nav>
    </div>
  </header>
  <main class="container">
    <RouterView :key="$route.fullPath" />
  </main>
</template>
