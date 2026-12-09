// Ícone da aba igual ao do WhatsApp Web: logo verde sem não lidas;
// com não lidas, balão verde com o número em branco (acima de 99, "99+").

const GREEN = '#1DAA61'

function badgeSvg(count: number) {
  const label = count > 99 ? '99+' : String(count)
  const size = label.length >= 3 ? 13.5 : label.length === 2 ? 19 : 22
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
<circle cx="16.5" cy="15.5" r="15.5" fill="${GREEN}"/>
<path d="M5 21 1 31l10-4z" fill="${GREEN}"/>
<text x="16.5" y="15.5" dy=".36em" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${size}" fill="#EFFFF6">${label}</text>
</svg>`
}

let current = -1

export function setFavicon(count: number) {
  const n = Math.max(0, count)
  if (n === current) return
  current = n
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (!link) {
    link = document.createElement('link')
    link.rel = 'icon'
    document.head.appendChild(link)
  }
  link.type = 'image/svg+xml'
  link.href = n > 0 ? `data:image/svg+xml,${encodeURIComponent(badgeSvg(n))}` : '/favicon.svg'
}
