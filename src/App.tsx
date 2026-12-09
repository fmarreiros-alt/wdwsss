import { LoadingScreen } from './components/LoadingScreen'
import { setFavicon } from './favicon'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChatView } from './components/ChatView'
import { ConfigPanel } from './components/ConfigPanel'
import { NavRail } from './components/NavRail'
import { Sidebar, type ListEntry } from './components/Sidebar'
import { useSimulation } from './engine/useSimulation'
import { IcClose, IcDescription, IcMail, IcPersonAdd, MetaAiLogo } from './icons'
import { ProfilePanel, SettingsPanel, StarredPanel } from './components/SidePanels'
import type { StarredItem } from './components/StarredList'
import { loadScenario, saveScenario } from './scenario'
import { playSound } from './sounds'
import type { Message, MsgContent, OtherChat, Scenario } from './types'
import { lastSeenLabel, listTimeLabel, previewText, tsFrom, uid } from './utils'

const MAIN = 'main'
const isGroup = (name: string) => /equipe|grupo|família|familia|time /i.test(name)

/** Telefone fixo e plausível para as conversas de enfeite (sempre o mesmo para o mesmo nome). */
function fakePhone(seed: string) {
  let h = 7
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const d = String(h % 100000000).padStart(8, '0')
  return `+55 11 9${d.slice(0, 4)}-${d.slice(4)}`
}

function otherChatMessages(c: OtherChat): Message[] {
  const t = c.time.trim()
  const at = /^\d{1,2}:\d{2}$/.test(t) ? tsFrom(0, t) : /^ontem$/i.test(t) ? tsFrom(1, '18:30') : tsFrom(3, '12:00')
  return [{ id: `${c.id}-last`, from: c.fromMe ? 'me' : 'them', kind: 'text', text: c.lastMessage.replace(/^[^:]{1,30}:\s/, ''), at, status: 'read' }]
}

export default function App() {
  const [scenario, setScenario] = useState<Scenario>(loadScenario)
  const [active, setActive] = useState<string | null>(null)
  const [configOpen, setConfigOpen] = useState(false)
  const [autoplaySignal, setAutoplaySignal] = useState(0)
  const [others, setOthers] = useState<Record<string, Message[]>>({})
  const [otherUnread, setOtherUnread] = useState<Record<string, number>>({})
  const [mainRun, setMainRun] = useState(0)
  const [sideView, setSideView] = useState<'chats' | 'starred' | 'settings' | 'profile'>('chats')
  const [focus, setFocus] = useState<{ chat: string; id: string; n: number } | null>(null)
  const [viewer, setViewer] = useState<string | null>(null)
  // Estado da apresentação por conversa: silenciada, bloqueada, apagada da lista.
  const [flags, setFlags] = useState<Record<string, { muted?: boolean; blocked?: boolean; hidden?: boolean }>>({})
  const setFlag = (id: string, f: { muted?: boolean; blocked?: boolean; hidden?: boolean }) =>
    setFlags((all) => ({ ...all, [id]: { ...all[id], ...f } }))
  const activeRef = useRef(active)
  activeRef.current = active

  const sim = useSimulation(
    scenario,
    useCallback(() => activeRef.current === MAIN, []),
  )

  const openChat = (id: string) => {
    setActive(id)
    setFocus(null)
    if (id === MAIN) {
      sim.clearUnread()
      void sim.start()
    } else {
      setOtherUnread((u) => ({ ...u, [id]: 0 }))
      setOthers((o) => (o[id] ? o : { ...o, [id]: otherChatMessages(scenario.otherChats.find((c) => c.id === id)!) }))
    }
  }

  // Tela de carregamento: só ao abrir/recarregar a página.
  const [booting, setBooting] = useState(() => scenario.loadingScreen)
  const endBoot = useCallback(() => setBooting(false), [])

  const restart = useCallback(() => {
    sim.reset()
    setFlags(({ [MAIN]: _main, ...rest }) => rest)
    setMainRun((n) => n + 1)
    if (activeRef.current === MAIN) setTimeout(() => void sim.start(), 50)
  }, [sim])

  const save = (s: Scenario) => {
    setScenario(s)
    if (activeRef.current && (activeRef.current === MAIN ? !s.contact.name.trim() : !s.otherChats.some((c) => c.id === activeRef.current))) setActive(null)
    if (!saveScenario(s)) alert('O cenário ficou grande demais para salvar no navegador (imagens muito pesadas). Ele vale até recarregar a página; use "Baixar cenário" para guardar.')
    setConfigOpen(false)
    setOthers({})
    setOtherUnread({})
    setFlags({})
    // Espera o novo cenário chegar ao motor antes de reiniciar.
    setTimeout(restart, 0)
  }

  // Atalhos globais
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === ',') {
        e.preventDefault()
        setConfigOpen((v) => !v)
      } else if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'r') {
        e.preventDefault()
        restart()
      } else if ((e.key === 'PageDown' || e.key === 'F8') && !e.ctrlKey && !e.altKey) {
        // Controle do apresentador (Page Down também é o "avançar" dos passadores de slide).
        e.preventDefault()
        sim.advance()
      } else if (e.key === 'F9' || e.key === 'Pause') {
        e.preventDefault()
        sim.togglePause()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [restart, sim])

  // ---------- Lista de conversas ----------
  const hasContact = !!scenario.contact.name.trim()
  const last = sim.messages[sim.messages.length - 1]
  const entries: ListEntry[] = useMemo(() => {
    const main: ListEntry = {
      id: MAIN,
      name: scenario.contact.name,
      avatar: scenario.contact.avatar,
      time: last ? listTimeLabel(last.at) : '',
      preview: last ? previewText(last) : scenario.contact.about,
      previewKind: last?.deleted ? 'deleted' : last?.kind === 'text' ? undefined : last?.kind,
      tick: last?.from === 'me' && !last.deleted ? last.status : null,
      unread: sim.unread,
      muted: !!flags[MAIN]?.muted,
      activity: sim.presence === 'typing' ? 'digitando...' : sim.presence === 'recording' ? 'gravando áudio...' : undefined,
    }
    const rest: ListEntry[] = scenario.otherChats.map((c) => {
      const msgs = others[c.id]
      const lm = msgs?.[msgs.length - 1]
      // Nunca aberta: mostra o que veio do cenário. Aberta: reflete o que mudou lá dentro.
      const original = !msgs || (lm?.id === `${c.id}-last` && !lm.deleted)
      return {
        id: c.id,
        name: c.name,
        avatar: c.avatar,
        time: original || !lm ? c.time : listTimeLabel(lm.at),
        preview: original ? c.lastMessage : lm ? previewText(lm) : '',
        previewKind: lm && !original ? (lm.deleted ? 'deleted' : lm.kind !== 'text' ? lm.kind : undefined) : undefined,
        tick: original ? (c.fromMe ? 'read' : null) : lm?.from === 'me' && !lm.deleted ? lm.status : null,
        unread: otherUnread[c.id] ?? c.unread,
        muted: flags[c.id]?.muted ?? c.muted,
        group: isGroup(c.name),
      }
    })
    // Sem nome de contato, a conversa principal não existe (cenário vazio).
    return [...(hasContact ? [main] : []), ...rest].filter((e) => !flags[e.id]?.hidden)
  }, [scenario, hasContact, last, sim.unread, sim.presence, others, otherUnread, flags])

  // Sons: chegou na conversa aberta, chegou com ela fechada, ou enviei.
  const soundedId = useRef<string | undefined>(last?.id)
  useEffect(() => {
    if (!last || last.id === soundedId.current) return
    soundedId.current = last.id
    if (!scenario.sounds || Date.now() - last.at > 5000) return
    if (last.from === 'me') playSound('out')
    else if (!flags[MAIN]?.muted) playSound(active === MAIN && document.hasFocus() ? 'in' : 'notify')
  }, [last, scenario.sounds, flags, active])

  // Conversa apagada volta para a lista quando chega mensagem nova.
  const lastId = last?.id
  useEffect(() => {
    if (lastId) setFlags((all) => (all[MAIN]?.hidden ? { ...all, [MAIN]: { ...all[MAIN], hidden: false } } : all))
  }, [lastId])

  const unreadChats = entries.filter((e) => e.unread > 0).length

  useEffect(() => {
    const total = entries.reduce((n, e) => n + (e.muted ? 0 : e.unread), 0)
    document.title = total > 0 ? `(${total}) WhatsApp` : 'WhatsApp'
    setFavicon(total)
  }, [entries])

  // ---------- Mensagens favoritas (todas as conversas) ----------
  const starred: StarredItem[] = useMemo(() => {
    const all: StarredItem[] = sim.messages
      .filter((m) => m.starred && !m.deleted)
      .map((m) => ({ chatId: MAIN, chatName: scenario.contact.name, chatAvatar: scenario.contact.avatar, m }))
    for (const c of scenario.otherChats) {
      for (const m of others[c.id] ?? []) if (m.starred && !m.deleted) all.push({ chatId: c.id, chatName: c.name, chatAvatar: c.avatar, m })
    }
    return all.sort((a, b) => b.m.at - a.m.at)
  }, [sim.messages, others, scenario])

  const openStarred = (it: StarredItem) => {
    if (active !== it.chatId) openChat(it.chatId)
    setFocus((f) => ({ chat: it.chatId, id: it.m.id, n: (f?.n ?? 0) + 1 }))
  }
  const unstarAll = () => {
    for (const m of sim.messages) if (m.starred) sim.edit(m.id, { starred: undefined })
    setOthers((o) => Object.fromEntries(Object.entries(o).map(([k, ms]) => [k, ms.map((m) => (m.starred ? { ...m, starred: undefined } : m))])))
  }
  const markAllRead = () => {
    sim.clearUnread()
    setOtherUnread(Object.fromEntries(scenario.otherChats.map((c) => [c.id, 0])))
  }
  const updateMe = (me: Scenario['me']) => {
    const next = { ...scenario, me }
    setScenario(next)
    saveScenario(next)
  }

  // ---------- Conversa aberta ----------
  const subtitle =
    sim.presence === 'typing'
      ? 'digitando...'
      : sim.presence === 'recording'
        ? 'gravando áudio...'
        : sim.presence === 'online'
          ? 'online'
          : lastSeenLabel(sim.lastSeen ?? scenario.contact.lastSeen)

  const sendOther = (id: string) => (content: MsgContent) => {
    const mid = uid()
    if (scenario.sounds) playSound('out')
    setOthers((o) => ({ ...o, [id]: [...(o[id] ?? []), { ...content, id: mid, from: 'me', at: Date.now(), status: 'pending' }] }))
    const bump = (status: Message['status']) =>
      setOthers((o) => ({ ...o, [id]: (o[id] ?? []).map((m) => (m.id === mid ? { ...m, status } : m)) }))
    setTimeout(() => bump('sent'), 350)
    setTimeout(() => bump('delivered'), 900)
  }

  const otherChat = active && active !== MAIN ? scenario.otherChats.find((c) => c.id === active) : undefined

  return (
    <div className="app" data-theme={scenario.theme}>
      {booting && <LoadingScreen onDone={endBoot} />}
      <NavRail
        unreadChats={unreadChats}
        meName={scenario.me.name}
        meAvatar={scenario.me.avatar}
        onSettings={() => setConfigOpen(true)}
        view={sideView}
        presenter={sim.paused ? 'paused' : sim.waitingKey ? 'waiting' : null}
        onChats={() => setSideView('chats')}
        onProfile={() => setSideView((v) => (v === 'settings' || v === 'profile' ? 'chats' : 'settings'))}
      />
      {sideView === 'chats' && (
        <Sidebar entries={entries} activeId={active} onSelect={openChat} onConfigure={() => setConfigOpen(true)} onStarred={() => setSideView('starred')} onMarkAllRead={markAllRead} />
      )}
      {sideView === 'starred' && (
        <StarredPanel
          items={starred}
          meName={scenario.me.name}
          meAvatar={scenario.me.avatar}
          onBack={() => setSideView('chats')}
          onOpen={openStarred}
          onOpenImage={setViewer}
          onUnstarAll={unstarAll}
        />
      )}
      {sideView === 'settings' && <SettingsPanel me={scenario.me} onProfile={() => setSideView('profile')} />}
      {sideView === 'profile' && <ProfilePanel me={scenario.me} onBack={() => setSideView('settings')} onChange={updateMe} />}
      <main className="main">
        {active === MAIN && hasContact && (
          <ChatView
            key={`main-${mainRun}`}
            name={scenario.contact.name}
            avatar={scenario.contact.avatar}
            subtitle={subtitle}
            messages={sim.messages}
            showTyping={sim.presence === 'typing'}
            meName={scenario.me.name}
            meAvatar={scenario.me.avatar}
            encryptionNotice={scenario.showEncryptionNotice}
            onSend={sim.send}
            onEdit={sim.edit}
            info={{
              name: scenario.contact.name,
              avatar: scenario.contact.avatar,
              phone: scenario.contact.phone,
              about: scenario.contact.about,
              verified: scenario.contact.verified,
              business: scenario.contact.verified
                ? {
                    username: scenario.contact.username,
                    category: scenario.contact.category,
                    description: scenario.contact.description,
                    website: scenario.contact.website,
                  }
                : undefined,
              messages: sim.messages,
              muted: !!flags[MAIN]?.muted,
              blocked: !!flags[MAIN]?.blocked,
              onToggleMute: () => setFlag(MAIN, { muted: !flags[MAIN]?.muted }),
              onSetBlocked: (b) => setFlag(MAIN, { blocked: b }),
              onClear: sim.clear,
              onDeleteChat: () => {
                sim.clear()
                setFlag(MAIN, { hidden: true })
                setActive(null)
              },
            }}
            peekMine={sim.peekMine}
            idle={sim.idle}
            autoTypeCps={scenario.timing.autoTypeCps}
            autoplaySignal={autoplaySignal}
            focusMsg={focus?.chat === MAIN ? focus : null}
            verified={scenario.contact.verified ? { business: scenario.contact.businessName.trim() || scenario.contact.name } : undefined}
          />
        )}
        {otherChat && (
          <ChatView
            key={otherChat.id}
            name={otherChat.name}
            avatar={otherChat.avatar}
            group={isGroup(otherChat.name)}
            info={
              isGroup(otherChat.name)
                ? undefined
                : {
                    name: otherChat.name,
                    avatar: otherChat.avatar,
                    phone: fakePhone(otherChat.name),
                    about: 'Disponível',
                    messages: others[otherChat.id] ?? [],
                    muted: flags[otherChat.id]?.muted ?? otherChat.muted,
                    blocked: !!flags[otherChat.id]?.blocked,
                    onToggleMute: () => setFlag(otherChat.id, { muted: !(flags[otherChat.id]?.muted ?? otherChat.muted) }),
                    onSetBlocked: (b) => setFlag(otherChat.id, { blocked: b }),
                    onClear: () => setOthers((o) => ({ ...o, [otherChat.id]: [] })),
                    onDeleteChat: () => {
                      setOthers((o) => ({ ...o, [otherChat.id]: [] }))
                      setFlag(otherChat.id, { hidden: true })
                      setActive(null)
                    },
                  }
            }
            subtitle="clique para mostrar os dados do contato"
            messages={others[otherChat.id] ?? []}
            showTyping={false}
            meName={scenario.me.name}
            meAvatar={scenario.me.avatar}
            encryptionNotice={scenario.showEncryptionNotice}
            onSend={sendOther(otherChat.id)}
            onEdit={(mid, patch) =>
              setOthers((o) => ({
                ...o,
                [otherChat.id]: patch
                  ? (o[otherChat.id] ?? []).map((m) => (m.id === mid ? { ...m, ...patch } : m))
                  : (o[otherChat.id] ?? []).filter((m) => m.id !== mid),
              }))
            }
            autoTypeCps={scenario.timing.autoTypeCps}
            focusMsg={focus?.chat === otherChat.id ? focus : null}
          />
        )}
        {!active && (
          <div className="intro">
            <div className="intro-card">
              <div className="intro-art">
                <img src="/intro-download.svg" alt="" draggable={false} />
              </div>
              <div className="intro-text">
                <div>
                  <h1>Baixar o WhatsApp para Windows</h1>
                  <p>Tenha acesso a recursos extras, como ligações de voz e de vídeo, compartilhamento de tela e muito mais.</p>
                </div>
                <button className="intro-btn">Baixar</button>
              </div>
            </div>
            <div className="intro-actions">
              {[
                { icon: <IcDescription />, label: 'Enviar documento' },
                { icon: <IcPersonAdd />, label: 'Adicionar contato' },
                { icon: <IcMail />, label: 'Convidar amigos' },
                { icon: <MetaAiLogo />, label: 'Perguntar à Meta AI' },
              ].map((a) => (
                <button key={a.label} className="intro-action">
                  <span className="pill">{a.icon}</span>
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </main>
      {viewer && (
        <div className="viewer" onClick={() => setViewer(null)}>
          <img src={viewer} alt="" />
          <button className="icon-btn" aria-label="Fechar">
            <IcClose />
          </button>
        </div>
      )}
      {configOpen && (
        <ConfigPanel
          scenario={scenario}
          lastAiError={sim.lastError}
          onClose={() => setConfigOpen(false)}
          onSave={save}
          onAutoplay={() => {
            if (!scenario.contact.name.trim()) return
            setSideView('chats')
            setActive(MAIN)
            sim.clearUnread()
            setTimeout(() => setAutoplaySignal((n) => n + 1), 120)
          }}
        />
      )}
    </div>
  )
}
