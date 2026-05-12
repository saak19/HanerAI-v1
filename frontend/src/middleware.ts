import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get('hanerai_token')?.value;

  // Rewrite /@username[/...] → /profile/username[/...]
  // Must run before auth checks so /@username routes work unauthenticated.
  if (pathname.startsWith('/@')) {
    const url = request.nextUrl.clone();
    url.pathname = '/profile/' + pathname.slice(2);
    return NextResponse.rewrite(url);
  }

  // Protect /dashboard — redirect to /login if no token
  if (pathname.startsWith('/dashboard') && !token) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }

  // Already authenticated — skip login/signup
  if ((pathname === '/login' || pathname === '/signup') && token) {
    const url = request.nextUrl.clone();
    url.pathname = '/dashboard';
    return NextResponse.redirect(url);
  }
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon\\.ico).*)'],
};
