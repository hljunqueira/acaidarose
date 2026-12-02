import React from 'react'
import type { Metadata } from 'next'
import { SITE_GOOGLE_FONTS_URL } from '@/types/siteConfig'

export const metadata: Metadata = {
  metadataBase: new URL('https://acaidarose.pt'),
  title: 'Açaí da Rose — O Autêntico Açaí Artesanal Brasileiro em Portugal',
  description:
    'Açaí não se explica: experimenta, apaixona e repete. Conheça os nossos copos e taças artesanais, nossas lojas em Portugal e o modelo de franchising Açaí da Rose.',
  alternates: {
    canonical: 'https://acaidarose.pt',
  },
  openGraph: {
    type: 'website',
    locale: 'pt_PT',
    url: 'https://acaidarose.pt',
    siteName: 'Açaí da Rose',
    title: 'Açaí da Rose — O Sabor que Abraça a Alma',
    description:
      'Açaí artesanal puro brasileiro com frutas frescas e acompanhamentos selecionados em Portugal.',
    images: [
      {
        url: '/logo-oficial-1.png',
        width: 800,
        height: 800,
        alt: 'Açaí da Rose Portugal',
      },
    ],
  },
}

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FoodEstablishment',
  name: 'Açaí da Rose',
  url: 'https://acaidarose.pt',
  logo: 'https://acaidarose.pt/logo-oficial-1.png',
  servesCuisine: ['Açaí', 'Sobremesas Brasileiras', 'Lanches'],
  priceRange: '€',
  areaServed: 'PT',
  sameAs: ['https://instagram.com/acaidarose.pt'],
}

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link rel="stylesheet" href={SITE_GOOGLE_FONTS_URL} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {children}
    </>
  )
}
