import { useState, type ReactNode } from 'react'
import {
  IcBack,
  IcBellOffOutline,
  IcBlock,
  IcChevronRight,
  IcClose,
  IcDelete,
  IcDisappearing,
  IcDoNotDisturb,
  IcFavorite,
  IcLockOutline,
  IcPalette,
  IcPermMedia,
  IcSave,
  IcSecurity,
  IcStar,
  IcSwitchAccount,
  IcThumbDown,
  IcEdit,
  IcFastForward,
  IcInfoOutline,
  IcNotifications,
  PdfIcon,
} from '../icons'
import type { Message } from '../types'
import { dayLabel } from '../utils'
import { Avatar } from './Avatar'
import { ConfirmDialog } from './Dialog'
import { StarredList } from './StarredList'

export interface ContactInfoProps {
  name: string
  avatar: string
  phone: string
  about: string
  messages: Message[]
  muted: boolean
  blocked: boolean
  onToggleMute: () => void
  onSetBlocked: (blocked: boolean) => void
  onClear: () => void
  onDeleteChat: () => void
  /** Conta comercial verificada pela Meta. */
  verified?: boolean
  /** Perfil comercial: muda o layout do painel. */
  business?: { username: string; category: string; description: string; website: string }
}

interface Props extends ContactInfoProps {
  closing: boolean
  onClose: () => void
  onOpenImage: (src: string) => void
  /** Rola a conversa até a mensagem. */
  onJump: (id: string) => void
  meName: string
  meAvatar: string
}

const LINK = /(https?:\/\/[^\s]+|www\.[^\s]+)/g

type Confirm = 'clear' | 'block' | 'delete' | null

/** Painel "Dados do contato", à direita da conversa. */
export function ContactInfo(p: Props) {
  const [view, setView] = useState<'main' | 'media' | 'starred'>('main')
  const [tab, setTab] = useState<'media' | 'docs' | 'links'>('media')
  const [confirm, setConfirm] = useState<Confirm>(null)

  const live = p.messages.filter((m) => !m.deleted)
  const images = live.filter((m) => m.kind === 'image' && m.imageUrl)
  const docs = live.filter((m) => m.kind === 'document')
  const links = live.flatMap((m) => (m.kind === 'text' && m.text ? [...m.text.matchAll(LINK)].map((x) => ({ m, url: x[0] })) : []))
  const total = images.length + docs.length + links.length
  const recent = [...images, ...docs].sort((a, b) => b.at - a.at).slice(0, 3)
  const starred = live.filter((m) => m.starred).sort((a, b) => b.at - a.at)

  const openMedia = (t: typeof tab) => {
    setTab(t)
    setView('media')
  }

  return (
    <aside className={`info-panel ${p.closing ? 'closing' : ''}`} aria-label="Dados do contato">
      {view === 'main' ? (
        <>
          <header className="info-header">
            <button className="icon-btn" aria-label="Fechar" onClick={p.onClose}>
              <IcClose />
            </button>
            <span className="info-title">Dados do contato</span>
            {p.business && (
              <button className="icon-btn info-edit" aria-label="Editar">
                <IcEdit />
              </button>
            )}
          </header>
          {p.business ? (
            <BusinessMain {...p} business={p.business} total={total} onMedia={() => openMedia('media')} onStarred={() => setView('starred')} onConfirm={setConfirm} />
          ) : (
          <div className="info-scroll">
            <section className="info-hero">
              <button className="info-avatar" onClick={() => p.avatar && p.onOpenImage(p.avatar)} aria-label="Ver foto do perfil">
                <Avatar name={p.name} src={p.avatar} size={120} />
              </button>
              <h2>{p.name}</h2>
              {p.phone && <p>{p.phone}</p>}
            </section>

            {p.about && (
              <section className="info-about">
                <span className="info-label">Recado</span>
                <span>{p.about}</span>
              </section>
            )}
            <Sep />

            <Row icon={<IcPermMedia />} label="Mídia, links e docs" onClick={() => openMedia('media')} trail={<span className="info-count">{total}</span>} />
            {recent.length > 0 && (
              <div className="info-thumbs">
                {recent.map((m) =>
                  m.kind === 'image' ? (
                    <button key={m.id} className="info-thumb" onClick={() => p.onOpenImage(m.imageUrl!)}>
                      <img src={m.imageUrl} alt="" draggable={false} />
                    </button>
                  ) : (
                    <button key={m.id} className="info-thumb doc" onClick={() => openMedia('docs')}>
                      <PdfIcon />
                      <span>{m.fileName}</span>
                    </button>
                  ),
                )}
              </div>
            )}
            <Sep />

            <Row
              icon={<IcStar size={24} />}
              label="Mensagens favoritas"
              onClick={() => setView('starred')}
              trail={
                <>
                  {starred.length > 0 && <span className="info-count">{starred.length}</span>}
                  <IcChevronRight />
                </>
              }
            />
            <Row
              icon={<IcBellOffOutline />}
              label="Silenciar notificações"
              onClick={p.onToggleMute}
              trail={<span className={`wa-switch ${p.muted ? 'on' : ''}`} role="switch" aria-checked={p.muted} />}
            />
            <Row icon={<IcDisappearing />} label="Mensagens temporárias" sub="Desativadas" />
            <Row icon={<IcSecurity />} label="Conversa restrita" sub="Desativada" />
            <Row icon={<IcPalette />} label="Tema da conversa" />
            <Row
              icon={<IcLockOutline />}
              label="Criptografia"
              sub="As mensagens são protegidas com a criptografia de ponta a ponta. Clique para confirmar."
            />
            <Sep />

            <Row icon={<IcFavorite />} label="Adicionar aos favoritos" />
            <Row icon={<IcSwitchAccount />} label="Adicionar à lista" />
            <Row icon={<IcSave size={24} />} label="Exportar conversa" />
            <Row danger icon={<IcDoNotDisturb />} label="Limpar conversa" onClick={() => setConfirm('clear')} />
            <Row
              danger={!p.blocked}
              icon={<IcBlock size={24} />}
              label={p.blocked ? `Desbloquear ${p.name}` : `Bloquear ${p.name}`}
              onClick={() => (p.blocked ? p.onSetBlocked(false) : setConfirm('block'))}
            />
            <Row danger icon={<IcThumbDown />} label={`Denunciar ${p.name}`} />
            <Row danger icon={<IcDelete size={24} />} label="Apagar conversa" onClick={() => setConfirm('delete')} />
          </div>
          )}
        </>
      ) : view === 'starred' ? (
        <>
          <header className="info-header">
            <button className="icon-btn" aria-label="Voltar" onClick={() => setView('main')}>
              <IcBack />
            </button>
            <span className="info-title">Mensagens favoritas</span>
          </header>
          <div className="info-scroll starred-scroll">
            <StarredList
              items={starred.map((m) => ({ chatId: 'here', chatName: p.name, chatAvatar: p.avatar, m }))}
              meName={p.meName}
              meAvatar={p.meAvatar}
              onOpen={(it) => p.onJump(it.m.id)}
              onOpenImage={p.onOpenImage}
            />
          </div>
        </>
      ) : (
        <MediaView
          tab={tab}
          setTab={setTab}
          images={images}
          docs={docs}
          links={links}
          onBack={() => setView('main')}
          onOpenImage={p.onOpenImage}
        />
      )}

      {confirm === 'clear' && (
        <ConfirmDialog
          title="Limpar esta conversa?"
          onCancel={() => setConfirm(null)}
          actions={[{ label: 'Limpar conversa', primary: true, danger: true, onClick: () => (setConfirm(null), p.onClear()) }]}
        >
          Esta conversa ficará vazia, mas continuará na sua lista de conversas.
        </ConfirmDialog>
      )}
      {confirm === 'block' && (
        <ConfirmDialog
          title={`Bloquear ${p.name}?`}
          onCancel={() => setConfirm(null)}
          actions={[{ label: 'Bloquear', primary: true, danger: true, onClick: () => (setConfirm(null), p.onSetBlocked(true)) }]}
        >
          Contatos bloqueados não poderão ligar ou enviar mensagens para você. Este contato não será notificado.
        </ConfirmDialog>
      )}
      {confirm === 'delete' && (
        <ConfirmDialog
          title="Apagar esta conversa?"
          onCancel={() => setConfirm(null)}
          actions={[{ label: 'Apagar conversa', primary: true, danger: true, onClick: () => (setConfirm(null), p.onDeleteChat()) }]}
        />
      )}
    </aside>
  )
}

/** Corpo do painel para conta comercial (medido no WhatsApp Web). */
function BusinessMain(
  p: Props & {
    business: NonNullable<ContactInfoProps['business']>
    total: number
    onMedia: () => void
    onStarred: () => void
    onConfirm: (c: Confirm) => void
  },
) {
  const b = p.business
  const site = b.website.trim()
  const href = site && (site.startsWith('http') ? site : `https://${site}`)
  return (
    <div className="info-scroll">
      <section className="info-hero biz">
        <button className="info-avatar" onClick={() => p.avatar && p.onOpenImage(p.avatar)} aria-label="Ver foto do perfil">
          <Avatar name={p.name} src={p.avatar} size={120} />
        </button>
        <h2>{p.name}</h2>
        {b.username.trim() && <p>@{b.username.trim().replace(/^@/, '')}</p>}
        {b.category.trim() && <p>{b.category}</p>}
        <div className="biz-actions">
          <button className="biz-action">
            <span className="biz-action-btn">
              <IcFastForward size={24} />
            </span>
            Compartilhar
          </button>
        </div>
      </section>

      <div className="biz-kind">
        <span>Conta comercial</span>
        <IcInfoOutline size={20} />
      </div>
      {(b.description.trim() || site) && (
        <div className="biz-desc">
          {b.description.trim() && <p>{b.description}</p>}
          {site && (
            <a href={href} target="_blank" rel="noreferrer">
              {href}
            </a>
          )}
        </div>
      )}
      {p.phone && (
        <section className="info-about biz-phone">
          <span className="info-label">Número de telefone</span>
          <span>{p.phone}</span>
        </section>
      )}
      <Sep />

      <Row icon={<IcPermMedia />} label="Mídia, links e docs" onClick={p.onMedia} trail={<span className="info-count">{p.total}</span>} />
      <Sep />

      <Row compact icon={<IcStar size={24} />} label="Mensagens favoritas" onClick={p.onStarred} />
      <Row
        compact
        icon={<IcNotifications />}
        label="Silenciar notificações"
        onClick={p.onToggleMute}
        trail={<span className={`wa-switch ${p.muted ? 'on' : ''}`} role="switch" aria-checked={p.muted} />}
      />
      <Row compact icon={<IcPalette />} label="Tema da conversa" />
      <p className="biz-meta">
        Esta empresa usa um serviço seguro da Meta para gerenciar esta conversa. <a>Saiba mais</a>
      </p>
      <Sep />

      <section className="biz-about">
        <span className="info-label">Recado e número de telefone</span>
        <div className="biz-about-box">
          {p.about && <span>{p.about}</span>}
          {p.phone && <span>{p.phone}</span>}
        </div>
      </section>

      <Row icon={<IcFavorite />} label="Adicionar aos favoritos" />
      <Row icon={<IcSwitchAccount />} label="Adicionar à lista" />
      <Row icon={<IcSave size={24} />} label="Exportar conversa" />
      <Row danger icon={<IcDoNotDisturb />} label="Limpar conversa" onClick={() => p.onConfirm('clear')} />
      <Row
        danger={!p.blocked}
        icon={<IcBlock size={24} />}
        label={p.blocked ? `Desbloquear ${p.name}` : `Bloquear ${p.name}`}
        onClick={() => (p.blocked ? p.onSetBlocked(false) : p.onConfirm('block'))}
      />
      <Row danger icon={<IcThumbDown />} label="Denunciar empresa" />
      <Row danger icon={<IcDelete size={24} />} label="Apagar conversa" onClick={() => p.onConfirm('delete')} />
    </div>
  )
}

function Sep() {
  return (
    <div className="info-sep">
      <div />
    </div>
  )
}

function Row({
  icon,
  label,
  sub,
  trail,
  danger,
  compact,
  onClick,
}: {
  icon: ReactNode
  label: string
  sub?: string
  trail?: ReactNode
  danger?: boolean
  compact?: boolean
  onClick?: () => void
}) {
  return (
    <div className="info-row-wrap">
      <button className={`info-row ${danger ? 'danger' : ''} ${sub ? 'two' : ''} ${compact ? 'compact' : ''}`} onClick={onClick}>
        <span className="info-row-icon">{icon}</span>
        <span className="info-row-text">
          <span>{label}</span>
          {sub && <span className="info-row-sub">{sub}</span>}
        </span>
        {trail && <span className="info-row-trail">{trail}</span>}
      </button>
    </div>
  )
}

function MediaView({
  tab,
  setTab,
  images,
  docs,
  links,
  onBack,
  onOpenImage,
}: {
  tab: 'media' | 'docs' | 'links'
  setTab: (t: 'media' | 'docs' | 'links') => void
  images: Message[]
  docs: Message[]
  links: { m: Message; url: string }[]
  onBack: () => void
  onOpenImage: (src: string) => void
}) {
  const empty = (what: string) => <p className="info-empty">Nenhum{what === 'mídia' ? 'a' : ''} {what}</p>
  return (
    <>
      <header className="info-header">
        <button className="icon-btn" aria-label="Voltar" onClick={onBack}>
          <IcBack />
        </button>
        <span className="info-title">Mídia, links e docs</span>
      </header>
      <div className="info-tabs" role="tablist">
        {(
          [
            ['media', 'Mídia'],
            ['docs', 'Docs'],
            ['links', 'Links'],
          ] as const
        ).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
            {label}
          </button>
        ))}
      </div>
      <div className="info-scroll">
        {tab === 'media' &&
          (images.length ? (
            <div className="info-grid">
              {[...images].reverse().map((m) => (
                <button key={m.id} className="info-thumb" onClick={() => onOpenImage(m.imageUrl!)}>
                  <img src={m.imageUrl} alt="" draggable={false} />
                </button>
              ))}
            </div>
          ) : (
            empty('mídia')
          ))}
        {tab === 'docs' &&
          (docs.length ? (
            <div className="info-list">
              {[...docs].reverse().map((m) => (
                <div key={m.id} className="info-doc">
                  <PdfIcon />
                  <div>
                    <span className="name">{m.fileName}</span>
                    <span className="info-meta">
                      {[m.pages ? `${m.pages} páginas` : '', 'PDF', m.fileSize, dayLabel(m.at)].filter(Boolean).join(' • ')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            empty('documento')
          ))}
        {tab === 'links' &&
          (links.length ? (
            <div className="info-list">
              {[...links].reverse().map(({ m, url }, i) => (
                <a key={`${m.id}-${i}`} className="info-link" href={url.startsWith('http') ? url : `https://${url}`} target="_blank" rel="noreferrer">
                  <span className="url">{url}</span>
                  <span className="info-meta">{dayLabel(m.at)}</span>
                </a>
              ))}
            </div>
          ) : (
            empty('link')
          ))}
      </div>
    </>
  )
}
