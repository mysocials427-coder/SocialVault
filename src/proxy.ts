import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

function redirectWithCookies(request: NextRequest, targetPath: string, sourceResponse: NextResponse) {
  const url = request.nextUrl.clone();
  url.pathname = targetPath;
  const redirectResponse = NextResponse.redirect(url);

  sourceResponse.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie);
  });

  return redirectResponse;
}

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const isProtected =
    pathname.startsWith('/dashboard') || pathname.startsWith('/admin');

  if (isProtected && !user) {
    return redirectWithCookies(request, '/login', supabaseResponse);
  }

  if (
    user &&
    (pathname.startsWith('/dashboard') ||
      pathname.startsWith('/admin') ||
      pathname === '/login')
  ) {
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role, is_suspended')
      .eq('id', user.id)
      .single();

    if (profileError || !profile) {
      if (pathname.startsWith('/admin')) {
        return redirectWithCookies(request, '/dashboard', supabaseResponse);
      }
      return supabaseResponse;
    }

    if (profile.is_suspended && pathname !== '/suspended') {
      return redirectWithCookies(request, '/suspended', supabaseResponse);
    }

    const role = profile.role === 'admin' ? 'admin' : 'client';

    if (pathname.startsWith('/admin') && role !== 'admin') {
      return redirectWithCookies(request, '/dashboard', supabaseResponse);
    }

    if (pathname === '/login') {
      return redirectWithCookies(
        request,
        role === 'admin' ? '/admin' : '/dashboard',
        supabaseResponse
      );
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};