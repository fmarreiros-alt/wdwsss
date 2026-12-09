import { useRef, useState, type ReactNode } from 'react'
import { IcBack, IcClose } from '../icons'
import { defaultScenario, exampleScenario, normalizeScenario } from '../scenario'
import type { HistoryItem, MsgContent, MsgKind, OtherChat, Rule, Scenario, ScriptStep, Sender } from '../types'
import { readFileAsDataUrl, sampleImage, uid } from '../utils'
import { Avatar } from './Avatar'

type Tab = 'geral' | 'historico' | 'roteiro' | 'respostas' | 'conversas' | 'arquivo'

const TABS: { id: Tab; label: string; hint: string }[] = [
  { id: 'geral', label: 'Perfis e aparência', hint: 'Quem conversa, tema e tempos' },
  { id: 'historico', label: 'Histórico', hint: 'Mensagens que já existem' },
  { id: 'roteiro', label: 'Roteiro', hint: 'O que acontece ao vivo' },
  { id: 'respostas', label: 'Respostas inteligentes', hint: 'Palavras-chave e IA' },
  { id: 'conversas', label: 'Outras conversas', hint: 'Lista à esquerda' },
  { id: 'arquivo', label: 'Importar / exportar', hint: 'Salvar e carregar cenários' },
]

const KINDS: { v: MsgKind; label: string }[] = [
  { v: 'text', label: 'Texto' },
  { v: 'image', label: 'Foto' },
  { v: 'audio', label: 'Áudio' },
  { v: 'document', label: 'Documento' },
  { v: 'contact', label: 'Contato' },
]

interface Props {
  scenario: Scenario
  lastAiError: string | null
  onSave: (s: Scenario) => void
  onClose: () => void
  onAutoplay: () => void
}

export function ConfigPanel({ scenario, lastAiError, onSave, onClose, onAutoplay }: Props) {
  const [s, setS] = useState<Scenario>(() => structuredClone(scenario))
  const [tab, setTab] = useState<Tab>('roteiro')
  const set = <K extends keyof Scenario>(k: K, v: Scenario[K]) => setS((prev) => ({ ...prev, [k]: v }))

  return (
    <div className="cfg-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="cfg" role="dialog" aria-label="Configurar simulação">
        <aside className="cfg-nav">
          <div className="cfg-nav-head">
            <button className="icon-btn" onClick={onClose} aria-label="Fechar">
              <IcBack />
            </button>
            <span>Simulação</span>
          </div>
          {TABS.map((t) => (
            <button key={t.id} className={`cfg-tab ${tab === t.id ? 'on' : ''}`} onClick={() => setTab(t.id)}>
              <span className="cfg-tab-label">{t.label}</span>
              <span className="cfg-tab-hint">{t.hint}</span>
            </button>
          ))}
          <div className="cfg-keys">
            <b>Atalhos na apresentação</b>
            <span>
              <kbd>Tab</kbd> digita a sua próxima fala do roteiro
            </span>
            <span>
              <kbd>Enter</kbd> envia
            </span>
            <span>
              <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>A</kbd> reproduz tudo sozinho (de novo para parar)
            </span>
            <span>
              <kbd>Ctrl</kbd>+<kbd>,</kbd> abre esta tela
            </span>
            <span>
              <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>R</kbd> reinicia a conversa
            </span>
          </div>
        </aside>

        <section className="cfg-body">
          <header className="cfg-head">
            <h2>{TABS.find((t) => t.id === tab)?.label}</h2>
            <button className="icon-btn" onClick={onClose} aria-label="Fechar">
              <IcClose />
            </button>
          </header>
          <div className="cfg-scroll">
            {tab === 'geral' && <GeneralTab s={s} set={set} />}
            {tab === 'historico' && <HistoryTab items={s.history} onChange={(v) => set('history', v)} s={s} />}
            {tab === 'roteiro' && <ScriptTab steps={s.script} onChange={(v) => set('script', v)} s={s} />}
            {tab === 'respostas' && <RepliesTab s={s} set={set} lastAiError={lastAiError} />}
            {tab === 'conversas' && <OthersTab items={s.otherChats} onChange={(v) => set('otherChats', v)} />}
            {tab === 'arquivo' && <FileTab s={s} onLoad={setS} />}
          </div>
          <footer className="cfg-foot">
            <button
              className="cfg-btn ghost"
              onClick={() => {
                onSave(s)
                onAutoplay()
              }}
            >
              Salvar e reproduzir sozinho
            </button>
            <span className="cfg-grow" />
            <button className="cfg-btn ghost" onClick={onClose}>
              Cancelar
            </button>
            <button className="cfg-btn primary" onClick={() => onSave(s)}>
              Salvar e reiniciar conversa
            </button>
          </footer>
        </section>
      </div>
    </div>
  )
}

// ---------- Campos ----------
function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="cfg-field">
      <span className="cfg-label">{label}</span>
      {children}
      {hint && <span className="cfg-hint">{hint}</span>}
    </label>
  )
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="cfg-toggle">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="cfg-switch" />
      {label}
    </label>
  )
}

function ImagePicker({ value, onChange, round }: { value: string; onChange: (v: string) => void; round?: boolean }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <div className="cfg-img">
      {value ? <img src={value} alt="" className={round ? 'round' : ''} /> : <div className={`cfg-img-empty ${round ? 'round' : ''}`}>sem imagem</div>}
      <div className="cfg-img-actions">
        <input className="cfg-input" placeholder="Cole uma URL de imagem" value={value.startsWith('data:') ? '' : value} onChange={(e) => onChange(e.target.value)} />
        <div className="cfg-row">
          <button className="cfg-btn small" onClick={() => ref.current?.click()}>
            Escolher do computador
          </button>
          {value && (
            <button className="cfg-btn small ghost" onClick={() => onChange('')}>
              Remover
            </button>
          )}
        </div>
      </div>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0]
          if (f) onChange(await readFileAsDataUrl(f))
          e.target.value = ''
        }}
      />
    </div>
  )
}

function GeneralTab({ s, set }: { s: Scenario; set: <K extends keyof Scenario>(k: K, v: Scenario[K]) => void }) {
  return (
    <>
      <div className="cfg-card">
        <h3>Você (quem envia)</h3>
        <div className="cfg-grid2">
          <Field label="Seu nome">
            <input className="cfg-input" value={s.me.name} onChange={(e) => set('me', { ...s.me, name: e.target.value })} />
          </Field>
          <Field label="Sua foto (aparece nos áudios)">
            <ImagePicker round value={s.me.avatar} onChange={(v) => set('me', { ...s.me, avatar: v })} />
          </Field>
          <Field label="Seu recado (aparece no Perfil)">
            <input className="cfg-input" value={s.me.about} onChange={(e) => set('me', { ...s.me, about: e.target.value })} />
          </Field>
          <Field label="Seu telefone (aparece no Perfil)">
            <input className="cfg-input" value={s.me.phone} onChange={(e) => set('me', { ...s.me, phone: e.target.value })} />
          </Field>
          <Field label="Nome de usuário (opcional, sem @)">
            <input className="cfg-input" value={s.me.username} onChange={(e) => set('me', { ...s.me, username: e.target.value.replace(/^@/, '') })} />
          </Field>
        </div>
      </div>
      <div className="cfg-card">
        <h3>Contato (quem responde)</h3>
        <div className="cfg-grid2">
          <Field label="Nome do contato (a conversa só aparece com um nome)">
            <input className="cfg-input" value={s.contact.name} placeholder="Ex.: Ana Souza" onChange={(e) => set('contact', { ...s.contact, name: e.target.value })} />
          </Field>
          <Field label="Foto do contato">
            <ImagePicker round value={s.contact.avatar} onChange={(v) => set('contact', { ...s.contact, avatar: v })} />
          </Field>
          <Field label="Recado">
            <input className="cfg-input" value={s.contact.about} onChange={(e) => set('contact', { ...s.contact, about: e.target.value })} />
          </Field>
          <Field label="Telefone (aparece em Dados do contato)">
            <input className="cfg-input" value={s.contact.phone} onChange={(e) => set('contact', { ...s.contact, phone: e.target.value })} />
          </Field>
          <Field label="Visto por último (quando offline)">
            <input className="cfg-input" type="time" value={s.contact.lastSeen} onChange={(e) => set('contact', { ...s.contact, lastSeen: e.target.value })} />
          </Field>
        </div>
        <Toggle checked={s.contact.online} onChange={(v) => set('contact', { ...s.contact, online: v })} label="Contato já começa online" />
        <Toggle
          checked={s.contact.verified}
          onChange={(v) => set('contact', { ...s.contact, verified: v })}
          label="Conta comercial verificada pela Meta (selo azul; no lugar do &quot;online&quot; aparece o nome da empresa e &quot;Conta comercial&quot;)"
        />
        {s.contact.verified && (
          <div className="cfg-grid2">
            <Field label="Nome da empresa (aparece com o selo)">
              <input
                className="cfg-input"
                value={s.contact.businessName}
                placeholder={s.contact.name}
                onChange={(e) => set('contact', { ...s.contact, businessName: e.target.value })}
              />
            </Field>
            <Field label="Nome de usuário (sem @)">
              <input className="cfg-input" value={s.contact.username} placeholder="lu.marketplace" onChange={(e) => set('contact', { ...s.contact, username: e.target.value })} />
            </Field>
            <Field label="Categoria">
              <input className="cfg-input" value={s.contact.category} placeholder="Compras e varejo" onChange={(e) => set('contact', { ...s.contact, category: e.target.value })} />
            </Field>
            <Field label="Site">
              <input className="cfg-input" value={s.contact.website} placeholder="https://exemplo.com.br/" onChange={(e) => set('contact', { ...s.contact, website: e.target.value })} />
            </Field>
            <Field label="Descrição da empresa">
              <textarea
                className="cfg-input"
                rows={2}
                value={s.contact.description}
                placeholder="Atendimento exclusivo para..."
                onChange={(e) => set('contact', { ...s.contact, description: e.target.value })}
              />
            </Field>
          </div>
        )}
      </div>
      <div className="cfg-card">
        <h3>Aparência</h3>
        <div className="cfg-row">
          <button className={`cfg-seg ${s.theme === 'dark' ? 'on' : ''}`} onClick={() => set('theme', 'dark')}>
            Tema escuro
          </button>
          <button className={`cfg-seg ${s.theme === 'light' ? 'on' : ''}`} onClick={() => set('theme', 'light')}>
            Tema claro
          </button>
        </div>
        <Toggle checked={s.showEncryptionNotice} onChange={(v) => set('showEncryptionNotice', v)} label="Mostrar aviso de criptografia no topo" />
        <Toggle checked={s.loadingScreen} onChange={(v) => set('loadingScreen', v)} label="Tela de carregamento ao abrir a página (F5)" />
        <Toggle checked={s.sounds} onChange={(v) => set('sounds', v)} label="Sons de mensagem (recebida, enviada e notificação)" />
      </div>
      <div className="cfg-card">
        <h3>Tempos</h3>
        <div className="cfg-grid3">
          <Field label="Contato lê depois de (s)">
            <input className="cfg-input" type="number" step="0.1" min="0" value={s.timing.readDelay} onChange={(e) => set('timing', { ...s.timing, readDelay: +e.target.value })} />
          </Field>
          <Field label="Velocidade do contato digitando" hint="caracteres por segundo">
            <input className="cfg-input" type="number" min="1" value={s.timing.typingCps} onChange={(e) => set('timing', { ...s.timing, typingCps: +e.target.value })} />
          </Field>
          <Field label="Velocidade da sua digitação automática" hint="caracteres por segundo">
            <input className="cfg-input" type="number" min="1" value={s.timing.autoTypeCps} onChange={(e) => set('timing', { ...s.timing, autoTypeCps: +e.target.value })} />
          </Field>
        </div>
        <Toggle
          checked={s.timing.human}
          onChange={(v) => set('timing', { ...s.timing, human: v })}
          label="Ritmo humano: tempos irregulares, pausas no &quot;digitando...&quot; e o contato sai do online quando a conversa para"
        />
      </div>
      <div className="cfg-card">
        <h3>Controle do apresentador</h3>
        <p className="cfg-hint">
          <kbd>Page Down</kbd> (ou <kbd>F8</kbd>, ou o botão &quot;avançar&quot; do passador de slides) faz a próxima fala do contato acontecer agora; durante o
          &quot;digitando...&quot;, entrega a mensagem na hora. <kbd>F9</kbd> pausa e retoma tudo. Um pontinho discreto na barra da esquerda mostra quando está
          pausado (âmbar) ou esperando você (cinza).
        </p>
        <Toggle
          checked={s.timing.manual}
          onChange={(v) => set('timing', { ...s.timing, manual: v })}
          label="O contato só responde quando eu apertar Page Down (ignora as esperas do roteiro)"
        />
      </div>
    </>
  )
}

// ---------- Editor de mensagem (histórico e roteiro) ----------
function ContentEditor<T extends MsgContent>({ value, onChange }: { value: T; onChange: (v: T) => void }) {
  const up = (patch: Partial<MsgContent>) => onChange({ ...value, ...patch })
  return (
    <div className="cfg-content">
      <select className="cfg-input cfg-kind" value={value.kind} onChange={(e) => up(defaultsFor(e.target.value as MsgKind))}>
        {KINDS.map((k) => (
          <option key={k.v} value={k.v}>
            {k.label}
          </option>
        ))}
      </select>
      {value.kind === 'text' && (
        <textarea className="cfg-input cfg-text" rows={2} value={value.text ?? ''} placeholder="Mensagem (aceita *negrito*, _itálico_ e emojis)" onChange={(e) => up({ text: e.target.value })} />
      )}
      {value.kind === 'image' && (
        <div className="cfg-stack">
          <ImagePicker value={value.imageUrl ?? ''} onChange={(v) => up({ imageUrl: v })} />
          <input className="cfg-input" placeholder="Legenda (opcional)" value={value.text ?? ''} onChange={(e) => up({ text: e.target.value })} />
        </div>
      )}
      {value.kind === 'audio' && (
        <Field label="Duração (segundos)">
          <input className="cfg-input" type="number" min="1" value={value.duration ?? 10} onChange={(e) => up({ duration: +e.target.value })} />
        </Field>
      )}
      {value.kind === 'document' && (
        <div className="cfg-grid3">
          <Field label="Nome do arquivo">
            <input className="cfg-input" value={value.fileName ?? ''} onChange={(e) => up({ fileName: e.target.value })} />
          </Field>
          <Field label="Tamanho">
            <input className="cfg-input" value={value.fileSize ?? ''} onChange={(e) => up({ fileSize: e.target.value })} />
          </Field>
          <Field label="Páginas">
            <input className="cfg-input" type="number" min="1" value={value.pages ?? 1} onChange={(e) => up({ pages: +e.target.value })} />
          </Field>
        </div>
      )}
      {value.kind === 'contact' && (
        <Field label="Nome do contato compartilhado">
          <input className="cfg-input" value={value.contactName ?? ''} onChange={(e) => up({ contactName: e.target.value })} />
        </Field>
      )}
    </div>
  )
}

function defaultsFor(kind: MsgKind): MsgContent {
  switch (kind) {
    case 'image':
      return { kind, imageUrl: sampleImage(0), text: '', duration: undefined }
    case 'audio':
      return { kind, duration: 12 }
    case 'document':
      return { kind, fileName: 'Documento.pdf', fileSize: '1 MB', pages: 3 }
    case 'contact':
      return { kind, contactName: 'Carlos Lima' }
    default:
      return { kind, text: '' }
  }
}

function SenderPick({ value, onChange, s }: { value: Sender; onChange: (v: Sender) => void; s: Scenario }) {
  return (
    <div className="cfg-sender">
      <button className={`cfg-who me ${value === 'me' ? 'on' : ''}`} onClick={() => onChange('me')}>
        {s.me.name || 'Você'}
      </button>
      <button className={`cfg-who them ${value === 'them' ? 'on' : ''}`} onClick={() => onChange('them')}>
        {s.contact.name || 'Contato'}
      </button>
    </div>
  )
}

function ListControls({ i, n, move, remove }: { i: number; n: number; move: (from: number, to: number) => void; remove: () => void }) {
  return (
    <div className="cfg-list-ctrl">
      <button className="cfg-mini" disabled={i === 0} onClick={() => move(i, i - 1)} title="Subir">
        ↑
      </button>
      <button className="cfg-mini" disabled={i === n - 1} onClick={() => move(i, i + 1)} title="Descer">
        ↓
      </button>
      <button className="cfg-mini danger" onClick={remove} title="Remover">
        ✕
      </button>
    </div>
  )
}

function moveItem<T>(arr: T[], from: number, to: number) {
  const next = [...arr]
  const [x] = next.splice(from, 1)
  next.splice(to, 0, x)
  return next
}

function HistoryTab({ items, onChange, s }: { items: HistoryItem[]; onChange: (v: HistoryItem[]) => void; s: Scenario }) {
  const up = (i: number, v: HistoryItem) => onChange(items.map((x, j) => (j === i ? v : x)))
  return (
    <>
      <p className="cfg-intro">Mensagens que já aparecem na conversa quando a apresentação começa. Elas são ordenadas pela data e hora.</p>
      {items.map((h, i) => (
        <div className={`cfg-msg ${h.from}`} key={h.id}>
          <div className="cfg-msg-head">
            <SenderPick value={h.from} onChange={(v) => up(i, { ...h, from: v })} s={s} />
            <select className="cfg-input cfg-small" value={h.daysAgo} onChange={(e) => up(i, { ...h, daysAgo: +e.target.value })}>
              <option value={0}>Hoje</option>
              <option value={1}>Ontem</option>
              {[2, 3, 4, 5, 6, 7, 14, 30].map((d) => (
                <option key={d} value={d}>
                  {d} dias atrás
                </option>
              ))}
            </select>
            <input className="cfg-input cfg-small" type="time" value={h.time} onChange={(e) => up(i, { ...h, time: e.target.value })} />
            <ListControls i={i} n={items.length} move={(a, b) => onChange(moveItem(items, a, b))} remove={() => onChange(items.filter((_, j) => j !== i))} />
          </div>
          <ContentEditor value={h} onChange={(v) => up(i, v)} />
        </div>
      ))}
      <button
        className="cfg-btn"
        onClick={() => {
          const last = items[items.length - 1]
          onChange([...items, { id: uid(), from: last?.from === 'me' ? 'them' : 'me', kind: 'text', text: '', daysAgo: last?.daysAgo ?? 0, time: last?.time ?? '09:00' }])
        }}
      >
        + Adicionar mensagem ao histórico
      </button>
    </>
  )
}

function ScriptTab({ steps, onChange, s }: { steps: ScriptStep[]; onChange: (v: ScriptStep[]) => void; s: Scenario }) {
  const up = (i: number, v: ScriptStep) => onChange(steps.map((x, j) => (j === i ? v : x)))
  return (
    <>
      <p className="cfg-intro">
        A conversa ao vivo, em ordem. As falas do <b>contato</b> acontecem sozinhas (ele lê, fica "digitando..." e responde). As <b>suas</b> falas você digita
        na hora ou aperta <kbd>Tab</kbd> para o texto ser digitado automaticamente. Se o contato começa o roteiro, as primeiras falas dele tocam ao abrir a
        conversa. Quando o roteiro acaba, entram as respostas por palavra-chave.
      </p>
      {s.ai.enabled && (
        <p className="cfg-warn">
          A IA está ligada em Respostas inteligentes, então este roteiro <b>não é usado</b>: o contato responde só com IA. Desligue a IA para usar o roteiro.
        </p>
      )}
      {steps.map((st, i) => (
        <div className={`cfg-msg ${st.from}`} key={st.id}>
          <div className="cfg-msg-head">
            <span className="cfg-step-n">{i + 1}</span>
            <SenderPick value={st.from} onChange={(v) => up(i, { ...st, from: v })} s={s} />
            {st.from === 'them' && (
              <>
                <label className="cfg-inline">
                  espera
                  <input className="cfg-input cfg-num" type="number" min="0" step="0.1" value={st.delay} onChange={(e) => up(i, { ...st, delay: +e.target.value })} />s
                </label>
                <label className="cfg-inline" title="0 = automático pelo tamanho do texto">
                  {st.kind === 'audio' ? 'gravando' : 'digitando'}
                  <input className="cfg-input cfg-num" type="number" min="0" step="0.1" value={st.typing} onChange={(e) => up(i, { ...st, typing: +e.target.value })} />s
                </label>
                <label className="cfg-inline" title="A mensagem do contato aparece como resposta citando a sua última mensagem">
                  <input type="checkbox" checked={!!st.quoteMine} onChange={(e) => up(i, { ...st, quoteMine: e.target.checked || undefined })} />
                  responder citando
                </label>
                <label className="cfg-inline" title="Em vez da espera, a fala só começa quando você apertar Page Down">
                  <input type="checkbox" checked={!!st.waitKey} onChange={(e) => up(i, { ...st, waitKey: e.target.checked || undefined })} />
                  esperar Page Down
                </label>
              </>
            )}
            <ListControls i={i} n={steps.length} move={(a, b) => onChange(moveItem(steps, a, b))} remove={() => onChange(steps.filter((_, j) => j !== i))} />
          </div>
          <ContentEditor value={st} onChange={(v) => up(i, v)} />
        </div>
      ))}
      <div className="cfg-row">
        <button className="cfg-btn" onClick={() => onChange([...steps, { id: uid(), from: 'me', kind: 'text', text: '', delay: 0, typing: 0 }])}>
          + Minha fala
        </button>
        <button className="cfg-btn" onClick={() => onChange([...steps, { id: uid(), from: 'them', kind: 'text', text: '', delay: 1, typing: 0 }])}>
          + Fala do contato
        </button>
      </div>
    </>
  )
}

function RepliesTab({ s, set, lastAiError }: { s: Scenario; set: <K extends keyof Scenario>(k: K, v: Scenario[K]) => void; lastAiError: string | null }) {
  const [test, setTest] = useState<{ state: 'idle' | 'loading' | 'ok' | 'err'; text: string }>({ state: 'idle', text: '' })
  const rules = s.rules
  const upRule = (i: number, r: Rule) => set('rules', rules.map((x, j) => (j === i ? r : x)))

  const runTest = async () => {
    setTest({ state: 'loading', text: '' })
    try {
      const res = await fetch('/api/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: s.ai.provider, model: s.ai.geminiModel, persona: s.ai.persona, context: s.ai.context, contactName: s.contact.name, meName: s.me.name, maxBubbles: s.ai.maxBubbles, history: [{ from: 'me', text: 'Oi! Tudo bem?' }] }),
      })
      const data = (await res.json().catch(() => ({ error: `Servidor da IA indisponível em /api/reply (HTTP ${res.status}).` }))) as { messages?: string[]; error?: string }
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`)
      setTest({ state: 'ok', text: (data.messages ?? []).join('  /  ') })
    } catch (e) {
      setTest({ state: 'err', text: e instanceof Error ? e.message : String(e) })
    }
  }

  return (
    <>
      <div className="cfg-card">
        <h3>Respostas por palavra-chave</h3>
        <p className="cfg-intro">
          Usadas quando o roteiro termina (ou entre falas suas sem resposta no roteiro). Funcionam sem internet.
          {s.ai.enabled && <b> Com a IA ligada, elas não são usadas.</b>}
        </p>
        {rules.map((r, i) => (
          <div className="cfg-rule" key={r.id}>
            <Field label="Se a mensagem contiver" hint="separe por vírgulas">
              <input className="cfg-input" value={r.keywords} onChange={(e) => upRule(i, { ...r, keywords: e.target.value })} />
            </Field>
            <Field label="Responder">
              <input className="cfg-input" value={r.reply} onChange={(e) => upRule(i, { ...r, reply: e.target.value })} />
            </Field>
            <button className="cfg-mini danger" onClick={() => set('rules', rules.filter((_, j) => j !== i))} title="Remover">
              ✕
            </button>
          </div>
        ))}
        <button className="cfg-btn" onClick={() => set('rules', [...rules, { id: uid(), keywords: '', reply: '' }])}>
          + Regra
        </button>
      </div>
      <div className="cfg-card">
        <h3>IA</h3>
        <Toggle
          checked={s.ai.enabled}
          onChange={(v) => set('ai', { ...s.ai, enabled: v })}
          label="O contato responde com IA (tem prioridade: o Roteiro e as palavras-chave são ignorados)"
        />
        <Field label="Qual IA">
          <div className="cfg-row" role="radiogroup">
            {(
              [
                ['claude', 'Claude (Anthropic)'],
                ['gemini', 'Gemini (Google)'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                role="radio"
                aria-checked={s.ai.provider === k}
                className={`cfg-seg ${s.ai.provider === k ? 'on' : ''}`}
                onClick={() => set('ai', { ...s.ai, provider: k })}
              >
                {label}
              </button>
            ))}
          </div>
        </Field>
        {s.ai.provider === 'gemini' && (
          <Field label="Modelo do Gemini" hint="Vazio usa gemini-3.5-flash-lite (rápido e barato). Ex.: gemini-4-hydrogen, gemini-4-carbon.">
            <input
              className="cfg-input"
              value={s.ai.geminiModel}
              placeholder="gemini-3.5-flash-lite"
              onChange={(e) => set('ai', { ...s.ai, geminiModel: e.target.value })}
            />
          </Field>
        )}
        <Field label="Quem é o contato e como ele se comporta" hint="Escreva como se estivesse explicando o personagem para um ator.">
          <textarea className="cfg-input cfg-text" rows={5} value={s.ai.persona} onChange={(e) => set('ai', { ...s.ai, persona: e.target.value })} />
        </Field>
        <ContextField value={s.ai.context} onChange={(v) => set('ai', { ...s.ai, context: v })} />
        <Field label="Máximo de mensagens por resposta">
          <input className="cfg-input cfg-num" type="number" min="1" max="6" value={s.ai.maxBubbles} onChange={(e) => set('ai', { ...s.ai, maxBubbles: +e.target.value })} />
        </Field>
        <div className="cfg-row">
          <button className="cfg-btn" onClick={runTest} disabled={test.state === 'loading'}>
            {test.state === 'loading' ? 'Testando…' : 'Testar IA'}
          </button>
          {test.state === 'ok' && <span className="cfg-ok">✓ {test.text}</span>}
          {test.state === 'err' && <span className="cfg-err">{test.text}</span>}
        </div>
        {lastAiError && test.state === 'idle' && <p className="cfg-err">Último erro na conversa: {lastAiError}</p>}
        <p className="cfg-hint">
          A chamada passa pelo servidor local do Vite; a credencial nunca vai para o navegador.{' '}
          {s.ai.provider === 'gemini' ? (
            <>
              Para o Gemini, coloque <code>GEMINI_API_KEY=...</code> em <code>.env.local</code> (chave criada no Google AI Studio) e reinicie o{' '}
              <code>npm run dev</code>.
            </>
          ) : (
            <>
              Para o Claude, rode <code>ant auth login</code> ou coloque <code>ANTHROPIC_API_KEY=...</code> em <code>.env.local</code> e reinicie o{' '}
              <code>npm run dev</code>.
            </>
          )}
        </p>
      </div>
    </>
  )
}

/** Contexto longo da IA: texto livre ou carregado de um arquivo de texto. */
function ContextField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const words = value.trim() ? value.trim().split(/\s+/).length : 0
  return (
    <div className="cfg-field">
      <span className="cfg-label">Contexto</span>
      <textarea
        className="cfg-input cfg-text cfg-context"
        rows={12}
        value={value}
        placeholder={'Cole aqui o que a IA precisa saber para responder: informações da empresa, produtos e preços, perguntas frequentes, políticas, roteiro de atendimento, histórico do cliente...'}
        onChange={(e) => onChange(e.target.value)}
      />
      <div className="cfg-row cfg-context-bar">
        <span className="cfg-hint">
          {value.length.toLocaleString('pt-BR')} caracteres · {words.toLocaleString('pt-BR')} palavras. Aceita textos longos; a IA consulta o contexto a cada resposta.
        </span>
        <button className="cfg-btn small" onClick={() => fileRef.current?.click()}>
          Carregar de arquivo (.txt, .md)
        </button>
        {value && (
          <button className="cfg-btn small ghost" onClick={() => onChange('')}>
            Limpar
          </button>
        )}
      </div>
      {msg && <span className="cfg-hint">{msg}</span>}
      <input
        ref={fileRef}
        type="file"
        accept=".txt,.md,.markdown,.csv,.json,text/plain,text/markdown"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          const text = await f.text()
          onChange(value.trim() ? `${value.trimEnd()}\n\n${text}` : text)
          setMsg(`"${f.name}" adicionado ao contexto.`)
        }}
      />
    </div>
  )
}

function OthersTab({ items, onChange }: { items: OtherChat[]; onChange: (v: OtherChat[]) => void }) {
  const up = (i: number, v: OtherChat) => onChange(items.map((x, j) => (j === i ? v : x)))
  return (
    <>
      <p className="cfg-intro">Conversas de enfeite na lista da esquerda. Ao clicar, abrem com a última mensagem.</p>
      {items.map((c, i) => (
        <div className="cfg-msg" key={c.id}>
          <div className="cfg-msg-head">
            <Avatar name={c.name} src={c.avatar} size={36} />
            <input className="cfg-input" style={{ flex: 1 }} value={c.name} placeholder="Nome" onChange={(e) => up(i, { ...c, name: e.target.value })} />
            <input className="cfg-input cfg-small" value={c.time} placeholder="Horário" onChange={(e) => up(i, { ...c, time: e.target.value })} />
            <ListControls i={i} n={items.length} move={(a, b) => onChange(moveItem(items, a, b))} remove={() => onChange(items.filter((_, j) => j !== i))} />
          </div>
          <div className="cfg-grid2">
            <Field label="Última mensagem">
              <input className="cfg-input" value={c.lastMessage} onChange={(e) => up(i, { ...c, lastMessage: e.target.value })} />
            </Field>
            <Field label="Não lidas">
              <input className="cfg-input cfg-num" type="number" min="0" value={c.unread} onChange={(e) => up(i, { ...c, unread: +e.target.value })} />
            </Field>
          </div>
          <div className="cfg-row">
            <Toggle checked={c.fromMe} onChange={(v) => up(i, { ...c, fromMe: v })} label="Última mensagem foi minha" />
            <Toggle checked={c.muted} onChange={(v) => up(i, { ...c, muted: v })} label="Silenciada" />
          </div>
          <Field label="Foto">
            <ImagePicker round value={c.avatar} onChange={(v) => up(i, { ...c, avatar: v })} />
          </Field>
        </div>
      ))}
      <button className="cfg-btn" onClick={() => onChange([...items, { id: uid(), name: 'Novo contato', avatar: '', lastMessage: 'Oi!', time: 'Ontem', unread: 0, muted: false, fromMe: false, pinned: false }])}>
        + Conversa
      </button>
    </>
  )
}

function FileTab({ s, onLoad }: { s: Scenario; onLoad: (s: Scenario) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const exportFile = () => {
    const blob = new Blob([JSON.stringify(s, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `cenario-${(s.contact.name || 'whatsapp').toLowerCase().replace(/\s+/g, '-')}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  return (
    <>
      <div className="cfg-card">
        <h3>Exportar</h3>
        <p className="cfg-intro">Salve o cenário num arquivo .json para reutilizar ou levar para outro computador.</p>
        <button className="cfg-btn" onClick={exportFile}>
          Baixar cenário (.json)
        </button>
      </div>
      <div className="cfg-card">
        <h3>Importar</h3>
        <button className="cfg-btn" onClick={() => ref.current?.click()}>
          Carregar cenário de um arquivo
        </button>
        {msg && <p className="cfg-hint">{msg}</p>}
        <input
          ref={ref}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            try {
              // Campos que o arquivo não tem (versões antigas) entram com o valor padrão.
              const parsed = normalizeScenario(JSON.parse(await f.text()))
              if (!parsed) throw new Error('não é um cenário deste app')
              onLoad(parsed)
              setMsg(`Carregado: ${f.name}. Clique em "Salvar" para aplicar.`)
            } catch (err) {
              setMsg(`Arquivo inválido: ${err instanceof Error ? err.message : String(err)}`)
            }
          }}
        />
      </div>
      <div className="cfg-card">
        <h3>Recomeçar</h3>
        <div className="cfg-row">
          <button
            className="cfg-btn ghost"
            onClick={() => {
              onLoad(defaultScenario())
              setMsg('Tudo limpo: sem contato, conversas, roteiro ou regras. Clique em "Salvar" para aplicar.')
            }}
          >
            Limpar tudo (cenário vazio)
          </button>
          <button
            className="cfg-btn ghost"
            onClick={() => {
              onLoad(exampleScenario())
              setMsg('Cenário de exemplo carregado. Clique em "Salvar" para aplicar.')
            }}
          >
            Carregar cenário de exemplo
          </button>
        </div>
      </div>
    </>
  )
}
