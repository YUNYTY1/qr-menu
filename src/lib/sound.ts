const SOUND_KEY = 'tucartape-order-sound'

let audioCtx: AudioContext | null = null

export function isOrderSoundEnabled(): boolean {
  try {
    const raw = localStorage.getItem(SOUND_KEY)
    return raw === null ? true : raw === '1'
  } catch {
    return true
  }
}

export function setOrderSoundEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SOUND_KEY, enabled ? '1' : '0')
  } catch {
    // ignorar errores de storage
  }
}

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctx) return null
  if (!audioCtx) audioCtx = new Ctx()
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }
  return audioCtx
}

/** Desbloquea el AudioContext en la primera interacción del usuario */
export function unlockOrderAudio(): void {
  getContext()
}

/** Reproduce un timbre doble suave de notificación */
export function playNewOrderSound(): void {
  if (!isOrderSoundEnabled()) return
  const ctx = getContext()
  if (!ctx) return

  try {
    const now = ctx.currentTime
    const notes = [659.25, 880] // Mi5 -> La5 (acorde suave y claro)

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()

      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now + i * 0.14)

      gain.gain.setValueAtTime(0.0001, now + i * 0.14)
      gain.gain.exponentialRampToValueAtTime(0.16, now + i * 0.14 + 0.025)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.14 + 0.42)

      osc.connect(gain)
      gain.connect(ctx.destination)

      osc.start(now + i * 0.14)
      osc.stop(now + i * 0.14 + 0.45)
    })
  } catch {
    // evitar fallos si el navegador bloquea audio antes de interacción
  }
}