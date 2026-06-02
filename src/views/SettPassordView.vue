<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { registrer } from '../stores/auth'

const route = useRoute()
const router = useRouter()
const token = computed(() => String(route.query.token || ''))

const epost = ref('')
const navn = ref('')
const passord = ref('')
const passord2 = ref('')
const huskMeg = ref(true)
const feil = ref('')
const jobber = ref(false)

async function fullfor() {
  feil.value = ''
  if (passord.value.length < 6) {
    feil.value = 'Passordet må være minst 6 tegn.'
    return
  }
  if (passord.value !== passord2.value) {
    feil.value = 'Passordene er ikke like.'
    return
  }
  jobber.value = true
  try {
    await registrer(token.value, epost.value.trim(), passord.value, navn.value.trim(), huskMeg.value)
    router.push({ name: 'list' })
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
      <h1>⚡ Velkommen!</h1>
      <p class="sub">Lag e-post og passord du kan logge inn med senere.</p>

      <p v-if="!token" class="form-error">Lenken mangler token. Be om en ny invitasjonslenke.</p>

      <form v-else @submit.prevent="fullfor">
        <label class="form-field">
          Navn
          <input v-model="navn" type="text" placeholder="Olga" required />
        </label>
        <label class="form-field">
          E-post
          <input v-model="epost" type="email" autocomplete="username" placeholder="deg@eksempel.no" required />
        </label>
        <label class="form-field">
          Passord (minst 6 tegn)
          <input v-model="passord" type="password" autocomplete="new-password" required />
        </label>
        <label class="form-field">
          Gjenta passord
          <input v-model="passord2" type="password" autocomplete="new-password" required />
        </label>
        <label class="huskmeg">
          <input v-model="huskMeg" type="checkbox" /> Husk meg på denne enheten
        </label>
        <button class="btn" type="submit" :disabled="jobber">{{ jobber ? 'Oppretter…' : 'Opprett og logg inn' }}</button>
        <p v-if="feil" class="form-error">{{ feil }}</p>
      </form>
    </div>
  </div>
</template>
