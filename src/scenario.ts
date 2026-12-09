import type { Scenario } from './types'
import { sampleImage, uid } from './utils'

const STORAGE_KEY = 'wa-clone:scenario'

/** Estado inicial: nada configurado (sem contato, conversas, roteiro ou regras). */
export function defaultScenario(): Scenario {
  const ex = exampleScenario()
  return {
    ...ex,
    contact: { ...ex.contact, name: '', about: '', phone: '', online: false },
    history: [],
    script: [],
    rules: [],
    ai: { ...ex.ai, persona: '' },
    otherChats: [],
  }
}

/** Cenário de exemplo (Ana Souza), carregável em Configurações. */
export function exampleScenario(): Scenario {
  return {
    version: 1,
    theme: 'dark',
    me: { name: 'Você', avatar: '', about: 'Disponível', phone: '+55 11 91234-5678', username: '' },
    contact: {
      name: 'Ana Souza',
      avatar: '',
      about: 'Disponível',
      phone: '+55 11 98765-4321',
      verified: false,
      businessName: '',
      username: '',
      category: '',
      description: '',
      website: '',
      online: true,
      lastSeen: '09:41',
    },
    showEncryptionNotice: true,
    loadingScreen: true,
    history: [
      { id: uid(), from: 'them', kind: 'text', daysAgo: 1, time: '17:02', text: 'Oi! Pode me mandar a proposta atualizada quando tiver?' },
      { id: uid(), from: 'me', kind: 'text', daysAgo: 1, time: '17:10', text: 'Claro! Te envio amanhã cedo 👍' },
      { id: uid(), from: 'them', kind: 'text', daysAgo: 1, time: '17:11', text: 'Combinado, obrigada!' },
      { id: uid(), from: 'me', kind: 'document', daysAgo: 0, time: '09:15', fileName: 'Proposta_Comercial_v2.pdf', fileSize: '1,2 MB', pages: 8 },
      { id: uid(), from: 'me', kind: 'text', daysAgo: 0, time: '09:15', text: 'Bom dia, Ana! Segue a proposta 😊' },
    ],
    script: [
      { id: uid(), from: 'them', kind: 'text', delay: 2, typing: 0, text: 'Bom dia! Recebi sim 🙌' },
      { id: uid(), from: 'them', kind: 'text', delay: 0.6, typing: 0, text: 'Gostei bastante, só fiquei com uma dúvida sobre o *prazo de entrega*' },
      { id: uid(), from: 'me', kind: 'text', delay: 0, typing: 0, text: 'Ótimo! A entrega é em 15 dias úteis após a assinatura' },
      { id: uid(), from: 'me', kind: 'image', delay: 0, typing: 0, imageUrl: sampleImage(1), text: 'Esse é o cronograma' },
      { id: uid(), from: 'them', kind: 'audio', delay: 1.5, typing: 3, duration: 14 },
      { id: uid(), from: 'them', kind: 'text', delay: 0.8, typing: 0, text: 'Perfeito, fechado então! 🎉' },
    ],
    rules: [
      { id: uid(), keywords: 'preço, valor, quanto custa', reply: 'O valor está na página 3 da proposta 😉' },
      { id: uid(), keywords: 'obrigado, obrigada, valeu', reply: 'Imagina! Qualquer coisa é só chamar 😊' },
    ],
    ai: {
      enabled: false,
      provider: 'claude',
      geminiModel: '',
      context: '',
      persona:
        'Ana Souza, gerente de compras de uma empresa de médio porte. Educada, objetiva e simpática. Está avaliando uma proposta comercial e quer entender prazos, preço e suporte antes de fechar.',
      maxBubbles: 3,
    },
    timing: { readDelay: 1.2, typingCps: 16, autoTypeCps: 22, human: true, manual: false },
    sounds: true,
    otherChats: [
      { id: uid(), name: 'Equipe Comercial', avatar: '', lastMessage: 'Carlos: Reunião às 15h confirmada', time: '10:02', unread: 3, muted: true, fromMe: false, pinned: false },
      { id: uid(), name: 'Carlos Lima', avatar: '', lastMessage: 'Fechado, te aviso amanhã', time: '08:47', unread: 0, muted: false, fromMe: true, pinned: false },
      { id: uid(), name: 'Mãe ❤️', avatar: '', lastMessage: 'Não esquece do almoço domingo!', time: 'Ontem', unread: 1, muted: false, fromMe: false, pinned: false },
      { id: uid(), name: 'Financeiro', avatar: '', lastMessage: 'Nota fiscal enviada', time: 'Ontem', unread: 0, muted: false, fromMe: false, pinned: false },
      { id: uid(), name: 'João Pedro', avatar: '', lastMessage: 'kkkkk boa demais', time: 'segunda-feira', unread: 0, muted: false, fromMe: true, pinned: false },
      { id: uid(), name: 'Marina Costa', avatar: '', lastMessage: 'Obrigada pela indicação!', time: '02/12/2026', unread: 0, muted: false, fromMe: false, pinned: false },
    ],
  }
}

/**
 * Completa um cenário salvo ou importado com os valores padrão dos campos que
 * ele não tem (arquivos de versões antigas do app). Devolve null se não for um cenário.
 */
export function normalizeScenario(data: unknown): Scenario | null {
  if (!data || typeof data !== 'object') return null
  const parsed = data as Partial<Scenario>
  if (parsed.version !== 1) return null
  const def = defaultScenario()
  const obj = <T extends object>(base: T, v: unknown): T => (v && typeof v === 'object' && !Array.isArray(v) ? { ...base, ...(v as Partial<T>) } : base)
  const list = <T,>(v: unknown, fallback: T[]): T[] => (Array.isArray(v) ? (v as T[]) : fallback)
  return {
    ...def,
    ...parsed,
    version: 1,
    me: obj(def.me, parsed.me),
    contact: obj(def.contact, parsed.contact),
    timing: obj(def.timing, parsed.timing),
    ai: obj(def.ai, parsed.ai),
    history: list(parsed.history, def.history),
    script: list(parsed.script, def.script),
    rules: list(parsed.rules, def.rules),
    otherChats: list(parsed.otherChats, def.otherChats),
  }
}

export function loadScenario(): Scenario {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const s = raw ? normalizeScenario(JSON.parse(raw)) : null
    if (s) return s
  } catch {
    /* cenário corrompido: volta ao padrão */
  }
  return defaultScenario()
}

export function saveScenario(s: Scenario) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s))
    return true
  } catch {
    // Provavelmente passou do limite do localStorage (imagens grandes).
    return false
  }
}
