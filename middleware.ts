import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

function applySecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('X-Frame-Options', 'SAMEORIGIN')
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  response.headers.set('Permissions-Policy', 'camera=(self), geolocation=(self), microphone=()')
  response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  return response
}

export function middleware(request: NextRequest) {
  // Extrai o host da requisição (compatível com proxies reversos Cloudflare / Vercel)
  const host =
    request.headers.get('x-forwarded-host') ||
    request.headers.get('host') ||
    request.nextUrl.hostname

  const hostname = (host || '').split(':')[0].toLowerCase()

  // Identifica se a requisição é direcionada ao subdomínio da API (ex: api.acaidarose.pt)
  const isApiDomain = hostname === 'api.acaidarose.pt' || hostname.startsWith('api.')

  if (isApiDomain) {
    const { pathname } = request.nextUrl

    // Endpoints de API backend (/api/*) passam diretamente para seus respectivos handlers
    if (pathname.startsWith('/api')) {
      return NextResponse.next()
    }

    // Para a raiz (/) ou qualquer rota de interface web, responde com o JSON de Gateway da API
    return NextResponse.json(
      {
        service: 'Açaí da Rose API Gateway',
        status: 'online',
        version: '1.0.0',
        docs: 'https://acaidarose.pt',
        message: 'Açaí da Rose REST API Gateway. Endpoints disponíveis em /api/*',
        timestamp: new Date().toISOString(),
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-store, max-age=0',
        },
      }
    )
  }

  // Identifica se a requisição é direcionada ao subdomínio de Ajuda e Manuais (ex: ajuda.acaidarose.pt)
  const isAjudaDomain = hostname === 'ajuda.acaidarose.pt' || hostname.startsWith('ajuda.')

  if (isAjudaDomain) {
    const { pathname } = request.nextUrl

    // Arquivos estáticos (imagens, favicons, mídias, fontes) passam diretamente sem autenticação e sem reescrita
    if (
      pathname.startsWith('/_next') ||
      pathname.startsWith('/uploads') ||
      pathname === '/favicon.ico' ||
      /\.(png|jpe?g|gif|svg|ico|webp|mp4|webm|woff2?|ttf|eot|css|js|map)$/i.test(pathname)
    ) {
      return NextResponse.next()
    }

    // Endpoints de API (/api/*) passam diretamente
    if (pathname.startsWith('/api')) {
      return NextResponse.next()
    }

    // Checagem de autenticação: redireciona anónimos para o login
    const authToken =
      request.cookies.get('x-auth-token')?.value ||
      request.cookies.get('auth_token')?.value ||
      request.cookies.get('token')?.value ||
      request.nextUrl.searchParams.get('token')

    if (!authToken) {
      const loginUrl = new URL('https://app.acaidarose.pt/login')
      loginUrl.searchParams.set('redirect', `https://ajuda.acaidarose.pt${pathname === '/' ? '' : pathname}`)
      return NextResponse.redirect(loginUrl)
    }

    // Reescreve internamente para as rotas sob /ajuda
    const rewritePath = pathname === '/' ? '/ajuda' : pathname.startsWith('/ajuda') ? pathname : `/ajuda${pathname}`
    const response = NextResponse.rewrite(new URL(rewritePath, request.url))
    response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive')
    return response
  }

  // Identifica se a requisição é direcionada ao domínio institucional (acaidarose.pt / www.acaidarose.pt)
  const isInstitutionalDomain = hostname === 'acaidarose.pt' || hostname === 'www.acaidarose.pt'

  if (isInstitutionalDomain) {
    const { pathname } = request.nextUrl

    // Arquivos estáticos, mídias, APIs e rotas de QR Code / TV / Recibo passam diretamente
    if (
      pathname.startsWith('/_next') ||
      pathname.startsWith('/api') ||
      pathname.startsWith('/uploads') ||
      pathname.startsWith('/images') ||
      pathname.startsWith('/videos') ||
      pathname.startsWith('/menu') ||
      pathname.startsWith('/chamada') ||
      pathname.startsWith('/tv') ||
      pathname.startsWith('/receipt') ||
      pathname.startsWith('/privacidade') ||
      pathname.startsWith('/eliminar-conta') ||
      pathname.startsWith('/links') ||
      pathname === '/favicon.ico' ||
      /\.(png|jpe?g|gif|svg|ico|webp|mp4|webm|woff2?|ttf|eot|css|js|map|xml|txt)$/i.test(pathname)
    ) {
      return applySecurityHeaders(NextResponse.next())
    }

    // Redirects 301 de URLs legadas do WordPress para preservar SEO e links antigos
    const legacyRedirects: Record<string, string> = {
      '/index.html': '/',
      '/products.html': '/#produtos',
      '/about-us.html': '/#sobre',
      '/franchising.html': '/#franquia',
      '/contact.html': '/#loja',
    }
    const lowerPath = pathname.toLowerCase()
    if (legacyRedirects[lowerPath]) {
      return applySecurityHeaders(
        NextResponse.redirect(new URL(legacyRedirects[lowerPath], 'https://acaidarose.pt'), 301)
      )
    }

    // Acesso a /login no domínio institucional direciona para o portal oficial app.acaidarose.pt/login
    if (lowerPath === '/login' || lowerPath.startsWith('/admin') || lowerPath.startsWith('/pdv')) {
      return applySecurityHeaders(
        NextResponse.redirect(new URL(pathname + request.nextUrl.search, 'https://app.acaidarose.pt'), 307)
      )
    }

    // Raiz (/) e /trajetoria reescrevem internamente para /site e /site/trajetoria
    if (pathname === '/' || pathname === '/site') {
      const response = NextResponse.rewrite(new URL('/site', request.url))
      return applySecurityHeaders(response)
    }

    if (lowerPath === '/trajetoria' || lowerPath === '/site/trajetoria') {
      const response = NextResponse.rewrite(new URL('/site/trajetoria', request.url))
      return applySecurityHeaders(response)
    }
  }

  return applySecurityHeaders(NextResponse.next())
}

export const config = {
  matcher: [
    /*
     * Intercepta requisições exceto arquivos estáticos com extensão, _next e favicon
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|mp4|webm|woff2?|ttf|eot|css|js)$).*)',
  ],
}
