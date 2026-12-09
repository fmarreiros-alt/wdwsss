// Sons de mensagem sintetizados no navegador (sem arquivos). São parecidos com os do
// WhatsApp, não cópias: 'in' = chegou na conversa aberta, 'out' = enviada,
// 'notify' = chegou com a conversa fechada.
export type SoundKind = 'in' | 'out' | 'notify'

let ctx: AudioContext | null = null

function audio() {
  if (!ctx) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!C) return null
    ctx = new C()
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

/** Uma nota curta com ataque rápido e decaimento, deslizando de `f0` para `f1`. */
function tone(c: AudioContext, at: number, f0: number, f1: number, dur: number, vol: number, type: OscillatorType = 'sine') {
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(f0, at)
  osc.frequency.exponentialRampToValueAtTime(f1, at + dur * 0.8)
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(vol, at + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  osc.connect(gain).connect(c.destination)
  osc.start(at)
  osc.stop(at + dur + 0.02)
}

export function playSound(kind: SoundKind) {
  const c = audio()
  if (!c) return
  const t = c.currentTime + 0.01
  if (kind === 'in') {
    // "blup" duplo, baixinho.
    tone(c, t, 1150, 760, 0.09, 0.16)
    tone(c, t + 0.075, 1500, 980, 0.11, 0.13)
  } else if (kind === 'out') {
    // "fuup" curto subindo.
    tone(c, t, 520, 980, 0.12, 0.09)
  } else {
    // Dois toques de marimba, mais audíveis.
    tone(c, t, 1318, 1310, 0.22, 0.2, 'triangle')
    tone(c, t, 2636, 2630, 0.12, 0.04)
    tone(c, t + 0.13, 1760, 1750, 0.32, 0.2, 'triangle')
    tone(c, t + 0.13, 3520, 3510, 0.16, 0.04)
  }
}

/** Navegadores só liberam áudio depois de um clique/tecla: prepara no primeiro gesto. */
export function unlockAudioOnFirstGesture() {
  const go = () => {
    audio()
    window.removeEventListener('pointerdown', go)
    window.removeEventListener('keydown', go)
  }
  window.addEventListener('pointerdown', go)
  window.addEventListener('keydown', go)
}
