import { getSessionCookie } from "better-auth/cookies";
import { eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { db } from "@/db";
import { users } from "@/db/schema";

const userDetailPath = /^\/admin\/users\/([^/]+)\/?$/;

export async function proxy(request: NextRequest) {
	const sessionCookie = getSessionCookie(request);
	const { pathname } = request.nextUrl;
	const authReasonByPath: Record<string, string> = {
		"/my-contributions": "view_submissions",
	};

	// Add pathname to headers for layouts
	const requestHeaders = new Headers(request.headers);
	requestHeaders.set("x-pathname", pathname);

	// Admin route protection
	if (pathname.startsWith("/admin")) {
		if (!sessionCookie) {
			return NextResponse.redirect(new URL("/", request.url));
		}
		// Mark as admin path for layout role verification
		requestHeaders.set("x-requires-admin", "true");
		requestHeaders.set("x-has-session", "true");

		// Streaming loading boundaries would otherwise turn an unknown account into a 200.
		const userDetailMatch = pathname.match(userDetailPath);
		if (userDetailMatch) {
			// Check access before the account lookup so roles cannot probe account ids.
			const session = await auth.api.getSession({
				headers: request.headers,
			});
			if (!session) {
				return NextResponse.redirect(new URL("/", request.url));
			}

			const [requester] = await db
				.select({ role: users.role, isActive: users.isActive })
				.from(users)
				.where(eq(users.id, session.user.id))
				.limit(1);
			if (!requester?.isActive || requester.role !== "admin") {
				return NextResponse.redirect(new URL("/", request.url));
			}

			let userId: string;
			try {
				userId = decodeURIComponent(userDetailMatch[1]);
			} catch {
				return NextResponse.rewrite(new URL("/404", request.url), {
					status: 404,
				});
			}
			const [existingUser] = await db
				.select({ id: users.id })
				.from(users)
				.where(eq(users.id, userId))
				.limit(1);
			if (!existingUser) {
				return NextResponse.rewrite(new URL("/404", request.url), {
					status: 404,
				});
			}
		}
	}

	// User route protection
	const userProtectedPaths = ["/my-contributions"];
	const matchedProtectedPath = userProtectedPaths.find((path) =>
		pathname.startsWith(path),
	);
	if (matchedProtectedPath) {
		if (!sessionCookie) {
			const authUrl = new URL("/auth", request.url);
			const nextPath = `${pathname}${request.nextUrl.search}`;
			const reason = authReasonByPath[matchedProtectedPath] ?? "login_required";
			authUrl.searchParams.set("next", nextPath);
			authUrl.searchParams.set("reason", reason);
			return NextResponse.redirect(authUrl);
		}
		requestHeaders.set("x-requires-auth", "true");
	}

	// Redirect authenticated users away from auth pages
	if (sessionCookie && pathname === "/auth") {
		const next = request.nextUrl.searchParams.get("next");
		if (next?.startsWith("/") && !next.startsWith("//")) {
			// URL parsing treats "/\host" like "//host", so confirm the origin too.
			const target = new URL(next, request.url);
			if (
				target.origin === request.nextUrl.origin &&
				target.pathname !== "/auth"
			) {
				return NextResponse.redirect(target);
			}
		}
		return NextResponse.redirect(new URL("/", request.url));
	}

	return NextResponse.next({
		request: { headers: requestHeaders },
	});
}

export const config = {
	// Standalone QR and embed routes use x-pathname to select their layout.
	matcher: [
		"/admin/:path*",
		"/my-contributions/:path*",
		"/auth",
		"/embed/:path*",
		"/qr/:path*",
	],
};
