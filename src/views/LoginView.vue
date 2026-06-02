<script setup lang="ts">
import { ref } from 'vue'
import { loggInnMicrosoft, loggInnEpost } from '../stores/auth'

const epost = ref('')
const passord = ref('')
const huskMeg = ref(true)
const feil = ref('')
const jobber = ref(false)

async function loggInn() {
  feil.value = ''
  jobber.value = true
  try {
    await loggInnEpost(epost.value.trim(), passord.value, huskMeg.value)
  } catch (e) {
    feil.value = (e as Error).message
  } finally {
    jobber.value = false
  }
}
</script>

<template>
  <div class="logg-inn">
    <div class="logg-inn-kort">
      <h1>⚡ Ny kjerre</h1>
      <p class="sub">Logg inn for å se elbil-oversikten.</p>

      <button class="btn ms-knapp" @click="loggInnMicrosoft">
        <span class="ms-rute"></span> Logg inn med Microsoft
      </button>

      <div class="eller"><span>eller med e-post</span></div>

      <form @submit.prevent="loggInn">
        <label class="form-field">
          E-post
          <input v-model="epost" type="email" autocomplete="username" placeholder="deg@eksempel.no" required />
        </label>
        <label class="form-field">
          Passord
          <input v-model="passord" type="password" autocomplete="current-password" placeholder="••••••" required />
        </label>
        <label class="huskmeg">
          <input v-model="huskMeg" type="checkbox" /> Husk meg på denne enheten
        </label>
        <button class="btn" type="submit" :disabled="jobber">{{ jobber ? 'Logger inn…' : 'Logg inn' }}</button>
        <p v-if="feil" class="form-error">{{ feil }}</p>
      </form>

      <p class="note">
        Fått en invitasjonslenke? Åpne den for å lage e-post og passord første gang.
      </p>
    </div>
  </div>
</template>
