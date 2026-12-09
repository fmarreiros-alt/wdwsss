import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { IcArrowDown, IcChevronDown, IcClose, IcLock, IcMore, IcSearch, IcVerified, IcVideo } from '../icons'
import type { Message, MsgContent, ScriptStep } from '../types'
import { dayLabel, sameDay, sleep, toQuote } from '../utils'
import { Avatar } from './Avatar'
import { Composer } from './Composer'
import { MessageBubble, QuoteBlock, TypingBubble } from './MessageBubble'
import { DeleteDialog, MessageMenu, type MenuTarget } from './MessageMenu'
import { ContactInfo, type ContactInfoProps } from './ContactInfo'

interface Props {
  name: string
  avatar: string
  group?: boolean
  subtitle: string
  messages: Message[]
  showTyping: boolean
  meName: string
  meAvatar: string
  encryptionNotice: boolean
  onSend: (content: MsgContent) => Promise<void> | void
  /** Só na conversa simulada: */
  peekMine?: () => ScriptStep | null
  idle?: () => Promise<void>
  autoTypeCps: number
  /** Altera uma mensagem (reação, apagar para todos); `null` remove (apagar para mim). */
  onEdit?: (id: string, patch: Partial<Message> | null) => void
  /** "Dados do contato" (ausente em grupos). */
  info?: ContactInfoProps
  /** Incrementar para iniciar a reprodução automática. */
  autoplaySignal?: number
  /** Conta comercial verificada pela Meta: selo azul no lugar do "online". */
  verified?: { business: string }
  /** Rola até uma mensagem e destaca (vindo de "Mensagens favoritas"). `n` muda a cada pedido. */
  focusMsg?: { id: string; n: number } | null
}

function stepContent(s: ScriptStep): MsgContent {
  const { kind, text, imageUrl, duration, fileName, fileSize, pages, contactName } = s
  return { kind, text, imageUrl, duration, fileName, fileSize, pages, contactName }
}

export function ChatView(p: Props) {
  const [draft, setDraft] = useState('')
  const [viewer, setViewer] = useState<string | null>(null)
  const [menu, setMenu] = useState<MenuTarget | null>(null)
  const [toDelete, setToDelete] = useState<Message | null>(null)
  const [replyTo, setReplyTo] = useState<Message | null>(null)
  const replyRef = useRef(replyTo)
  replyRef.current = replyTo
  /** Anexa a citação ("Responder") ao que vai ser enviado. */
  const withReply = (content: MsgContent): MsgContent => {
    const r = replyRef.current
    if (!r) return content
    setReplyTo(null)
    return { ...content, replyTo: toQuote(r) }
  }
  const startReply = (m: Message) => {
    setReplyTo(m)
    requestAnimationFrame(() => textareaRef.current?.focus())
  }
  useEffect(() => {
    if (!replyTo) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('.msg-menu, .wa-dialog') && setReplyTo(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [replyTo])
  const [infoState, setInfoState] = useState<'closed' | 'open' | 'closing'>('closed')
  const blocked = !!p.info?.blocked
  const blockedRef = useRef(blocked)
  blockedRef.current = blocked

  const toggleInfo = () => {
    if (!p.info) return
    if (infoState === 'open') {
      setInfoState('closing')
      setTimeout(() => setInfoState('closed'), 180)
    } else if (infoState === 'closed') setInfoState('open')
  }
  const [atBottom, setAtBottom] = useState(true)
  const [missed, setMissed] = useState(0)
  const scrollRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const initialIds = useRef<Set<string> | null>(null)
  const typingOut = useRef(false)
  const autoplay = useRef(false)
  const draftRef = useRef(draft)
  draftRef.current = draft

  if (initialIds.current === null) initialIds.current = new Set(p.messages.map((m) => m.id))

  // ---------- Rolagem ----------
  // "Grudado no fim": só solta quando a pessoa rola para cima; conteúdo que cresce
  // (imagens carregando, digitando...) mantém a conversa no fim.
  const stick = useRef(true)
  const [flashId, setFlashId] = useState<string | null>(null)
  const jumpTo = (id: string) => {
    const row = scrollRef.current?.querySelector<HTMLElement>(`[data-mid="${CSS.escape(id)}"]`)
    if (!row) return
    stick.current = false
    row.scrollIntoView({ block: 'center', behavior: 'smooth' })
    setFlashId(null)
    requestAnimationFrame(() => setFlashId(id))
    setTimeout(() => setFlashId((f) => (f === id ? null : f)), 1800)
  }
  const focusN = p.focusMsg?.n
  useEffect(() => {
    if (!p.focusMsg) return
    // Depois da rolagem inicial para o fim.
    const t = setTimeout(() => jumpTo(p.focusMsg!.id), 80)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusN])
  const lastTop = useRef(0)
  const innerRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = useCallback((smooth: boolean) => {
    const el = scrollRef.current
    if (!el) return
    stick.current = true
    setAtBottom(true)
    setMissed(0)
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' })
  }, [])

  useLayoutEffect(() => scrollToBottom(false), [scrollToBottom])

  useEffect(() => {
    const el = scrollRef.current
    const inner = innerRef.current
    if (!el || !inner) return
    const ro = new ResizeObserver(() => {
      if (stick.current) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
    })
    ro.observe(inner)
    return () => ro.disconnect()
  }, [])

  const lastId = p.messages[p.messages.length - 1]?.id
  const lastFromMe = p.messages[p.messages.length - 1]?.from === 'me'
  useEffect(() => {
    if (stick.current || lastFromMe) scrollToBottom(true)
    else setMissed((n) => n + 1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastId])

  const onScroll = () => {
    const el = scrollRef.current
    if (!el) return
    const top = el.scrollTop
    const nearBottom = el.scrollHeight - top - el.clientHeight < 80
    if (nearBottom) {
      stick.current = true
      setMissed(0)
    } else if (top < lastTop.current - 2) {
      stick.current = false
    }
    lastTop.current = top
    setAtBottom(stick.current)
  }

  // ---------- Roteiro: digitação automática ----------
  const typeOut = useCallback(
    async (text: string) => {
      typingOut.current = true
      textareaRef.current?.focus()
      const cps = Math.max(4, p.autoTypeCps)
      for (let i = 1; i <= text.length; i++) {
        if (!typingOut.current) return false
        setDraft(text.slice(0, i))
        const ch = text[i - 1]
        const pause = ch === ' ' ? 1.3 : /[.,!?]/.test(ch) ? 3 : 1
        await sleep((1000 / cps) * pause * (0.6 + Math.random() * 0.8))
      }
      typingOut.current = false
      return true
    },
    [p.autoTypeCps],
  )

  const fillNext = useCallback(async () => {
    const step = p.peekMine?.()
    if (!step || typingOut.current || blockedRef.current) return
    if (step.kind === 'text') {
      if (draftRef.current.trim()) return
      await typeOut(step.text ?? '')
    } else {
      await p.onSend(withReply(stepContent(step)))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.peekMine, p.onSend, typeOut])

  const runAutoplay = useCallback(async () => {
    if (!p.peekMine || !p.idle) return
    autoplay.current = true
    await p.idle()
    while (autoplay.current) {
      if (blockedRef.current) break
      const step = p.peekMine()
      if (!step) break
      await sleep(900)
      if (!autoplay.current) break
      if (step.kind === 'text') {
        const ok = await typeOut(step.text ?? '')
        if (!ok || !autoplay.current) break
        await sleep(450)
        const text = draftRef.current
        setDraft('')
        await p.onSend({ kind: 'text', text })
      } else {
        await p.onSend(stepContent(step))
      }
    }
    autoplay.current = false
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.peekMine, p.idle, p.onSend, typeOut])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault()
        if (autoplay.current) {
          autoplay.current = false
          typingOut.current = false
        } else void runAutoplay()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [runAutoplay])

  // Para tudo só quando a conversa sai da tela.
  useEffect(
    () => () => {
      autoplay.current = false
      typingOut.current = false
    },
    [],
  )

  const handledSignal = useRef(p.autoplaySignal)
  useEffect(() => {
    if (p.autoplaySignal === handledSignal.current) return
    handledSignal.current = p.autoplaySignal
    if (!autoplay.current) void runAutoplay()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.autoplaySignal])

  const send = (content: MsgContent) => {
    if (blockedRef.current) return
    typingOut.current = false
    void p.onSend(withReply(content))
    requestAnimationFrame(() => textareaRef.current?.focus())
  }

  // ---------- Render ----------
  const rows: React.ReactNode[] = []
  const msgs = p.messages
  msgs.forEach((m, i) => {
    const prev = msgs[i - 1]
    const next = msgs[i + 1]
    const newDay = !prev || !sameDay(prev.at, m.at)
    if (newDay) {
      rows.push(
        <div className="day-row" key={`d-${m.id}`}>
          <span className="day-pill">{dayLabel(m.at)}</span>
        </div>,
      )
      if (!prev && p.encryptionNotice) {
        rows.push(
          <div className="e2e-row" key="e2e">
            <div className="e2e">
              <IcLock size={11} />
              As mensagens e ligações são protegidas com a criptografia de ponta a ponta. Somente as pessoas nesta conversa podem
              ler, ouvir ou compartilhar esse conteúdo. Clique para saber mais
            </div>
          </div>,
        )
      }
    }
    const first = newDay || prev.from !== m.from
    const end = !next || next.from !== m.from || !sameDay(next.at, m.at)
    rows.push(
      <MessageBubble
        key={m.id}
        m={m}
        first={first}
        end={end}
        fresh={!initialIds.current!.has(m.id)}
        meName={p.meName}
        meAvatar={p.meAvatar}
        themName={p.name}
        themAvatar={p.avatar}
        onOpenImage={setViewer}
        onMenu={p.onEdit ? (msg, anchor, mode) => setMenu({ m: msg, anchor, mode }) : undefined}
        menuOpen={menu?.m.id === m.id}
        flash={flashId === m.id}
        onQuoteClick={jumpTo}
      />,
    )
  })
  if (msgs.length === 0 && p.encryptionNotice) {
    rows.push(
      <div className="e2e-row" key="e2e">
        <div className="e2e">
          <IcLock size={11} />
          As mensagens e ligações são protegidas com a criptografia de ponta a ponta.
        </div>
      </div>,
    )
  }

  return (
    <>
      <div className="chat-col">
      <header className="chat-header">
        <button className="who-btn" onClick={toggleInfo} disabled={!p.info} title={p.info ? 'Dados do contato' : undefined}>
          <Avatar name={p.name} src={p.avatar} size={40} group={p.group} />
          <span className="who">
            <span className="name">{p.name}</span>
            {p.verified && !blocked && !/digitando|gravando/.test(p.subtitle) ? (
              <span className="sub sub-business" key="business">
                <span className="biz-name">{p.verified.business}</span>
                <IcVerified className="verified" aria-label="Verificado" />
                <span className="dot">·</span>
                <span>Conta comercial</span>
              </span>
            ) : (
              <span className="sub" key={blocked ? 'blocked' : p.subtitle}>
                {blocked ? 'clique para mostrar os dados do contato' : p.subtitle}
              </span>
            )}
          </span>
        </button>
        <div className="actions">
          <button className="call-pill" title="Ligar">
            <IcVideo size={22} />
            <IcChevronDown size={18} />
          </button>
          <button className="icon-btn" title="Pesquisar">
            <IcSearch size={24} />
          </button>
          <button className="icon-btn" title="Mais opções">
            <IcMore />
          </button>
        </div>
      </header>
      <div className="conversation">
        <div className="wallpaper" />
        <div className="messages" ref={scrollRef} onScroll={onScroll}>
          <div className="messages-inner" ref={innerRef}>
            {rows}
            {p.showTyping && <TypingBubble first={msgs[msgs.length - 1]?.from !== 'them'} />}
          </div>
        </div>
        {!atBottom && (
          <button className="to-bottom" onClick={() => scrollToBottom(true)} aria-label="Ir para o fim">
            <IcArrowDown size={22} />
            {missed > 0 && <span className="unread-badge">{missed}</span>}
          </button>
        )}
      </div>
      {blocked ? (
        <footer className="footer blocked-footer">
          <button onClick={() => p.info?.onSetBlocked(false)}>Você bloqueou este contato. Toque para desbloquear.</button>
        </footer>
      ) : (
        <Composer
          draft={draft}
          setDraft={setDraft}
          textareaRef={textareaRef}
          onSend={send}
          onTab={() => void fillNext()}
          locked={false}
          replyPanel={
            replyTo && (
              <div className="reply-panel" key={replyTo.id}>
                <div className="reply-inner">
                  <QuoteBlock q={toQuote(replyTo)} name={replyTo.from === 'me' ? 'Você' : p.name} onClick={() => jumpTo(replyTo.id)} />
                  <button className="icon-btn" aria-label="Cancelar resposta" onClick={() => setReplyTo(null)}>
                    <IcClose />
                  </button>
                </div>
              </div>
            )
          }
        />
      )}
      </div>
      {p.info && infoState !== 'closed' && (
        <ContactInfo
          {...p.info}
          closing={infoState === 'closing'}
          onClose={toggleInfo}
          onOpenImage={setViewer}
          onJump={jumpTo}
          meName={p.meName}
          meAvatar={p.meAvatar}
          onDeleteChat={() => {
            setInfoState('closed')
            p.info!.onDeleteChat()
          }}
        />
      )}
      {menu && p.onEdit && (
        <MessageMenu
          key={`${menu.m.id}-${menu.mode}-${menu.anchor.top}`}
          target={menu}
          onClose={() => setMenu(null)}
          onReact={(emoji) => p.onEdit!(menu.m.id, { reaction: emoji || undefined })}
          onCopy={() => void navigator.clipboard?.writeText(menu.m.text ?? '').catch(() => {})}
          onDelete={() => setToDelete(menu.m)}
          onStar={() => p.onEdit!(menu.m.id, { starred: !menu.m.starred || undefined })}
          onReply={() => startReply(menu.m)}
        />
      )}
      {toDelete && p.onEdit && (
        <DeleteDialog
          m={toDelete}
          onCancel={() => setToDelete(null)}
          onDelete={(all) => {
            p.onEdit!(toDelete.id, all ? { deleted: true, reaction: undefined, starred: undefined } : null)
            setToDelete(null)
          }}
        />
      )}
      {viewer && (
        <div className="viewer" onClick={() => setViewer(null)}>
          <img src={viewer} alt="" />
          <button className="icon-btn" aria-label="Fechar">
            <IcClose />
          </button>
        </div>
      )}
    </>
  )
}
