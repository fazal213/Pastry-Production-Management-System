import "dotenv/config";
import { createHash, randomBytes } from "node:crypto";
import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import jwt from "jsonwebtoken";
import nodemailer from "nodemailer";
import { z } from "zod";
import { db } from "./db";
import { digest, makeToken, hashPassword, verifyPassword } from "./security";
import { Prisma } from "../generated/prisma/client";
import { adjustedSnapshot, captureIngredients } from "./order-snapshots";
import { orderStatuses, statusDecision } from "./order-status";

const app = express();
const secret = process.env.JWT_SECRET || "";
if (secret.length < 48 || secret.includes("REPLACE"))
  throw new Error("Configure a random JWT_SECRET in backend/.env");
const origin = process.env.APP_ORIGIN || "http://localhost:5173";
const secure = process.env.NODE_ENV === "production";
const cookie = {
  httpOnly: true,
  secure,
  sameSite: "strict" as const,
  path: "/",
};
app.use(helmet(), express.json({ limit: "256kb" }), cookieParser());
// Browser mutations must originate from the configured frontend; cookies are never exposed to JS.
app.use("/api", (req, res, next) => {
  if (
    !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
    req.get("origin") !== origin
  ) {
    res.status(403).json({ error: "Invalid request origin" });
    return;
  }
  next();
});

// Create independent rate limiters for sensitive authentication operations.
const createAuthLimiter = (limit: number) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: "Too many attempts. Try again later.",
    },
  });

// Protect login against repeated password attempts.
app.post("/api/auth/login", createAuthLimiter(25));

// Protect account registration against abuse.
app.post("/api/auth/signup", createAuthLimiter(10));

// Prevent excessive password recovery requests.
app.post("/api/auth/forgot", createAuthLimiter(5));
app.post("/api/auth/reset", createAuthLimiter(10));

// Protect Google authentication operations.
app.post("/api/auth/google/start", createAuthLimiter(25));
app.post("/api/auth/google/link", createAuthLimiter(10));
app.get("/api/auth/google/callback", createAuthLimiter(25));

class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
const fail = (status: number, msg: string): never => {
  throw new HttpError(status, msg);
};
const email = z
  .string()
  .trim()
  .email()
  .max(190)
  .transform((s) => s.toLowerCase());
const password = z.string().min(8).max(128);
// Accept numbers and non-empty numeric strings.
// Convert the input to a finite number using Zod 4.
const numeric = z
  .union([z.number(), z.string().trim().min(1)])
  .pipe(z.coerce.number<string | number>().finite());
const id = numeric.pipe(z.number().int().positive());
const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((s) => {
    const d = new Date(s + "T00:00:00Z");
    return !isNaN(+d) && d.toISOString().slice(0, 10) === s;
  }, "Invalid date");
const date = (s: string) => new Date(s + "T00:00:00Z");
const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
const safeUser = (u: {
  id: number;
  name: string;
  email: string;
  role: string;
  outlet: number | null;
}) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  outlet: u.outlet,
});
type Session = ReturnType<typeof safeUser>;
type Authed = Request & {
  user: Session;
};
const user = (r: Request) => (r as Authed).user;
function issue(
  res: Response,
  u: {
    id: number;
    tokenVersion: number;
  },
  remember: boolean,
) {
  const seconds = remember ? 30 * 86400 : 8 * 3600;
  res.cookie(
    "pastry_session",
    jwt.sign({ sub: String(u.id), ver: u.tokenVersion }, secret, {
      expiresIn: seconds,
      algorithm: "HS256",
      audience: "pastry-session",
    }),
    { ...cookie, ...(remember ? { maxAge: seconds * 1000 } : {}) },
  );
}
async function auth(req: Request, res: Response, next: NextFunction) {
  try {
    const p = jwt.verify(req.cookies.pastry_session || "", secret, {
      algorithms: ["HS256"],
      audience: "pastry-session",
    });
    if (typeof p === "string") return fail(401, "Please sign in");
    const u = await db.user.findUnique({ where: { id: Number(p.sub) } });
    if (
      !u ||
      !u.isActive ||
      u.tokenVersion !== p.ver ||
      (u.role === "CLERK" && ![1, 2].includes(u.outlet ?? 0))
    )
      return fail(401, "Please sign in");
    (req as Authed).user = safeUser(u);
    next();
  } catch {
    res.status(401).json({ error: "Please sign in" });
  }
}
function admin(req: Request, _res: Response, next: NextFunction) {
  if (user(req).role !== "ADMIN")
    return next(new HttpError(403, "Administrator access required"));
  next();
}
app.get("/", (_req, res) => res.send("Pastry Management API is running!"));
app.get("/api/health", async (_r, res) => {
  await db.$queryRaw`SELECT 1`;
  res.json({ message: "Pastry API and database are ready" });
});
// Invitations are email-bound, expiring and claimed in the same transaction as signup.
const invitationCode = z
  .string()
  .regex(/^[a-f0-9]{64}$/, "Enter a valid employee invitation code");
async function registerInvited(
  tokenHash: string,
  data: {
    email: string;
    name: string;
    passwordHash: string;
    googleSub?: string;
  },
) {
  return db.$transaction(async (tx) => {
    const invite = await tx.invitation.findUnique({ where: { tokenHash } });
    if (
      !invite ||
      invite.email !== data.email ||
      ![1, 2].includes(invite.outlet)
    )
      return fail(403, "Invalid or expired employee invitation");
    const claimed = await tx.invitation.updateMany({
      where: {
        id: invite.id,
        tokenHash,
        usedAt: null,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      data: { usedAt: new Date() },
    });
    if (!claimed.count)
      return fail(403, "Invalid or expired employee invitation");
    return tx.user.create({
      data: {
        ...data,
        role: "CLERK",
        outlet: invite.outlet,
        lastLoginAt: new Date(),
      },
    });
  });
}
// Record successful login only if the account and its session version are still valid.
async function loginSession(
  res: Response,
  account: { id: number; tokenVersion: number },
  remember: boolean,
) {
  const updated = await db.user.updateMany({
    where: {
      id: account.id,
      isActive: true,
      tokenVersion: account.tokenVersion,
    },
    data: { lastLoginAt: new Date() },
  });
  if (!updated.count) return fail(401, "Please sign in again");
  issue(res, account, remember);
}
app.post("/api/auth/login", async (req, res) => {
  const v = z
    .object({
      email,
      password: z.string().max(128),
      remember: z.boolean().default(false),
    })
    .parse(req.body);
  const u = await db.user.findUnique({ where: { email: v.email } });
  if (!u || !u.isActive || !verifyPassword(v.password, u.passwordHash))
    return fail(401, "Invalid email or password");
  await loginSession(res, u, v.remember);
  res.json(safeUser(u));
});
app.post("/api/auth/signup", async (req, res) => {
  const v = z
    .object({
      name: z.string().trim().min(1).max(120),
      email,
      password,
      code: invitationCode,
    })
    .parse(req.body);
  const u = await registerInvited(digest(v.code), {
    name: v.name,
    email: v.email,
    passwordHash: hashPassword(v.password),
  });
  await loginSession(res, u, false);
  res.json(safeUser(u));
});
app.get("/api/auth/me", auth, (req, res) => res.json(user(req)));
app.post("/api/auth/logout", (_req, res) => {
  res.clearCookie("pastry_session", cookie);
  res.json({ ok: true });
});
// Shared password recovery delivery: never return a reset token to an administrator.
async function sendEmail(to: string, subject: string, text: string) {
  if (!process.env.SMTP_HOST) throw new Error("SMTP is not configured");
  const mail = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === "true",
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  await mail.sendMail({ from: process.env.SMTP_FROM, to, subject, text });
}
async function sendPasswordReset(u: {
  id: number;
  email: string;
  tokenVersion: number;
}) {
  const token = makeToken();
  // Lock/check the user before creating a token, so deactivation cannot leave a usable token behind.
  await db.$transaction(async (tx) => {
    const active = await tx.$queryRaw<
      { id: number }[]
    >`SELECT id FROM \`User\` WHERE id = ${u.id} AND isActive = TRUE AND tokenVersion = ${u.tokenVersion} FOR UPDATE`;
    if (!active.length) return fail(409, "Account is no longer active");
    await tx.passwordReset.create({
      data: {
        userId: u.id,
        tokenHash: digest(token),
        expiresAt: new Date(Date.now() + 30 * 60000),
      },
    });
  });
  const link = `${origin}/reset-password?token=${token}`;
  if (
    !process.env.SMTP_HOST &&
    !secure &&
    process.env.DEV_LOG_RESET_LINK === "true"
  ) {
    console.log("Development reset link:", link);
  } else {
    await sendEmail(
      u.email,
      "Reset your Raja Bojun password",
      `Use this link within 30 minutes: ${link}`,
    );
  }
}
app.post("/api/auth/forgot", async (req, res) => {
  const v = z.object({ email }).parse(req.body);
  const u = await db.user.findUnique({ where: { email: v.email } });
  if (u?.isActive) {
    try {
      await sendPasswordReset(u);
    } catch {
      console.error("Password reset delivery failed");
    }
  }
  res.json({
    message: "If the account exists, reset instructions will be sent.",
  });
});
app.post("/api/auth/reset", async (req, res) => {
  const v = z
    .object({ token: z.string().regex(/^[a-f0-9]{64}$/), password })
    .parse(req.body);
  await db.$transaction(async (tx) => {
    const reset = await tx.passwordReset.findUnique({
      where: { tokenHash: digest(v.token) },
    });
    if (!reset || reset.usedAt || reset.expiresAt <= new Date())
      return fail(400, "Invalid or expired reset link");
    // Lock the user first, consistently with deactivation and reset creation.
    const active = await tx.user.updateMany({
      where: { id: reset.userId, isActive: true },
      data: { tokenVersion: { increment: 1 } },
    });
    if (!active.count) return fail(400, "Invalid or expired reset link");
    const claimed = await tx.passwordReset.updateMany({
      where: { id: reset.id, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    if (!claimed.count) return fail(400, "Reset link already used");
    await tx.user.update({
      where: { id: reset.userId },
      data: { passwordHash: hashPassword(v.password) },
    });
    await tx.passwordReset.updateMany({
      where: { userId: reset.userId, usedAt: null },
      data: { usedAt: new Date() },
    });
  });
  res.clearCookie("pastry_session", cookie);
  res.json({ ok: true });
});
// Google OAuth is optional. Clerk signup still requires a valid outlet invitation.
// State + PKCE prevent request forgery and authorization-code interception.
const googleCookie = {
  ...cookie,
  sameSite: "lax" as const,
  maxAge: 10 * 60 * 1000,
};
const googleEnabled = () =>
  Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
const googleRedirect = () => `${origin}/api/auth/google/callback`;
app.get("/api/auth/providers", (_req, res) =>
  res.json({ google: googleEnabled() }),
);
async function googleStart(req: Request, res: Response, linkedUser?: Session) {
  if (!googleEnabled())
    return fail(503, "Google sign-in has not been configured");
  const v = z
    .object({
      intent: z.enum(["login", "signup", "link"]),
      code: z.string().max(128).optional(),
    })
    .parse(req.body);
  if (v.intent === "link" && !linkedUser) return fail(401, "Please sign in");
  let inviteHash: string | undefined;
  if (v.intent === "signup") {
    inviteHash = digest(invitationCode.parse(v.code));
    const invite = await db.invitation.findUnique({
      where: { tokenHash: inviteHash },
    });
    if (
      !invite ||
      invite.usedAt ||
      invite.revokedAt ||
      invite.expiresAt <= new Date()
    )
      return fail(403, "Invalid or expired employee invitation");
  }
  const state = makeToken(),
    verifier = randomBytes(48).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const signed = jwt.sign(
    {
      state,
      verifier,
      intent: v.intent,
      inviteHash,
      linkId: linkedUser?.id,
      linkVersion: linkedUser
        ? (await db.user.findUnique({ where: { id: linkedUser.id } }))
            ?.tokenVersion
        : undefined,
    },
    secret,
    { expiresIn: "10m", algorithm: "HS256", audience: "google-oauth" },
  );
  res.cookie("pastry_google", signed, googleCookie);
  const query = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: googleRedirect(),
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  res.json({
    url: "https://accounts.google.com/o/oauth2/v2/auth?" + query.toString(),
  });
}
app.post("/api/auth/google/start", async (req, res) => {
  await googleStart(req, res);
});
app.post("/api/auth/google/link", auth, async (req, res) => {
  await googleStart(req, res, user(req));
});
app.get("/api/auth/google/callback", async (req, res) => {
  const stored = req.cookies.pastry_google;
  res.clearCookie("pastry_google", { ...cookie, sameSite: "lax" });
  try {
    if (
      !googleEnabled() ||
      typeof req.query.code !== "string" ||
      typeof req.query.state !== "string"
    )
      throw new Error("Missing OAuth authorization");
    const state = jwt.verify(stored || "", secret, {
      algorithms: ["HS256"],
      audience: "google-oauth",
    });
    if (typeof state === "string" || state.state !== req.query.state)
      throw new Error("Invalid OAuth state");
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: req.query.code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: googleRedirect(),
        grant_type: "authorization_code",
        code_verifier: String(state.verifier),
      }),
    });
    if (!tokenResponse.ok) throw new Error("Google authorization failed");
    const tokens = (await tokenResponse.json()) as {
      access_token?: string;
    };
    if (!tokens.access_token) throw new Error("Missing access token");
    const infoResponse = await fetch(
      "https://openidconnect.googleapis.com/v1/userinfo",
      { headers: { Authorization: `Bearer ${tokens.access_token}` } },
    );
    if (!infoResponse.ok) throw new Error("Google profile unavailable");
    const profile = z
      .object({
        sub: z.string().min(1).max(190),
        email,
        email_verified: z.literal(true),
        name: z.string().max(120).optional(),
      })
      .parse(await infoResponse.json());
    let account = await db.user.findUnique({
      where: { googleSub: profile.sub },
    });
    if (state.intent === "link") {
      // Linking requires an existing authenticated session and a matching verified email.
      const current = await db.user.findUnique({
        where: { id: Number(state.linkId) },
      });
      if (
        !current ||
        !current.isActive ||
        current.tokenVersion !== state.linkVersion ||
        current.email !== profile.email ||
        (account && account.id !== current.id) ||
        (current.googleSub && current.googleSub !== profile.sub)
      )
        throw new Error("Account cannot be linked");
      const linked = await db.user.updateMany({
        where: {
          id: current.id,
          isActive: true,
          tokenVersion: current.tokenVersion,
          OR: [{ googleSub: null }, { googleSub: profile.sub }],
        },
        data: { googleSub: profile.sub },
      });
      if (!linked.count) throw new Error("Account cannot be linked");
      account = current;
    } else if (state.intent === "signup") {
      if (account || typeof state.inviteHash !== "string")
        throw new Error("Use sign in for existing accounts");
      // Never automatically link a Google email to an existing password account.
      account = await registerInvited(state.inviteHash, {
        email: profile.email,
        name: profile.name || profile.email.slice(0, 120),
        googleSub: profile.sub,
        passwordHash: hashPassword(makeToken()),
      });
    }
    if (!account || !account.isActive)
      throw new Error("No active linked account");
    await loginSession(res, account, false);
    res.redirect(
      `${origin}/${account.role === "ADMIN" ? "admin" : "clerk"}/dashboard`,
    );
  } catch {
    res.redirect(`${origin}/login?oauth=failed`);
  }
});
// All routes below require a verified session; admin routes also enforce role authorization.
app.use("/api", auth);

// Write audit entries in the same transaction as the business operation.
// Pass only explicit safe fields; never pass requests, passwords, tokens or entire users.
async function audit(
  tx: Prisma.TransactionClient,
  req: Request,
  action: string,
  entity: string,
  entityId: number,
  details: Prisma.InputJsonValue,
) {
  const actor = user(req);
  await tx.auditLog.create({
    data: {
      actorId: actor.id,
      actorName: actor.name,
      action,
      entity,
      entityId,
      details,
    },
  });
}
app.get("/api/audit-logs", admin, async (req, res) => {
  const v = z
    .object({
      before: id.optional(),
      entity: z
        .enum([
          "Production",
          "Order",
          "User",
          "Invitation",
          "Material",
          "Recipe",
        ])
        .optional(),
    })
    .parse(req.query);
  const entries = await db.auditLog.findMany({
    where: {
      ...(v.before ? { id: { lt: v.before } } : {}),
      ...(v.entity ? { entity: v.entity } : {}),
    },
    orderBy: { id: "desc" },
    take: 51,
  });
  res.set("Cache-Control", "no-store").json({
    rows: entries.slice(0, 50),
    next: entries.length > 50 ? entries[49].id : null,
  });
});

// Administrator-only employee management. Return explicit safe fields, never credentials.
const managedUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  outlet: true,
  isActive: true,
  createdAt: true,
  lastLoginAt: true,
  deactivatedAt: true,
  googleSub: true,
} as const;
const invitationSelect = {
  id: true,
  email: true,
  outlet: true,
  createdAt: true,
  expiresAt: true,
  usedAt: true,
  revokedAt: true,
} as const;
const outletNumber = z.number().int().min(1).max(2);
app.get("/api/users", admin, async (_req, res) => {
  const users = await db.user.findMany({
    select: managedUserSelect,
    orderBy: [{ role: "asc" }, { id: "asc" }],
  });
  res.json(
    users.map(({ googleSub, ...u }) => ({
      ...u,
      googleLinked: Boolean(googleSub),
    })),
  );
});
app.patch("/api/users/:id", admin, async (req, res) => {
  const key = id.parse(req.params.id);
  const v = z
    .object({
      name: z.string().trim().min(1).max(120).optional(),
      outlet: outletNumber.optional(),
      isActive: z.boolean().optional(),
    })
    .strict()
    .parse(req.body);
  if (!Object.keys(v).length) return fail(400, "No changes supplied");
  // Admin accounts (including the caller) cannot be changed through this API.
  await db.$transaction(async (tx) => {
    const target = await tx.user.findUnique({ where: { id: key } });
    if (!target) return fail(404, "User not found");
    if (target.role !== "CLERK")
      return fail(403, "Administrator accounts are managed separately");
    const changedAccess =
      (v.outlet !== undefined && v.outlet !== target.outlet) ||
      (v.isActive !== undefined && v.isActive !== target.isActive);
    // Optimistic version check prevents two conflicting access edits from silently overwriting each other.
    const changed = await tx.user.updateMany({
      where: { id: key, role: "CLERK", tokenVersion: target.tokenVersion },
      data: {
        ...v,
        ...(v.isActive !== undefined
          ? {
              deactivatedAt: v.isActive
                ? null
                : (target.deactivatedAt ?? new Date()),
            }
          : {}),
        ...(changedAccess ? { tokenVersion: { increment: 1 } } : {}),
      },
    });
    if (!changed.count) return fail(409, "Account changed. Refresh and retry.");
    if (changedAccess)
      await tx.passwordReset.updateMany({
        where: { userId: key, usedAt: null },
        data: { usedAt: new Date() },
      });
    await audit(tx, req, "UPDATE", "User", key, {
      before: {
        name: target.name,
        outlet: target.outlet,
        isActive: target.isActive,
      },
      after: {
        name: v.name ?? target.name,
        outlet: v.outlet ?? target.outlet,
        isActive: v.isActive ?? target.isActive,
      },
    });
  });
  res.json({ ok: true });
});
app.post(
  "/api/users/:id/reset",
  admin,
  createAuthLimiter(10),
  async (req, res) => {
    const target = await db.user.findUnique({
      where: { id: id.parse(req.params.id) },
    });
    if (!target || target.role !== "CLERK" || !target.isActive)
      return fail(400, "Select an active clerk account");
    try {
      await sendPasswordReset(target);
    } catch {
      return fail(
        502,
        "Could not send reset instructions. Check SMTP configuration.",
      );
    }
    res.json({ ok: true });
  },
);
app.get("/api/invitations", admin, async (_req, res) => {
  res.json(
    await db.invitation.findMany({
      select: invitationSelect,
      orderBy: { createdAt: "desc" },
    }),
  );
});
app.post("/api/invitations", admin, createAuthLimiter(20), async (req, res) => {
  const v = z
    .object({ email, outlet: outletNumber, send: z.boolean().default(true) })
    .strict()
    .parse(req.body);
  const code = makeToken();
  const data = {
    tokenHash: digest(code),
    outlet: v.outlet,
    expiresAt: new Date(Date.now() + 24 * 3600000),
    usedAt: null,
    revokedAt: null,
    createdAt: new Date(),
  };
  await db.$transaction(async (tx) => {
    // Reissuing an invitation invalidates its previous code.
    const invitation = await tx.invitation.upsert({
      where: { email: v.email },
      create: { email: v.email, ...data },
      update: data,
    });
    if (await tx.user.findUnique({ where: { email: v.email } }))
      return fail(409, "This employee already has an account");
    await audit(tx, req, "ISSUE", "Invitation", invitation.id, {
      email: v.email,
      outlet: v.outlet,
    });
  });
  let sent = false;
  if (v.send) {
    try {
      await sendEmail(
        v.email,
        "Raja Bojun employee invitation",
        `You have been invited to Outlet ${v.outlet}. Open ${origin}/signup and enter your email and this single-use code (valid for 24 hours): ${code}`,
      );
      sent = true;
    } catch {
      console.error("Employee invitation delivery failed");
    }
  }
  // Show the code once to the authorized administrator as a manual delivery fallback.
  res.set("Cache-Control", "no-store").json({ code, sent });
});
app.post("/api/invitations/:id/revoke", admin, async (req, res) => {
  const key = id.parse(req.params.id);
  await db.$transaction(async (tx) => {
    const revoked = await tx.invitation.updateMany({
      where: { id: key, usedAt: null, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (!revoked.count) return fail(409, "Invitation is no longer pending");
    await audit(tx, req, "REVOKE", "Invitation", key, {});
  });
  res.json({ ok: true });
});

// Material catalogue and recipe costing: normalize g/ml to kg/liter.
const ingredientInclude = {
  ingredients: { include: { material: true } },
} as const;
const recipeInclude = { include: ingredientInclude } as const;
const unit = z.enum(["G", "KG", "ML", "LITER", "UNIT"]);
const materialUnit = z.enum(["KG", "LITER", "UNIT"]);
function multiplier(base: string, measure: string) {
  if (base === measure) return 1;
  if (
    (base === "KG" && measure === "G") ||
    (base === "LITER" && measure === "ML")
  )
    return 0.001;
  return fail(400, "Ingredient unit does not match material unit");
}
function recipeCost(r: {
  ingredients: {
    quantity: unknown;
    unit: string;
    material: {
      price: unknown;
      unit: string;
    };
  }[];
}) {
  return (
    Math.round(
      r.ingredients.reduce(
        (s, i) =>
          s +
          Number(i.quantity) *
            Number(i.material.price) *
            multiplier(i.material.unit, i.unit),
        0,
      ) * 100,
    ) / 100
  );
}
app.get("/api/materials", admin, async (_r, res) =>
  res.json(await db.material.findMany({ orderBy: { id: "asc" } })),
);
const materialSchema = z.object({
  id: id.optional(),
  name: z.string().trim().min(1).max(120),
  price: numeric.pipe(z.number().min(0).max(999999999)),
  unit: materialUnit,
});

// Save raw material changes and deletions in a single transaction.
app.put("/api/materials", admin, async (req, res) => {
  const v = z
    .object({
      rows: z.array(materialSchema).max(500),
      remove: z.array(id).max(500).default([]),
    })
    .parse(req.body);

  await db.$transaction(async (tx) => {
    // Check all selected materials before deleting anything.
    for (const key of v.remove) {
      const material = await tx.material.findUnique({
        where: { id: key },
        include: {
          ingredients: {
            include: { recipe: true },
          },
        },
      });

      // Handle records that no longer exist.
      if (!material) {
        return fail(404, "Raw material no longer exists. Refresh the page.");
      }

      // Prevent deletion of materials used by existing recipes.
      if (material.ingredients.length > 0) {
        const recipeNames = material.ingredients
          .map((i) => i.recipe.name)
          .join(", ");

        return fail(
          409,
          `Cannot remove "${material.name}". ` +
            `It is used in the following recipes: ${recipeNames}.`,
        );
      }
    }

    // Delete only materials that passed the dependency check.
    for (const key of v.remove) {
      const removed = await tx.material.delete({ where: { id: key } });
      await audit(tx, req, "DELETE", "Material", key, {
        name: removed.name,
        price: String(removed.price),
        unit: removed.unit,
      });
    }

    // Update existing materials or create new materials.
    for (const row of v.rows) {
      const { id: key, ...data } = row;

      if (key) {
        const old = await tx.material.findUnique({
          where: { id: key },
          include: { ingredients: true },
        });

        // Protect measuring units used in existing recipes.
        if (old?.ingredients.length && old.unit !== data.unit) {
          return fail(
            400,
            "Cannot change the base unit of a material used by a recipe.",
          );
        }

        const updated = await tx.material.update({ where: { id: key }, data });
        if (
          old &&
          (old.name !== updated.name ||
            String(old.price) !== String(updated.price) ||
            old.unit !== updated.unit)
        )
          await audit(tx, req, "UPDATE", "Material", key, {
            before: {
              name: old.name,
              price: String(old.price),
              unit: old.unit,
            },
            after: {
              name: updated.name,
              price: String(updated.price),
              unit: updated.unit,
            },
          });
      } else {
        // MySQL automatically generates the raw material ID.
        const created = await tx.material.create({ data });
        await audit(tx, req, "CREATE", "Material", created.id, {
          name: created.name,
          price: String(created.price),
          unit: created.unit,
        });
      }
    }
  });

  // Return the updated catalogue to the frontend.
  res.json(
    await db.material.findMany({
      orderBy: { id: "asc" },
    }),
  );
});

app.get("/api/recipes", async (req, res) => {
  const rows = await db.recipe.findMany({
    ...recipeInclude,
    orderBy: { id: "asc" },
  });
  res.json(
    rows.map((r) =>
      user(req).role === "ADMIN"
        ? { ...r, cost: recipeCost(r) }
        : { id: r.id, name: r.name },
    ),
  );
});
const recipeSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    ingredients: z
      .array(
        z.object({
          materialId: id,
          quantity: numeric.pipe(z.number().positive().max(999999)),
          unit,
        }),
      )
      .min(1)
      .max(100),
  })
  .refine(
    (v) =>
      new Set(v.ingredients.map((i) => i.materialId)).size ===
      v.ingredients.length,
    "Duplicate raw material",
  );
async function saveRecipe(req: Request, res: Response) {
  const v = recipeSchema.parse(req.body);
  const key = req.params.id ? id.parse(req.params.id) : undefined;
  const r = await db.$transaction(async (tx) => {
    const materials = await tx.material.findMany({
      where: { id: { in: v.ingredients.map((i) => i.materialId) } },
    });
    for (const i of v.ingredients) {
      const m = materials.find((m) => m.id === i.materialId);
      if (!m) return fail(400, "Unknown raw material");
      multiplier(m.unit, i.unit);
    }
    const saved = key
      ? await tx.recipe.update({
          where: { id: key },
          data: {
            name: v.name,
            ingredients: { deleteMany: {}, create: v.ingredients },
          },
          ...recipeInclude,
        })
      : await tx.recipe.create({
          data: { name: v.name, ingredients: { create: v.ingredients } },
          ...recipeInclude,
        });
    await audit(tx, req, key ? "UPDATE" : "CREATE", "Recipe", saved.id, {
      name: saved.name,
      ingredients: saved.ingredients.map((i) => ({
        materialId: i.materialId,
        quantity: String(i.quantity),
        unit: i.unit,
      })),
    });
    return saved;
  });
  res.json({ ...r, cost: recipeCost(r) });
}
app.post("/api/recipes", admin, saveRecipe);
app.put("/api/recipes/:id", admin, saveRecipe);

// Delete a recipe only when it is not referenced by business records.
app.delete("/api/recipes/:id", admin, async (req, res) => {
  const recipeId = id.parse(req.params.id);

  // Retrieve the recipe and count its related records.
  const recipe = await db.recipe.findUnique({
    where: { id: recipeId },
    include: {
      _count: {
        select: {
          orderItems: true,
          production: true,
        },
      },
    },
  });

  // Prevent deletion of a recipe that no longer exists.
  if (!recipe) {
    return fail(404, "Recipe no longer exists. Refresh the page.");
  }

  // Identify the records that depend on this recipe.
  const references: string[] = [];

  if (recipe._count.orderItems > 0) {
    references.push(`${recipe._count.orderItems} order item(s)`);
  }

  if (recipe._count.production > 0) {
    references.push(`${recipe._count.production} production record(s)`);
  }

  // Protect existing orders and historical production records.
  if (references.length > 0) {
    return fail(
      409,
      `Cannot delete "${recipe.name}". It is referenced by ${references.join(" and ")}.`,
    );
  }

  // Delete the unused recipe and its associated ingredients.
  await db.$transaction(async (tx) => {
    const removed = await tx.recipe.delete({ where: { id: recipeId } });
    await audit(tx, req, "DELETE", "Recipe", recipeId, { name: removed.name });
  });

  res.json({ ok: true });
});

// Orders are scoped to the clerk's outlet. Never expose snapshot ingredient costs to clerks.
const orderInclude = {
  items: {
    select: {
      id: true,
      orderId: true,
      recipeId: true,
      quantity: true,
      snapshotName: true,
      snapshotSource: true,
      snapshotCapturedAt: true,
    },
  },
} as const;
function orderView<
  T extends { items: { recipeId: number; snapshotName: string }[] },
>(order: T) {
  // Maintain the existing frontend recipe shape using the frozen product name.
  return {
    ...order,
    items: order.items.map((item) => ({
      ...item,
      recipe: { id: item.recipeId, name: item.snapshotName },
    })),
  };
}
app.get("/api/orders", async (req, res) => {
  const u = user(req);
  const orders = await db.order.findMany({
    where: u.role === "CLERK" ? { outlet: u.outlet! } : {},
    include: orderInclude,
    orderBy: [{ date: "desc" }, { id: "desc" }],
    take: 500,
  });
  res.json(orders.map(orderView));
});
app.post("/api/orders", async (req, res) => {
  const u = user(req);
  if (u.role !== "CLERK" || !u.outlet)
    return fail(403, "Clerk access required");
  const v = z
    .object({
      items: z
        .array(
          z.object({
            recipeId: id,
            quantity: numeric.pipe(z.number().int().positive().max(100000)),
          }),
        )
        .min(1)
        .max(100),
    })
    .refine(
      (v) => new Set(v.items.map((i) => i.recipeId)).size === v.items.length,
      "Duplicate product",
    )
    .parse(req.body);
  const order = await db.$transaction(
    async (tx) => {
      // One consistent catalogue read and an atomic order + snapshot + audit write.
      const recipes = await tx.recipe.findMany({
        where: { id: { in: v.items.map((i) => i.recipeId) } },
        ...recipeInclude,
      });
      const capturedAt = new Date();
      const items = v.items.map((item) => {
        const recipe = recipes.find((r) => r.id === item.recipeId);
        if (!recipe || !recipe.ingredients.length)
          return fail(
            400,
            "An ordered product has no valid recipe. Refresh and retry.",
          );
        const ingredients = captureIngredients(recipe);
        const snapshot = {
          ...item,
          snapshotName: recipe.name,
          snapshotCapturedAt: capturedAt,
          snapshotSource: "SUBMITTED" as const,
        };
        // Reject invalid catalogue inputs rather than storing unusable snapshots.
        try {
          adjustedSnapshot({ ...snapshot, ingredientSnapshots: ingredients });
        } catch {
          return fail(
            409,
            `Invalid recipe for ${recipe.name}. Ask the administrator to correct it.`,
          );
        }
        return { ...snapshot, ingredientSnapshots: { create: ingredients } };
      });
      const created = await tx.order.create({
        data: {
          outlet: u.outlet!,
          date: date(today()),
          userId: u.id,
          items: { create: items },
        },
        include: orderInclude,
      });
      await audit(tx, req, "CREATE", "Order", created.id, {
        outlet: created.outlet,
        date: created.date.toISOString().slice(0, 10),
        items: v.items,
        snapshotSource: "SUBMITTED",
        snapshotCapturedAt: capturedAt.toISOString(),
      });
      return created;
    },
    { isolationLevel: "RepeatableRead" },
  );
  res.json(orderView(order));
});

// Update an order's status.
// Only administrators can perform this operation.
app.patch("/api/orders/:id/status", admin, async (req, res) => {
  // Validate the requested status and the status
  // originally displayed to the administrator.
  const { status, expectedStatus } = z
    .object({
      status: z.enum(orderStatuses),
      expectedStatus: z.enum(orderStatuses),
    })
    .parse(req.body);

  const key = id.parse(req.params.id);

  // Update the order and create its audit log
  // within a single database transaction.
  const order = await db.$transaction(async (tx) => {
    const old = await tx.order.findUnique({
      where: { id: key },
    });

    // Ensure the requested order exists.
    if (!old) {
      return fail(404, "Order not found");
    }

    // Validate the requested status transition.
    const decision = statusDecision(old.status, expectedStatus, status);

    // Reject requests from outdated dashboard screens.
    if (decision === "stale") {
      return fail(
        409,
        "Order status changed. Refresh and review before trying again.",
      );
    }

    // Reject invalid status transitions.
    if (decision === "invalid") {
      return fail(
        409,
        `Cannot change order status from ${old.status} to ${status}.`,
      );
    }

    // Do not modify the order or generate an audit
    // entry when the requested status is unchanged.
    if (decision === "noop") {
      return tx.order.findUniqueOrThrow({
        where: { id: key },
        include: orderInclude,
      });
    }

    // Atomic conditional update.
    // Prevent simultaneous administrator requests
    // from overwriting each other's changes.
    const changed = await tx.order.updateMany({
      where: {
        id: key,
        status: expectedStatus,
      },
      data: {
        status,
      },
    });

    if (!changed.count) {
      return fail(
        409,
        "Order status changed. Refresh and review before trying again.",
      );
    }

    // Record the successful status change.
    await audit(tx, req, "STATUS", "Order", key, {
      before: old.status,
      after: status,
      outlet: old.outlet,
    });

    // Return the updated order.
    return tx.order.findUniqueOrThrow({
      where: { id: key },
      include: orderInclude,
    });
  });

  res.json(orderView(order));
});

// Both download endpoints read the same immutable snapshot, never the live recipe.
const snapshotInclude = {
  ingredientSnapshots: { orderBy: { materialId: "asc" } },
} as const;
function checkedAdjusted(row: Parameters<typeof adjustedSnapshot>[0]) {
  try {
    return adjustedSnapshot(row);
  } catch {
    return fail(
      409,
      "The saved recipe snapshot is incomplete or invalid. Review the original records; the live recipe will not be substituted.",
    );
  }
}
app.get("/api/orders/:id/adjusted/:recipeId", admin, async (req, res) => {
  const row = await db.orderItem.findUnique({
    where: {
      orderId_recipeId: {
        orderId: id.parse(req.params.id),
        recipeId: id.parse(req.params.recipeId),
      },
    },
    include: snapshotInclude,
  });
  if (!row) return fail(404, "Order item not found");
  res.json(checkedAdjusted(row));
});
app.get("/api/orders/:id/adjusted", admin, async (req, res) => {
  const order = await db.order.findUnique({
    where: { id: id.parse(req.params.id) },
    include: { items: { include: snapshotInclude, orderBy: { id: "asc" } } },
  });
  if (!order) return fail(404, "Order not found");
  res.json(order.items.map(checkedAdjusted));
});

// Production records preserve historical unit cost. Archived records are excluded from all active reads.
const activeProduction = { deletedAt: null, activeSlot: 1 } as const;
app.get("/api/production", admin, async (_r, res) =>
  res.json(
    await db.production.findMany({
      where: activeProduction,
      include: { recipe: true },
      orderBy: [{ date: "desc" }, { id: "desc" }],
      take: 500,
    }),
  ),
);
app.get("/api/production/deleted", admin, async (_r, res) =>
  res.json(
    await db.production.findMany({
      where: { deletedAt: { not: null } },
      include: { recipe: true },
      orderBy: [{ deletedAt: "desc" }, { id: "desc" }],
      take: 500,
    }),
  ),
);
const productionSchema = z
  .object({
    id: id.optional(),
    recipeId: id,
    date: day,
    outlet: z.coerce.number().int().min(1).max(2),
    produced: numeric.pipe(z.number().int().min(0).max(1000000)),
    wasted: numeric.pipe(z.number().int().min(0).max(1000000)),
    reason: z.string().trim().max(120).optional(),
  })
  .refine((v) => v.wasted <= v.produced, "Wastage cannot exceed production");
function productionSnapshot(p: {
  recipeId: number;
  date: Date;
  outlet: number;
  produced: number;
  wasted: number;
  unitCost: { toString(): string } | number;
  reason?: string | null;
}) {
  return {
    recipeId: p.recipeId,
    date: p.date.toISOString().slice(0, 10),
    outlet: p.outlet,
    produced: p.produced,
    wasted: p.wasted,
    unitCost: String(p.unitCost),
    reason: p.reason ?? null,
  };
}
app.put("/api/production", admin, async (req, res) => {
  const rows = z.array(productionSchema).min(1).max(200).parse(req.body);
  await db.$transaction(
    async (tx) => {
      for (const row of rows) {
        const { id: key, ...v } = row;
        const recipe = await tx.recipe.findUnique({
          where: { id: v.recipeId },
          ...recipeInclude,
        });
        if (!recipe) return fail(400, "Unknown recipe");
        const old = key
          ? await tx.production.findUnique({ where: { id: key } })
          : null;
        if (key && (!old || old.deletedAt || old.activeSlot !== 1))
          return fail(
            409,
            "Production entry is missing or archived. Refresh and retry.",
          );
        const data = {
          ...v,
          date: date(v.date),
          unitCost:
            old && old.recipeId === v.recipeId
              ? old.unitCost
              : recipeCost(recipe),
        };
        if (old) {
          const before = productionSnapshot(old);
          const after = productionSnapshot({ ...old, ...data });
          if (JSON.stringify(before) === JSON.stringify(after)) continue;
          const changed = await tx.production.updateMany({
            where: { id: old.id, ...activeProduction },
            data,
          });
          if (!changed.count)
            return fail(409, "Production entry changed. Refresh and retry.");
          const saved = await tx.production.findUniqueOrThrow({
            where: { id: old.id },
          });
          await audit(tx, req, "UPDATE", "Production", old.id, {
            before,
            after: productionSnapshot(saved),
          });
        } else {
          const saved = await tx.production.create({ data });
          await audit(tx, req, "CREATE", "Production", saved.id, {
            after: productionSnapshot(saved),
          });
        }
      }
    },
    { isolationLevel: "Serializable" },
  );
  res.json({ ok: true });
});

// Soft-delete and restore atomically with their audit entry. The nullable unique slot
// permits a replacement entry while an old row is archived, without losing its history.
app.delete("/api/production/:id", admin, async (req, res) => {
  const key = id.parse(req.params.id);
  const { reason } = z
    .object({ reason: z.string().trim().min(3).max(240) })
    .strict()
    .parse(req.body);
  await db.$transaction(
    async (tx) => {
      const old = await tx.production.findUnique({ where: { id: key } });
      if (!old || old.deletedAt || old.activeSlot !== 1)
        return fail(409, "Production entry is missing or already archived.");
      const changed = await tx.production.updateMany({
        where: { id: key, ...activeProduction },
        data: {
          deletedAt: new Date(),
          deletedBy: user(req).id,
          deletionReason: reason,
          activeSlot: null,
        },
      });
      if (!changed.count)
        return fail(409, "Production entry changed. Refresh and retry.");
      await audit(tx, req, "ARCHIVE", "Production", key, {
        before: productionSnapshot(old),
        reason,
      });
    },
    { isolationLevel: "Serializable" },
  );
  res.json({ ok: true });
});
app.post("/api/production/:id/restore", admin, async (req, res) => {
  const key = id.parse(req.params.id);
  try {
    await db.$transaction(
      async (tx) => {
        const old = await tx.production.findUnique({ where: { id: key } });
        if (!old || !old.deletedAt || old.activeSlot !== null)
          return fail(409, "Production entry is not archived.");
        const replacement = await tx.production.findFirst({
          where: {
            recipeId: old.recipeId,
            date: old.date,
            outlet: old.outlet,
            ...activeProduction,
          },
        });
        if (replacement)
          return fail(
            409,
            "Cannot restore: an active entry already exists for this product, date and outlet. Archive the replacement first if appropriate.",
          );
        const changed = await tx.production.updateMany({
          where: { id: key, deletedAt: { not: null }, activeSlot: null },
          data: {
            deletedAt: null,
            deletedBy: null,
            deletionReason: null,
            activeSlot: 1,
          },
        });
        if (!changed.count)
          return fail(409, "Production entry changed. Refresh and retry.");
        await audit(tx, req, "RESTORE", "Production", key, {
          after: productionSnapshot(old),
          previousDeletionReason: old.deletionReason,
        });
      },
      { isolationLevel: "Serializable" },
    );
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
      return fail(
        409,
        "Cannot restore: an active entry already exists for this product, date and outlet. Archive the replacement first if appropriate.",
      );
    throw e;
  }
  res.json({ ok: true });
});

// Reports sum the selected inclusive date range from stored production records.
app.get("/api/reports", admin, async (req, res) => {
  const v = z.object({ from: day, to: day }).parse(req.query);
  if (v.from > v.to) return fail(400, "Start date must precede end date");
  const records = await db.production.findMany({
    where: {
      ...activeProduction,
      date: { gte: date(v.from), lte: date(v.to) },
    },
    include: { recipe: true },
  });
  const grouped = new Map<
    number,
    {
      id: number;
      name: string;
      produced: number;
      wasted: number;
      productionCost: number;
      wastageCost: number;
    }
  >();
  for (const r of records) {
    const item = grouped.get(r.recipeId) || {
      id: r.recipeId,
      name: r.recipe.name,
      produced: 0,
      wasted: 0,
      productionCost: 0,
      wastageCost: 0,
    };
    item.produced += r.produced;
    item.wasted += r.wasted;
    item.productionCost += r.produced * Number(r.unitCost);
    item.wastageCost += r.wasted * Number(r.unitCost);
    grouped.set(r.recipeId, item);
  }
  res.json([...grouped.values()]);
});
// Dashboard uses real database data for role-specific statistics and charts.
app.get("/api/dashboard", async (req, res) => {
  const u = user(req);
  const d = today();
  const orders = await db.order.findMany({
    where: u.role === "CLERK" ? { outlet: u.outlet! } : {},
    include: orderInclude,
    orderBy: { date: "desc" },
  });
  const result = { today: d, orders: orders.map(orderView) };
  if (u.role === "CLERK") {
    res.json(result);
    return;
  }
  const [production, materialCount] = await Promise.all([
    db.production.findMany({
      where: activeProduction,
      include: { recipe: true },
      orderBy: { date: "asc" },
    }),
    db.material.count(),
  ]);
  res.json({ ...result, production, materialCount });
});
// Header search and notification summaries are scoped by the authenticated role and outlet.
app.get("/api/search", async (req, res) => {
  const term = z.string().trim().min(1).max(100).parse(req.query.q);
  const u = user(req),
    results: { label: string; path: string }[] = [];
  const orderId =
    /^\d+$/.test(term) && Number(term) <= 2147483647 ? Number(term) : undefined;
  const orders = await db.order.findMany({
    where: {
      ...(u.role === "CLERK" ? { outlet: u.outlet! } : {}),
      OR: [
        ...(orderId ? [{ id: orderId }] : []),
        { items: { some: { snapshotName: { contains: term } } } },
      ],
    },
    take: 6,
    orderBy: { date: "desc" },
  });
  for (const o of orders)
    results.push({
      label: `Order #${o.id} · Outlet ${o.outlet} · ${o.status}`,
      path: u.role === "ADMIN" ? "/admin/orders" : "/clerk/orders",
    });
  if (u.role === "ADMIN") {
    const [recipes, materials] = await Promise.all([
      db.recipe.findMany({ where: { name: { contains: term } }, take: 5 }),
      db.material.findMany({ where: { name: { contains: term } }, take: 5 }),
    ]);
    for (const r of recipes)
      results.push({ label: `Recipe: ${r.name}`, path: "/admin/recipes" });
    for (const m of materials)
      results.push({
        label: `Raw material: ${m.name}`,
        path: "/admin/raw-materials",
      });
  }
  res.json(results);
});

// Return recent order notifications according to the user's role.
app.get("/api/notifications", async (req, res) => {
  const u = user(req);

  // Administrators receive pending orders.
  // Clerks receive status updates for their assigned outlet.
  const orders = await db.order.findMany({
    where:
      u.role === "ADMIN"
        ? {
            status: "PENDING",
          }
        : {
            outlet: u.outlet!,
            status: {
              in: ["CONFIRMED", "DELIVERED", "CANCELLED"],
            },
          },

    orderBy: {
      updatedAt: "desc",
    },

    take: 8,
  });

  // Generate a unique notification key for each order status update.
  res.json(
    orders.map((o) => ({
      id: o.id,

      key: `${o.id}:${o.status}:${o.updatedAt.toISOString()}`,

      status: o.status,

      label:
        u.role === "ADMIN"
          ? `Received an order from Outlet ${o.outlet} (#${o.id})`
          : `Order #${o.id} has been ${o.status.toLowerCase()}`,

      path: u.role === "ADMIN" ? "/admin/orders" : "/clerk/orders",
    })),
  );
});

app.use((_req, res) => res.status(404).json({ error: "Not found" }));
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  if (err instanceof z.ZodError) {
    res
      .status(400)
      .json({ error: err.issues.map((i) => i.message).join("; ") });
    return;
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    console.error("Prisma error code:", err.code);
    res.status(409).json({
      error:
        err.code === "P2002"
          ? "Duplicate record (only one order per outlet per day; names and products must be unique)."
          : err.code === "P2003"
            ? "Record is used by other data and cannot be deleted."
            : "Database operation could not be completed.",
    });
    return;
  }
  console.error(err);
  res.status(500).json({ error: "Server error. Check backend logs." });
});
app.listen(Number(process.env.PORT || 5000), () =>
  console.log("Pastry API ready on port " + (process.env.PORT || 5000)),
);
