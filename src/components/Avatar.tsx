import type { CSSProperties } from 'react'
import { IcCommunities, IcPerson } from '../icons'

// Pares superfície/conteúdo do WhatsApp (tema escuro).
const COLORS: [string, string][] = [
  ['#103529', '#25D366'],
  ['#35271E', '#DBA685'],
  ['#092642', '#53A6FD'],
  ['#35221E', '#FC9775'],
  ['#36192A', '#FF72A1'],
  ['#242447', '#A791FF'],
  ['#321622', '#FB5061'],
  ['#092C3D', '#53BDEB'],
  ['#092D2F', '#42C7B8'],
  ['#362C1F', '#FFD279'],
]

function hash(s: string) {
  let h = 0
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return h
}

function initials(name: string) {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (!words.length) return ''
  return words[0][0].toUpperCase()
}

interface Props {
  name: string
  src?: string
  size?: number
  group?: boolean
}

export function Avatar({ name, src, size = 49, group }: Props) {
  if (src) {
    return (
      <div className="avatar" style={{ width: size, height: size }}>
        <img src={src} alt="" draggable={false} />
      </div>
    )
  }
  const [bg, fg] = COLORS[hash(name) % COLORS.length]
  const letter = group ? '' : initials(name)
  const style = { width: size, height: size, '--av-s': bg, '--av-c': fg } as CSSProperties
  return (
    <div className="avatar avatar-fallback" style={style}>
      {group ? (
        <IcCommunities size={size * 0.5} />
      ) : letter ? (
        <span style={{ fontSize: size * 0.42 }}>{letter}</span>
      ) : (
        <IcPerson size={size * 0.5} />
      )}
    </div>
  )
}
