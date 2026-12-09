import { plainWhatsApp } from './format/whatsapp'
import type { Message, MsgContent, QuoteRef } from './types'

export const uid = () => Math.random().toString(36).slice(2, 10)

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

export function hhmm(ts: number) {
  const d = new Date(ts)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

const WEEKDAYS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado']

function startOfDay(ts: number) {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

export function daysBetween(a: number, b: number) {
  return Math.round((startOfDay(b) - startOfDay(a)) / 86_400_000)
}

export function sameDay(a: number, b: number) {
  return startOfDay(a) === startOfDay(b)
}

function ddmmyyyy(ts: number) {
  const d = new Date(ts)
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
}

/** Texto do separador de data no chat ("Hoje", "Ontem", "sexta-feira", "02/12/2026"). */
export function dayLabel(ts: number, now = Date.now()) {
  const diff = daysBetween(ts, now)
  if (diff <= 0) return 'Hoje'
  if (diff === 1) return 'Ontem'
  if (diff < 7) return WEEKDAYS[new Date(ts).getDay()]
  return ddmmyyyy(ts)
}

/** Horário mostrado na lista de conversas. */
export function listTimeLabel(ts: number, now = Date.now()) {
  const diff = daysBetween(ts, now)
  if (diff <= 0) return hhmm(ts)
  if (diff === 1) return 'Ontem'
  if (diff < 7) return WEEKDAYS[new Date(ts).getDay()]
  return ddmmyyyy(ts)
}

export function lastSeenLabel(time: string) {
  return `visto por último hoje às ${time}`
}

/** Timestamp de "N dias atrás às HH:MM". */
export function tsFrom(daysAgo: number, time: string) {
  const [h, m] = time.split(':').map((n) => parseInt(n, 10) || 0)
  const d = new Date()
  d.setDate(d.getDate() - daysAgo)
  d.setHours(h, m, 0, 0)
  return d.getTime()
}

export function fmtDuration(sec: number) {
  const s = Math.max(0, Math.round(sec))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Resumo de uma mensagem para a lista de conversas e para a IA. */
export function previewText(m: MsgContent & { deleted?: boolean; from?: string }) {
  if (m.deleted) return m.from === 'me' ? 'Você apagou esta mensagem' : 'Esta mensagem foi apagada'
  switch (m.kind) {
    case 'image':
      return m.text?.trim() || 'Foto'
    case 'audio':
      return fmtDuration(m.duration ?? 0)
    case 'document':
      return m.fileName || 'Documento'
    case 'contact':
      return m.contactName || 'Contato'
    default:
      // A lista mostra o texto sem os marcadores de formatação, numa linha só.
      return plainWhatsApp(m.text ?? '').replace(/\s*\n+\s*/g, ' ')
  }
}

export function aiText(m: MsgContent) {
  switch (m.kind) {
    case 'image':
      return `[foto]${m.text ? ' ' + m.text : ''}`
    case 'audio':
      return `[áudio de ${fmtDuration(m.duration ?? 0)}]`
    case 'document':
      return `[documento: ${m.fileName ?? 'arquivo'}]`
    case 'contact':
      return `[contato: ${m.contactName ?? ''}]`
    default:
      return m.text ?? ''
  }
}

/** Ondas do áudio: alturas determinísticas a partir do id. */
export function waveform(seed: string, bars = 40) {
  let h = 0
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const out: number[] = []
  for (let i = 0; i < bars; i++) {
    h = (h * 1103515245 + 12345) >>> 0
    const r = (h >>> 16) / 65535
    const env = Math.sin((i / bars) * Math.PI) * 0.6 + 0.4
    out.push(Math.max(0.12, Math.min(1, r * env + 0.1)))
  }
  return out
}

export function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const fr = new FileReader()
    fr.onload = () => resolve(String(fr.result))
    fr.onerror = reject
    fr.readAsDataURL(file)
  })
}

/** Imagem de exemplo gerada localmente (funciona offline). */
export function sampleImage(variant = 0) {
  const palettes = [
    ['#ff9a5a', '#ff5e7e', '#4b2a6b', '#2b1a40'],
    ['#7dd3fc', '#38bdf8', '#14532d', '#0b3a20'],
    ['#fde68a', '#f59e0b', '#7c2d12', '#431407'],
  ]
  const [a, b, c, d] = palettes[variant % palettes.length]
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
<rect width="800" height="600" fill="url(#s)"/><circle cx="560" cy="250" r="70" fill="#fff" fill-opacity=".85"/>
<path d="M0 420 L170 260 L300 380 L430 230 L620 420 L800 300 L800 600 L0 600Z" fill="${c}"/>
<path d="M0 500 L220 380 L420 520 L600 400 L800 520 L800 600 L0 600Z" fill="${d}"/></svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

/** Cópia enxuta de uma mensagem para citar em "Responder". */
export function toQuote(m: Message): QuoteRef {
  const { id, from, kind, text, imageUrl, fileName, duration, contactName } = m
  return { id, from, kind, text, imageUrl, fileName, duration, contactName }
}
