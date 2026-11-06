import crypto from "node:crypto";
import type { CookieOptions } from "express";
import { env } from "../config.js";
import { prisma } from "../db.js";
import type { AuthUser } from "../types.js";

export const SESSION_COOKIE = "sid";
const TOUCH_INTERVAL_MS = 5 * 60_000;

const hashToken = (token: string) => crypto.createHash("sha256").update(token).digest("hex");
const ttlMs = () => env.SESSION_TTL_HOURS * 3_600_000;

export const sessionCookieOptions = (): CookieOptions => ({
  httpOnly: true,
  secure: env.COOKIE_SECURE,
  sameSite: "lax",
  path: "/",
  maxAge: ttlMs(),
});

/**
 * Opaque server-side sessions. The browser holds a random token in an HttpOnly
 * cookie; the database stores only its hash, so a DB leak does not leak sessions.
 * Expiry slides forward with activity.
 */
export const sessionService = {
  async create(userId: string, meta: { userAgent?: string; ip?: string }) {
    const token = crypto.randomBytes(32).toString("base64url");
    await prisma.session.create({
      data: {
        tokenHash: hashToken(token),
        userId,
        userAgent: meta.userAgent?.slice(0, 255),
        ipAddress: meta.ip?.slice(0, 64),
        expiresAt: new Date(Date.now() + ttlMs()),
      },
    });
    return token;
  },

  async resolve(token: string): Promise<AuthUser | null> {
    const session = await prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: true },
    });
    if (!session) return null;
    const now = Date.now();
    if (session.expiresAt.getTime() <= now || !session.user.isActive) {
      await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
      return null;
    }
    if (now - session.lastSeenAt.getTime() > TOUCH_INTERVAL_MS) {
      await prisma.session.update({
        where: { id: session.id },
        data: { lastSeenAt: new Date(now), expiresAt: new Date(now + ttlMs()) },
      });
    }
    const { user } = session;
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      mustChangePassword: user.mustChangePassword,
      sessionId: session.id,
    };
  },

  async revoke(sessionId: string) {
    await prisma.session.deleteMany({ where: { id: sessionId } });
  },

  async revokeAllForUser(userId: string, exceptSessionId?: string) {
    await prisma.session.deleteMany({
      where: { userId, ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}) },
    });
  },

  async purgeExpired() {
    return prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  },
};
