import { IcChevronRight, StarPicto } from '../icons'
import type { Message } from '../types'
import { listTimeLabel } from '../utils'
import { Avatar } from './Avatar'
import { MessageBubble } from './MessageBubble'

export interface StarredItem {
  chatId: string
  chatName: string
  chatAvatar: string
  m: Message
}

interface Props {
  items: StarredItem[]
  meName: string
  meAvatar: string
  onOpen: (it: StarredItem) => void
  onOpenImage: (src: string) => void
}

/** Lista de "Mensagens favoritas": quem → para quem, data e a própria bolha. */
export function StarredList({ items, meName, meAvatar, onOpen, onOpenImage }: Props) {
  if (items.length === 0) {
    return (
      <div className="starred-empty">
        <StarPicto />
        <h2>Nenhuma mensagem favorita</h2>
        <p>Use o WhatsApp no seu celular para ver conversas e mensagens mais antigas.</p>
      </div>
    )
  }
  return (
    <div className="starred-list">
      {items.map((it) => {
        const mine = it.m.from === 'me'
        return (
          <div
            key={`${it.chatId}-${it.m.id}`}
            className="starred-item"
            role="button"
            tabIndex={0}
            onClick={() => onOpen(it)}
            onKeyDown={(e) => e.key === 'Enter' && onOpen(it)}
          >
            <div className="starred-head">
              <Avatar name={mine ? meName : it.chatName} src={mine ? meAvatar : it.chatAvatar} size={26} />
              <span className="starred-who">
                <span>{mine ? 'Você' : it.chatName}</span>
                <svg className="starred-arrow" viewBox="0 0 8 8" width={8} height={8} fill="currentColor" aria-hidden="true">
                  <path d="M2 0.8 6.6 4 2 7.2Z" />
                </svg>
                <span>{mine ? it.chatName : 'Você'}</span>
              </span>
              <span className="starred-date">{listTimeLabel(it.m.at)}</span>
              <span className="starred-go">
                <IcChevronRight />
              </span>
            </div>
            <div className="starred-bubble" onClick={(e) => it.m.kind === 'image' && e.stopPropagation()}>
              <MessageBubble
                m={it.m}
                first
                end
                fresh={false}
                meName={meName}
                meAvatar={meAvatar}
                themName={it.chatName}
                themAvatar={it.chatAvatar}
                onOpenImage={onOpenImage}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}
