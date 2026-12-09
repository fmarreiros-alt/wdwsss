import { useEffect, useState, type ReactNode } from 'react'

export interface DialogAction {
  label: string
  /** Botão cheio (ação principal). */
  primary?: boolean
  /** Ação destrutiva: botão vermelho quando principal. */
  danger?: boolean
  onClick: () => void
}

interface Props {
  title: string
  children?: ReactNode
  /** Ações além de "Cancelar", na ordem em que aparecem. */
  actions: DialogAction[]
  onCancel: () => void
  /** Botões empilhados à direita (como em "Apagar mensagem?"). */
  stacked?: boolean
}

/** Caixa de confirmação do WhatsApp: escurece a tela, fecha com Esc ou clicando fora. */
export function ConfirmDialog({ title, children, actions, onCancel, stacked }: Props) {
  const [closing, setClosing] = useState(false)
  const finish = (fn: () => void) => {
    if (closing) return
    setClosing(true)
    setTimeout(fn, 140)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && finish(onCancel)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closing])

  const cancel = (
    <button key="cancel" className="wa-btn" onClick={() => finish(onCancel)} autoFocus={!stacked}>
      Cancelar
    </button>
  )
  const buttons = actions.map((a) => (
    <button
      key={a.label}
      className={`wa-btn ${a.primary ? 'primary' : ''} ${a.danger ? 'danger' : ''}`}
      onClick={() => finish(a.onClick)}
    >
      {a.label}
    </button>
  ))

  return (
    <div className={`wa-scrim ${closing ? 'closing' : ''}`} onMouseDown={(e) => e.target === e.currentTarget && finish(onCancel)}>
      <div className={`wa-dialog ${stacked ? 'stacked' : ''}`} role="alertdialog" aria-labelledby="wa-dialog-title">
        <h2 id="wa-dialog-title">{title}</h2>
        {children && <div className="wa-dialog-body">{children}</div>}
        <div className="wa-dialog-actions">{stacked ? [...buttons, cancel] : [cancel, ...buttons]}</div>
      </div>
    </div>
  )
}
