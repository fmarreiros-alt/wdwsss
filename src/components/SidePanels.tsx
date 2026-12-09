import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
  IcAccountCircle,
  IcAddAPhoto,
  IcAlternateEmail,
  IcBack,
  IcCall,
  IcCheckBox,
  IcChat,
  IcChevronRight,
  IcClose,
  IcContentCopy,
  IcCurrencyReal,
  IcDone,
  IcEdit,
  IcGroupAdd,
  IcHelp,
  IcKey,
  IcKeyboard,
  IcLightbulb,
  IcLock,
  IcLogout,
  IcMore,
  IcNotifications,
  IcSearch,
  IcStar,
} from '../icons'
import type { Scenario } from '../types'
import { Avatar } from './Avatar'
import { StarredList, type StarredItem } from './StarredList'

// ---------- Menu "⋮" da lista de conversas ----------
export function SideMenu({
  anchor,
  onClose,
  onStarred,
  onMarkAllRead,
}: {
  anchor: DOMRect
  onClose: () => void
  onStarred: () => void
  onMarkAllRead: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [closing, setClosing] = useState(false)
  const [left, setLeft] = useState<number | null>(null)
  const close = () => {
    setClosing(true)
    setTimeout(onClose, 140)
  }
  useLayoutEffect(() => {
    const w = ref.current!.getBoundingClientRect().width
    setLeft(Math.max(8, anchor.right - w))
  }, [anchor])
  useEffect(() => {
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && close()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('mousedown', onDown, true)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onDown, true)
      window.removeEventListener('keydown', onKey)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const items: { label: string; icon: ReactNode; on?: () => void }[] = [
    { label: 'Novo grupo', icon: <IcGroupAdd /> },
    { label: 'Mensagens favoritas', icon: <IcStar /> },
    { label: 'Selecionar conversas', icon: <IcCheckBox /> },
    { label: 'Marcar todas como lidas', icon: <IcChat size={18} />, on: onMarkAllRead },
    { label: 'Bloqueio do app', icon: <IcLock size={18} /> },
    { label: 'Desconectar', icon: <IcLogout size={18} /> },
  ]
  items[1].on = onStarred
  return (
    <div
      ref={ref}
      className={`popover msg-menu side-menu ${closing ? 'closing' : ''}`}
      style={{ left: left ?? anchor.right, top: anchor.bottom + 4, visibility: left === null ? 'hidden' : undefined }}
      role="menu"
    >
      {items.map((it) => (
        <button
          key={it.label}
          className="menu-item"
          role="menuitem"
          onClick={() => {
            it.on?.()
            close()
          }}
        >
          <span className="mi-icon">{it.icon}</span>
          {it.label}
        </button>
      ))}
    </div>
  )
}

// ---------- Mensagens favoritas (na coluna da esquerda) ----------
export function StarredPanel({
  items,
  meName,
  meAvatar,
  onBack,
  onOpen,
  onOpenImage,
  onUnstarAll,
}: {
  items: StarredItem[]
  meName: string
  meAvatar: string
  onBack: () => void
  onOpen: (it: StarredItem) => void
  onOpenImage: (src: string) => void
  onUnstarAll: () => void
}) {
  const [q, setQ] = useState('')
  const [menu, setMenu] = useState(false)
  const query = q.trim().toLowerCase()
  const shown = query
    ? items.filter((it) => [it.m.text, it.m.fileName, it.m.contactName, it.chatName].some((t) => t?.toLowerCase().includes(query)))
    : items
  return (
    <aside className="side side-panel" aria-label="Mensagens favoritas">
      <header className="panel-header">
        <button className="icon-btn" aria-label="Voltar" onClick={onBack}>
          <IcBack />
        </button>
        <span className="panel-title">Mensagens favoritas</span>
        <span className="panel-more">
          <button className="icon-btn" aria-label="Mais opções" onClick={() => setMenu((v) => !v)} disabled={items.length === 0}>
            <IcMore />
          </button>
          {menu && (
            <div className="popover msg-menu panel-menu" role="menu">
              <button
                className="menu-item"
                role="menuitem"
                onClick={() => {
                  setMenu(false)
                  onUnstarAll()
                }}
              >
                Desfavoritar todas
              </button>
            </div>
          )}
        </span>
      </header>
      <label className="search panel-search">
        <IcSearch size={20} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pesquisar" />
      </label>
      <div className="panel-scroll">
        <StarredList items={shown} meName={meName} meAvatar={meAvatar} onOpen={onOpen} onOpenImage={onOpenImage} />
      </div>
    </aside>
  )
}

// ---------- Configurações (clique na sua foto) ----------
const SETTINGS = [
  { key: 'profile', icon: <IcAccountCircle />, label: 'Perfil', sub: 'Nome, foto do perfil, nome de usuário' },
  { key: 'account', icon: <IcKey />, label: 'Conta', sub: 'Notificações de segurança, dados da conta' },
  { key: 'privacy', icon: <IcLock />, label: 'Privacidade', sub: 'Contatos bloqueados, mensagens temporárias' },
  { key: 'chats', icon: <IcChat />, label: 'Conversas', sub: 'Tema, papel de parede, configurações de conversas' },
  { key: 'notif', icon: <IcNotifications />, label: 'Notificações', sub: 'Mensagens, grupos, ligações, sons' },
  { key: 'pay', icon: <IcCurrencyReal />, label: 'Pagamentos', sub: 'Transações, informações de pagamento' },
  { key: 'keys', icon: <IcKeyboard />, label: 'Atalhos do teclado', sub: 'Ações rápidas' },
  { key: 'help', icon: <IcHelp />, label: 'Ajuda e feedback', sub: 'Central de Ajuda, fale conosco, Política de Privacidade' },
] as const

export function SettingsPanel({ me, onProfile }: { me: Scenario['me']; onProfile: () => void }) {
  const [q, setQ] = useState('')
  const [tip, setTip] = useState(true)
  const query = q.trim().toLowerCase()
  const rows = SETTINGS.filter((r) => !query || `${r.label} ${r.sub}`.toLowerCase().includes(query))
  return (
    <aside className="side side-panel settings-panel" aria-label="Configurações">
      <header className="panel-header settings-header">
        <span className="settings-title">{me.name || 'Você'}</span>
      </header>
      <label className="search panel-search settings-search">
        <IcSearch size={20} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pesquisar" />
      </label>
      <div className="panel-scroll">
        {!query && tip && (
          <div className="settings-tip">
            <IcLightbulb />
            <div>
              <strong>Escolha suas notificações</strong>
              <p>
                Receba notificações de mensagens, grupos ou atualizações de status. <button className="tip-link">Escolher agora</button>
              </p>
            </div>
            <button className="icon-btn" aria-label="Fechar" onClick={() => setTip(false)}>
              <IcClose />
            </button>
          </div>
        )}
        {!query && (
          <div className="settings-me">
            <button className="settings-about" onClick={onProfile}>
              {me.about || 'Disponível'}
            </button>
            <button className="settings-photo" onClick={onProfile} aria-label="Perfil">
              <ProfilePhoto src={me.avatar} name={me.name} size={120} />
            </button>
          </div>
        )}
        <div className="settings-list">
          {rows.map((r) => (
            <div className="info-row-wrap settings-row-wrap" key={r.key}>
              <button className="settings-row" onClick={r.key === 'profile' ? onProfile : undefined}>
                <span className="settings-icon">{r.icon}</span>
                <span className="settings-text">
                  <span>{r.label}</span>
                  <span className="info-row-sub">{r.sub}</span>
                </span>
              </button>
            </div>
          ))}
          {(!query || 'desconectar'.includes(query)) && (
            <div className="info-row-wrap settings-row-wrap">
              <button className="settings-row danger">
                <span className="settings-icon">
                  <IcLogout />
                </span>
                <span className="settings-text">
                  <span>Desconectar</span>
                </span>
              </button>
            </div>
          )}
          <div className="info-sep">
            <div />
          </div>
        </div>
      </div>
    </aside>
  )
}

/** Foto do perfil; sem foto, o círculo verde com o bonequinho (como no WhatsApp). */
function ProfilePhoto({ src, name, size }: { src: string; name: string; size: number }) {
  if (src) return <Avatar name={name} src={src} size={size} />
  return (
    <span className="profile-placeholder" style={{ width: size, height: size }}>
      <svg viewBox="0 0 24 24" width={size * 0.45} height={size * 0.45} fill="currentColor" aria-hidden="true">
        <path d="M12 12c-1.1 0-2.04-.4-2.82-1.18A3.85 3.85 0 0 1 8 8c0-1.1.4-2.04 1.18-2.83A3.85 3.85 0 0 1 12 4c1.1 0 2.04.4 2.82 1.17A3.85 3.85 0 0 1 16 8c0 1.1-.4 2.04-1.18 2.82A3.85 3.85 0 0 1 12 12Zm-6 8c-.55 0-1.02-.2-1.41-.59-.4-.39-.59-.86-.59-1.41v-.8c0-.57.15-1.09.44-1.56a2.9 2.9 0 0 1 1.16-1.09 13.76 13.76 0 0 1 9.65-1.16c1.07.26 2.12.64 3.15 1.16.48.25.87.61 1.16 1.09.3.47.44 1 .44 1.56v.8c0 .55-.2 1.02-.59 1.41-.39.4-.86.59-1.41.59H6Z" />
      </svg>
    </span>
  )
}

// ---------- Perfil ----------
function EditableField({ label, value, max, onSave }: { label: string; value: string; max: number; onSave: (v: string) => void }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const inputRef = useRef<HTMLInputElement>(null)
  const start = () => {
    setDraft(value)
    setEditing(true)
    requestAnimationFrame(() => inputRef.current?.select())
  }
  const commit = () => {
    const v = draft.trim()
    if (v) onSave(v)
    setEditing(false)
  }
  return (
    <section className="profile-section">
      <span className="info-label">{label}</span>
      {editing ? (
        <div className="profile-edit">
          <input
            ref={inputRef}
            value={draft}
            maxLength={max}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit()
              if (e.key === 'Escape') setEditing(false)
            }}
            onBlur={commit}
          />
          <span className="profile-count">{max - draft.length}</span>
          <button className="icon-btn" aria-label="Salvar" onMouseDown={(e) => e.preventDefault()} onClick={commit}>
            <IcDone />
          </button>
        </div>
      ) : (
        <div className="profile-value">
          <span>{value}</span>
          <button className="icon-btn" aria-label={`Editar ${label.toLowerCase()}`} onClick={start}>
            <IcEdit />
          </button>
        </div>
      )}
    </section>
  )
}

export function ProfilePanel({ me, onBack, onChange }: { me: Scenario['me']; onBack: () => void; onChange: (me: Scenario['me']) => void }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [copied, setCopied] = useState(false)
  const pickPhoto = (f: File | undefined) => {
    if (!f) return
    const r = new FileReader()
    r.onload = () => onChange({ ...me, avatar: String(r.result) })
    r.readAsDataURL(f)
  }
  return (
    <aside className="side side-panel profile-panel" aria-label="Perfil">
      <header className="panel-header">
        <button className="icon-btn" aria-label="Voltar" onClick={onBack}>
          <IcBack />
        </button>
        <span className="panel-title">Editar perfil</span>
      </header>
      <div className="panel-scroll">
        <div className="profile-photo-wrap">
          <button className={`profile-photo ${me.avatar ? 'has-photo' : ''}`} onClick={() => fileRef.current?.click()} aria-label="Alterar foto do perfil">
            {me.avatar ? (
              <>
                <Avatar name={me.name} src={me.avatar} size={120} />
                <span className="profile-photo-hover">
                  <IcAddAPhoto />
                  Alterar foto do perfil
                </span>
              </>
            ) : (
              <span className="profile-placeholder" style={{ width: 120, height: 120 }}>
                <IcAddAPhoto size={54} />
              </span>
            )}
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => pickPhoto(e.target.files?.[0])} />
        </div>
        <EditableField label="Recado" value={me.about || 'Disponível'} max={139} onSave={(v) => onChange({ ...me, about: v })} />
        <EditableField label="Nome" value={me.name || 'Você'} max={25} onSave={(v) => onChange({ ...me, name: v })} />
        {me.username && (
          <section className="profile-section flat">
            <span className="info-label">Nome de usuário reservado</span>
            <div className="profile-line">
              <IcAlternateEmail />
              <span>{me.username}</span>
              <span className="profile-trail">
                <IcChevronRight />
              </span>
            </div>
          </section>
        )}
        <section className="profile-section flat">
          <span className="info-label">Telefone</span>
          <div className="profile-line">
            <IcCall />
            <span>{me.phone}</span>
            <button
              className="icon-btn profile-trail"
              aria-label={copied ? 'Copiado' : 'Copiar telefone'}
              title={copied ? 'Copiado' : 'Copiar'}
              onClick={() => {
                void navigator.clipboard?.writeText(me.phone).catch(() => {})
                setCopied(true)
                setTimeout(() => setCopied(false), 1500)
              }}
            >
              {copied ? <IcDone /> : <IcContentCopy />}
            </button>
          </div>
        </section>
      </div>
    </aside>
  )
}
