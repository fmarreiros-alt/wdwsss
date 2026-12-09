import type { ReactNode } from 'react'

// Formatação de texto do WhatsApp (regras oficiais):
//   *negrito*  _itálico_  ~tachado~  ```monoespaçado```  `código`
//   "- " ou "* " no começo da linha: lista com marcadores
//   "1. " no começo da linha: lista numerada
//   "> " no começo da linha: citação
// Quebras de linha e parágrafos (linhas em branco) são mantidos.

/**
 * Converte Markdown comum (de IA ou colado de outro lugar) para a sintaxe do
 * WhatsApp: **negrito** → *negrito*, __itálico__ → _itálico_, ~~x~~ → ~x~,
 * títulos "# x" → *x*, [texto](url) → texto (url), "• x" → "- x".
 */
export function toWhatsApp(text: string): string {
  const fences: string[] = []
  let s = text.replace(/\r\n?/g, '\n')
  // Protege blocos ``` para não mexer no conteúdo deles.
  s = s.replace(/```[\s\S]*?```/g, (m) => `\u0000${fences.push(m) - 1}\u0000`)
  s = s
    .replace(/\*\*\*(\S(?:[^*\n]*\S)?)\*\*\*/g, '*_$1_*')
    .replace(/\*\*(\S(?:[^*\n]*\S)?)\*\*/g, '*$1*')
    .replace(/__(\S(?:[^_\n]*\S)?)__/g, '_$1_')
    .replace(/~~(\S(?:[^~\n]*\S)?)~~/g, '~$1~')
    .replace(/^#{1,6}\s+(.+?)\s*#*\s*$/gm, (_, h: string) => (/^\*.*\*$/.test(h) ? h : `*${h}*`))
    .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, t: string, u: string) => (t === u ? u : `${t} (${u})`))
    .replace(/^(\s*)[•●▪◦]\s+/gm, '$1- ')
    .replace(/^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/gm, '')
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
  s = s.replace(/\u0000(\d+)\u0000/g, (_, i: string) => fences[+i])
  return s.trim()
}

// ---------- Inline ----------
const INLINE = /(```[^\n]+?```|`[^`\n]+`|\*[^*\n]+\*|_[^_\n]+_|~[^~\n]+~|https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"]|www\.[^\s<]+[^\s<.,;:!?)\]'"])/g
const WORD = /[\p{L}\p{N}]/u

/** Tokens válidos pelas regras do WhatsApp (se um candidato falha, tenta de novo um caractere à frente). */
function tokens(text: string): { at: number; tok: string }[] {
  const out: { at: number; tok: string }[] = []
  const re = new RegExp(INLINE.source, 'g')
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) {
    const tok = m[0]
    const at = m.index
    if (/^[*_~`]/.test(tok)) {
      // Como no WhatsApp: o marcador precisa estar na borda de uma palavra,
      // e o conteúdo não pode começar nem terminar com espaço.
      const before = text[at - 1]
      const after = text[at + tok.length]
      const fence = tok.startsWith('```') ? 3 : 1
      const inner = tok.slice(fence, -fence)
      if ((before && WORD.test(before)) || (after && WORD.test(after)) || !inner || /^\s|\s$/.test(inner)) {
        re.lastIndex = at + 1
        continue
      }
    }
    out.push({ at, tok })
  }
  return out
}

/** Texto sem marcadores (mesmas regras da renderização). */
function plain(text: string): string {
  let out = ''
  let last = 0
  for (const { at, tok } of tokens(text)) {
    out += text.slice(last, at)
    if (tok.startsWith('```')) out += tok.slice(3, -3)
    else if (/^[*_~`]/.test(tok)) out += tok.startsWith('`') ? tok.slice(1, -1) : plain(tok.slice(1, -1))
    else out += tok
    last = at + tok.length
  }
  return out + text.slice(last)
}

function inline(text: string, key = 'i'): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  let n = 0
  for (const { at, tok } of tokens(text)) {
    if (at > last) out.push(text.slice(last, at))
    const k = `${key}${n++}`
    if (tok.startsWith('```')) out.push(<code key={k} className="wa-mono">{tok.slice(3, -3)}</code>)
    else if (tok.startsWith('`')) out.push(<code key={k} className="wa-code">{tok.slice(1, -1)}</code>)
    else if (tok.startsWith('*')) out.push(<strong key={k}>{inline(tok.slice(1, -1), k)}</strong>)
    else if (tok.startsWith('_')) out.push(<em key={k}>{inline(tok.slice(1, -1), k)}</em>)
    else if (tok.startsWith('~')) out.push(<s key={k}>{inline(tok.slice(1, -1), k)}</s>)
    else
      out.push(
        <a key={k} href={tok.startsWith('http') ? tok : `https://${tok}`} target="_blank" rel="noreferrer">
          {tok}
        </a>,
      )
    last = at + tok.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

// ---------- Blocos ----------
const BULLET = /^\s*[-*]\s+(.*)$/
const NUMBER = /^\s*(\d{1,3})[.)]\s+(.*)$/
const QUOTE = /^>\s?(.*)$/

type Block =
  | { t: 'text'; lines: string[] }
  | { t: 'ul'; items: string[] }
  | { t: 'ol'; start: number; items: string[] }
  | { t: 'quote'; lines: string[] }
  | { t: 'pre'; text: string }

function blocks(text: string): Block[] {
  const lines = text.split('\n')
  const out: Block[] = []
  const push = (b: Block) => {
    const prev = out[out.length - 1]
    if (prev && prev.t === b.t && b.t !== 'pre' && b.t !== 'ol') {
      if (b.t === 'text' && prev.t === 'text') prev.lines.push(...b.lines)
      else if (b.t === 'ul' && prev.t === 'ul') prev.items.push(...b.items)
      else if (b.t === 'quote' && prev.t === 'quote') prev.lines.push(...b.lines)
      return
    }
    if (b.t === 'ol' && prev?.t === 'ol') {
      prev.items.push(...b.items)
      return
    }
    out.push(b)
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    // Bloco ``` em várias linhas.
    if (line.trimStart().startsWith('```') && !/```.*```/.test(line)) {
      const buf = [line.trimStart().slice(3)]
      let j = i + 1
      while (j < lines.length && !lines[j].includes('```')) buf.push(lines[j++])
      if (j < lines.length) {
        buf.push(lines[j].slice(0, lines[j].indexOf('```')))
        out.push({ t: 'pre', text: buf.join('\n').replace(/^\n|\n$/g, '') })
        i = j
        continue
      }
    }
    let m: RegExpMatchArray | null
    if ((m = line.match(BULLET))) push({ t: 'ul', items: [m[1]] })
    else if ((m = line.match(NUMBER))) push({ t: 'ol', start: +m[1], items: [m[2]] })
    else if ((m = line.match(QUOTE))) push({ t: 'quote', lines: [m[1]] })
    else push({ t: 'text', lines: [line] })
  }
  return out
}

/** Texto de uma mensagem com a formatação do WhatsApp aplicada. */
export function formatWhatsApp(raw: string): ReactNode[] {
  const text = toWhatsApp(raw)
  const bs = blocks(text)
  // Sem listas, citações ou blocos: só texto com formatação inline (caso mais comum).
  if (bs.length === 1 && bs[0].t === 'text') return inline(text)
  // Linha em branco entre um bloco e outro vira espaço (classe "gap") no bloco seguinte.
  const blank = (l: string) => !l.trim()
  const gap = bs.map((b, i) => {
    if (i === 0) return false
    const prev = bs[i - 1]
    const prevEnds = prev.t === 'text' && prev.lines.length > 0 && blank(prev.lines[prev.lines.length - 1])
    const startsBlank = b.t === 'text' && blank(b.lines[0])
    return prevEnds || startsBlank
  })
  return bs.map((b, i) => {
    const k = `b${i}`
    const cls = gap[i] ? ' gap' : ''
    switch (b.t) {
      case 'text': {
        const lines = [...b.lines]
        if (i > 0) while (lines.length && blank(lines[0])) lines.shift()
        if (i < bs.length - 1) while (lines.length && blank(lines[lines.length - 1])) lines.pop()
        if (!lines.length) {
          if (i + 1 < gap.length) gap[i + 1] = true
          return null
        }
        return (
          <span key={k} className={`wa-p${cls}`}>
            {inline(lines.join('\n'), k)}
          </span>
        )
      }
      case 'ul':
        return (
          <ul key={k} className={`wa-ul${gap[i] ? " gap" : ""}`}>
            {b.items.map((it, j) => (
              <li key={j}>{inline(it, `${k}-${j}`)}</li>
            ))}
          </ul>
        )
      case 'ol':
        return (
          <ol key={k} className={`wa-ol${gap[i] ? " gap" : ""}`} start={b.start}>
            {b.items.map((it, j) => (
              <li key={j}>{inline(it, `${k}-${j}`)}</li>
            ))}
          </ol>
        )
      case 'quote':
        return (
          <span key={k} className={`wa-quote${gap[i] ? " gap" : ""}`}>
            {inline(b.lines.join('\n'), k)}
          </span>
        )
      case 'pre':
        return (
          <code key={k} className={`wa-mono wa-pre${gap[i] ? " gap" : ""}`}>
            {b.text}
          </code>
        )
    }
  })
}

/** Texto puro, sem marcadores (prévias da lista de conversas, citações). */
export function plainWhatsApp(raw: string): string {
  return plain(toWhatsApp(raw).replace(/```([\s\S]*?)```/g, '$1').replace(/^>\s?/gm, ''))
}
