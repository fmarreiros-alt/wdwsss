import { useCallback, useEffect, useRef, useState } from 'react'
import type { Message, MsgContent, Presence, Scenario, ScriptStep, Status } from '../types'
import { aiText, hhmm, sleep, toQuote, tsFrom, uid } from '../utils'

const CANCELLED = Symbol('cancelled')
const RANK: Record<Status, number> = { pending: 0, sent: 1, delivered: 2, read: 3 }

/** Mensagens que já existem quando a apresentação começa. */
export function buildHistory(s: Scenario): Message[] {
  const items = [...s.history].sort((a, b) => tsFrom(a.daysAgo, a.time) - tsFrom(b.daysAgo, b.time))
  const lastThem = items.map((h) => h.from).lastIndexOf('them')
  return items.map((h, i) => ({
    ...stripStep(h),
    id: h.id,
    from: h.from,
    at: tsFrom(h.daysAgo, h.time),
    // As minhas depois da última resposta do contato ainda não foram lidas.
    status: h.from === 'me' && i > lastThem ? 'delivered' : 'read',
  }))
}

function stripStep(s: MsgContent): MsgContent {
  const { kind, text, imageUrl, duration, fileName, fileSize, pages, contactName, replyTo } = s
  return { kind, text, imageUrl, duration, fileName, fileSize, pages, contactName, replyTo }
}

function matchRule(s: Scenario, text: string) {
  const t = text.toLowerCase()
  return s.rules.find((r) =>
    r.keywords
      .split(',')
      .map((k) => k.trim().toLowerCase())
      .some((k) => k && t.includes(k)),
  )
}

export interface Simulation {
  messages: Message[]
  presence: Presence
  unread: number
  /** Próxima fala minha no roteiro, se houver. */
  peekMine: () => ScriptStep | null
  send: (content: MsgContent) => Promise<void>
  /** Toca as falas iniciais do contato (quando a conversa é aberta). */
  start: () => Promise<void>
  /** Promessa que resolve quando o contato terminar o que está fazendo. */
  idle: () => Promise<void>
  reset: () => void
  /** Esvazia a conversa ("Limpar conversa"). */
  clear: () => void
  /** Altera uma mensagem; `null` remove ("apagar para mim"). */
  edit: (id: string, patch: Partial<Message> | null) => void
  clearUnread: () => void
  lastError: string | null
  /** Controle do apresentador: a próxima fala do contato acontece agora (Page Down). */
  advance: () => void
  togglePause: () => void
  paused: boolean
  /** O contato está esperando o apresentador apertar Page Down. */
  waitingKey: boolean
  /** "HH:MM" de quando o contato saiu do online durante a apresentação. */
  lastSeen: string | null
}

/** Multiplica por um fator aleatório em torno de 1 (± spread). */
function vary(ms: number, spread: number) {
  return ms * (1 + (Math.random() * 2 - 1) * spread)
}
const between = (a: number, b: number) => a + Math.random() * (b - a)

interface WaitOpts {
  /** Interrompe se o apresentador apertar Page Down depois deste número. */
  since?: number
  /** Só termina com Page Down (o tempo é ignorado). */
  untilKey?: boolean
}

export function useSimulation(scenario: Scenario, isActive: () => boolean): Simulation {
  const [messages, setMessages] = useState<Message[]>(() => buildHistory(scenario))
  const [presence, setPresence] = useState<Presence>(scenario.contact.online ? 'online' : 'offline')
  const [unread, setUnread] = useState(0)
  const [lastError, setLastError] = useState<string | null>(null)

  const sRef = useRef(scenario)
  const msgsRef = useRef(messages)
  const idx = useRef(0)
  const epoch = useRef(0)
  const chain = useRef<Promise<void>>(Promise.resolve())
  const sendSeq = useRef(0)
  const started = useRef(false)
  const activeRef = useRef(isActive)
  const skip = useRef(0)
  const pausedRef = useRef(false)
  const [paused, setPaused] = useState(false)
  const [waitingKey, setWaitingKey] = useState(false)
  const [lastSeen, setLastSeen] = useState<string | null>(null)

  useEffect(() => {
    sRef.current = scenario
    activeRef.current = isActive
  })

  const commit = useCallback((fn: (prev: Message[]) => Message[]) => {
    setMessages((prev) => {
      const next = fn(prev)
      msgsRef.current = next
      return next
    })
  }, [])

  const upgrade = useCallback(
    (pred: (m: Message) => boolean, status: Status) =>
      commit((prev) => prev.map((m) => (pred(m) && RANK[status] > RANK[m.status] ? { ...m, status } : m))),
    [commit],
  )

  /**
   * Espera respeitando o controle do apresentador: o tempo para enquanto está pausado e
   * Page Down encerra a espera. Retorna true se foi encerrada pelo Page Down.
   */
  const wait = useCallback(async (ms: number, e: number, o: WaitOpts = {}) => {
    let left = ms
    let last = performance.now()
    if (o.untilKey) setWaitingKey(true)
    try {
      while (o.untilKey || left > 0) {
        if (o.since !== undefined && skip.current !== o.since) return true
        await sleep(o.untilKey ? 50 : Math.min(50, Math.max(1, left)))
        if (e !== epoch.current) throw CANCELLED
        const now = performance.now()
        if (!pausedRef.current) left -= now - last
        last = now
      }
      return o.since !== undefined && skip.current !== o.since
    } finally {
      if (o.untilKey) setWaitingKey(false)
    }
  }, [])

  const enqueue = useCallback((task: () => Promise<void>) => {
    const p = chain.current.then(task).catch((err) => {
      if (err !== CANCELLED) console.error(err)
    })
    chain.current = p
    return p
  }, [])

  const typingMs = useCallback((step: { kind: string; text?: string; typing?: number; duration?: number }) => {
    const s = sRef.current
    if (step.typing && step.typing > 0) return step.typing * 1000
    if (step.kind === 'audio') return Math.min(Math.max((step.duration ?? 5) * 300, 1500), 5000)
    if (step.kind !== 'text') return 1400
    const len = (step.text ?? '').length
    return Math.min(Math.max((len / Math.max(1, s.timing.typingCps)) * 1000, 900), 6500)
  }, [])

  const receive = useCallback(
    (content: MsgContent) => {
      commit((prev) => [...prev, { ...stripStep(content), id: uid(), from: 'them', at: Date.now(), status: 'read' }])
      if (!activeRef.current()) setUnread((u) => u + 1)
    },
    [commit],
  )

  const comeOnline = useCallback(() => setPresence((p) => (p === 'offline' ? 'online' : p)), [])

  const markRead = useCallback(
    async (e: number, since?: number) => {
      const pendingMine = msgsRef.current.some((m) => m.from === 'me' && m.status !== 'read')
      if (!pendingMine) return
      comeOnline()
      const t = sRef.current.timing
      await wait(t.human ? vary(t.readDelay * 1000, 0.3) : t.readDelay * 1000, e, { since })
      upgrade((m) => m.from === 'me', 'read')
    },
    [comeOnline, upgrade, wait],
  )

  /** "digitando..." por `ms`, com pausas naturais em textos longos. Page Down entrega na hora. */
  const typeFor = useCallback(
    async (ms: number, e: number, kind: string, textLen: number) => {
      const human = sRef.current.timing.human
      const since = skip.current
      const busy: Presence = kind === 'audio' ? 'recording' : 'typing'
      setPresence(busy)
      if (!human) return void (await wait(ms, e, { since }))
      ms = vary(ms, 0.15)
      // Às vezes para de digitar no meio (pensando/apagando) e volta.
      if (kind === 'text' && textLen > 30 && Math.random() < 0.45) {
        const first = ms * between(0.4, 0.65)
        if (await wait(first, e, { since })) return
        setPresence('online')
        if (await wait(between(700, 1600), e, { since })) return
        setPresence(busy)
        await wait(ms - first, e, { since })
        return
      }
      await wait(ms, e, { since })
    },
    [wait],
  )

  const play = useCallback(
    async (step: ScriptStep, e: number, since = skip.current) => {
      const t = sRef.current.timing
      const delay = t.human ? vary(step.delay * 1000, 0.25) : step.delay * 1000
      await wait(delay, e, { since, untilKey: t.manual || !!step.waitKey })
      comeOnline()
      await typeFor(typingMs(step), e, step.kind, (step.text ?? '').length)
      // "Responder" do contato: cita a minha última mensagem.
      const mine = step.quoteMine ? [...msgsRef.current].reverse().find((m) => m.from === 'me' && !m.deleted) : undefined
      receive(mine ? { ...step, replyTo: toQuote(mine) } : step)
      setPresence('online')
    },
    [comeOnline, receive, typeFor, typingMs, wait],
  )

  const askAi = useCallback(
    async (e: number) => {
      const s = sRef.current
      comeOnline()
      setPresence('typing')
      const t0 = Date.now()
      let replies: string[] = []
      try {
        const res = await fetch('/api/reply', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            provider: s.ai.provider,
            model: s.ai.geminiModel,
            persona: s.ai.persona,
            context: s.ai.context,
            contactName: s.contact.name,
            meName: s.me.name,
            maxBubbles: s.ai.maxBubbles,
            history: msgsRef.current.filter((m) => !m.deleted).slice(-40).map((m) => ({ from: m.from, text: aiText(m) })),
          }),
        })
        const data = (await res.json().catch(() => ({ error: `Servidor da IA indisponível em /api/reply (HTTP ${res.status}).` }))) as { messages?: string[]; error?: string }
        if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`)
        replies = data.messages ?? []
        setLastError(null)
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        console.warn('[IA] sem resposta:', msg)
        setLastError(msg)
      }
      if (e !== epoch.current) throw CANCELLED
      for (let i = 0; i < replies.length; i++) {
        const text = replies[i]
        const need = typingMs({ kind: 'text', text })
        if (i === 0) {
          // O tempo da chamada já conta como "digitando".
          await wait(Math.max(0, need - (Date.now() - t0)), e, { since: skip.current })
        } else {
          setPresence('online')
          await wait(s.timing.human ? between(350, 900) : 500, e)
          await typeFor(need, e, 'text', text.length)
        }
        receive({ kind: 'text', text })
      }
      setPresence('online')
    },
    [comeOnline, receive, typeFor, typingMs, wait],
  )

  const takeTheirSteps = () => {
    const script = sRef.current.script
    const steps: ScriptStep[] = []
    while (idx.current < script.length && script[idx.current].from === 'them') steps.push(script[idx.current++])
    return steps
  }

  const respond = useCallback(
    async (e: number, seq: number, sent: MsgContent, since: number) => {
      const s = sRef.current
      if (s.ai.enabled) {
        // IA ligada tem prioridade: roteiro e palavras-chave ficam de fora.
        // Se mandei outra mensagem logo em seguida, a próxima resposta cobre as duas.
        if (seq !== sendSeq.current) return
        await markRead(e, since)
        if (s.timing.manual) await wait(0, e, { since, untilKey: true })
        await askAi(e)
        return
      }
      if (s.script[idx.current]?.from === 'me') idx.current++
      const steps = takeTheirSteps()
      if (steps.length) {
        // Um Page Down depois do envio já vale para a primeira resposta.
        await markRead(e, since)
        for (let i = 0; i < steps.length; i++) await play(steps[i], e, i === 0 ? since : skip.current)
        return
      }
      const rule = sent.kind === 'text' ? matchRule(s, sent.text ?? '') : undefined
      if (rule) {
        await markRead(e, since)
        await play({ id: uid(), from: 'them', kind: 'text', text: rule.reply, delay: 0.6, typing: 0 }, e, since)
        return
      }
      await markRead(e, since)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [askAi, markRead, play, wait],
  )

  const send = useCallback(
    (content: MsgContent) => {
      const id = uid()
      commit((prev) => [...prev, { ...stripStep(content), id, from: 'me', at: Date.now(), status: 'pending' }])
      setTimeout(() => upgrade((m) => m.id === id, 'sent'), 350)
      setTimeout(() => upgrade((m) => m.id === id, 'delivered'), 900)
      const seq = ++sendSeq.current
      const e = epoch.current
      const since = skip.current
      return enqueue(() => respond(e, seq, content, since))
    },
    [commit, enqueue, respond, upgrade],
  )

  const start = useCallback(() => {
    if (started.current) return chain.current
    started.current = true
    const e = epoch.current
    const since = skip.current
    return enqueue(async () => {
      // Com a IA ligada, as falas iniciais do roteiro não tocam.
      if (sRef.current.ai.enabled) return
      const steps = takeTheirSteps()
      if (!steps.length) return
      await markRead(e, since)
      for (let i = 0; i < steps.length; i++) await play(steps[i], e, i === 0 ? since : skip.current)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enqueue, markRead, play])

  const reset = useCallback(() => {
    epoch.current++
    idx.current = 0
    started.current = false
    sendSeq.current = 0
    chain.current = Promise.resolve()
    const h = buildHistory(sRef.current)
    msgsRef.current = h
    setMessages(h)
    setPresence(sRef.current.contact.online ? 'online' : 'offline')
    setUnread(0)
    setLastError(null)
    setLastSeen(null)
    setWaitingKey(false)
    pausedRef.current = false
    setPaused(false)
  }, [])

  // Sem conversa por um tempo, o contato sai do online ("visto por último hoje às...").
  useEffect(() => {
    if (presence !== 'online' || !sRef.current.timing.human) return
    const t = setTimeout(() => {
      setPresence((p) => (p === 'online' ? 'offline' : p))
      setLastSeen(hhmm(Date.now()))
    }, between(25000, 40000))
    return () => clearTimeout(t)
  }, [presence, messages.length])

  const peekMine = useCallback(() => {
    // IA ligada: sem roteiro, então nada para o Tab/autoplay preencher.
    if (sRef.current.ai.enabled) return null
    const st = sRef.current.script[idx.current]
    return st && st.from === 'me' ? st : null
  }, [])

  return {
    messages,
    presence,
    unread,
    lastError,
    paused,
    waitingKey,
    lastSeen,
    advance: useCallback(() => {
      skip.current++
    }, []),
    togglePause: useCallback(() => {
      pausedRef.current = !pausedRef.current
      setPaused(pausedRef.current)
    }, []),
    peekMine,
    send,
    start,
    idle: () => chain.current,
    reset,
    clearUnread: useCallback(() => setUnread(0), []),
    clear: useCallback(() => commit(() => []), [commit]),
    edit: useCallback(
      (id: string, patch: Partial<Message> | null) =>
        commit((prev) => (patch ? prev.map((m) => (m.id === id ? { ...m, ...patch } : m)) : prev.filter((m) => m.id !== id))),
      [commit],
    ),
  }
}
