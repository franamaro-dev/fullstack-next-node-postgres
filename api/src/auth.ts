import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import type { PublicUser, UserRole } from "./domain.js";

const BCRYPT_ROUNDS = 10;
const TOKEN_TTL = "8h";

export interface TokenClaims {
  sub: string;
  email: string;
  role: UserRole;
}

/**
 * Resolve the signing secret. Fail-closed in production: refusing to
 * boot beats silently signing tokens with a guessable default. In dev
 * and test a per-process random secret keeps things working without
 * ever shipping a hardcoded credential.
 */
export function resolveJwtSecret(env = process.env): string {
  const configured = env.JWT_SECRET;
  if (configured && configured.length >= 32) return configured;
  if (env.NODE_ENV === "production") {
    throw new Error(
      "JWT_SECRET (min 32 chars) is required in production — refusing to start",
    );
  }
  return randomBytes(32).toString("hex");
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}

export async function verifyPassword(
  plain: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export function signToken(user: PublicUser, secret: string): string {
  const claims: TokenClaims = { sub: user.id, email: user.email, role: user.role };
  return jwt.sign(claims, secret, { expiresIn: TOKEN_TTL });
}

export function verifyToken(token: string, secret: string): TokenClaims | null {
  try {
    const decoded = jwt.verify(token, secret);
    if (typeof decoded === "string") return null;
    const { sub, email, role } = decoded as Record<string, unknown>;
    if (
      typeof sub !== "string" ||
      typeof email !== "string" ||
      (role !== "member" && role !== "admin")
    ) {
      return null;
    }
    return { sub, email, role };
  } catch {
    return null; // expired, malformed, bad signature — all read the same
  }
}
