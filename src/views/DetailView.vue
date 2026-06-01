<script setup lang="ts">
import { computed, ref, reactive, watch } from 'vue'
import { useRouter } from 'vue-router'
import { finnBil, fjernBil, settRating, snittRating, ratingFor, settAnmeldelse, anmeldelseFor } from '../stores/biler'
import { vektetScore, sterkeSvake } from '../stores/vekting'
import { auth } from '../stores/auth'
import { minFarge, settFarge } from '../stores/profil'
import StarRating from '../components/StarRating.vue'

const KATEGORIER = [
  { key: 'interior', label: 'Interiør' },
  { key: 'multimedia', label: 'Multimedia' },
  { key: 'eksterior', label: 'Eksteriør' },
  { key: 'kjoreopplevelse', label: 'Kjøreopplevelse' }
] as const

const props = defineProps<{ id: string }>()
const router = useRouter()
const car = computed(() => finnBil(props.id))

// Sterke/svake sider etter gjeldende vekting - oppdateres naar vektingen endres.
const vurd = computed(() => (car.value ? sterkeSvake(car.value) : { sterke: [], svake: [] }))

// --- Ekspertvurderinger ---
interface ElbilInfo {
  funnet: boolean
  tittel: string
  sammendrag: string
  lenke: string
}
const elbil = ref<ElbilInfo | null>(null)
const lenker = ref<Record<string, string>>({ nybiltester: '', motor: '' })
const henterDom = ref<Record<string, boolean>>({ nybiltester: false, motor: false })
const domFeil = ref('')

const kildeNavn: Record<string, string> = {
  elbil: 'elbil.no',
  nybiltester: 'nybiltester.no',
  motor: 'motor.no'
}

watch(
  car,
  async (c) => {
    elbil.value = null
    if (!c) return
    try {
      const q = new URLSearchParams({ slug: c.id, merke: c.merke, modell: c.modell })
      const res = await fetch('/api/elbil?' + q.toString())
      if (res.ok) elbil.value = await res.json()
    } catch {
      /* elbil-oppslag valgfritt */
    }
  },
  { immediate: true }
)

function sokeLenke(kilde: string): string {
  // Bruk sidenes egne søk (begge støtter ?s=<søketekst>).
  const domene = kilde === 'nybiltester' ? 'www.nybiltester.no' : 'www.motor.no'
  const q = `${car.value?.merke || ''} ${car.value?.modell || ''}`.trim()
  return `https://${domene}/?s=${encodeURIComponent(q)}`
}

async function hentDom(kilde: string) {
  if (!car.value) return
  domFeil.value = ''
  const url = (lenker.value[kilde] || '').trim()
  if (!url) return
  henterDom.value[kilde] = true
  try {
    await settAnmeldelse(car.value.id, url)
    lenker.value[kilde] = ''
  } catch (e) {
    domFeil.value = (e as Error).message
  } finally {
    henterDom.value[kilde] = false
  }
}

function scoreTekst(kilde: string): string {
  const a = car.value ? anmeldelseFor(car.value, kilde) : undefined
  if (!a || a.score == null) return ''
  return a.maks ? `${a.score}/${a.maks}` : String(a.score)
}

const kr = (n: number) => n.toLocaleString('no-NO') + ' kr'

// Innlogget brukers egen vurdering per kategori (redigerbar)
const minKat = reactive({ interior: 0, multimedia: 0, eksterior: 0, kjoreopplevelse: 0 })
const minNotat = ref('')
const lagrer = ref(false)
const ratingFeil = ref('')

const minRating = computed(() => (car.value && auth.epost ? ratingFor(car.value, auth.epost) : undefined))

const minSamlet = computed(() => {
  const v = KATEGORIER.map((k) => minKat[k.key]).filter((x) => x > 0)
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : 0
})

const antallVurderinger = computed(() => (car.value?.ratings || []).filter((r) => r.samlet > 0).length)

watch(
  minRating,
  (r) => {
    if (r) {
      minKat.interior = r.interior
      minKat.multimedia = r.multimedia
      minKat.eksterior = r.eksterior
      minKat.kjoreopplevelse = r.kjoreopplevelse
      minNotat.value = r.notat
    }
  },
  { immediate: true }
)

async function lagreRating() {
  if (!car.value) return
  ratingFeil.value = ''
  lagrer.value = true
  try {
    await settRating(car.value.id, { ...minKat, notat: minNotat.value })
  } catch (e) {
    ratingFeil.value = (e as Error).message
  } finally {
    lagrer.value = false
  }
}

async function fjern() {
  try {
    await fjernBil(props.id)
    router.push({ name: 'list' })
  } catch (e) {
    ratingFeil.value = (e as Error).message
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
  <RouterLink class="back-link" :to="{ name: 'list' }">← Tilbake til oversikten</RouterLink>

  <div v-if="car" class="detail">
    <div class="card-top">
      <div>
        <h1>{{ car.merke }} {{ car.modell }}</h1>
        <div class="sub">{{ car.variant }} · {{ car.modellaar }} · {{ car.km.toLocaleString('no-NO') }} km</div>
      </div>
      <div class="price">{{ kr(car.pris) }}</div>
    </div>

    <div class="assessment">
      <div class="rating">
        <span class="score-pill">{{ vektetScore(car).toFixed(1) }}<span class="score-pill-max">/10</span></span>
        <span class="score-label">din vekting</span>
        <template v-if="snittRating(car) !== null">
          <span class="score-label" style="margin-left: 8px">·</span>
          <strong>Snitt {{ snittRating(car)!.toFixed(1) }}/10</strong>
          <span class="score-label">({{ antallVurderinger }} vurdering{{ antallVurderinger === 1 ? '' : 'er' }})</span>
        </template>
      </div>
      <p style="margin-top: 6px; font-size: 13px; color: var(--muted)">
        Lagt til av {{ car.addedByName || 'ukjent' }}. Den vektede scoren er basert på
        <RouterLink :to="{ name: 'settings' }">vektingen din</RouterLink>.
      </p>
      <div class="vurd-auto">
        <span v-if="vurd.sterke.length"><strong>Sterk på:</strong> {{ vurd.sterke.join(', ') }}</span>
        <span v-if="vurd.svake.length"><strong>Svak på:</strong> {{ vurd.svake.join(', ') }}</span>
        <span class="vurd-hint">— etter vektingen din, oppdateres når du endrer den</span>
      </div>

      <div class="vurderinger">
        <div v-for="r in car.ratings" :key="r.epost" class="vurdering-kort">
          <div class="vurdering-topp">
            <span class="vurderer">{{ r.navn }}</span>
            <StarRating :value="Math.round(r.samlet)" :color="r.farge" />
            <span class="score-label">samlet {{ r.samlet.toFixed(1) }}</span>
          </div>
          <div class="kat-rad">
            <span v-for="k in KATEGORIER" :key="k.key" class="kat">
              {{ k.label }} <strong :style="{ color: r.farge }">{{ r[k.key] || '–' }}</strong>
            </span>
          </div>
          <p v-if="r.notat" class="vurdering-notat">«{{ r.notat }}»</p>
        </div>
        <p v-if="car.ratings.length === 0" class="score-label">Ingen har vurdert denne enda.</p>
      </div>

      <div class="eksperter">
        <h3>Ekspertvurderinger</h3>
        <div v-if="elbil && elbil.funnet" class="ekspert-rad">
          <div class="ekspert-topp">
            <span class="ekspert-kilde">elbil.no</span>
            <a :href="elbil.lenke" target="_blank" rel="noopener">Les på elbil.no ↗</a>
          </div>
          <p class="ekspert-dom">{{ elbil.sammendrag }}</p>
        </div>

        <div v-for="k in ['nybiltester', 'motor']" :key="k" class="ekspert-rad">
          <div class="ekspert-topp">
            <span class="ekspert-kilde">{{ kildeNavn[k] }}</span>
            <span v-if="scoreTekst(k)" class="ekspert-score">{{ scoreTekst(k) }}</span>
            <a v-if="anmeldelseFor(car, k)" :href="anmeldelseFor(car, k)!.lenke" target="_blank" rel="noopener">Anmeldelse ↗</a>
          </div>
          <p v-if="anmeldelseFor(car, k)?.dom" class="ekspert-dom">{{ anmeldelseFor(car, k)!.dom }}</p>
          <div class="ekspert-lim">
            <input
              v-model="lenker[k]"
              type="text"
              :placeholder="'Lim inn ' + kildeNavn[k] + '-lenke'"
              @keydown.enter.prevent="hentDom(k)"
            />
            <button type="button" class="btn secondary" style="max-width: 120px" :disabled="henterDom[k]" @click="hentDom(k)">
              {{ henterDom[k] ? 'Henter…' : 'Hent dom' }}
            </button>
            <a class="ekspert-sok" :href="sokeLenke(k)" target="_blank" rel="noopener">Søk</a>
          </div>
        </div>
        <p v-if="domFeil" class="form-error">{{ domFeil }}</p>
      </div>

      <div class="min-vurdering">
        <div class="min-vurdering-topp">
          <h3>Din vurdering</h3>
          <label class="farge-velg">
            Stjernefarge
            <input type="color" :value="minFarge" @change="settFarge(($event.target as HTMLInputElement).value)" />
          </label>
        </div>
        <div class="kat-grid">
          <label v-for="k in KATEGORIER" :key="k.key" class="form-field">
            {{ k.label }} (1–10)
            <input v-model.number="minKat[k.key]" type="number" min="1" max="10" />
          </label>
        </div>
        <div class="min-vurdering-rad">
          <label class="form-field" style="flex: 1">
            Kommentar
            <input v-model="minNotat" type="text" placeholder="Kort begrunnelse (valgfritt)" />
          </label>
          <div class="samlet-preview">
            <span class="score-label">Samlet</span>
            <StarRating :value="Math.round(minSamlet)" :color="minFarge" />
            <strong>{{ minSamlet.toFixed(1) }}</strong>
          </div>
        </div>
        <div class="detail-actions" style="margin-top: 12px">
          <button class="btn" style="max-width: 180px" :disabled="lagrer" @click="lagreRating">
            {{ lagrer ? 'Lagrer…' : 'Lagre vurdering' }}
          </button>
        </div>
        <p v-if="ratingFeil" class="form-error">{{ ratingFeil }}</p>
      </div>
    </div>

    <div class="detail-grid">
      <div class="detail-block">
        <h3>Batteri &amp; rekkevidde</h3>
        <div class="kv"><span>Rekkevidde (WLTP)</span><span>{{ car.rekkeviddeWltpKm }} km</span></div>
        <div class="kv"><span>Batteri</span><span>{{ car.batteriKwh ? car.batteriKwh + ' kWh' : 'Se annonse' }}</span></div>
        <div class="kv"><span>Ladehastighet</span><span>~{{ car.ladehastighetKw }} kW (DC)</span></div>
        <div class="kv"><span>Ladetid 10–80%</span><span>~{{ car.ladetid10til80Min }} min</span></div>
      </div>

      <div class="detail-block">
        <h3>Ytelse</h3>
        <div class="kv"><span>Effekt</span><span>{{ car.effektHk }} hk</span></div>
        <div class="kv"><span>Hjuldrift</span><span>{{ car.hjuldrift }}</span></div>
        <div class="kv"><span>Hengervekt (maks)</span><span>{{ car.hengervektKg }} kg</span></div>
        <div class="kv"><span>Seter</span><span>{{ car.seter }}</span></div>
      </div>

      <div class="detail-block">
        <h3>Bagasje &amp; plass</h3>
        <div class="kv"><span>Bagasjerom</span><span>{{ car.bagasjeromL }} L</span></div>
        <div class="kv"><span>Frunk</span><span>{{ car.frunkL ? '~' + car.frunkL + ' L' : 'Ingen / ukjent' }}</span></div>
        <div class="kv"><span>Seter nedfelt</span><span>~{{ car.bagasjeromSeterNedL }} L</span></div>
      </div>

      <div class="detail-block">
        <h3>Garanti (rest)</h3>
        <div class="kv"><span>Tid / km</span><span>{{ garantiTekst(car.garantiMnd, car.garantiKm) }}</span></div>
        <p style="margin-top: 8px; color: var(--muted); font-size: 13px">{{ car.garantiNotat }}</p>
      </div>

      <div class="detail-block">
        <h3>Multimediasystem</h3>
        <p>{{ car.multimedia }}</p>
      </div>

      <div class="detail-block">
        <h3>Kjøreassistanse</h3>
        <p>{{ car.kjoreassistanse }}</p>
      </div>

      <div class="detail-block">
        <h3>Setemuligheter</h3>
        <p>{{ car.setemuligheter }}</p>
      </div>
    </div>

    <div class="detail-actions">
      <RouterLink class="btn" :to="{ name: 'edit', params: { id: car.id } }" style="max-width: 180px; text-align: center">✏️ Rediger</RouterLink>
      <a v-if="car.finnUrl" class="btn secondary" :href="car.finnUrl" target="_blank" rel="noopener">Se annonsen på FINN ↗</a>
      <button class="btn-remove" @click="fjern">✕ Fjern bilen fra lista</button>
    </div>

    <p class="note">
      Felt merket med “~” (ladehastighet, ladetid, frunk og volum med seter nedfelt) er modelltypiske
      tall der FINN-annonsen ikke oppgir verdien. Oppgitte priser, km, garanti, rekkevidde og bagasjerom er
      hentet fra FINN-annonsen. Sjekk alltid den enkelte annonsen for endelig spesifikasjon.
    </p>
  </div>

  <div v-else class="detail">
    <p>Fant ikke bilen. <RouterLink :to="{ name: 'list' }">Gå tilbake</RouterLink></p>
  </div>
</template>
