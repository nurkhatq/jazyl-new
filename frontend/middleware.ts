import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  
  // Handle tenant-based routing
  const host = request.headers.get('host') || ''
  
  // Skip middleware for static files and API routes
  if (
    pathname.startsWith('/_next/') ||
    pathname.startsWith('/api/') ||
    pathname.startsWith('/static/') ||
    pathname.includes('.')
  ) {
    return NextResponse.next()
  }
  
  // Handle platform subdomain
  if (host.startsWith('platform.')) {
    if (pathname === '/') {
      return NextResponse.next()
    }
    return NextResponse.redirect(new URL('/', request.url))
  }
  
  // Handle owner subdomain
  if (host.startsWith('owner.')) {
    if (pathname === '/dashboard' || pathname.startsWith('/dashboard/')) {
      return NextResponse.next()
    }
    if (pathname === '/') {
      return NextResponse.redirect(new URL('/dashboard', request.url))
    }
  }
  
  // Handle master subdomain
  if (host.startsWith('master.')) {
    if (pathname === '/master/dashboard' || pathname.startsWith('/master/dashboard/')) {
      return NextResponse.next()
    }
    if (pathname === '/') {
      return NextResponse.redirect(new URL('/master/dashboard', request.url))
    }
  }
  
  // Handle tenant subdomains
  if (!host.startsWith('platform.') && !host.startsWith('owner.') && !host.startsWith('master.')) {
    // This is a tenant subdomain
    if (pathname.startsWith('/auth/') || pathname.startsWith('/api/')) {
      return NextResponse.next()
    }
    if (pathname === '/') {
      return NextResponse.next()
    }
  }
  
  return NextResponse.next()
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!api|_next/static|_next/image|favicon.ico).*)',
  ],
}
