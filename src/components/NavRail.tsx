import { IcCall, IcChannels, IcChat, IcCommunities, IcSettings, IcStatus, MetaAiLogo } from '../icons'
import { Avatar } from './Avatar'

interface Props {
  unreadChats: number
  meName: string
  meAvatar: string
  onSettings: () => void
  /** O que a coluna da esquerda mostra. */
  view: 'chats' | 'starred' | 'settings' | 'profile'
  onChats: () => void
  onProfile: () => void
  /** Sinal discreto para o apresentador: pausado ou esperando Page Down. */
  presenter: 'paused' | 'waiting' | null
}

export function NavRail({ unreadChats, meName, meAvatar, onSettings, view, onChats, onProfile, presenter }: Props) {
  const inSettings = view === 'settings' || view === 'profile'
  return (
    <nav className="nav">
      <div className="nav-group">
        <button className={`icon-btn ${view === 'chats' || view === 'starred' ? 'active' : ''}`} title="Conversas" onClick={onChats}>
          <IcChat />
          {unreadChats > 0 && <span className="nav-badge">{unreadChats}</span>}
        </button>
        <button className="icon-btn" title="Ligações">
          <IcCall />
        </button>
        <button className="icon-btn" title="Status">
          <IcStatus />
          <span className="nav-dot" />
        </button>
        <button className="icon-btn" title="Canais">
          <IcChannels />
        </button>
        <button className="icon-btn" title="Comunidades">
          <IcCommunities />
        </button>
        <div className="nav-sep" />
        <button className="icon-btn" title="Meta AI">
          <MetaAiLogo size={20} />
        </button>
      </div>
      <div className="nav-spacer" />
      {presenter && (
        <span
          className={`presenter-dot ${presenter}`}
          title={presenter === 'paused' ? 'Simulação pausada (F9 retoma)' : 'O contato espera você apertar Page Down'}
        />
      )}
      <div className="nav-group">
        <button className="icon-btn" title="Configurações da simulação (Ctrl+,)" onClick={onSettings}>
          <IcSettings />
        </button>
        <button className={`icon-btn nav-me ${inSettings ? 'active' : ''}`} title="Configurações" onClick={onProfile}>
          <Avatar name={meName} src={meAvatar} size={28} />
        </button>
      </div>
    </nav>
  )
}
