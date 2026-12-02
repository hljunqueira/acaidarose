export type BuiltInSectionKey =
  | 'hero'
  | 'showcase'
  | 'about'
  | 'specials'
  | 'quality'
  | 'franchise'
  | 'location'

export type SiteLayoutType =
  | 'SPLIT_IMAGE_RIGHT'
  | 'SPLIT_IMAGE_LEFT'
  | 'CENTER_BANNER'
  | 'CARDS_GRID'
  | 'VIDEO_FEATURE'

export type TimelineLayoutType =
  | 'VERTICAL_ALTERNATING'
  | 'VERTICAL_LEFT_EDITORIAL'
  | 'HORIZONTAL_CAROUSEL'
  | 'STORY_CHAPTERS'

export const SITE_GOOGLE_FONTS_URL =
  'https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Inter:wght@400;600;700;800&family=Montserrat:wght@600;700;800;900&family=Outfit:wght@600;700;800;900&family=Playfair+Display:wght@600;700;800;900&family=Poppins:wght@600;700;800;900&display=swap'

export const SITE_FONT_OPTIONS = [
  { id: 'Outfit', label: 'Outfit', style: 'Moderna (Padrão)' },
  { id: 'Montserrat', label: 'Montserrat', style: 'Geométrica Forte' },
  { id: 'Poppins', label: 'Poppins', style: 'Arredondada' },
  { id: 'Playfair Display', label: 'Playfair Display', style: 'Editorial / Elegante' },
  { id: 'Bebas Neue', label: 'Bebas Neue', style: 'Impacto / Cinema' },
  { id: 'Inter', label: 'Inter', style: 'Limpa / Corporativa' },
] as const

export const HERO_TEXT_COLOR_PRESETS = [
  { label: 'Branco Puro', color: '#FFFFFF' },
  { label: 'Verde Logo', color: '#96E01C' },
  { label: 'Rosa Oficial', color: '#FF008A' },
  { label: 'Dourado', color: '#FACC15' },
  { label: 'Lilás Claro', color: '#F5D0FE' },
] as const

export interface HeroSceneConfig {
  id: string
  side: 'left' | 'right'
  phrase: string
  gradient: boolean
  textColor?: string
  fontFamily?: string
  videoSrc: string
  poster: string
}

export interface SiteCustomSectionCard {
  id: string
  tag?: string
  title: string
  description: string
  imageUrl?: string
}

export interface SiteCustomSection {
  id: string
  slug: string
  title: string
  eyebrow?: string | null
  subtitle?: string | null
  body?: string | null
  layoutType: SiteLayoutType
  mediaUrl?: string | null
  mediaType: 'IMAGE' | 'VIDEO'
  ctaLabel?: string | null
  ctaUrl?: string | null
  bgColor: string
  textColor: string
  items: SiteCustomSectionCard[]
  displayOrder: number
  isActive: boolean
  createdAt?: string
  updatedAt?: string
}

export interface SiteTimelineEvent {
  id: string
  periodLabel: string
  title: string
  badgeText?: string | null
  description?: string | null
  mediaUrl?: string | null
  mediaType: 'IMAGE' | 'VIDEO'
  location?: string | null
  accentColor: string
  displayOrder: number
  isActive: boolean
  createdAt?: string
  updatedAt?: string
}

export interface SiteConfig {
  sectionOrder: string[] // BuiltInSectionKey ou 'custom:<sectionId>'
  sectionsEnabled: Record<string, boolean>
  colors: {
    navbarBg: string
    navbarAccent: string
    showcaseBg: string
    aboutBg: string
    specialsBg: string
    qualityBg: string
    franchiseBg: string
    locationBg: string
    footerBg: string
    timelineBg: string
  }
  header: {
    logoUrl: string
    brandName: string
    slogan: string
    showPortalButton: boolean
    portalLabel: string
    headingFont?: string
  }
  delivery: {
    glovoUrl: string
    glovoImageUrl: string
    glovoLabel: string
    showInShowcase: boolean
    showInFooter: boolean
  }
  hero: {
    mode: 'cinematic' | 'simple'
    fontFamily?: string
    scenes: HeroSceneConfig[]
    simpleTitle: string
    simpleSubtitle: string
    simpleTitleColor?: string
    simpleSubtitleColor?: string
    simpleMediaUrl: string
    simpleMediaType: 'IMAGE' | 'VIDEO'
    primaryCtaLabel: string
    primaryCtaTarget: string
    secondaryCtaLabel: string
    secondaryCtaTarget: string
    scrollCueLabel: string
  }
  showcase: {
    eyebrow: string
    title: string
    subtitle: string
    showStoreSelector: boolean
    showPrices: boolean
    showOptionGroups: boolean
    showFullMenuButton: boolean
    bannerTitle: string
    bannerSubtitle: string
    hiddenMenuIds: string[]
    hiddenProductIds: string[]
    hiddenOptionGroupIds: string[]
    hiddenOptionNames: string[]
  }
  about: {
    eyebrow: string
    title: string
    headline: string
    description: string
    photoUrl: string
    badgeText: string
    foundersTitle: string
    foundersTag: string
    foundersSubtitle: string
    stats: Array<{ value: string; label: string; color: string }>
    highlights: Array<{ title: string; desc: string }>
    closingBanner: string
    cashbackApp: {
      enabled: boolean
      title: string
      badgeText: string
      description: string
      showBadges: boolean
      iosUrl: string
      androidUrl: string
    }
  }
  timeline: {
    showButton: boolean
    buttonLabel: string
    buttonSubtitle: string
    eyebrow: string
    title: string
    subtitle: string
    layout: TimelineLayoutType
  }
  specials: {
    eyebrow: string
    title: string
    subtitle: string
    productIds?: string[]
  }
  quality: {
    eyebrow: string
    title: string
    subtitle: string
    pillars: Array<{
      id: string
      title: string
      desc: string
      accentColor: string
    }>
  }
  franchise: {
    eyebrow: string
    title: string
    photoUrl: string
    cardEyebrow: string
    cardTitle: string
    cardDesc: string
    heading: string
    paragraph1: string
    paragraph2: string
    highlightBox: string
    benefits: Array<{ title: string; desc: string }>
    formTitle: string
    formSubtitle: string
    successTitle: string
    successMessage: string
  }
  location: {
    eyebrow: string
    title: string
    defaultFacadeUrl: string
    heading: string
    defaultAboutText: string
  }
  footer: {
    description: string
    phone: string
    instagramHandle: string
    instagramUrl: string
    copyrightText: string
    showAppBadges: boolean
  }
}

export interface SiteBundleResponse {
  config: SiteConfig
  customSections: SiteCustomSection[]
  timelineEvents: SiteTimelineEvent[]
  version: number
  hasRollback: boolean
  updatedAt: string | null
  updatedBy: string | null
}

export const BRAND_BG_PRESETS: Array<{ label: string; value: string; textHint: string }> = [
  { label: 'Branco Puro', value: '#FFFFFF', textHint: '#1A0A1C' },
  { label: 'Lavanda Suave', value: '#F6ECF7', textHint: '#1A0A1C' },
  { label: 'Verde Logo Claro', value: '#F3FCE4', textHint: '#1A0A1C' },
  { label: 'Rosa Suave', value: '#FFF0F8', textHint: '#1A0A1C' },
  { label: 'Roxo Oficial', value: '#530053', textHint: '#FFFFFF' },
  { label: 'Roxo Profundo', value: '#430043', textHint: '#FFFFFF' },
]

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  sectionOrder: ['hero', 'showcase', 'about', 'specials', 'quality', 'franchise', 'location'],
  sectionsEnabled: {
    hero: true,
    showcase: true,
    about: true,
    specials: true,
    quality: true,
    franchise: true,
    location: true,
    footer: true,
  },
  colors: {
    navbarBg: '#530053',
    navbarAccent: '#5B9B23',
    showcaseBg: '#FFFFFF',
    aboutBg: '#F6ECF7',
    specialsBg: '#FFFFFF',
    qualityBg: '#F3FCE4',
    franchiseBg: '#FFFFFF',
    locationBg: '#530053',
    footerBg: '#430043',
    timelineBg: '#FFFFFF',
  },
  header: {
    logoUrl: '/logo-oficial-1.png',
    brandName: 'Açaí da Rose',
    slogan: 'O sabor que abraça a alma',
    showPortalButton: true,
    portalLabel: 'Portal da Equipa',
    headingFont: 'Outfit',
  },
  delivery: {
    glovoUrl: 'https://apps.apple.com/us/app/glovo-food-delivery-takeaway/id951812684',
    glovoImageUrl: '/images/official/glovo_badge.png',
    glovoLabel: 'Peça pelo Glovo',
    showInShowcase: true,
    showInFooter: true,
  },
  hero: {
    mode: 'cinematic',
    fontFamily: 'Outfit',
    scenes: [
      {
        id: 'scene-1',
        side: 'left',
        phrase: 'AÇAÍ NÃO SE EXPLICA',
        gradient: false,
        textColor: '#FFFFFF',
        videoSrc: '/videos/hero_revealing_cup.mp4',
        poster: '/images/official/acai_copo_300ml.jpg',
      },
      {
        id: 'scene-2',
        side: 'right',
        phrase: 'EXPERIMENTA',
        gradient: true,
        textColor: '#FF008A',
        videoSrc: '/videos/hero_orbiting_cup.mp4',
        poster: '/images/official/acai_copo_500ml.jpg',
      },
      {
        id: 'scene-3',
        side: 'left',
        phrase: 'APAIXONA',
        gradient: true,
        textColor: '#FF008A',
        videoSrc: '/videos/hero_gliding_texture.mp4',
        poster: '/images/official/acai_copo_novo.jpg',
      },
      {
        id: 'scene-4',
        side: 'right',
        phrase: 'E REPETE',
        gradient: true,
        textColor: '#FF008A',
        videoSrc: '/videos/hero_cup_rotation.mp4',
        poster: '/images/official/acai_copo_700ml.jpg',
      },
    ],
    simpleTitle: 'AÇAÍ NÃO SE EXPLICA: EXPERIMENTA, APAIXONA E REPETE',
    simpleSubtitle:
      'O autêntico açaí artesanal brasileiro com frutas frescas e acompanhamentos selecionados em Portugal.',
    simpleTitleColor: '#FFFFFF',
    simpleSubtitleColor: '#F3E8FF',
    simpleMediaUrl: '/videos/hero_revealing_cup.mp4',
    simpleMediaType: 'VIDEO',
    primaryCtaLabel: 'Conhecer Nossos Copos',
    primaryCtaTarget: '#produtos',
    secondaryCtaLabel: 'Ver Nossas Lojas',
    secondaryCtaTarget: '#loja',
    scrollCueLabel: 'Role para baixo',
  },
  showcase: {
    eyebrow: 'Cardápio Oficial em Tempo Real',
    title: 'Copos, Taças & Especialidades',
    subtitle:
      'Preços, disponibilidade e acompanhamentos atualizados diretamente do sistema de cada unidade.',
    showStoreSelector: true,
    showPrices: true,
    showOptionGroups: true,
    showFullMenuButton: true,
    bannerTitle: 'Pedidos na Loja, Take-Away & Delivery',
    bannerSubtitle:
      'Monte o seu açaí na mesa ou balcão via QR Code, ou peça no conforto de casa pelo Glovo.',
    hiddenMenuIds: [],
    hiddenProductIds: [],
    hiddenOptionGroupIds: [],
    hiddenOptionNames: [],
  },
  about: {
    eyebrow: 'Nossa História',
    title: 'Sobre Nós',
    headline: 'O sabor do Brasil no coração de Portugal, autêntico e cheio de personalidade.',
    description:
      'Fundado por Rose e Valdair, o Açaí da Rose nasceu com um propósito claro: oferecer açaí que respeita as raízes brasileiras, a tradição da fruta pura e o cuidado artesanal em cada copo.',
    photoUrl: '/images/official/banner_sobre_nos.jpg',
    badgeText: 'Do Brasil para Portugal',
    foundersTitle: 'Valdair & Rose',
    foundersTag: 'Fundadores',
    foundersSubtitle:
      'A experiência autêntica do açaí brasileiro puro com cuidado artesanal em cada detalhe.',
    stats: [
      { value: '2023', label: 'Fundação', color: '#7B1F82' },
      { value: '100%', label: 'Fruta Pura', color: '#E6007A' },
      { value: 'App', label: 'Cashback', color: '#5B9B23' },
    ],
    highlights: [
      {
        title: 'Sabor Puro & Conexão',
        desc: 'Mantemos a integridade da fruta e receitas originais sem misturas artificiais.',
      },
      {
        title: 'Expansão & Franquias',
        desc: 'Rede em expansão por Portugal e Europa, com operação validada e suporte dedicado.',
      },
    ],
    closingBanner: 'Açaí da Rose · Do Brasil para Portugal com qualidade e propósito.',
    cashbackApp: {
      enabled: true,
      title: 'App Açaí da Rose Cashback',
      badgeText: 'Em breve',
      description:
        'Nosso aplicativo próprio com cashback, pontos e benefícios para premiar cada visita — disponível em breve para iOS e Android.',
      showBadges: true,
      iosUrl: '',
      androidUrl: '',
    },
  },
  timeline: {
    showButton: true,
    buttonLabel: 'Ver Nossa Trajetória',
    buttonSubtitle: 'Conheça os marcos da nossa história do Brasil até Portugal',
    eyebrow: 'Linha do Tempo',
    title: 'Nossa Trajetória',
    subtitle:
      'Cada capítulo da história do Açaí da Rose — da primeira receita artesanal à expansão por Portugal.',
    layout: 'VERTICAL_ALTERNATING',
  },
  specials: {
    eyebrow: 'Além do Açaí Tradicional',
    title: 'Especialidades da Casa',
    subtitle:
      'Criações preparadas diariamente com o mesmo padrão artesanal e ingredientes selecionados.',
  },
  quality: {
    eyebrow: 'O Nosso Compromisso com a Sua Saúde',
    title: 'Por que o Açaí da Rose é Diferente?',
    subtitle:
      'Trabalhamos com polpas puras selecionadas da Amazônia para entregar a melhor experiência nutritiva em Portugal.',
    pillars: [
      {
        id: 'p-1',
        title: '100% Vegano & Natural',
        desc: 'Sem aditivos artificiais, rico em antioxidantes, ômegas e fibras para nutrir o corpo com saúde.',
        accentColor: '#5B9B23',
      },
      {
        id: 'p-2',
        title: 'Sem Glúten & Sem Lactose',
        desc: 'Livre de laticínios e glúten. Seguro e leve para quem possui restrições ou busca alta performance.',
        accentColor: '#7B1F82',
      },
      {
        id: 'p-3',
        title: 'Cremosidade Artesanal',
        desc: 'Batido na consistência perfeita com a receita autêntica brasileira que conquistou Portugal.',
        accentColor: '#E6007A',
      },
      {
        id: 'p-4',
        title: 'Carinho em Cada Detalhe',
        desc: 'Frutas frescas da época selecionadas e cortadas diariamente com todo o cuidado da nossa equipa.',
        accentColor: '#84CC16',
      },
    ],
  },
  franchise: {
    eyebrow: 'Expansão da Marca',
    title: 'Seja um Franchisado',
    photoUrl: '/images/official/franchisado-vava-e-rose-1.webp',
    cardEyebrow: 'História de Sucesso & Propósito',
    cardTitle: 'Vavá & Rose · Expansão da Rede',
    cardDesc:
      'Um modelo comprovado e rentável para transformar paixão em um negócio sólido em Portugal.',
    heading: 'Torne-se nosso franchisado',
    paragraph1:
      'Leve o sabor autêntico do Brasil à sua cidade com uma marca em crescimento em Portugal.',
    paragraph2:
      'Com modelo de negócio testado, produtos de excelência e apoio contínuo ao longo da jornada, o Açaí da Rose oferece estrutura completa para abrir a sua unidade com confiança.',
    highlightBox: 'Junte-se à nossa rede de franchisados e faça parte desta história.',
    benefits: [
      { title: 'Polpa Padrão Ouro', desc: 'Fornecimento centralizado e exclusivo' },
      { title: 'Alta Rentabilidade', desc: 'Margem atrativa e rápido retorno' },
      { title: 'Formação & Suporte', desc: 'Acompanhamento contínuo da nossa equipa' },
    ],
    formTitle: 'Preencha o formulário para receber mais informações',
    formSubtitle: 'Entraremos em contacto para apresentar o plano de negócio detalhado.',
    successTitle: 'Candidatura Enviada!',
    successMessage:
      'Obrigado pelo seu interesse. A nossa equipa de franchising entrará em contacto através do canal de sua preferência.',
  },
  location: {
    eyebrow: 'Onde Estamos',
    title: 'Nossas Lojas em Portugal',
    defaultFacadeUrl: '/images/official/loja_fachada.webp',
    heading: 'Venha Sentir o Sabor que Abraça a Alma',
    defaultAboutText:
      'Ambiente acolhedor, atendimento próximo e o açaí mais fresco de Portugal preparado na hora para si e para a sua família.',
  },
  footer: {
    description:
      'Açaí não se explica: experimenta, apaixona e repete. Levando o verdadeiro sabor do açaí artesanal brasileiro a Portugal.',
    phone: '+351 911 050 264',
    instagramHandle: '@acaidarose.pt',
    instagramUrl: 'https://instagram.com/acaidarose.pt',
    copyrightText: 'Açaí da Rose. Todos os direitos reservados.',
    showAppBadges: true,
  },
}

export function mergeSiteConfig(partial?: Partial<SiteConfig> | null): SiteConfig {
  if (!partial || typeof partial !== 'object') {
    return JSON.parse(JSON.stringify(DEFAULT_SITE_CONFIG))
  }
  return {
    sectionOrder:
      Array.isArray(partial.sectionOrder) && partial.sectionOrder.length > 0
        ? partial.sectionOrder
        : DEFAULT_SITE_CONFIG.sectionOrder,
    sectionsEnabled: {
      ...DEFAULT_SITE_CONFIG.sectionsEnabled,
      ...(partial.sectionsEnabled || {}),
    },
    colors: { ...DEFAULT_SITE_CONFIG.colors, ...(partial.colors || {}) },
    header: { ...DEFAULT_SITE_CONFIG.header, ...(partial.header || {}) },
    delivery: { ...DEFAULT_SITE_CONFIG.delivery, ...(partial.delivery || {}) },
    hero: {
      ...DEFAULT_SITE_CONFIG.hero,
      ...(partial.hero || {}),
      scenes:
        Array.isArray(partial.hero?.scenes) && partial.hero!.scenes.length > 0
          ? partial.hero!.scenes
          : DEFAULT_SITE_CONFIG.hero.scenes,
    },
    showcase: {
      ...DEFAULT_SITE_CONFIG.showcase,
      ...(partial.showcase || {}),
      hiddenMenuIds: Array.isArray(partial.showcase?.hiddenMenuIds)
        ? partial.showcase!.hiddenMenuIds
        : [],
      hiddenProductIds: Array.isArray(partial.showcase?.hiddenProductIds)
        ? partial.showcase!.hiddenProductIds
        : [],
      hiddenOptionGroupIds: Array.isArray(partial.showcase?.hiddenOptionGroupIds)
        ? partial.showcase!.hiddenOptionGroupIds
        : [],
      hiddenOptionNames: Array.isArray(partial.showcase?.hiddenOptionNames)
        ? partial.showcase!.hiddenOptionNames
        : [],
    },
    about: {
      ...DEFAULT_SITE_CONFIG.about,
      ...(partial.about || {}),
      stats: Array.isArray(partial.about?.stats)
        ? partial.about!.stats
        : DEFAULT_SITE_CONFIG.about.stats,
      highlights: Array.isArray(partial.about?.highlights)
        ? partial.about!.highlights
        : DEFAULT_SITE_CONFIG.about.highlights,
      cashbackApp: {
        ...DEFAULT_SITE_CONFIG.about.cashbackApp,
        ...(partial.about?.cashbackApp || {}),
      },
    },
    timeline: { ...DEFAULT_SITE_CONFIG.timeline, ...(partial.timeline || {}) },
    specials: {
      ...DEFAULT_SITE_CONFIG.specials,
      ...(partial.specials || {}),
      productIds: Array.isArray(partial.specials?.productIds)
        ? partial.specials!.productIds
        : [],
    },
    quality: {
      ...DEFAULT_SITE_CONFIG.quality,
      ...(partial.quality || {}),
      pillars: Array.isArray(partial.quality?.pillars)
        ? partial.quality!.pillars
        : DEFAULT_SITE_CONFIG.quality.pillars,
    },
    franchise: {
      ...DEFAULT_SITE_CONFIG.franchise,
      ...(partial.franchise || {}),
      benefits: Array.isArray(partial.franchise?.benefits)
        ? partial.franchise!.benefits
        : DEFAULT_SITE_CONFIG.franchise.benefits,
    },
    location: { ...DEFAULT_SITE_CONFIG.location, ...(partial.location || {}) },
    footer: { ...DEFAULT_SITE_CONFIG.footer, ...(partial.footer || {}) },
  }
}
