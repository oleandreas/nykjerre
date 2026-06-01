import { ref } from 'vue'

// Innlogget brukers stjernefarge, lagret per bruker i backend (/api/profile).
export const STANDARDFARGE = '#ffc83d'
export const minFarge = ref(STANDARDFARGE)

export async function lastProfil(): Promise<void> {
  try {
    const res = await fetch('/api/profile')
    if (!res.ok) return
    const d = await res.json()
    if (d.farge) minFarge.value = d.farge
  } catch {
    /* ikke innlogget / offline */
  }
}

export async function settFarge(farge: string): Promise<void> {
  minFarge.value = farge
  try {
    await fetch('/api/profile', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ farge })
    })
  } catch {
    /* beholdes lokalt uansett */
  }
}
