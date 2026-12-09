export type Sender = 'me' | 'them'
export type MsgKind = 'text' | 'image' | 'audio' | 'document' | 'contact'

/** Cópia da mensagem citada ("Responder"), guardada junto da resposta. */
export interface QuoteRef {
  id: string
  from: Sender
  kind: MsgKind
  text?: string
  imageUrl?: string
  fileName?: string
  duration?: number
  contactName?: string
}

/** Conteúdo de uma mensagem, independente de quando/como foi enviada. */
export interface MsgContent {
  kind: MsgKind
  /** Texto da mensagem ou legenda da foto. */
  text?: string
  imageUrl?: string
  /** Duração do áudio, em segundos. */
  duration?: number
  fileName?: string
  /** Ex.: "1,2 MB" */
  fileSize?: string
  pages?: number
  contactName?: string
  /** Resposta citando outra mensagem. */
  replyTo?: QuoteRef
}

export type Status = 'pending' | 'sent' | 'delivered' | 'read'

export interface Message extends MsgContent {
  id: string
  from: Sender
  /** Timestamp (ms). */
  at: number
  status: Status
  /** "Apagada para todos": a bolha vira o aviso de mensagem apagada. */
  deleted?: boolean
  /** Reação colocada por você. */
  reaction?: string
  /** Marcada como favorita (estrela). */
  starred?: boolean
}

/** Mensagem que já existe quando a apresentação começa. */
export interface HistoryItem extends MsgContent {
  id: string
  from: Sender
  /** 0 = hoje, 1 = ontem, 2 = anteontem... */
  daysAgo: number
  /** "HH:MM" */
  time: string
}

/** Uma fala do roteiro. */
export interface ScriptStep extends MsgContent {
  id: string
  from: Sender
  /** Segundos de espera antes de começar a digitar (só para o contato). */
  delay: number
  /** Segundos digitando. 0 = automático pelo tamanho do texto. */
  typing: number
  /** Em vez da espera, aguarda o apresentador apertar Page Down. */
  waitKey?: boolean
  /** O contato responde citando a sua última mensagem. */
  quoteMine?: boolean
}

export interface Rule {
  id: string
  /** Palavras separadas por vírgula. */
  keywords: string
  reply: string
}

export interface OtherChat {
  id: string
  name: string
  avatar: string
  lastMessage: string
  time: string
  unread: number
  muted: boolean
  fromMe: boolean
  pinned: boolean
}

export interface Scenario {
  version: 1
  theme: 'dark' | 'light'
  me: {
    name: string
    avatar: string
    /** Recado mostrado no Perfil. */
    about: string
    phone: string
    /** Nome de usuário (sem @). Vazio = não aparece. */
    username: string
  }
  contact: {
    name: string
    avatar: string
    about: string
    /** Telefone mostrado em "Dados do contato". */
    phone: string
    /** Conta comercial verificada pela Meta (selo azul). */
    verified: boolean
    /** Nome da empresa mostrado com o selo (vazio = o nome do contato). */
    businessName: string
    /** Perfil comercial (só aparece em Dados do contato quando verificado). */
    username: string
    category: string
    description: string
    website: string
    /** Online quando a apresentação começa. */
    online: boolean
    /** "HH:MM" do "visto por último" quando offline. */
    lastSeen: string
  }
  history: HistoryItem[]
  script: ScriptStep[]
  rules: Rule[]
  ai: {
    /** Ligada: a IA conduz a conversa e o roteiro e as palavras-chave são ignorados. */
    enabled: boolean
    provider: 'claude' | 'gemini'
    /** Modelo do Gemini (vazio = padrão do servidor). */
    geminiModel: string
    persona: string
    /** Contexto longo (base de conhecimento, roteiro de vendas, FAQ...) que a IA usa nas respostas. */
    context: string
    maxBubbles: number
  }
  timing: {
    /** Segundos até o contato ler (tique azul). */
    readDelay: number
    /** Caracteres por segundo quando o contato digita. */
    typingCps: number
    /** Caracteres por segundo da digitação automática do roteiro. */
    autoTypeCps: number
    /** Variações naturais: tempos irregulares, pausas no "digitando...", sai do online. */
    human: boolean
    /** O contato só responde quando o apresentador aperta Page Down. */
    manual: boolean
  }
  /** Sons de mensagem recebida/enviada. */
  sounds: boolean
  otherChats: OtherChat[]
  showEncryptionNotice: boolean
  /** Tela de carregamento do WhatsApp ao abrir/recarregar (F5). */
  loadingScreen: boolean
}

export type Presence = 'online' | 'offline' | 'typing' | 'recording'
