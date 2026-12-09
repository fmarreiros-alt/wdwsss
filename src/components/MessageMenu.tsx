import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { IcCopy, IcDelete, IcFastForward, IcMetaAi, IcMood, IcPin, IcPlus, IcReply, IcSave, IcStar, IcStarOff } from '../icons'
import type { Message } from '../types'
import { ConfirmDialog } from './Dialog'

export const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏']

export interface MenuTarget {
  m: Message
  /** Retângulo do botão que abriu (setinha da bolha ou carinha ao lado). */
  anchor: DOMRect
  /** 'menu' = setinha (reações + opções); 'react' = só a barra de reações. */
  mode: 'menu' | 'react'
}

interface Props {
  target: MenuTarget
  onClose: () => void
  onReact: (emoji: string) => void
  onCopy: () => void
  onDelete: () => void
  onStar: () => void
  onReply: () => void
}

const GAP = 6
const MARGIN = 8

export function MessageMenu({ target, onClose, onReact, onCopy, onDelete, onStar, onReply }: Props) {
  const { m, anchor, mode } = target
  const out = m.from === 'me'
  const barRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ bar: { left: number; top: number }; menu?: { left: number; top: number } } | null>(null)
  const [closing, setClosing] = useState(false)
  const [showMenu, setShowMenu] = useState(mode === 'menu')

  const close = () => {
    if (closing) return
    setClosing(true)
    setTimeout(onClose, 140)
  }

  // Fecha ao clicar fora, apertar Esc, rolar ou redimensionar.
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node
      if (barRef.current?.contains(t) || menuRef.current?.contains(t)) return
      close()
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    const onScroll = () => close()
    window.addEventListener('mousedown', onDown, true)
    window.addEventListener('keydown', onKey)
    window.addEventListener('resize', onScroll)
    document.querySelector('.messages')?.addEventListener('scroll', onScroll)
    return () => {
      window.removeEventListener('mousedown', onDown, true)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('resize', onScroll)
      document.querySelector('.messages')?.removeEventListener('scroll', onScroll)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closing])

  // Posiciona como o WhatsApp: barra de reações acima da setinha, menu logo abaixo;
  // se não couber embaixo, o menu sobe.
  useLayoutEffect(() => {
    const bar = barRef.current!.getBoundingClientRect()
    const menu = menuRef.current?.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight
    const clampX = (x: number, w: number) => Math.min(Math.max(MARGIN, x), vw - w - MARGIN)
    const alignX = (w: number) => clampX(out ? anchor.right - w : anchor.left, w)

    let menuPos: { left: number; top: number } | undefined
    let barTop = anchor.top - GAP - bar.height
    if (menu) {
      let top = anchor.bottom + GAP
      if (top + menu.height > vh - MARGIN) top = Math.max(MARGIN + bar.height + GAP, vh - MARGIN - menu.height)
      menuPos = { left: alignX(menu.width), top }
      barTop = Math.min(barTop, top - GAP - bar.height)
    }
    if (barTop < MARGIN) barTop = anchor.bottom + GAP
    setPos({ bar: { left: alignX(bar.width), top: barTop }, menu: menuPos })
  }, [anchor, out])

  const items: { label: string; icon: ReactNode; on?: () => void; show?: boolean }[] = [
    { label: 'Responder', icon: <IcReply />, on: onReply },
    { label: 'Copiar', icon: <IcCopy />, on: onCopy, show: !!m.text?.trim() },
    { label: 'Reagir', icon: <IcMood />, on: () => setShowMenu(false) },
    { label: 'Baixar', icon: <IcSave />, show: m.kind === 'image' || m.kind === 'document' || m.kind === 'audio' },
    { label: 'Encaminhar', icon: <IcFastForward /> },
    { label: 'Fixar', icon: <IcPin /> },
    { label: 'Pergunte à Meta AI', icon: <IcMetaAi /> },
    { label: m.starred ? 'Desfavoritar' : 'Favoritar', icon: m.starred ? <IcStarOff /> : <IcStar />, on: onStar },
  ]

  const hidden = pos ? undefined : ({ visibility: 'hidden' } as const)

  return (
    <>
      <div
        ref={barRef}
        className={`react-bar ${closing ? 'closing' : ''}`}
        style={{ ...hidden, left: pos?.bar.left, top: pos?.bar.top }}
        role="toolbar"
        aria-label="Reações"
      >
        {QUICK_REACTIONS.map((e, i) => (
          <button
            key={e}
            className={`react-opt ${m.reaction === e ? 'on' : ''}`}
            style={{ animationDelay: `${40 + i * 25}ms` }}
            onClick={() => {
              onReact(m.reaction === e ? '' : e)
              close()
            }}
          >
            {e}
          </button>
        ))}
        <button className="react-more" aria-label="Mais reações" onClick={close}>
          <IcPlus size={20} />
        </button>
      </div>
      {showMenu && (
        <div
          ref={menuRef}
          className={`popover msg-menu ${closing ? 'closing' : ''}`}
          style={{ ...hidden, left: pos?.menu?.left, top: pos?.menu?.top }}
          role="menu"
        >
          {items
              .filter((it) => it.show !== false)
              .map((it) => (
                <button
                  key={it.label}
                  className="menu-item"
                  role="menuitem"
                  onClick={() => {
                    it.on?.()
                    if (it.label !== 'Reagir') close()
                  }}
                >
                  <span className="mi-icon">{it.icon}</span>
                  {it.label}
                </button>
              ))}
          <div className="menu-sep" />
          <button
            className="menu-item"
            role="menuitem"
            onClick={() => {
              close()
              onDelete()
            }}
          >
            <span className="mi-icon">
              <IcDelete />
            </span>
            Apagar
          </button>
        </div>
      )}
    </>
  )
}

interface DeleteProps {
  m: Message
  onCancel: () => void
  onDelete: (forEveryone: boolean) => void
}

/** "Apagar mensagem?" — para todos só existe nas suas mensagens. */
export function DeleteDialog({ m, onCancel, onDelete }: DeleteProps) {
  return (
    <ConfirmDialog
      title="Apagar mensagem?"
      stacked
      onCancel={onCancel}
      actions={[
        ...(m.from === 'me' ? [{ label: 'Apagar para todos', onClick: () => onDelete(true) }] : []),
        { label: 'Apagar para mim', onClick: () => onDelete(false) },
      ]}
    />
  )
}
