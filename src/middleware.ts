import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { ADMIN_SESSION_COOKIE, verifyAdminTokenEdge } from "@/lib/admin-session-edge";
import {
  HOST_MODE_HEADER,
  isAdminHost,
  shouldBlockAdminOnStorefront,
} from "@/lib/host-routing";

const PUBLIC_STOREFRONT_PATHS = ["/login", "/register", "/auth/callback"];
const PUBLIC_ADMIN_PATHS = ["/admin/login", "/admin/access-denied"];

const PRIVATE_NO_STORE_PREFIXES = [
  "/admin",
  "/account",
  "/cart",
  "/checkout",
  "/orders",
  "/auth/callback",
  "/api/cart",
  "/api/orders",
  "/api/invoices",
  "/api/addresses",
  "/api/checkout",
  "/api/create-order",
  "/api/verify-payment",
  "/api/auth",
  "/api/admin",
  "/api/upload",
  "/api/inventory",
];

function isStaticAsset(pathname: string): boolean {
  return (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/images") ||
    pathname.startsWith("/uploads") ||
    pathname === "/favicon.ico" ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml"
  );
}

function isPublicStorefrontPath(pathname: string): boolean {
  return PUBLIC_STOREFRONT_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

function isPublicAdminPath(pathname: string): boolean {
  return PUBLIC_ADMIN_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

function applyPrivateCachePolicy(response: NextResponse, pathname: string, adminHost: boolean): NextResponse {
  if (
    adminHost ||
    PRIVATE_NO_STORE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  ) {
    response.headers.set("Cache-Control", "private, no-store, no-cache, must-revalidate");
    response.headers.set("Pragma", "no-cache");
  }
  return response;
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const host =
    (process.env.TRUST_FORWARDED_HOST === "true"
      ? request.headers.get("x-forwarded-host")
      : null) || request.headers.get("host");
  const adminHost = isAdminHost(host);

  // 1. CORS & cache policy for /api routes (API handlers enforce their own auth checks)
  if (pathname.startsWith("/api")) {
    const origin = request.headers.get("origin");
    const allowedOriginsEnv = process.env.CORS_ALLOWED_ORIGINS;

    let allowOrigin = "*";
    if (allowedOriginsEnv) {
      const allowedList = allowedOriginsEnv.split(",").map((o) => o.trim());
      if (origin && (allowedList.includes(origin) || allowedList.includes("*"))) {
        allowOrigin = origin;
      } else {
        allowOrigin = allowedList[0] || "*";
      }
    } else if (origin) {
      allowOrigin = origin;
    }

    if (request.method === "OPTIONS") {
      const response = new NextResponse(null, { status: 204 });
      response.headers.set("Access-Control-Allow-Origin", allowOrigin);
      response.headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, PATCH, OPTIONS");
      response.headers.set(
        "Access-Control-Allow-Headers",
        "Content-Type, Authorization, X-Requested-With, Accept, Origin, Range, X-CSRF-Token"
      );
      response.headers.set("Access-Control-Allow-Credentials", "true");
      response.headers.set("Access-Control-Max-Age", "86400");
      return response;
    }

    const response = NextResponse.next();
    response.headers.set("Access-Control-Allow-Origin", allowOrigin);
    response.headers.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, PATCH, OPTIONS");
    response.headers.set(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization, X-Requested-With, Accept, Origin, Range, X-CSRF-Token"
    );
    response.headers.set("Access-Control-Allow-Credentials", "true");
    return applyPrivateCachePolicy(response, pathname, adminHost);
  }

  // 2. Skip static assets
  if (isStaticAsset(pathname)) {
    return NextResponse.next();
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(HOST_MODE_HEADER, adminHost ? "admin" : "storefront");

  // 3. Dedicated Admin Host (e.g. admin.yourdomain.com, admin.localhost:3000)
  if (adminHost) {
    let targetPath: string;
    if (pathname === "/" || pathname === "/admin") {
      targetPath = "/admin/dashboard";
    } else if (pathname.startsWith("/admin/")) {
      targetPath = pathname;
    } else {
      targetPath = `/admin${pathname}`;
    }

    const adminToken = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
    const adminSession = await verifyAdminTokenEdge(adminToken);

    if (!isPublicAdminPath(targetPath) && !adminSession) {
      const redirectRes = NextResponse.redirect(new URL("/login", request.url));
      return applyPrivateCachePolicy(redirectRes, targetPath, true);
    }

    if (targetPath === "/admin/login" && adminSession) {
      const redirectRes = NextResponse.redirect(new URL("/dashboard", request.url));
      return applyPrivateCachePolicy(redirectRes, targetPath, true);
    }

    if (targetPath !== pathname) {
      const rewriteUrl = new URL(`${targetPath}${search || ""}`, request.url);
      const rewriteRes = NextResponse.rewrite(rewriteUrl, {
        request: { headers: requestHeaders },
      });
      return applyPrivateCachePolicy(rewriteRes, targetPath, true);
    }

    const nextRes = NextResponse.next({
      request: { headers: requestHeaders },
    });
    return applyPrivateCachePolicy(nextRes, targetPath, true);
  }

  // 4. Storefront Host handling of /admin/* routes
  if (pathname.startsWith("/admin")) {
    if (shouldBlockAdminOnStorefront(host)) {
      return applyPrivateCachePolicy(new NextResponse("Not Found", { status: 404 }), pathname, false);
    }

    // Local development fallback (localhost:3000/admin/* or LAN IP)
    requestHeaders.set(HOST_MODE_HEADER, "admin");
    const adminToken = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
    const adminSession = await verifyAdminTokenEdge(adminToken);

    if (!isPublicAdminPath(pathname) && !adminSession) {
      return applyPrivateCachePolicy(
        NextResponse.redirect(new URL("/admin/login", request.url)),
        pathname,
        true
      );
    }

    if (pathname === "/admin/login" && adminSession) {
      return applyPrivateCachePolicy(
        NextResponse.redirect(new URL("/admin/dashboard", request.url)),
        pathname,
        true
      );
    }

    return applyPrivateCachePolicy(
      NextResponse.next({ request: { headers: requestHeaders } }),
      pathname,
      true
    );
  }

  // 5. Public storefront auth routes
  if (isPublicStorefrontPath(pathname)) {
    return applyPrivateCachePolicy(
      NextResponse.next({ request: { headers: requestHeaders } }),
      pathname,
      false
    );
  }

  // 6. Enforce Supabase Auth session before entering storefront
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes("your-supabase-project")) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("setup", "required");
    return NextResponse.redirect(loginUrl);
  }

  let response = NextResponse.next({
    request: { headers: requestHeaders },
  });

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({
          request: { headers: requestHeaders },
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  let user: any = null;
  try {
    const { data } = await supabase.auth.getUser();
    user = data?.user || null;
  } catch {
    user = null;
  }

  if (!user) {
    const loginUrl = new URL("/login", request.url);
    const fullTarget = `${pathname}${search || ""}`;
    if (fullTarget && fullTarget !== "/") {
      loginUrl.searchParams.set("next", fullTarget);
    }
    return NextResponse.redirect(loginUrl);
  }

  return applyPrivateCachePolicy(response, pathname, false);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
