import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE_NAME = "kbg_session";

export type SessionRole = "super_admin" | "editor" | "author";

export interface SessionPayload {
  sub: string;
  email: string;
  role: SessionRole;
  name: string;
  tv?: number;
}

function getSessionSecretBytes(): Uint8Array {
  const secret = process.env.SESSION_SECRET?.trim();
  if (!secret || secret.length < 16) {
    if (process.env.NODE_ENV === "test") {
      return new TextEncoder().encode("khabar-by-genz-vitest-session-secret-32c");
    }
    throw new Error("SESSION_SECRET must be set to at least 16 characters.");
  }
  return new TextEncoder().encode(secret);
}

export function getSessionMaxAgeSeconds(): number {
  const days = Number.parseInt(process.env.SESSION_MAX_AGE_DAYS || "7", 10);
  const safeDays = Number.isFinite(days) && days > 0 && days <= 90 ? days : 7;
  return safeDays * 24 * 60 * 60;
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  const maxAgeSec = getSessionMaxAgeSeconds();
  return new SignJWT({
    email: payload.email,
    role: payload.role,
    name: payload.name,
    ...(typeof payload.tv === "number" ? { tv: payload.tv } : {}),
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${maxAgeSec}s`)
    .sign(getSessionSecretBytes());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSessionSecretBytes(), {
      algorithms: ["HS256"],
    });
    if (!payload.sub || typeof payload.email !== "string" || typeof payload.role !== "string") {
      return null;
    }
    if (!["super_admin", "editor", "author"].includes(payload.role)) {
      return null;
    }
    return {
      sub: payload.sub,
      email: payload.email,
      role: payload.role as SessionRole,
      name: typeof payload.name === "string" ? payload.name : payload.email,
      ...(typeof payload.tv === "number" ? { tv: payload.tv } : {}),
    };
  } catch {
    return null;
  }
}

export function buildSessionCookieOptions(
  maxAgeSeconds: number = getSessionMaxAgeSeconds(),
  request?: Request
) {
  const forwardedProto = request?.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const isHttps = request
    ? forwardedProto === "https" || request.url.startsWith("https://")
    : process.env.NODE_ENV === "production";

  const hostHeader = (
    request?.headers.get("x-forwarded-host") ||
    request?.headers.get("host") ||
    ""
  )
    .split(":")[0]
    .trim()
    .toLowerCase();

  const rawDomain = process.env.COOKIE_DOMAIN?.trim();
  const cleanDomain = rawDomain?.replace(/^\./, "").toLowerCase();
  let useDomain: string | undefined;

  if (rawDomain && cleanDomain && !["localhost", "127.0.0.1"].includes(cleanDomain)) {
    if (!hostHeader || hostHeader === cleanDomain || hostHeader.endsWith(`.${cleanDomain}`)) {
      useDomain = rawDomain;
    } else {
      console.warn(
        `[auth:cookie] Omitting COOKIE_DOMAIN "${rawDomain}" because request host "${hostHeader}" does not match.`
      );
    }
  }

  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isHttps,
    path: "/",
    maxAge: maxAgeSeconds,
    ...(useDomain ? { domain: useDomain } : {}),
  };
}

export interface UserSocialLinks {
  x?: string;
  instagram?: string;
  linkedin?: string;
  facebook?: string;
}

export interface UserDto {
  id: string;
  name: string;
  nameHi?: string;
  slug: string;
  email: string;
  publicEmail?: string;
  role: SessionRole;
  status: "active" | "pending" | "inactive";
  avatar: string;
  bio: string;
  bioHi?: string;
  authorTitle: string;
  authorTitleHi?: string;
  socials?: UserSocialLinks;
  mustChangePassword?: boolean;
  joinedAt: string;
}

export function toUserDto(doc: {
  _id: { toString(): string };
  name: string;
  nameHi?: string | null;
  slug: string;
  email: string;
  publicEmail?: string | null;
  role: SessionRole;
  status: "active" | "pending" | "inactive";
  avatar?: string | null;
  bio?: string | null;
  bioHi?: string | null;
  authorTitle?: string | null;
  authorTitleHi?: string | null;
  socials?: {
    x?: string | null;
    instagram?: string | null;
    linkedin?: string | null;
    facebook?: string | null;
  } | null;
  mustChangePassword?: boolean | null;
  joinedAt?: Date | string | null;
}): UserDto {
  return {
    id: doc._id.toString(),
    name: doc.name,
    nameHi: doc.nameHi || "",
    slug: doc.slug,
    email: doc.email,
    publicEmail: doc.publicEmail || "",
    role: doc.role,
    status: doc.status,
    avatar: doc.avatar || "/brand/logo-app-icon.png",
    bio: doc.bio || "",
    bioHi: doc.bioHi || "",
    authorTitle: doc.authorTitle?.trim() || "Correspondent",
    authorTitleHi: doc.authorTitleHi || "",
    socials: {
      x: doc.socials?.x || "",
      instagram: doc.socials?.instagram || "",
      linkedin: doc.socials?.linkedin || "",
      facebook: doc.socials?.facebook || "",
    },
    mustChangePassword: Boolean(doc.mustChangePassword),
    joinedAt: doc.joinedAt ? new Date(doc.joinedAt).toISOString() : new Date().toISOString(),
  };
}
