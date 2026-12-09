import { useEffect, useMemo, useRef, useState } from 'react'
import { IcBlock, IcCheck, IcChevronDown, IcClock, IcDoc, IcDownload, IcMicFilled, IcPerson, IcPause, IcPlay, IcRead, IcSmiley, IcStarFilled, PdfIcon, Tail } from '../icons'
import type { Message, QuoteRef, Status } from '../types'
import { fmtDuration, hhmm, previewText, waveform } from '../utils'
import { Avatar } from './Avatar'
import { formatWhatsApp } from '../format/whatsapp'

const EMOJI_ONLY = /^(?:\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic}|\p{Emoji_Modifier})*\s*){1,3}$/u

// ---------- Hora + tiques ----------
function Ticks({ status }: { status: Status }) {
  if (status === 'pending')
    return (
      <span className="tick">
        <IcClock size={15} />
      </span>
    )
  if (status === 'sent')
    return (
      <span className="tick" key="sent">
        <IcCheck size={16} />
      </span>
    )
  return (
    <span className={`tick ${status === 'read' ? 'read' : ''}`} key="dbl">
      <IcRead size={16} />
    </span>
  )
}

export function Meta({ m, overlay }: { m: Message; overlay?: boolean }) {
  return (
    <span className={`meta ${overlay ? 'overlay' : ''}`}>
      {m.starred && !m.deleted && <IcStarFilled size={13} className="meta-star" />}
      <span>{hhmm(m.at)}</span>
      {m.from === 'me' && !m.deleted && <Ticks status={m.status} />}
    </span>
  )
}

/** Espaço invisível no fim do texto para a hora não sobrepor a última linha. */
function Spacer({ m }: { m: Message }) {
  const w = (m.from === 'me' && !m.deleted ? 58 : 38) + (m.starred && !m.deleted ? 16 : 0)
  return <span className="meta-spacer" style={{ width: w }} />
}

// ---------- Citação ("Responder") ----------
/** Câmera pequena da prévia de foto citada (recriado). */
function IcCameraSmall() {
  return (
    <svg viewBox="0 0 24 24" width={16} height={16} fill="currentColor" aria-hidden="true">
      <path d="M12 17.5a4.3 4.3 0 0 0 3.2-1.3 4.3 4.3 0 0 0 1.3-3.2 4.3 4.3 0 0 0-1.3-3.2A4.3 4.3 0 0 0 12 8.5a4.3 4.3 0 0 0-3.2 1.3A4.3 4.3 0 0 0 7.5 13c0 1.25.43 2.31 1.3 3.2a4.3 4.3 0 0 0 3.2 1.3ZM4 21c-.55 0-1.02-.2-1.41-.59A1.93 1.93 0 0 1 2 19V7c0-.55.2-1.02.59-1.41C2.98 5.2 3.45 5 4 5h3.15L8.4 3.65c.18-.2.4-.36.66-.47.25-.12.52-.18.8-.18h4.29c.28 0 .55.06.8.18.26.11.48.27.66.47L16.85 5H20c.55 0 1.02.2 1.41.59.4.39.59.86.59 1.41v12c0 .55-.2 1.02-.59 1.41-.39.4-.86.59-1.41.59H4Z" />
    </svg>
  )
}
function QuoteKindIcon({ kind }: { kind: QuoteRef['kind'] }) {
  if (kind === 'image') return <IcCameraSmall />
  if (kind === 'audio') return <IcMicFilled size={16} />
  if (kind === 'document') return <IcDoc size={16} />
  if (kind === 'contact') return <IcPerson size={16} />
  return null
}

/** Bloco citado: barra colorida, nome e trecho (e miniatura, se for foto). */
export function QuoteBlock({ q, name, onClick, className = '' }: { q: QuoteRef; name: string; onClick?: () => void; className?: string }) {
  const text = previewText(q)
  return (
    <div
      className={`quote ${q.from === 'me' ? 'q-me' : 'q-them'} ${className}`}
      onClick={(e) => {
        if (!onClick) return
        e.stopPropagation()
        onClick()
      }}
      role={onClick ? 'button' : undefined}
    >
      <div className="quote-main">
        <span className="quote-name">{name}</span>
        <span className="quote-text">
          <QuoteKindIcon kind={q.kind} />
          {text}
        </span>
      </div>
      {q.kind === 'image' && q.imageUrl && <img className="quote-thumb" src={q.imageUrl} alt="" draggable={false} />}
    </div>
  )
}

// ---------- Tipos de mensagem ----------
function DeletedBody({ m }: { m: Message }) {
  return (
    <div className="bubble-body">
      <span className="bubble-text deleted-text">
        <IcBlock size={16} />
        {m.from === 'me' ? 'Você apagou esta mensagem' : 'Esta mensagem foi apagada'}
        <Spacer m={m} />
      </span>
      <Meta m={m} />
    </div>
  )
}

function TextBody({ m }: { m: Message }) {
  const text = m.text ?? ''
  const jumbo = EMOJI_ONLY.test(text.trim())
  return (
    <div className="bubble-body">
      <span className={`bubble-text ${jumbo ? 'jumbo' : ''}`}>
        {formatWhatsApp(text)}
        <Spacer m={m} />
      </span>
      <Meta m={m} />
    </div>
  )
}

function ImageBody({ m, onOpen }: { m: Message; onOpen: (src: string) => void }) {
  const hasCaption = !!m.text?.trim()
  return (
    <>
      <div className="media-wrap" onClick={() => m.imageUrl && onOpen(m.imageUrl)}>
        <img className="media-img" src={m.imageUrl} alt="" draggable={false} />
        {!hasCaption && <Meta m={m} overlay />}
      </div>
      {hasCaption && (
        <div className="media-caption">
          <span className="bubble-text">
            {formatWhatsApp(m.text ?? '')}
            <Spacer m={m} />
          </span>
          <Meta m={m} />
        </div>
      )}
    </>
  )
}

function DocBody({ m }: { m: Message }) {
  const ext = (m.fileName?.split('.').pop() || 'pdf').toUpperCase()
  const info = [m.pages ? `${m.pages} página${m.pages > 1 ? 's' : ''}` : null, ext, m.fileSize].filter(Boolean).join(' • ')
  return (
    <>
      <div className="doc-card">
        <PdfIcon />
        <span className="doc-name">{m.fileName}</span>
        <span className="doc-dl">
          <IcDownload size={22} />
        </span>
      </div>
      <div className="doc-foot">
        <span>{info}</span>
        <Meta m={m} />
      </div>
    </>
  )
}

function AudioBody({ m, avatarName, avatarSrc }: { m: Message; avatarName: string; avatarSrc: string }) {
  const bars = useMemo(() => waveform(m.id, 40), [m.id])
  const total = Math.max(1, m.duration ?? 1)
  const [pos, setPos] = useState(0) // 0..1
  const [playing, setPlaying] = useState(false)
  const [played, setPlayed] = useState(false)
  const raf = useRef(0)
  const posRef = useRef(0)

  useEffect(() => {
    if (!playing) return
    let lastT = performance.now()
    const tick = (t: number) => {
      posRef.current += (t - lastT) / 1000 / total
      lastT = t
      if (posRef.current >= 1) {
        posRef.current = 0
        setPos(0)
        setPlaying(false)
        return
      }
      setPos(posRef.current)
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf.current)
  }, [playing, total])

  const toggle = () => {
    setPlaying((p) => !p)
    setPlayed(true)
  }

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    posRef.current = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))
    setPos(posRef.current)
  }

  const shown = playing || pos > 0 ? total * pos : total
  return (
    <>
      <div className="audio-main">
        <div className="audio-avatar">
          <Avatar name={avatarName} src={avatarSrc} size={55} />
          <span className={`audio-mic ${played ? 'played' : ''}`}>
            <IcMicFilled size={20} />
          </span>
        </div>
        <div className="audio-controls">
          <button className="audio-play" onClick={toggle} aria-label={playing ? 'Pausar' : 'Reproduzir'}>
            {playing ? <IcPause /> : <IcPlay />}
          </button>
          <div className="audio-track" onClick={seek}>
            {bars.map((h, i) => (
              <span key={i} className={`audio-bar ${i / bars.length < pos ? 'on' : ''}`} style={{ height: `${Math.round(h * 100)}%` }} />
            ))}
            <span className="audio-thumb" style={{ left: `${pos * 100}%` }} />
          </div>
        </div>
      </div>
      <div className="audio-foot">
        <span>{fmtDuration(shown)}</span>
        <Meta m={m} />
      </div>
    </>
  )
}

function ContactBody({ m }: { m: Message }) {
  return (
    <>
      <div className="contact-top">
        <Avatar name={m.contactName ?? ''} size={49} />
        <span className="contact-name">{m.contactName}</span>
        <Meta m={m} />
      </div>
      <button className="contact-btn">Conversar</button>
    </>
  )
}

interface BubbleProps {
  m: Message
  first: boolean
  end: boolean
  fresh: boolean
  meName: string
  meAvatar: string
  themName: string
  themAvatar: string
  onOpenImage: (src: string) => void
  onMenu?: (m: Message, anchor: DOMRect, mode: 'menu' | 'react') => void
  menuOpen?: boolean
  /** Destaque rápido ao chegar pela lista de favoritas. */
  flash?: boolean
  /** Clique na citação: vai até a mensagem original. */
  onQuoteClick?: (id: string) => void
}

export function MessageBubble({ m, first, end, fresh, meName, meAvatar, themName, themAvatar, onOpenImage, onMenu, menuOpen, flash, onQuoteClick }: BubbleProps) {
  const dir = m.from === 'me' ? 'out' : 'in'
  const kind = m.deleted ? 'deleted' : m.kind
  const kindClass = kind === 'image' ? 'media' : kind === 'document' ? 'doc' : kind === 'audio' ? 'audio' : kind === 'contact' ? 'contact' : ''
  const open = (mode: 'menu' | 'react') => (e: React.MouseEvent<HTMLElement>) => {
    e.stopPropagation()
    onMenu?.(m, e.currentTarget.getBoundingClientRect(), mode)
  }
  return (
    <div
      className={`msg-row ${dir} ${first ? 'first' : ''} ${end ? 'end' : ''} ${fresh ? 'fresh' : ''} ${menuOpen ? 'menu-open' : ''} ${m.reaction ? 'reacted' : ''} ${flash ? 'flash' : ''}`}
      data-mid={m.id}
    >
      <div className="bubble-wrap">
        <div className={`bubble ${kindClass}`}>
          {first && <Tail side={dir} />}
          {m.replyTo && !m.deleted && (
            <QuoteBlock
              q={m.replyTo}
              name={m.replyTo.from === 'me' ? 'Você' : themName}
              onClick={onQuoteClick ? () => onQuoteClick(m.replyTo!.id) : undefined}
              className="in-bubble"
            />
          )}
          {kind === 'deleted' && <DeletedBody m={m} />}
          {kind === 'text' && <TextBody m={m} />}
          {kind === 'image' && <ImageBody m={m} onOpen={onOpenImage} />}
          {kind === 'document' && <DocBody m={m} />}
          {kind === 'audio' && (
            <AudioBody m={m} avatarName={m.from === 'me' ? meName : themName} avatarSrc={m.from === 'me' ? meAvatar : themAvatar} />
          )}
          {kind === 'contact' && <ContactBody m={m} />}
          {/* Mensagem apagada não tem mais interação: sem menu e sem reações. */}
          {!m.deleted && (
            <button className="bubble-menu" aria-label="Menu da mensagem" onClick={open('menu')}>
              <IcChevronDown size={20} />
            </button>
          )}
          {m.reaction && !m.deleted && (
            <button className="reaction-pill" key={m.reaction} onClick={open('react')} aria-label={`Reação ${m.reaction}`}>
              {m.reaction}
            </button>
          )}
        </div>
        {!m.deleted && (
          <button className="react-btn" aria-label="Reagir" onClick={open('react')}>
            <IcSmiley size={16} />
          </button>
        )}
      </div>
    </div>
  )
}

export function TypingBubble({ first }: { first: boolean }) {
  return (
    <div className={`msg-row in end fresh ${first ? 'first' : ''}`}>
      <div className="bubble-wrap">
        <div className="bubble">
          {first && <Tail side="in" />}
          <div className="typing-bubble">
            <span />
            <span />
            <span />
          </div>
        </div>
      </div>
    </div>
  )
}
