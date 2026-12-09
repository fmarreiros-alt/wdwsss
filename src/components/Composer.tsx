import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { EMOJI_CATEGORIES } from '../emojis'
import {
  IcAttach,
  IcCamera,
  IcDoc,
  IcHeadphones,
  IcMic,
  IcNewSticker,
  IcPause,
  IcPerson,
  IcPhotos,
  IcPoll,
  IcSearch,
  IcSend,
  IcSmiley,
  IcTrash,
} from '../icons'
import type { MsgContent } from '../types'
import { fmtDuration, sampleImage } from '../utils'

type Pop = 'attach' | 'emoji' | null

interface Props {
  draft: string
  setDraft: (v: string) => void
  textareaRef: RefObject<HTMLTextAreaElement | null>
  onSend: (content: MsgContent) => void
  /** Tab: preenche a próxima fala do roteiro. */
  onTab: () => void
  locked: boolean
  /** Prévia de "Responder" presa em cima do campo. */
  replyPanel?: React.ReactNode
}

const DOCS = [
  { fileName: 'Cronograma_Projeto.pdf', fileSize: '842 kB', pages: 4 },
  { fileName: 'Contrato_Assinado.pdf', fileSize: '2,1 MB', pages: 12 },
  { fileName: 'Relatorio_Mensal.pdf', fileSize: '1,4 MB', pages: 9 },
]

export function Composer({ draft, setDraft, textareaRef, onSend, onTab, locked, replyPanel }: Props) {
  const [pop, setPop] = useState<Pop>(null)
  const [closing, setClosing] = useState<Pop>(null)
  const [recording, setRecording] = useState(false)
  const counter = useRef(0)
  const boxRef = useRef<HTMLDivElement>(null)

  const closePop = () => {
    if (!pop) return
    setClosing(pop)
    setPop(null)
    setTimeout(() => setClosing(null), 150)
  }

  const togglePop = (p: Exclude<Pop, null>) => (pop === p ? closePop() : (setClosing(null), setPop(p)))

  // Fecha menus ao clicar fora ou com Esc.
  useEffect(() => {
    if (!pop) return
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) closePop()
    }
    const onKey = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && closePop()
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  })

  // Altura automática do campo de texto.
  useLayoutEffect(() => {
    const ta = textareaRef.current
    if (!ta) return
    ta.style.height = '0px'
    ta.style.height = `${Math.min(ta.scrollHeight, 154)}px`
  }, [draft, textareaRef])

  const sendText = () => {
    const text = draft.replace(/\s+$/, '')
    if (!text.trim()) return
    onSend({ kind: 'text', text })
    setDraft('')
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (!locked) sendText()
    } else if (e.key === 'Tab') {
      e.preventDefault()
      onTab()
    }
  }

  const attach = (what: string) => {
    closePop()
    const n = counter.current++
    if (what === 'doc') onSend({ kind: 'document', ...DOCS[n % DOCS.length] })
    if (what === 'photo' || what === 'camera') onSend({ kind: 'image', imageUrl: sampleImage(n) })
    if (what === 'audio') onSend({ kind: 'audio', duration: 23 })
    if (what === 'contact') onSend({ kind: 'contact', contactName: 'Carlos Lima' })
  }

  const insertEmoji = (emo: string) => {
    const ta = textareaRef.current
    const start = ta?.selectionStart ?? draft.length
    const end = ta?.selectionEnd ?? draft.length
    const next = draft.slice(0, start) + emo + draft.slice(end)
    setDraft(next)
    requestAnimationFrame(() => {
      ta?.focus()
      ta?.setSelectionRange(start + emo.length, start + emo.length)
    })
  }

  const hasText = draft.trim().length > 0

  return (
    <footer className="footer">
      {replyPanel}
      <div className={`composer ${replyPanel ? 'with-reply' : ''}`} ref={boxRef}>
        {(pop === 'attach' || closing === 'attach') && (
          <div className={`popover attach-menu ${closing === 'attach' ? 'closing' : ''}`} role="menu">
            <button className="menu-item" onClick={() => attach('doc')}>
              <IcDoc style={{ color: '#7F66FF' }} />
              Documento
            </button>
            <button className="menu-item" onClick={() => attach('photo')}>
              <IcPhotos style={{ color: '#007BFC' }} />
              Fotos e vídeos
            </button>
            <button className="menu-item" onClick={() => attach('camera')}>
              <IcCamera style={{ color: '#FF2E74' }} />
              Câmera
            </button>
            <button className="menu-item" onClick={() => attach('audio')}>
              <IcHeadphones style={{ color: '#FA6533' }} />
              Áudio
            </button>
            <button className="menu-item" onClick={() => attach('contact')}>
              <IcPerson size={18} style={{ color: '#009DE2' }} />
              Contato
            </button>
            <button className="menu-item" onClick={() => attach('poll')}>
              <IcPoll style={{ color: '#FFB938' }} />
              Enquete
            </button>
            <button className="menu-item" onClick={() => attach('sticker')}>
              <IcNewSticker style={{ color: '#06CF9C' }} />
              Nova figurinha
            </button>
          </div>
        )}
        {(pop === 'emoji' || closing === 'emoji') && (
          <EmojiPanel closing={closing === 'emoji'} onPick={insertEmoji} />
        )}

        {recording ? (
          <Recorder
            onCancel={() => setRecording(false)}
            onSend={(secs) => {
              setRecording(false)
              onSend({ kind: 'audio', duration: Math.max(1, Math.round(secs)) })
            }}
          />
        ) : (
          <>
            <button className={`icon-btn ${pop === 'attach' ? 'open' : ''}`} title="Anexar" onClick={() => togglePop('attach')}>
              <IcAttach />
            </button>
            <button className={`icon-btn ${pop === 'emoji' ? 'open' : ''}`} title="Emojis, GIFs, figurinhas" onClick={() => togglePop('emoji')}>
              <IcSmiley />
            </button>
            <div className="input-wrap">
              <textarea
                ref={textareaRef}
                rows={1}
                value={draft}
                placeholder="Digite uma mensagem"
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={onKeyDown}
                spellCheck={false}
                autoFocus
              />
            </div>
            {hasText ? (
              <button className="icon-btn green send-btn" title="Enviar" onClick={sendText} key="send">
                <IcSend />
              </button>
            ) : (
              <button className="icon-btn send-btn" title="Gravar mensagem de voz" onClick={() => setRecording(true)} key="mic">
                <IcMic />
              </button>
            )}
          </>
        )}
      </div>
    </footer>
  )
}

function Recorder({ onCancel, onSend }: { onCancel: () => void; onSend: (secs: number) => void }) {
  const [secs, setSecs] = useState(0)
  const [paused, setPaused] = useState(false)
  const [bars, setBars] = useState<number[]>([])

  useEffect(() => {
    if (paused) return
    const t = setInterval(() => {
      setSecs((s) => s + 0.1)
      setBars((b) => [...b.slice(-90), 0.15 + Math.random() * 0.85])
    }, 100)
    return () => clearInterval(t)
  }, [paused])

  return (
    <div className="recorder">
      <button className="icon-btn" title="Descartar" onClick={onCancel}>
        <IcTrash />
      </button>
      <span className={`rec-dot ${paused ? 'paused' : ''}`} />
      <span className="rec-time">{fmtDuration(secs)}</span>
      <div className="rec-wave">
        {bars.map((h, i) => (
          <span key={i} style={{ height: `${Math.round(h * 100)}%` }} />
        ))}
      </div>
      <button className="icon-btn" title={paused ? 'Continuar' : 'Pausar'} onClick={() => setPaused((p) => !p)}>
        {paused ? <IcMic /> : <IcPause />}
      </button>
      <button className="icon-btn green" title="Enviar" onClick={() => onSend(secs)}>
        <IcSend />
      </button>
    </div>
  )
}

function EmojiPanel({ closing, onPick }: { closing: boolean; onPick: (e: string) => void }) {
  const [q, setQ] = useState('')
  const [cat, setCat] = useState(EMOJI_CATEGORIES[0].id)
  const [tab, setTab] = useState<'emoji' | 'gif' | 'sticker'>('emoji')
  const gridRef = useRef<HTMLDivElement>(null)
  const sections = useMemo(() => EMOJI_CATEGORIES.map((c) => ({ ...c, items: c.list.split(' ').filter(Boolean) })), [])

  const jump = (id: string) => {
    setCat(id)
    gridRef.current?.querySelector(`[data-cat="${id}"]`)?.scrollIntoView({ block: 'start' })
  }

  const onScroll = () => {
    const wrap = gridRef.current
    if (!wrap) return
    const top = wrap.getBoundingClientRect().top
    let current = sections[0].id
    for (const el of wrap.querySelectorAll<HTMLElement>('[data-cat]')) {
      if (el.getBoundingClientRect().top - top < 40) current = el.dataset.cat!
    }
    setCat(current)
  }

  return (
    <div className={`popover emoji-panel ${closing ? 'closing' : ''}`}>
      <label className="emoji-search">
        <IcSearch size={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pesquisar emoji" />
      </label>
      <div className="emoji-cats">
        {sections.map((c) => (
          <button key={c.id} className={`emoji-cat ${cat === c.id ? 'on' : ''}`} title={c.title} onClick={() => jump(c.id)}>
            {c.icon}
          </button>
        ))}
      </div>
      <div className="emoji-grid-wrap" ref={gridRef} onScroll={onScroll}>
        {sections.map((c) => (
          <div key={c.id} data-cat={c.id}>
            <div className="emoji-section-title">{c.title}</div>
            <div className="emoji-grid">
              {c.items.map((e, i) => (
                <button key={i} className="emoji-cell" onClick={() => onPick(e)}>
                  {e}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="emoji-tabs">
        <button className={`emoji-tab ${tab === 'emoji' ? 'on' : ''}`} onClick={() => setTab('emoji')} title="Emojis">
          <IcSmiley size={20} />
        </button>
        <button className={`emoji-tab ${tab === 'gif' ? 'on' : ''}`} onClick={() => setTab('gif')} title="GIFs">
          GIF
        </button>
        <button className={`emoji-tab ${tab === 'sticker' ? 'on' : ''}`} onClick={() => setTab('sticker')} title="Figurinhas">
          <IcNewSticker size={20} />
        </button>
      </div>
    </div>
  )
}
