<script setup lang="ts">
import { RouterView, RouterLink } from 'vue-router'
</script>

<template>
  <header class="app-header">
    <div class="container">
      <h1>⚡ Ny kjerre – elbil-oversikt</h1>
      <p>Aktuelle kandidater fra FINN-favorittene. Filtrer på merke og modell, og se vurderingen (1–10⭐, der 10 = beste kjop).</p>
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
