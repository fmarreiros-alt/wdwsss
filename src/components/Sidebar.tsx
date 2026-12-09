import { useState } from 'react'
import { IcAdd, IcBlock, IcArchive, IcBellOff, IcCheck, IcChevronDown, IcClock, IcDoc, IcImage, IcMicFilled, IcMore, IcNewChat, IcPerson, IcRead, IcSearch } from '../icons'
import type { MsgKind, Status } from '../types'
import { Avatar } from './Avatar'
import { SideMenu } from './SidePanels'

export interface ListEntry {
  id: string
  name: string
  avatar: string
  time: string
  preview: string
  previewKind?: MsgKind | 'deleted'
  /** Prévia de mensagem minha: mostra os tiques. */
  tick?: Status | null
  unread: number
  muted: boolean
  /** "digitando..." / "gravando áudio..." em verde. */
  activity?: string
  group?: boolean
}

interface Props {
  entries: ListEntry[]
  activeId: string | null
  onSelect: (id: string) => void
  onStarred: () => void
  onMarkAllRead: () => void
  /** Lista vazia: abre as Configurações. */
  onConfigure: () => void
}

const FILTERS = ['Tudo', 'Não lidas', 'Favoritas', 'Grupos'] as const

function Tick({ status }: { status: Status }) {
  if (status === 'pending') return <IcClock size={16} />
  if (status === 'sent') return <IcCheck size={18} />
  return <IcRead size={18} className={status === 'read' ? 'tick-read' : undefined} />
}

function KindIcon({ kind }: { kind?: MsgKind | 'deleted' }) {
  if (kind === 'deleted') return <IcBlock size={16} />
  if (kind === 'image') return <IcImage size={16} />
  if (kind === 'audio') return <IcMicFilled size={16} />
  if (kind === 'document') return <IcDoc size={16} />
  if (kind === 'contact') return <IcPerson size={16} />
  return null
}

export function Sidebar({ entries, activeId, onSelect, onStarred, onMarkAllRead, onConfigure }: Props) {
  const [menu, setMenu] = useState<DOMRect | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('Tudo')

  const unreadCount = entries.filter((e) => e.unread > 0).length
  const groupCount = entries.filter((e) => e.group).length
  const q = query.trim().toLowerCase()
  const visible = entries.filter((e) => {
    if (q && !e.name.toLowerCase().includes(q) && !e.preview.toLowerCase().includes(q)) return false
    if (filter === 'Não lidas') return e.unread > 0 || e.id === activeId
    if (filter === 'Grupos') return !!e.group
    if (filter === 'Favoritas') return false
    return true
  })

  return (
    <aside className="side">
      <header className="side-header">
        <div className="side-title">WhatsApp</div>
        <button
          className={`icon-btn ${menu ? 'pressed' : ''}`}
          title="Mais opções"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            setMenu((m) => (m ? null : r))
          }}
        >
          <IcMore />
        </button>
        {menu && <SideMenu anchor={menu} onClose={() => setMenu(null)} onStarred={onStarred} onMarkAllRead={onMarkAllRead} />}
        <button className="icon-btn green" title="Nova conversa">
          <IcNewChat />
        </button>
      </header>
      <label className="search">
        <IcSearch />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Pesquisar ou começar uma nova conversa" />
      </label>
      <div className="chips">
        {FILTERS.map((f) => {
          const n = f === 'Não lidas' ? unreadCount : f === 'Grupos' ? groupCount : 0
          return (
            <button key={f} className={`chip ${filter === f ? 'selected' : ''}`} onClick={() => setFilter(f)}>
              {f}
              {n > 0 && <span>{n}</span>}
            </button>
          )
        })}
        <button className="chip round" title="Nova lista">
          <IcAdd size={18} />
        </button>
      </div>
      <div className="chat-list">
        {entries.length === 0 && (
          <div className="list-empty">
            <p>Nenhuma conversa ainda</p>
            <button onClick={onConfigure}>
              Configurar conversa (Ctrl+,)
            </button>
          </div>
        )}
        {filter === 'Tudo' && !q && entries.length > 0 && (
          <div className="archived">
            <IcArchive size={20} />
            Arquivadas
          </div>
        )}
        {visible.map((e) => (
          <div
            key={e.id}
            className={`chat-row ${e.id === activeId ? 'selected' : ''}`}
            onClick={() => onSelect(e.id)}
            role="row"
          >
            <div className="avatar-cell">
              <Avatar name={e.name} src={e.avatar} size={49} group={e.group} />
            </div>
            <div className="body">
              <div className="row-line">
                <span className="row-name">{e.name}</span>
                <span className={`row-time ${e.unread > 0 && !e.muted ? 'unread' : ''}`}>{e.time}</span>
              </div>
              <div className="row-line">
                {e.activity ? (
                  <span className="row-msg typing">
                    <span className="txt">{e.activity}</span>
                  </span>
                ) : (
                  <span className="row-msg">
                    {e.tick && <Tick status={e.tick} />}
                    <KindIcon kind={e.previewKind} />
                    <span className="txt">{e.preview}</span>
                  </span>
                )}
                <span className="row-icons">
                  {e.muted && <IcBellOff size={16} />}
                  {e.unread > 0 && <span className={`unread-badge ${e.muted ? 'muted' : ''}`}>{e.unread}</span>}
                  <span className="row-chevron">
                    <IcChevronDown size={20} />
                  </span>
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </aside>
  )
}
