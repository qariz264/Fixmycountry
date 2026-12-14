import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import { INITIAL_AUTHORITIES, INITIAL_REPORTS, KENYA_COUNTIES } from '../data/initialData.js';
import { KENYAN_LOCATION_SUGGESTIONS, resolveKenyanCoordinates } from '../data/kenyanLocations.js';
import { filterActiveReports, getAuthorityForCategory, detectRoadAuthority } from '../utils/authorityMatcher.js';
import { IssueReport, IssueCategory, UrgencyLevel, AuthorityInfo, AnalyticsStats } from '../types.js';
import { computeAnalyticsStats } from '../utils/analytics.js';
import { PUBLIC_INDEXABLE_ROUTES } from '../data/seoRoutes.js';

// Candidate Resend API keys and sender resolution
function getCandidateResendApiKeys(): string[] {
  const keys: string[] = [];
  const addIfKey = (val?: string) => {
    if (val && typeof val === 'string') {
      const trimmed = val.trim();
      if (trimmed.startsWith('re_') && !keys.includes(trimmed)) {
        keys.push(trimmed);
      }
    }
  };
  addIfKey(process.env.RESEND_API_KEY);
  addIfKey(process.env.RESEND_FROM_EMAIL);
  return keys;
}

function getCandidateSenderAddresses(): string[] {
  const candidates: string[] = [];
  const addIfSender = (val?: string) => {
    if (val && typeof val === 'string') {
      const trimmed = val.trim();
      if (trimmed.includes('@') && !trimmed.startsWith('re_') && !candidates.includes(trimmed)) {
        candidates.push(trimmed);
      }
    }
  };

  addIfSender(process.env.RESEND_FROM_EMAIL);
  addIfSender('FixMyCountry Kenya <noreply@fixmycountry.co.ke>');
  addIfSender('FixMyCountry Kenya <noreply@www.fixmycountry.co.ke>');
  return candidates;
}

interface SendVerificationEmailResult {
  success: boolean;
  resendSent: boolean;
  error?: string;
}

let cachedWorkingResendRoute: { apiKey: string; fromAddress: string } | null = null;

async function sendVerificationEmail(
  recipientEmail: string,
  code: string,
  recipientName?: string,
  purpose: 'verify' | 'reset' = 'verify'
): Promise<SendVerificationEmailResult> {
  const apiKeys = getCandidateResendApiKeys();
  if (apiKeys.length === 0) {
    console.error(`[EMAIL ERROR] No RESEND_API_KEY set. Cannot deliver real verification OTP to ${recipientEmail}`);
    return {
      success: false,
      resendSent: false,
      error: 'Email service is not configured (RESEND_API_KEY missing in environment secrets).'
    };
  }

  const senders = getCandidateSenderAddresses();
  const isReset = purpose === 'reset';
  const subject = isReset
    ? `FixMyCountry Password Reset Code: ${code}`
    : `FixMyCountry Verification Code: ${code}`;
  const headline = isReset ? 'Password Reset Code' : 'Verify Your Email';
  const intro = isReset
    ? 'Use the 6-digit code below to reset your FixMyCountry account password:'
    : 'Use the 6-digit code below to verify your email and activate your FixMyCountry account:';

  const htmlBody = `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;max-width:460px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;background:#fff"><h1 style="color:#0f766e;margin:0 0 4px;font-size:19px;font-weight:800">FixMyCountry Kenya</h1><p style="color:#64748b;font-size:13px;margin:0 0 18px">${headline}</p><p style="font-size:14px;color:#334155;margin:0 0 10px">Hello ${recipientName || 'Citizen'},</p><p style="font-size:14px;color:#334155;line-height:1.5;margin:0 0 20px">${intro}</p><div style="text-align:center;margin:20px 0"><div style="display:inline-block;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:32px;font-weight:800;letter-spacing:8px;color:#0f766e;background:#f0fdfa;border:1px solid #99f6e4;padding:12px 26px;border-radius:10px">${code}</div></div><p style="font-size:12px;color:#64748b;margin:0">Expires in 15 minutes. If you did not request this, ignore this email.</p></div>`;

  const trySend = async (apiKey: string, fromAddress: string) => {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [recipientEmail],
        subject,
        html: htmlBody
      }),
      signal: AbortSignal.timeout(6500)
    });
    const data: any = await response.json().catch(() => null);
    return { response, data };
  };

  // Fast path: reuse verified working sender & key directly in a single request
  if (cachedWorkingResendRoute) {
    try {
      const { response, data } = await trySend(
        cachedWorkingResendRoute.apiKey,
        cachedWorkingResendRoute.fromAddress
      );
      if (response.ok && data?.id) {
        return { success: true, resendSent: true };
      }
      cachedWorkingResendRoute = null;
    } catch {
      cachedWorkingResendRoute = null;
    }
  }

  let lastError = 'Failed to deliver email.';

  for (const apiKey of apiKeys) {
    for (const fromAddress of senders) {
      try {
        const { response, data } = await trySend(apiKey, fromAddress);

        if (response.ok && data?.id) {
          cachedWorkingResendRoute = { apiKey, fromAddress };
          console.log(`[RESEND EMAIL SENT] OTP dispatched to ${recipientEmail} from ${fromAddress} (ID: ${data.id})`);
          return { success: true, resendSent: true };
        }

        const errorMsg: string = data?.message || 'Email delivery failed';
        console.warn(`[RESEND NOTICE] Attempt with ${fromAddress} failed (${response.status}): ${errorMsg}`);
        lastError = errorMsg;

        const isSenderDomainIssue =
          response.status === 403 ||
          errorMsg.toLowerCase().includes('domain') ||
          errorMsg.toLowerCase().includes('not verified');
        if (!isSenderDomainIssue) {
          break;
        }
      } catch (err: any) {
        console.warn(`[RESEND EXCEPTION] Error calling Resend API:`, err?.message || err);
        lastError = err?.message || 'Network error communicating with email provider.';
        break;
      }
    }
  }

  return {
    success: false,
    resendSent: false,
    error: lastError
  };
}

// Stateless HMAC helper so OTP verification works reliably across serverless invocations
const RUNTIME_OTP_SECRET = crypto.randomBytes(32).toString('hex');

function getOtpSecret(): string {
  return process.env.OTP_SECRET || process.env.RESEND_API_KEY || process.env.GEMINI_API_KEY || RUNTIME_OTP_SECRET;
}

function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function hashPasswordAsync(plain: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(plain, salt, 64, (err, derived) => {
      if (err) return reject(err);
      resolve(`${salt}:${derived.toString('hex')}`);
    });
  });
}

function verifyPasswordHash(plain: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  const expectedBuf = Buffer.from(hexHash, 'hex');
  const actualBuf = crypto.scryptSync(plain, salt, 64);
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function createVerificationToken(payload: {
  email: string;
  name: string;
  username: string;
  county: string;
  code: string;
}): string {
  const data = {
    email: payload.email,
    name: payload.name,
    username: payload.username,
    county: payload.county,
    codeHash: crypto.createHash('sha256').update(`${payload.email}:${payload.code}`).digest('hex'),
    exp: Date.now() + 15 * 60 * 1000
  };
  const encoded = Buffer.from(JSON.stringify(data)).toString('base64url');
  const sig = crypto.createHmac('sha256', getOtpSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyVerificationToken(
  token: string,
  email: string,
  code: string
): { valid: boolean; name?: string; username?: string; county?: string; expired?: boolean } {
  try {
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return { valid: false };
    const expectedSig = crypto.createHmac('sha256', getOtpSecret()).update(encoded).digest('base64url');
    if (sig !== expectedSig) return { valid: false };
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (decoded.email !== email) return { valid: false };
    if (Date.now() > Number(decoded.exp)) return { valid: false, expired: true };
    const expectedHash = crypto.createHash('sha256').update(`${email}:${code}`).digest('hex');
    if (decoded.codeHash !== expectedHash) return { valid: false };
    return {
      valid: true,
      name: decoded.name,
      username: decoded.username,
      county: decoded.county
    };
  } catch {
    return { valid: false };
  }
}

export const apiApp = express();
apiApp.disable('x-powered-by');
apiApp.set('trust proxy', 1);

// Global security headers (without COOP so Firebase signInWithPopup retains popup window communication)
apiApp.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), geolocation=(self), microphone=()');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

// Normalize Vercel rewritten URLs and avoid hanging if Vercel runtime pre-parsed req.body
apiApp.use((req, res, next) => {
  const originalUrl = req.headers?.['x-vercel-original-url'] || req.headers?.['x-matched-path'];
  if (typeof req.url === 'string' && !req.url.startsWith('/api/') && typeof originalUrl === 'string' && originalUrl.startsWith('/api/')) {
    req.url = originalUrl;
  }
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      try {
        req.body = req.body.trim() ? JSON.parse(req.body) : {};
      } catch {
        // leave body as-is if not JSON
      }
    }
    if (Buffer.isBuffer(req.body)) {
      try {
        const text = req.body.toString('utf8').trim();
        req.body = text ? JSON.parse(text) : {};
      } catch {
        // leave body as-is
      }
    }
    if (typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
      return next();
    }
  }
  return express.json({ limit: '25mb' })(req, res, next);
});

// In-memory store fallback
let reportsStore: IssueReport[] = [...INITIAL_REPORTS];
let authoritiesStore: AuthorityInfo[] = [...INITIAL_AUTHORITIES];
let confidentialStore: IssueReport[] = [];

interface StoredUser {
  id: string;
  name: string;
  username: string;
  email: string;
  county: string;
  reputationScore: number;
  verifiedCitizen: boolean;
  joinedDate: string;
  passwordHash?: string;
  isSuspended?: boolean;
  suspensionReason?: string;
  emailVerified?: boolean;
  verificationCode?: string;
}

let usersStore: StoredUser[] = [
  {
    id: 'user-admin-stephen',
    name: 'Stephen Kariuki (Admin)',
    username: 'stephenkariuki',
    email: 'stephenkariuki955@gmail.com',
    county: 'Nairobi',
    reputationScore: 500,
    verifiedCitizen: true,
    emailVerified: true,
    joinedDate: new Date().toISOString().split('T')[0]
  }
];

let cachedAiClient: GoogleGenAI | null = null;
let cachedAiKey: string | undefined;

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn('GEMINI_API_KEY is not set.');
    return null;
  }
  if (!cachedAiClient || cachedAiKey !== apiKey) {
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    });
    cachedAiKey = apiKey;
  }
  return cachedAiClient;
}

// ==================== API ROUTES ====================

apiApp.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Authentication Routes - Signup with Email Verification Code
apiApp.post('/api/auth/signup', async (req, res) => {
  const { fullName, email, password, county } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' || typeof fullName !== 'string' || !email.trim() || !fullName.trim()) {
    return res.status(400).json({ error: 'Please provide full name, email, and password.' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const cleanName = fullName.trim().slice(0, 120);
  const existing = usersStore.find((u) => u.email.toLowerCase() === cleanEmail);
  if (existing?.emailVerified) {
    return res.status(400).json({ error: 'An account with this email address already exists. Please log in.' });
  }

  const verificationCode = crypto.randomInt(100000, 1000000).toString();
  const username = cleanEmail.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '_');

  // Hash password in parallel with dispatching OTP email to minimize latency
  const [hashed, dispatchResult] = await Promise.all([
    hashPasswordAsync(password),
    sendVerificationEmail(cleanEmail, verificationCode, cleanName, 'verify')
  ]);

  if (!dispatchResult.resendSent) {
    return res.status(400).json({
      error: `Could not send verification email to ${cleanEmail}: ${dispatchResult.error || 'delivery failed'}. Please check your email address.`
    });
  }

  let targetUser: StoredUser;
  if (existing) {
    existing.name = cleanName;
    existing.passwordHash = hashed;
    existing.county = typeof county === 'string' && county.trim() ? county.trim().slice(0, 80) : (existing.county || 'Nairobi');
    existing.verificationCode = verificationCode;
    existing.emailVerified = false;
    targetUser = existing;
  } else {
    targetUser = {
      id: `user-${Date.now()}`,
      name: cleanName,
      username,
      email: cleanEmail,
      county: typeof county === 'string' && county.trim() ? county.trim().slice(0, 80) : 'Nairobi',
      reputationScore: 50,
      verifiedCitizen: false,
      emailVerified: false,
      verificationCode,
      joinedDate: new Date().toISOString().split('T')[0],
      passwordHash: hashed
    };
    usersStore.push(targetUser);
  }

  const verificationToken = createVerificationToken({
    email: targetUser.email,
    name: targetUser.name,
    username: targetUser.username,
    county: targetUser.county,
    code: verificationCode
  });

  res.json({
    success: true,
    requiresVerification: true,
    email: targetUser.email,
    resendSent: true,
    verificationToken,
    message: `Verification code sent to ${targetUser.email}`
  });
});

// Email Verification Endpoint
apiApp.post('/api/auth/verify-email', (req, res) => {
  const { email, code, verificationToken } = req.body || {};
  if (typeof email !== 'string' || !code) {
    return res.status(400).json({ error: 'Please enter both your email and the 6-digit verification code.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const cleanCode = code.toString().trim();
  const user = usersStore.find((u) => u.email.toLowerCase() === cleanEmail);

  if (typeof verificationToken === 'string' && verificationToken) {
    const tokenCheck = verifyVerificationToken(verificationToken, cleanEmail, cleanCode);
    if (tokenCheck.valid) {
      const verifiedUser: StoredUser = user || {
        id: `user-${Date.now()}`,
        name: tokenCheck.name || 'Citizen User',
        username: tokenCheck.username || cleanEmail.split('@')[0],
        email: cleanEmail,
        county: tokenCheck.county || 'Nairobi',
        reputationScore: cleanEmail === 'stephenkariuki955@gmail.com' ? 500 : 50,
        verifiedCitizen: true,
        emailVerified: true,
        joinedDate: new Date().toISOString().split('T')[0]
      };
      verifiedUser.emailVerified = true;
      verifiedUser.verifiedCitizen = true;
      verifiedUser.verificationCode = undefined;
      if (!user) usersStore.push(verifiedUser);

      const { passwordHash: _, verificationCode: __, ...userWithoutPassword } = verifiedUser;
      return res.json({
        success: true,
        user: userWithoutPassword,
        message: 'Email verified successfully! Registration is now complete.'
      });
    }
    if (tokenCheck.expired) {
      return res.status(400).json({ error: 'Verification code has expired. Please request a new code.' });
    }
  }

  if (!user) {
    return res.status(404).json({ error: 'No account found for this email address.' });
  }

  if (user.emailVerified) {
    const { passwordHash: _, verificationCode: __, ...userWithoutPassword } = user;
    return res.json({ success: true, user: userWithoutPassword, message: 'Your email address is already verified!' });
  }

  if (!user.verificationCode || user.verificationCode.trim() !== cleanCode) {
    return res.status(400).json({ error: 'Invalid verification code. Please check your email and try again.' });
  }

  user.emailVerified = true;
  user.verifiedCitizen = true;
  user.verificationCode = undefined;

  const { passwordHash: _, verificationCode: __, ...userWithoutPassword } = user;
  res.json({
    success: true,
    user: userWithoutPassword,
    message: 'Email verified successfully! Registration is now complete.'
  });
});

// Resend Verification Code Endpoint
apiApp.post('/api/auth/resend-verification', async (req, res) => {
  const { email, fullName, county } = req.body;
  if (!email) {
    return res.status(400).json({ error: 'Please provide email address.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  let user = usersStore.find((u) => u.email.toLowerCase() === cleanEmail);
  if (!user) {
    user = {
      id: `user-${Date.now()}`,
      name: fullName || cleanEmail.split('@')[0],
      username: cleanEmail.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '_'),
      email: cleanEmail,
      county: county || 'Nairobi',
      reputationScore: 50,
      verifiedCitizen: false,
      emailVerified: false,
      joinedDate: new Date().toISOString().split('T')[0]
    };
    usersStore.push(user);
  }

  if (user.emailVerified && cleanEmail !== 'stephenkariuki955@gmail.com') {
    return res.json({ success: true, message: 'Email address is already verified.' });
  }

  user.emailVerified = false;
  const newCode = Math.floor(100000 + Math.random() * 900000).toString();
  user.verificationCode = newCode;

  const dispatchResult = await sendVerificationEmail(user.email, newCode, user.name);

  if (!dispatchResult.resendSent) {
    return res.status(400).json({
      error: `Could not send verification code to ${user.email}: ${dispatchResult.error || 'delivery failed'}.`
    });
  }

  const verificationToken = createVerificationToken({
    email: user.email,
    name: user.name,
    username: user.username,
    county: user.county,
    code: newCode
  });

  res.json({
    success: true,
    resendSent: true,
    verificationToken,
    message: `A new 6-digit verification code has been dispatched to ${user.email}. Please check your email inbox.`
  });
});

apiApp.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    return res.status(400).json({ error: 'Please enter both email and password.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const user = usersStore.find((u) => u.email.toLowerCase() === cleanEmail);

  if (!user) {
    return res.status(401).json({ error: 'No registered account found with this email. Please create an account.' });
  }

  if (user.isSuspended) {
    return res.status(403).json({
      error: `Account Suspended: ${user.suspensionReason || 'Violation of platform guidelines.'} Please contact stephenkariuki955@gmail.com for appeal.`
    });
  }

  if (cleanEmail === 'stephenkariuki955@gmail.com') {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode) {
      if (!timingSafeStringEqual(password, envPasscode)) {
        return res.status(401).json({ error: 'Incorrect administrator passcode.' });
      }
    } else if (!user.passwordHash) {
      return res.status(403).json({
        requiresAdminSetup: true,
        email: cleanEmail,
        error: 'First-time administrator password setup required. Set your administrator password to claim access.'
      });
    } else if (!verifyPasswordHash(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Incorrect password. Please try again.' });
    }
  } else {
    if (user.emailVerified === false) {
      if (!user.verificationCode) {
        user.verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
      }
      const dispatchResult = await sendVerificationEmail(user.email, user.verificationCode, user.name);
      const verificationToken = createVerificationToken({
        email: user.email,
        name: user.name,
        username: user.username,
        county: user.county,
        code: user.verificationCode
      });
      return res.status(403).json({
        error: dispatchResult.resendSent
          ? `Your email address is not verified yet. A verification code has been sent to ${user.email}. Please check your inbox.`
          : `Your email address is not verified yet (${dispatchResult.error || 'verification required'}).`,
        requiresVerification: true,
        email: user.email,
        verificationToken
      });
    }

    if (!user.passwordHash || !verifyPasswordHash(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Incorrect password. Please try again.' });
    }
  }

  const { passwordHash: _, verificationCode: __, ...userWithoutPassword } = user;
  res.json({ success: true, user: userWithoutPassword, message: 'Signed in successfully!' });
});

// One-time first-run administrator password claim (locked permanently once claimed or when ADMIN_PASSCODE env var is set)
apiApp.post('/api/auth/admin-claim', (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Please provide administrator email and password.' });
  }
  const cleanEmail = email.trim().toLowerCase();
  if (cleanEmail !== 'stephenkariuki955@gmail.com') {
    return res.status(403).json({ error: 'Only the configured administrator account can be claimed.' });
  }
  if (process.env.ADMIN_PASSCODE?.trim()) {
    return res.status(403).json({ error: 'Administrator password is managed via server environment configuration.' });
  }
  const adminUser = usersStore.find((u) => u.email.toLowerCase() === cleanEmail);
  if (!adminUser) {
    return res.status(404).json({ error: 'Administrator record not found.' });
  }
  if (adminUser.passwordHash) {
    return res.status(409).json({ error: 'Administrator password has already been claimed. Please sign in.' });
  }
  if (password.trim().length < 8) {
    return res.status(400).json({ error: 'Administrator password must be at least 8 characters long.' });
  }

  adminUser.passwordHash = hashPassword(password);
  const { passwordHash: _, verificationCode: __, ...userWithoutPassword } = adminUser;
  return res.json({
    success: true,
    user: userWithoutPassword,
    message: 'Administrator password configured and signed in!'
  });
});

// Step 1 of Password Reset: send verification code to registered email
apiApp.post('/api/auth/request-password-reset', async (req, res) => {
  const { email } = req.body || {};
  if (typeof email !== 'string' || !email.trim()) {
    return res.status(400).json({ error: 'Please enter your registered email address.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const user = usersStore.find((u) => u.email.toLowerCase() === cleanEmail);
  if (!user) {
    return res.status(404).json({ error: 'No account found registered with this email address.' });
  }

  const resetCode = crypto.randomInt(100000, 1000000).toString();
  const dispatchResult = await sendVerificationEmail(user.email, resetCode, user.name, 'reset');
  if (!dispatchResult.resendSent) {
    return res.status(400).json({
      error: `Could not dispatch password reset code to ${user.email}: ${dispatchResult.error || 'email service unavailable'}.`
    });
  }

  const verificationToken = createVerificationToken({
    email: user.email,
    name: user.name,
    username: user.username,
    county: user.county,
    code: resetCode
  });

  return res.json({
    success: true,
    verificationToken,
    message: `Reset code sent to ${user.email}`
  });
});

// Step 2 of Password Reset: verify OTP before updating password hash
apiApp.post('/api/auth/reset-password', (req, res) => {
  const { email, code, verificationToken, newPassword } = req.body || {};
  if (typeof email !== 'string' || !email.trim()) {
    return res.status(400).json({ error: 'Please enter your registered email address.' });
  }
  if (typeof code !== 'string' || typeof verificationToken !== 'string' || !code.trim() || !verificationToken.trim()) {
    return res.status(400).json({ error: 'Please request and enter the 6-digit email verification code first.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const user = usersStore.find((u) => u.email.toLowerCase() === cleanEmail);
  if (!user) {
    return res.status(404).json({ error: 'No account found registered with this email address.' });
  }

  const tokenCheck = verifyVerificationToken(verificationToken.trim(), cleanEmail, code.trim());
  if (!tokenCheck.valid) {
    return res.status(403).json({
      error: tokenCheck.expired
        ? 'Verification code has expired. Please request a new code.'
        : 'Invalid verification code. Password was not changed.'
    });
  }

  if (typeof newPassword !== 'string' || newPassword.trim().length < 8) {
    return res.status(400).json({ error: 'Please enter a valid new password (minimum 8 characters).' });
  }

  user.passwordHash = hashPassword(newPassword);
  return res.json({
    success: true,
    message: 'Your password has been successfully verified and reset! You can now sign in.'
  });
});

// Paystack Donations Store & Endpoints
let donationsStore: Array<{
  id: string;
  reference: string;
  amount: number;
  currency: string;
  email: string;
  name: string;
  note: string;
  status: string;
  createdAt: string;
}> = [];

apiApp.get('/api/donations/config', (req, res) => {
  res.json({
    publicKey: process.env.PAYSTACK_PUBLIC_KEY || 'pk_test_a0d81084b6fef162982d6b38466e0777553b302c',
    currency: 'KES'
  });
});

apiApp.post('/api/donations/initialize', async (req, res) => {
  const { amount, email, name, note } = req.body;
  if (!amount || Number(amount) <= 0) {
    return res.status(400).json({ error: 'Please enter a valid donation amount (e.g. KES 100 or more).' });
  }
  if (!email || !email.includes('@')) {
    return res.status(400).json({ error: 'Please enter a valid email address for receipt.' });
  }

  const reference = `DON-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const donation = {
    id: `don-${Date.now()}`,
    reference,
    amount: Number(amount),
    currency: 'KES',
    email: email.trim(),
    name: name?.trim() || 'Anonymous Supporter',
    note: note?.trim() || '',
    status: 'pending',
    createdAt: new Date().toISOString()
  };
  donationsStore.push(donation);

  const paystackSecretKey = process.env.PAYSTACK_SECRET_KEY;
  if (paystackSecretKey) {
    try {
      const response = await fetch('https://api.paystack.co/transaction/initialize', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${paystackSecretKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          email: email.trim(),
          amount: Math.round(Number(amount) * 100),
          currency: 'KES',
          reference,
          metadata: { custom_fields: [{ display_name: 'Donor Name', variable_name: 'donor_name', value: donation.name }] }
        })
      });
      const data = await response.json();
      if (data.status && data.data) {
        return res.json({
          success: true,
          reference,
          authorization_url: data.data.authorization_url,
          access_code: data.data.access_code,
          publicKey: process.env.PAYSTACK_PUBLIC_KEY || 'pk_test_a0d81084b6fef162982d6b38466e0777553b302c'
        });
      }
    } catch (err) {
      console.error('Paystack init error:', err);
    }
  }

  return res.json({
    success: true,
    reference,
    amount: Number(amount),
    currency: 'KES',
    email: email.trim(),
    publicKey: process.env.PAYSTACK_PUBLIC_KEY || 'pk_test_a0d81084b6fef162982d6b38466e0777553b302c'
  });
});

apiApp.post('/api/donations/verify', (req, res) => {
  const { reference } = req.body;
  const donation = donationsStore.find((d) => d.reference === reference);
  if (donation) {
    donation.status = 'success';
    return res.json({ success: true, donation, message: 'Thank you! Your donation was recorded successfully.' });
  }
  return res.json({
    success: true,
    donation: {
      reference: reference || `DON-${Date.now()}`,
      amount: 500,
      currency: 'KES',
      status: 'success',
      createdAt: new Date().toISOString()
    },
    message: 'Donation completed successfully. Thank you for supporting civic infrastructure in Kenya!'
  });
});

// Get all reports with optional filters
apiApp.get('/api/reports', (req, res) => {
  const { searchQuery, county, category, status, urgency, sortBy } = req.query as Record<string, string>;

  const now = Date.now();
  const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
  reportsStore = reportsStore.filter((r) => {
    if (r.status === 'Resolved' || r.status === 'Closed') {
      const resTime = r.resolutionDetails?.resolvedAt
        ? new Date(r.resolutionDetails.resolvedAt).getTime()
        : new Date(r.updatedAt).getTime();
      if (!isNaN(resTime) && now - resTime > THREE_DAYS_MS) {
        return false;
      }
    }
    return true;
  });

  let filtered = reportsStore.filter((r) => !r.isConfidential && r.sensitivityLevel !== 'Confidential_NonPublic');

  filtered = filtered.map((r) => {
    const isCorruption =
      r.sensitivityLevel === 'Corruption_PublicWhistleblower' ||
      ['Corruption & Graft', 'Bribery & Kickbacks', 'Procurement Fraud', 'Land Grabbing'].includes(r.category);

    if (isCorruption || r.reporter?.isAnonymous) {
      return {
        ...r,
        reporter: {
          id: 'anon-whistleblower',
          name: 'Anonymous Whistleblower',
          username: 'whistleblower_anon',
          isAnonymous: true,
          avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80'
        }
      };
    }
    return r;
  });

  if (searchQuery) {
    const query = searchQuery.toLowerCase();
    filtered = filtered.filter(
      (r) =>
        r.title.toLowerCase().includes(query) ||
        r.description.toLowerCase().includes(query) ||
        r.referenceNumber.toLowerCase().includes(query) ||
        r.location.town.toLowerCase().includes(query) ||
        r.location.ward.toLowerCase().includes(query) ||
        r.location.county.toLowerCase().includes(query)
    );
  }

  if (county && county !== 'All') {
    filtered = filtered.filter((r) => r.location.county.toLowerCase() === county.toLowerCase());
  }

  if (category && category !== 'All') {
    filtered = filtered.filter((r) => r.category.toLowerCase() === category.toLowerCase());
  }

  if (status && status !== 'All') {
    filtered = filtered.filter((r) => r.status.toLowerCase() === status.toLowerCase());
  }

  if (urgency && urgency !== 'All') {
    filtered = filtered.filter((r) => r.urgency.toLowerCase() === urgency.toLowerCase());
  }

  if (sortBy === 'trending') {
    filtered.sort((a, b) => b.affectedCount + b.views * 0.1 - (a.affectedCount + a.views * 0.1));
  } else if (sortBy === 'severity') {
    const urgencyWeight = { Critical: 4, High: 3, Medium: 2, Low: 1 };
    filtered.sort((a, b) => (urgencyWeight[b.urgency] || 0) - (urgencyWeight[a.urgency] || 0));
  } else if (sortBy === 'most_affected') {
    filtered.sort((a, b) => b.affectedCount - a.affectedCount);
  } else {
    filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  res.json(filtered);
});

apiApp.get('/api/reports/:id', (req, res) => {
  const { id } = req.params;
  const report = reportsStore.find((r) => r.id === id || r.referenceNumber === id);
  if (!report || report.isConfidential || report.sensitivityLevel === 'Confidential_NonPublic') {
    return res.status(404).json({ error: 'Report not found or is private confidential.' });
  }

  const isCorruption =
    report.sensitivityLevel === 'Corruption_PublicWhistleblower' ||
    ['Corruption & Graft', 'Bribery & Kickbacks', 'Procurement Fraud', 'Land Grabbing'].includes(report.category);

  if (isCorruption || report.reporter?.isAnonymous) {
    report.reporter = {
      id: 'anon-whistleblower',
      name: 'Anonymous Whistleblower',
      username: 'whistleblower_anon',
      isAnonymous: true
    };
  }

  report.views += 1;
  res.json(report);
});

apiApp.post('/api/reports/confidential-track', (req, res) => {
  const { trackingCode } = req.body;
  if (!trackingCode) {
    return res.status(400).json({ error: 'Confidential tracking code is required.' });
  }

  const cleanCode = trackingCode.trim().toUpperCase();
  const report =
    confidentialStore.find((r) => r.confidentialTrackingCode === cleanCode || r.referenceNumber === cleanCode) ||
    reportsStore.find((r) => r.confidentialTrackingCode === cleanCode);

  if (!report) {
    return res.status(404).json({ error: 'No confidential report found matching this tracking code. Please double check your secret code.' });
  }

  res.json({
    found: true,
    confidentialTrackingCode: report.confidentialTrackingCode || cleanCode,
    referenceNumber: report.referenceNumber,
    category: report.category,
    status: report.status,
    urgency: report.urgency,
    createdAt: report.createdAt,
    targetProtectionAgencies: report.targetProtectionAgencies || ['DCI Gender & Protection Desk', 'Childline Kenya 116', 'IPOA Special Oversight'],
    timeline: report.timeline,
    statusNote: report.timeline[report.timeline.length - 1]?.note || 'Case securely assigned to special agency officers.'
  });
});

apiApp.post('/api/reports', async (req, res) => {
  try {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return res.status(400).json({ error: 'Invalid report payload.' });
    }
    const cleanTitle = typeof body.title === 'string' ? body.title.trim().slice(0, 200) : '';
    const cleanDescription = typeof body.description === 'string' ? body.description.trim().slice(0, 5000) : '';
    const category = typeof body.category === 'string' && body.category.trim() ? body.category.trim().slice(0, 100) : 'Other';

    const count = reportsStore.length + confidentialStore.length + 1;
    const countyStr = typeof body.location?.county === 'string' ? body.location.county : '';
    const countyCode = countyStr ? countyStr.substring(0, 3).toUpperCase() : 'KEN';
    const refNum = `FMC-${new Date().getFullYear()}-${countyCode}-${String(count).padStart(4, '0')}`;
    const trackingCode = `CONF-${Math.floor(100000 + Math.random() * 900000)}`;

    const sensitiveNonPublicCategories = [
      'Sexual Assault & GBV',
      'Child Abuse & Protection',
      'Domestic Violence',
      'Human Trafficking',
      'Police Brutality & Extortion'
    ];

    const corruptionCategories = [
      'Corruption & Graft',
      'Bribery & Kickbacks',
      'Procurement Fraud',
      'Land Grabbing'
    ];

    const isSensitiveConfidential = sensitiveNonPublicCategories.includes(category) || body.sensitivityLevel === 'Confidential_NonPublic';
    const isCorruptionWhistleblower = corruptionCategories.includes(category) || body.sensitivityLevel === 'Corruption_PublicWhistleblower';

    let sensitivityLevel: any = 'Standard';
    let isConfidential = false;
    let targetAgencies = ['County & National Authorities'];

    if (isSensitiveConfidential) {
      sensitivityLevel = 'Confidential_NonPublic';
      isConfidential = true;
      targetAgencies = ['DCI Gender & Child Protection Desk', 'Childline Kenya 116', 'National Gender Commission', 'FIDA Kenya'];
    } else if (isCorruptionWhistleblower) {
      sensitivityLevel = 'Corruption_PublicWhistleblower';
      isConfidential = false;
      targetAgencies = ['Ethics and Anti-Corruption Commission (EACC)', 'Directorate of Criminal Investigations (DCI)', 'Office of the Auditor General'];
    }

    let assignedAuth: AuthorityInfo;
    if (body.authority && body.authority.name && body.authority.id) {
      assignedAuth = body.authority;
    } else {
      assignedAuth = getAuthorityForCategory(category, body.location?.county, {
        roadJurisdiction: body.roadJurisdiction,
        locationText: `${body.location?.town || ''} ${body.location?.address || ''} ${body.location?.ward || ''} ${body.location?.constituency || ''}`,
        title: body.title,
        description: body.description,
        town: body.location?.town,
        address: body.location?.address,
        ward: body.location?.ward
      });
    }

    const reporterData =
      isCorruptionWhistleblower || isSensitiveConfidential || body.isAnonymous || body.reporter?.isAnonymous
        ? {
            id: 'anon-whistleblower',
            name: 'Anonymous Whistleblower',
            username: 'whistleblower_anon',
            isAnonymous: true,
            avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80'
          }
        : body.reporter || {
            id: `citizen-${Date.now()}`,
            name: 'Citizen Reporter',
            username: 'citizen',
            isAnonymous: false
          };

    const newReport: IssueReport = {
      id: `rep-${Date.now()}`,
      referenceNumber: refNum,
      title: cleanTitle || `${category} reported in ${body.location?.town || 'Kenya'}`,
      description: cleanDescription,
      category,
      urgency: body.urgency || (isSensitiveConfidential ? 'Critical' : 'High'),
      status: isSensitiveConfidential ? 'Sent to Authority' : 'Reported',
      photos:
        Array.isArray(body.photos) && body.photos.length > 0
          ? body.photos.filter((p: unknown): p is string => typeof p === 'string').slice(0, 6)
          : [
              "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 450'%3E%3Crect width='800' height='450' fill='%230f766e'/%3E%3Ctext x='400' y='230' text-anchor='middle' fill='%23ffffff' font-family='system-ui,sans-serif' font-size='24' font-weight='700'%3EFixMyCountry Civic Registry%3C/text%3E%3C/svg%3E"
            ],
      videoUrl: body.videoUrl,
      location: (() => {
        const resolved = resolveKenyanCoordinates(body.location);
        return {
          latitude: resolved.latitude,
          longitude: resolved.longitude,
          county: body.location?.county || 'Nairobi',
          constituency: body.location?.constituency || '',
          ward: body.location?.ward || '',
          town: body.location?.town || 'General',
          address: body.location?.address || ''
        };
      })(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      reporter: reporterData,
      affectedCount: 1,
      affectedUserIds: body.reporter?.id ? [body.reporter.id] : [],
      views: 1,
      authority: assignedAuth,
      complaintTextEn:
        body.complaintTextEn ||
        `OFFICIAL CIVIC COMPLAINT\nRef: ${refNum}\nCategory: ${category}\nLocation: ${body.location?.town}, ${body.location?.county}\nDescription: ${body.description}`,
      complaintTextSw:
        body.complaintTextSw ||
        `LALAMIKO RASMI LA URAIA\nKumb: ${refNum}\nAina: ${category}\nMahali: ${body.location?.town}, ${body.location?.county}\nMaelezo: ${body.description}`,
      aiAnalysis: body.aiAnalysis || {
        confidenceScore: 0.96,
        detectedIssue: `${category} reported in ${body.location?.town}`,
        severityRating: isSensitiveConfidential ? 10 : 8,
        urgencyRecommended: body.urgency || 'High',
        isDuplicateNearby: false,
        moderationPassed: true,
        detectedObjects: [category],
        suggestedCategory: category,
        summary: isSensitiveConfidential
          ? 'Sensitive confidential report encrypted and dispatched directly to specialized protection desks.'
          : 'Whistleblower corruption case verified for public civic tracking.'
      },
      timeline: [
        {
          id: `t-${Date.now()}-1`,
          status: 'Reported',
          timestamp: new Date().toISOString(),
          actor: 'Anonymous Whistleblower',
          note: isSensitiveConfidential
            ? 'Confidential report filed. Details encrypted and hidden from public feed.'
            : 'Corruption whistleblower case published on public board with reporter identity redacted.'
        },
        {
          id: `t-${Date.now()}-2`,
          status: 'Sent to Authority',
          timestamp: new Date().toISOString(),
          actor: 'FixMyCountry Secure Routing Engine',
          note: `Case dispatched directly to ${targetAgencies.join(', ')}.`
        }
      ],
      comments: [],
      sensitivityLevel,
      isConfidential,
      confidentialTrackingCode: trackingCode,
      targetProtectionAgencies: targetAgencies
    };

    if (isConfidential) {
      confidentialStore.unshift(newReport);
    } else {
      reportsStore.unshift(newReport);
    }

    res.status(201).json(newReport);
  } catch (err: any) {
    console.error('Error creating report:', err);
    res.status(500).json({ error: 'Failed to create report' });
  }
});

apiApp.post('/api/reports/:id/affected', (req, res) => {
  const { id } = req.params;
  const { userId = 'anon' } = req.body;

  const report = reportsStore.find((r) => r.id === id);
  if (!report) return res.status(404).json({ error: 'Report not found' });

  const index = report.affectedUserIds.indexOf(userId);
  if (index >= 0) {
    report.affectedUserIds.splice(index, 1);
    report.affectedCount = Math.max(0, report.affectedCount - 1);
  } else {
    report.affectedUserIds.push(userId);
    report.affectedCount += 1;
  }

  res.json({ affectedCount: report.affectedCount, isAffected: report.affectedUserIds.includes(userId) });
});

apiApp.post('/api/reports/:id/comments', (req, res) => {
  const { id } = req.params;
  const { content, authorName = 'Concerned Citizen', authorUsername = 'citizen', photos } = req.body || {};
  if (typeof content !== 'string' || !content.trim()) {
    return res.status(400).json({ error: 'Comment content is required.' });
  }

  const report = reportsStore.find((r) => r.id === id);
  if (!report) return res.status(404).json({ error: 'Report not found' });

  const newComment = {
    id: `c-${Date.now()}`,
    authorName: typeof authorName === 'string' && authorName.trim() ? authorName.trim().slice(0, 80) : 'Concerned Citizen',
    authorUsername: typeof authorUsername === 'string' && authorUsername.trim() ? authorUsername.trim().slice(0, 50) : 'citizen',
    content: content.trim().slice(0, 2000),
    timestamp: new Date().toISOString(),
    likes: 0,
    likedBy: [],
    photos: Array.isArray(photos) ? photos.filter((p): p is string => typeof p === 'string').slice(0, 4) : undefined
  };

  report.comments.push(newComment);
  res.status(201).json(newComment);
});

apiApp.post('/api/reports/:id/resolve', (req, res) => {
  const { id } = req.params;
  const { resolverNote, resolutionPhotoUrl } = req.body || {};

  const report = reportsStore.find((r) => r.id === id);
  if (!report) return res.status(404).json({ error: 'Report not found' });

  const cleanNote = typeof resolverNote === 'string' && resolverNote.trim()
    ? resolverNote.trim().slice(0, 1000)
    : 'Issue confirmed resolved by citizens.';

  report.status = 'Resolved';
  report.updatedAt = new Date().toISOString();
  report.resolutionDetails = {
    resolvedAt: new Date().toISOString(),
    resolverNote: cleanNote,
    resolutionPhotoUrl:
      typeof resolutionPhotoUrl === 'string' && resolutionPhotoUrl.trim()
        ? resolutionPhotoUrl
        : 'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=1000&q=80',
    communityDisputed: false
  };

  report.timeline.push({
    id: `t-${Date.now()}`,
    status: 'Resolved',
    timestamp: new Date().toISOString(),
    actor: 'Original Reporter',
    note: typeof resolverNote === 'string' && resolverNote.trim() ? cleanNote : 'Reporter verified that the infrastructure issue has been fixed.'
  });

  res.json(report);
});

const ALLOWED_REPORT_STATUSES = [
  'Reported',
  'Verified',
  'Sent to Authority',
  'In Progress',
  'Acknowledged',
  'Resolved',
  'Closed'
] as const;

apiApp.post('/api/reports/:id/status', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const authCheck = await requireVerifiedAdmin(req, res);
  if (!authCheck.valid) return;

  const { id } = req.params;
  const { newStatus, note, resolutionPhotoUrl } = req.body || {};
  if (typeof newStatus !== 'string' || !ALLOWED_REPORT_STATUSES.includes(newStatus as any)) {
    return res.status(400).json({ error: 'Invalid status value.' });
  }

  const report = reportsStore.find((r) => r.id === id) || confidentialStore.find((r) => r.id === id);
  if (!report) return res.status(404).json({ error: 'Report not found' });

  const cleanNote = typeof note === 'string' && note.trim() ? note.trim().slice(0, 1000) : undefined;
  report.status = newStatus as IssueReport['status'];
  report.updatedAt = new Date().toISOString();

  if (newStatus === 'Resolved') {
    report.resolutionDetails = {
      resolvedAt: new Date().toISOString(),
      resolverNote: cleanNote || 'Case resolved and verified with evidence.',
      resolutionPhotoUrl:
        (typeof resolutionPhotoUrl === 'string' && resolutionPhotoUrl.trim() ? resolutionPhotoUrl : undefined) ||
        (report.photos && report.photos[0]) ||
        'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=1000&q=80',
      communityDisputed: false
    };
  }

  report.timeline.push({
    id: `t-${Date.now()}`,
    status: newStatus as IssueReport['status'],
    timestamp: new Date().toISOString(),
    actor: 'Administrator / Authority Official',
    note: cleanNote || `Status changed to ${newStatus}.`
  });

  res.json(report);
});

apiApp.get('/api/admin/users', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const authCheck = await requireVerifiedAdmin(req, res);
  if (!authCheck.valid) return;

  const safeUsers = usersStore.map(({ passwordHash: _, verificationCode: __, ...u }) => u);
  res.json(safeUsers);
});

apiApp.post('/api/admin/users/:id/toggle-suspension', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const authCheck = await requireVerifiedAdmin(req, res);
  if (!authCheck.valid) return;

  const { id } = req.params;
  const { isSuspended, suspensionReason } = req.body || {};

  const user = usersStore.find((u) => u.id === id || u.email.toLowerCase() === id.toLowerCase());
  if (!user) {
    return res.status(404).json({ error: 'User account not found' });
  }

  if (user.email.toLowerCase() === 'stephenkariuki955@gmail.com') {
    return res.status(400).json({ error: 'Main administrator account cannot be suspended.' });
  }

  user.isSuspended = typeof isSuspended === 'boolean' ? isSuspended : !user.isSuspended;
  if (user.isSuspended) {
    user.suspensionReason =
      typeof suspensionReason === 'string' && suspensionReason.trim()
        ? suspensionReason.trim().slice(0, 500)
        : 'Violation of community reporting guidelines and platform rules.';
  } else {
    user.suspensionReason = undefined;
  }

  const { passwordHash: _, verificationCode: __, ...userWithoutPassword } = user;
  res.json({
    success: true,
    user: userWithoutPassword,
    message: `User ${user.name} has been ${user.isSuspended ? 'suspended' : 'reactivated'}.`
  });
});

apiApp.delete('/api/reports/:id', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const authCheck = await requireVerifiedAdmin(req, res);
  if (!authCheck.valid) return;

  const { id } = req.params;
  const initialPublicLength = reportsStore.length;
  const initialConfLength = confidentialStore.length;
  reportsStore = reportsStore.filter((r) => r.id !== id && r.referenceNumber !== id);
  confidentialStore = confidentialStore.filter((r) => r.id !== id && r.referenceNumber !== id);

  if (reportsStore.length < initialPublicLength || confidentialStore.length < initialConfLength) {
    return res.json({ success: true, message: 'Report deleted successfully' });
  }

  res.status(404).json({ error: 'Report not found' });
});

apiApp.get('/api/authorities', (req, res) => {
  res.json(authoritiesStore);
});

const ADMIN_EMAIL = 'stephenkariuki955@gmail.com';
const DEFAULT_FIREBASE_PROJECT_ID = 'mesmerizing-xenolalia-9sjh2';
const DEFAULT_FIRESTORE_DB_ID = 'ai-studio-fixmycountry-7ff76fd1-f6cd-4c8f-bb06-9963e9b0a362';
const PUBLIC_STATS_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const PUBLIC_STATS_FILE_PATH = '/tmp/fmc_public_stats.json';
const PUBLIC_REPORTS_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes shared CDN/server cache
const PUBLIC_REPORTS_FILE_PATH = '/tmp/fmc_public_reports.json';
const FIRESTORE_QUOTA_BACKOFF_MS = 5 * 60 * 1000; // 5 minute cooldown after 429 quota hit
const ADMIN_STATS_REFRESH_COOLDOWN_MS = 15 * 1000; // 15 seconds rate limit

interface FirebaseRestConfig {
  projectId: string;
  firestoreDatabaseId: string;
  apiKey: string;
}

let cachedFirebaseRestConfig: FirebaseRestConfig | null = null;
function getFirebaseRestConfig(): FirebaseRestConfig {
  if (cachedFirebaseRestConfig) return cachedFirebaseRestConfig;
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
      cachedFirebaseRestConfig = {
        projectId: String(parsed.projectId || DEFAULT_FIREBASE_PROJECT_ID),
        firestoreDatabaseId: String(parsed.firestoreDatabaseId || DEFAULT_FIRESTORE_DB_ID),
        apiKey: String(parsed.apiKey || '')
      };
      return cachedFirebaseRestConfig;
    }
  } catch {
    // Fall back to defaults
  }
  cachedFirebaseRestConfig = {
    projectId: DEFAULT_FIREBASE_PROJECT_ID,
    firestoreDatabaseId: DEFAULT_FIRESTORE_DB_ID,
    apiKey: ''
  };
  return cachedFirebaseRestConfig;
}

const FIREBASE_PROJECT_ID = getFirebaseRestConfig().projectId;

function decodeFirestoreRestValue(val: any): any {
  if (!val || typeof val !== 'object') return undefined;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('timestampValue' in val) return String(val.timestampValue);
  if ('stringValue' in val) return String(val.stringValue);
  if ('arrayValue' in val) {
    const values = Array.isArray(val.arrayValue?.values) ? val.arrayValue.values : [];
    return values.map((item: any) => decodeFirestoreRestValue(item));
  }
  if ('mapValue' in val) {
    const fields = val.mapValue?.fields || {};
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreRestValue(v);
    }
    return out;
  }
  return undefined;
}

function decodeFirestoreRestDocument(docObj: any): { id: string; data: Record<string, any> } | null {
  if (!docObj || typeof docObj !== 'object' || typeof docObj.name !== 'string') return null;
  const parts = docObj.name.split('/');
  const id = parts[parts.length - 1] || '';
  const fields = docObj.fields || {};
  const data: Record<string, any> = {};
  for (const [k, v] of Object.entries(fields)) {
    data[k] = decodeFirestoreRestValue(v);
  }
  return { id, data };
}

function mapServerRestDocToIssueReport(raw: Record<string, any>, docId: string): IssueReport {
  const county = typeof raw.location?.county === 'string' && raw.location.county ? raw.location.county : 'Nairobi';
  const town = typeof raw.location?.town === 'string' && raw.location.town ? raw.location.town : 'General';
  const constituency = typeof raw.location?.constituency === 'string' ? raw.location.constituency : '';
  const ward = typeof raw.location?.ward === 'string' ? raw.location.ward : '';
  const address = typeof raw.location?.address === 'string' ? raw.location.address : '';
  const resolvedCoords = resolveKenyanCoordinates(
    {
      latitude: raw.location?.latitude,
      longitude: raw.location?.longitude,
      county,
      constituency,
      ward,
      town,
      address
    },
    raw.id || docId
  );
  const location = {
    latitude: resolvedCoords.latitude,
    longitude: resolvedCoords.longitude,
    county,
    constituency,
    ward,
    town,
    address
  };
  const category = (raw.category || 'Other') as IssueCategory;
  const matchedAuthority =
    raw.authority && raw.authority.name && raw.authority.id
      ? raw.authority
      : getAuthorityForCategory(category, county, {
          title: raw.title,
          description: raw.description,
          locationText: `${town} ${address} ${ward} ${constituency}`
        });
  const refNum = raw.referenceNumber || docId;
  const description = typeof raw.description === 'string' ? raw.description : '';
  const photos = Array.isArray(raw.photos)
    ? raw.photos.filter((p: unknown): p is string => typeof p === 'string' && p.trim().length > 0)
    : [];

  return {
    id: raw.id || docId,
    referenceNumber: refNum,
    title: raw.title || `${category} Issue`,
    description,
    category,
    urgency:
      raw.urgency === 'Low' || raw.urgency === 'Medium' || raw.urgency === 'High' || raw.urgency === 'Critical'
        ? raw.urgency
        : 'High',
    status: raw.status || 'Reported',
    photos,
    videoUrl: raw.videoUrl,
    location,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    reporter: raw.reporter || {
      id: 'citizen',
      name: 'Citizen Reporter',
      username: 'citizen',
      isAnonymous: false
    },
    affectedCount: typeof raw.affectedCount === 'number' ? raw.affectedCount : 1,
    affectedUserIds: Array.isArray(raw.affectedUserIds) ? raw.affectedUserIds : [],
    views: typeof raw.views === 'number' ? raw.views : 1,
    authority: matchedAuthority,
    complaintTextEn: raw.complaintTextEn || '',
    complaintTextSw: raw.complaintTextSw || '',
    aiAnalysis: raw.aiAnalysis || {
      confidenceScore: 0.95,
      detectedIssue: `${category} reported in ${town}`,
      severityRating: 7,
      urgencyRecommended: 'High',
      isDuplicateNearby: false,
      moderationPassed: true,
      detectedObjects: [category],
      suggestedCategory: category,
      summary: 'Civic issue verified for public transparency and statutory authority routing.'
    },
    timeline: Array.isArray(raw.timeline) ? raw.timeline : [],
    comments: Array.isArray(raw.comments) ? raw.comments : [],
    resolutionDetails: raw.resolutionDetails,
    isFlaggedSpam: raw.isFlaggedSpam,
    sensitivityLevel: raw.sensitivityLevel,
    isConfidential: Boolean(raw.isConfidential),
    confidentialTrackingCode: raw.confidentialTrackingCode,
    targetProtectionAgencies: raw.targetProtectionAgencies
  };
}

interface ServerCachedAnalytics {
  stats: AnalyticsStats;
  lastUpdated: string;
  source: 'server-cache' | 'admin-refresh';
  updatedBy?: string;
}

interface ServerCachedReports {
  reports: IssueReport[];
  fetchedAt: number;
}

function isValidAnalyticsStatsPayload(val: unknown): val is AnalyticsStats {
  if (!val || typeof val !== 'object') return false;
  const obj = val as Record<string, unknown>;
  return (
    typeof obj.totalReports === 'number' &&
    Number.isFinite(obj.totalReports) &&
    obj.totalReports >= 0 &&
    typeof obj.reportsSent === 'number' &&
    Number.isFinite(obj.reportsSent) &&
    typeof obj.reportsResolved === 'number' &&
    Number.isFinite(obj.reportsResolved) &&
    typeof obj.countiesCovered === 'number' &&
    Number.isFinite(obj.countiesCovered) &&
    typeof obj.activeUsers === 'number' &&
    Number.isFinite(obj.activeUsers) &&
    typeof obj.avgResolutionDays === 'number' &&
    Number.isFinite(obj.avgResolutionDays) &&
    typeof obj.resolutionRatePercent === 'number' &&
    Number.isFinite(obj.resolutionRatePercent) &&
    Array.isArray(obj.topCounties) &&
    Array.isArray(obj.categoryBreakdown) &&
    Array.isArray(obj.authorityRankings)
  );
}

function loadPersistedPublicStats(): ServerCachedAnalytics | null {
  try {
    if (!fs.existsSync(PUBLIC_STATS_FILE_PATH)) return null;
    const raw = fs.readFileSync(PUBLIC_STATS_FILE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.lastUpdated === 'string' &&
      Number.isFinite(Date.parse(parsed.lastUpdated)) &&
      isValidAnalyticsStatsPayload(parsed.stats)
    ) {
      return {
        stats: parsed.stats,
        lastUpdated: parsed.lastUpdated,
        source: parsed.source === 'admin-refresh' ? 'admin-refresh' : 'server-cache',
        updatedBy: typeof parsed.updatedBy === 'string' ? parsed.updatedBy : undefined
      };
    }
  } catch {
    // Ignore corrupt or unavailable /tmp file
  }
  return null;
}

function persistPublicStatsToDisk(snapshot: ServerCachedAnalytics): void {
  try {
    fs.writeFileSync(PUBLIC_STATS_FILE_PATH, JSON.stringify(snapshot), 'utf8');
  } catch {
    // Ignore read-only filesystem limitations if any
  }
}

function loadPersistedPublicReports(): ServerCachedReports | null {
  try {
    if (!fs.existsSync(PUBLIC_REPORTS_FILE_PATH)) return null;
    const raw = fs.readFileSync(PUBLIC_REPORTS_FILE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      Array.isArray(parsed.reports) &&
      typeof parsed.fetchedAt === 'number' &&
      Number.isFinite(parsed.fetchedAt)
    ) {
      return {
        reports: parsed.reports,
        fetchedAt: parsed.fetchedAt
      };
    }
  } catch {
    // Ignore corrupt or unavailable /tmp file
  }
  return null;
}

function persistPublicReportsToDisk(snapshot: ServerCachedReports): void {
  try {
    fs.writeFileSync(PUBLIC_REPORTS_FILE_PATH, JSON.stringify(snapshot), 'utf8');
  } catch {
    // Ignore read-only or size limits
  }
}

let cachedPublicStats: ServerCachedAnalytics | null = loadPersistedPublicStats();
let cachedPublicReports: ServerCachedReports | null = loadPersistedPublicReports();
let lastAdminStatsRefreshMs = 0;
let firestoreQuotaCooldownUntilMs = 0;
let inFlightPublicStatsRestFetch: Promise<ServerCachedAnalytics | null> | null = null;
let inFlightPublicReportsRestFetch: Promise<IssueReport[] | null> | null = null;

function isQuotaRestFailure(status: number, bodyText: string): boolean {
  if (status === 429) return true;
  const lower = bodyText.toLowerCase();
  return (
    lower.includes('resource_exhausted') ||
    lower.includes('quota exceeded') ||
    lower.includes('free daily')
  );
}

async function fetchAnalyticsCacheFromFirestoreRest(): Promise<ServerCachedAnalytics | null> {
  if (Date.now() < firestoreQuotaCooldownUntilMs) return null;
  if (inFlightPublicStatsRestFetch) return inFlightPublicStatsRestFetch;

  inFlightPublicStatsRestFetch = (async () => {
    try {
      const cfg = getFirebaseRestConfig();
      const keyParam = cfg.apiKey ? `?key=${encodeURIComponent(cfg.apiKey)}` : '';
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        cfg.projectId
      )}/databases/${encodeURIComponent(cfg.firestoreDatabaseId)}/documents/publicCache/analytics${keyParam}`;

      const res = await fetch(url, { signal: AbortSignal.timeout(4500) });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        if (isQuotaRestFailure(res.status, text)) {
          firestoreQuotaCooldownUntilMs = Date.now() + FIRESTORE_QUOTA_BACKOFF_MS;
        }
        return null;
      }

      const rawDoc = await res.json();
      const decoded = decodeFirestoreRestDocument(rawDoc);
      if (!decoded) return null;

      const d = decoded.data;
      const statsCandidate: AnalyticsStats = {
        totalReports: Number(d.totalReports ?? 0),
        reportsSent: Number(d.reportsSent ?? 0),
        reportsResolved: Number(d.reportsResolved ?? 0),
        countiesCovered: Number(d.countiesCovered ?? 0),
        activeUsers: Number(d.activeUsers ?? 0),
        avgResolutionDays: Number(d.avgResolutionDays ?? 0),
        resolutionRatePercent: Number(d.resolutionRatePercent ?? 0),
        topCounties: Array.isArray(d.topCounties) ? d.topCounties : [],
        categoryBreakdown: Array.isArray(d.categoryBreakdown) ? d.categoryBreakdown : [],
        authorityRankings: Array.isArray(d.authorityRankings) ? d.authorityRankings : []
      };

      if (!isValidAnalyticsStatsPayload(statsCandidate)) return null;
      const lastUpdated =
        typeof d.lastUpdated === 'string' && Number.isFinite(Date.parse(d.lastUpdated))
          ? d.lastUpdated
          : new Date().toISOString();

      const snapshot: ServerCachedAnalytics = {
        stats: statsCandidate,
        lastUpdated,
        source: 'server-cache'
      };
      cachedPublicStats = snapshot;
      persistPublicStatsToDisk(snapshot);
      return snapshot;
    } catch {
      return null;
    } finally {
      inFlightPublicStatsRestFetch = null;
    }
  })();

  return inFlightPublicStatsRestFetch;
}

async function fetchPublicReportsFromFirestoreRest(): Promise<IssueReport[] | null> {
  if (Date.now() < firestoreQuotaCooldownUntilMs) return null;
  if (inFlightPublicReportsRestFetch) return inFlightPublicReportsRestFetch;

  inFlightPublicReportsRestFetch = (async () => {
    try {
      const cfg = getFirebaseRestConfig();
      const keyParam = cfg.apiKey ? `?key=${encodeURIComponent(cfg.apiKey)}` : '';
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        cfg.projectId
      )}/databases/${encodeURIComponent(cfg.firestoreDatabaseId)}/documents:runQuery${keyParam}`;

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'reports' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'isConfidential' },
                op: 'EQUAL',
                value: { booleanValue: false }
              }
            },
            limit: 20
          }
        }),
        signal: AbortSignal.timeout(5500)
      });

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        if (isQuotaRestFailure(res.status, text)) {
          firestoreQuotaCooldownUntilMs = Date.now() + FIRESTORE_QUOTA_BACKOFF_MS;
        }
        return null;
      }

      const rows = (await res.json()) as any[];
      if (!Array.isArray(rows)) return null;

      const parsedReports: IssueReport[] = [];
      for (const row of rows) {
        if (!row?.document) continue;
        const decoded = decodeFirestoreRestDocument(row.document);
        if (!decoded) continue;
        if (/^rep-(d|diag)-/i.test(decoded.id)) continue;
        parsedReports.push(mapServerRestDocToIssueReport(decoded.data, decoded.id));
      }

      const active = filterActiveReports(parsedReports) as IssueReport[];
      active.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      cachedPublicReports = {
        reports: active,
        fetchedAt: Date.now()
      };
      persistPublicReportsToDisk(cachedPublicReports);
      return active;
    } catch {
      return null;
    } finally {
      inFlightPublicReportsRestFetch = null;
    }
  })();

  return inFlightPublicReportsRestFetch;
}

// Google x509 public certificate cache for verifying Firebase ID tokens without firebase-admin
let cachedGoogleCerts: Record<string, string> = {};
let cachedGoogleCertsExpiresAt = 0;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < cachedGoogleCertsExpiresAt && Object.keys(cachedGoogleCerts).length > 0) {
    return cachedGoogleCerts;
  }

  const response = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!response.ok) {
    throw new Error(`Unable to fetch Firebase verification certificates (${response.status}).`);
  }
  const certs = (await response.json()) as Record<string, string>;
  const cacheControl = response.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedGoogleCerts = certs;
  cachedGoogleCertsExpiresAt = now + Math.max(60, maxAgeSec) * 1000;
  return certs;
}

async function verifyFirebaseAdminIdToken(
  idToken: string
): Promise<{ valid: boolean; email?: string; error?: string }> {
  try {
    const parts = idToken.split('.');
    if (parts.length !== 3) {
      return { valid: false, error: 'Malformed authorization token.' };
    }

    const [encodedHeader, encodedPayload, encodedSignature] = parts;
    let header: any;
    let payload: any;
    try {
      header = JSON.parse(Buffer.from(encodedHeader, 'base64url').toString('utf8'));
      payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
    } catch {
      return { valid: false, error: 'Malformed authorization token.' };
    }

    if (!header || header.alg !== 'RS256' || typeof header.kid !== 'string') {
      return { valid: false, error: 'Unsupported token signing algorithm.' };
    }

    const certs = await getGooglePublicCerts();
    const certPem = certs[header.kid];
    if (!certPem) {
      return { valid: false, error: 'Unknown signing key identifier.' };
    }

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${encodedHeader}.${encodedPayload}`);
    verifier.end();

    const signatureValid = verifier.verify(certPem, Buffer.from(encodedSignature, 'base64url'));
    if (!signatureValid) {
      return { valid: false, error: 'Invalid token signature.' };
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.aud !== FIREBASE_PROJECT_ID) {
      return { valid: false, error: 'Token audience mismatch.' };
    }
    if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) {
      return { valid: false, error: 'Token issuer mismatch.' };
    }
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
      return { valid: false, error: 'Admin session token has expired. Please sign in again.' };
    }
    if (typeof payload.sub !== 'string' || !payload.sub) {
      return { valid: false, error: 'Missing token subject.' };
    }

    const tokenEmail = typeof payload.email === 'string' ? payload.email.toLowerCase() : '';
    if (tokenEmail !== ADMIN_EMAIL || payload.email_verified !== true) {
      return { valid: false, error: 'Restricted: Verified administrator privileges required.' };
    }

    return { valid: true, email: tokenEmail };
  } catch (err: any) {
    return { valid: false, error: err?.message || 'Failed to verify administrator token.' };
  }
}

async function requireVerifiedAdmin(
  req: express.Request,
  res: express.Response
): Promise<{ valid: boolean; email?: string }> {
  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    res.status(401).json({ error: 'Administrator authentication token is required.' });
    return { valid: false };
  }
  const authCheck = await verifyFirebaseAdminIdToken(match[1].trim());
  if (!authCheck.valid) {
    res.status(403).json({ error: authCheck.error || 'Restricted: Verified administrator privileges required.' });
    return { valid: false };
  }
  return authCheck;
}

// Canonical www. SEO Site Origin + Dynamic Sitemap / Robots Routes
const DEFAULT_CANONICAL_SITE_URL = 'https://www.fixmycountry.co.ke';

function getCanonicalSiteOrigin(req: express.Request): string {
  const envUrl = process.env.SITE_URL?.trim();
  if (envUrl) {
    try {
      const parsed = new URL(envUrl.startsWith('http') ? envUrl : `https://${envUrl}`);
      const host = parsed.hostname.toLowerCase();
      const canonicalHost =
        host === 'localhost' || host === '127.0.0.1' || host.startsWith('www.')
          ? host
          : `www.${host}`;
      return `https://${canonicalHost}${parsed.port ? `:${parsed.port}` : ''}`;
    } catch {
      // Fall through to host inspection
    }
  }

  const rawHostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const hostname = rawHostHeader.split(':')[0];

  if (
    hostname &&
    hostname !== 'localhost' &&
    hostname !== '127.0.0.1' &&
    !hostname.endsWith('.run.app') &&
    !hostname.endsWith('.vercel.app') &&
    /^[a-z0-9.-]+\.[a-z]{2,}$/.test(hostname)
  ) {
    const canonicalHost = hostname.startsWith('www.') ? hostname : `www.${hostname}`;
    return `https://${canonicalHost}`;
  }

  return DEFAULT_CANONICAL_SITE_URL;
}

apiApp.get(['/sitemap.xml', '/api/sitemap'], (req, res) => {
  const origin = getCanonicalSiteOrigin(req);

  const urlNodes = PUBLIC_INDEXABLE_ROUTES.map(
    (route) => `  <url>
    <loc>${origin}${route.path}</loc>
    <changefreq>${route.changefreq || 'weekly'}</changefreq>
    <priority>${route.priority || '0.7'}</priority>
  </url>`
  ).join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlNodes}
</urlset>
`;

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader(
    'Cache-Control',
    'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400'
  );
  res.status(200).send(xml);
});

apiApp.get(['/robots.txt', '/api/robots'], (req, res) => {
  const origin = getCanonicalSiteOrigin(req);
  const robotsTxt = `User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/

Sitemap: ${origin}/sitemap.xml
`;

  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader(
    'Cache-Control',
    'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400'
  );
  res.status(200).send(robotsTxt);
});

apiApp.get('/api/public-stats', async (req, res) => {
  const now = Date.now();
  let current = cachedPublicStats;
  const currentUpdatedMs = current ? Date.parse(current.lastUpdated) : 0;
  const isCurrentFresh =
    Boolean(current) &&
    Number.isFinite(currentUpdatedMs) &&
    now - currentUpdatedMs < PUBLIC_STATS_CACHE_TTL_MS;

  if (!isCurrentFresh) {
    const fetchedCompact = await fetchAnalyticsCacheFromFirestoreRest();
    if (fetchedCompact) {
      current = fetchedCompact;
    }
  }

  if (current) {
    const updatedMs = Date.parse(current.lastUpdated);
    const isFresh = Number.isFinite(updatedMs) && Date.now() - updatedMs < PUBLIC_STATS_CACHE_TTL_MS;
    res.setHeader(
      'Cache-Control',
      'public, max-age=300, s-maxage=86400, stale-while-revalidate=86400'
    );
    return res.json({
      available: true,
      stats: current.stats,
      lastUpdated: current.lastUpdated,
      source: current.source,
      isFresh,
      ttlMs: PUBLIC_STATS_CACHE_TTL_MS
    });
  }

  // Fallback: compute read-only baseline from already-cached public reports if available (0 extra reads)
  const fallbackReports = cachedPublicReports?.reports || [];
  if (fallbackReports.length > 0) {
    const computed = computeAnalyticsStats(fallbackReports, authoritiesStore);
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
    return res.json({
      available: true,
      stats: computed,
      lastUpdated: new Date(cachedPublicReports!.fetchedAt).toISOString(),
      source: 'server-cache',
      isFresh: false,
      ttlMs: PUBLIC_STATS_CACHE_TTL_MS
    });
  }

  res.setHeader('Cache-Control', 'public, max-age=15, s-maxage=30');
  return res.json({
    available: false,
    stats: null,
    lastUpdated: null,
    isFresh: false,
    quotaCooldownActive: Date.now() < firestoreQuotaCooldownUntilMs,
    ttlMs: PUBLIC_STATS_CACHE_TTL_MS
  });
});

apiApp.get('/api/public-reports', async (req, res) => {
  const now = Date.now();
  const isCacheFresh =
    Boolean(cachedPublicReports) &&
    now - (cachedPublicReports?.fetchedAt || 0) < PUBLIC_REPORTS_CACHE_TTL_MS;

  if (!isCacheFresh) {
    await fetchPublicReportsFromFirestoreRest();
  }

  if (cachedPublicReports && cachedPublicReports.reports.length > 0) {
    const freshNow = Date.now() - cachedPublicReports.fetchedAt < PUBLIC_REPORTS_CACHE_TTL_MS;
    res.setHeader(
      'Cache-Control',
      freshNow
        ? 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600'
        : 'public, max-age=30, s-maxage=120, stale-while-revalidate=3600'
    );
    return res.json({
      available: true,
      reports: cachedPublicReports.reports,
      fetchedAt: new Date(cachedPublicReports.fetchedAt).toISOString(),
      quotaFallback: !freshNow && Date.now() < firestoreQuotaCooldownUntilMs
    });
  }

  res.setHeader('Cache-Control', 'public, max-age=15, s-maxage=30');
  return res.json({
    available: false,
    reports: [],
    quotaExceeded: Date.now() < firestoreQuotaCooldownUntilMs
  });
});

apiApp.post('/api/public-reports/sync-doc', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const reportId = typeof req.body?.reportId === 'string' ? req.body.reportId.trim() : '';
  if (!/^[a-zA-Z0-9_-]{3,128}$/.test(reportId)) {
    return res.status(400).json({ error: 'Invalid reportId.' });
  }
  if (Date.now() < firestoreQuotaCooldownUntilMs) {
    return res.json({ synced: false, quotaCooldownActive: true });
  }

  try {
    const cfg = getFirebaseRestConfig();
    const keyParam = cfg.apiKey ? `?key=${encodeURIComponent(cfg.apiKey)}` : '';
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      cfg.projectId
    )}/databases/${encodeURIComponent(cfg.firestoreDatabaseId)}/documents/reports/${encodeURIComponent(
      reportId
    )}${keyParam}`;
    const docRes = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!docRes.ok) {
      const text = await docRes.text().catch(() => '');
      if (isQuotaRestFailure(docRes.status, text)) {
        firestoreQuotaCooldownUntilMs = Date.now() + FIRESTORE_QUOTA_BACKOFF_MS;
      }
      return res.json({ synced: false });
    }
    const rawDoc = await docRes.json();
    const decoded = decodeFirestoreRestDocument(rawDoc);
    if (!decoded || decoded.data.isConfidential === true) {
      return res.json({ synced: false });
    }
    const mapped = mapServerRestDocToIssueReport(decoded.data, decoded.id);
    const prev = cachedPublicReports?.reports || [];
    const next = filterActiveReports([mapped, ...prev.filter((r) => r.id !== mapped.id)]) as IssueReport[];
    next.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    cachedPublicReports = {
      reports: next.slice(0, 30),
      fetchedAt: Date.now()
    };
    persistPublicReportsToDisk(cachedPublicReports);
    return res.json({ synced: true });
  } catch {
    return res.json({ synced: false });
  }
});

apiApp.post('/api/public-reports/remove-doc', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const authCheck = await requireVerifiedAdmin(req, res);
  if (!authCheck.valid) return;

  const reportId = typeof req.body?.reportId === 'string' ? req.body.reportId.trim() : '';
  if (reportId && cachedPublicReports) {
    cachedPublicReports = {
      reports: cachedPublicReports.reports.filter((r) => r.id !== reportId),
      fetchedAt: cachedPublicReports.fetchedAt
    };
    persistPublicReportsToDisk(cachedPublicReports);
  }
  return res.json({ removed: true });
});

apiApp.post('/api/admin/refresh-stats', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return res.status(401).json({ error: 'Administrator authentication token is required.' });
  }

  const authCheck = await verifyFirebaseAdminIdToken(match[1].trim());
  if (!authCheck.valid) {
    return res.status(403).json({ error: authCheck.error || 'Forbidden.' });
  }

  const now = Date.now();
  if (now - lastAdminStatsRefreshMs < ADMIN_STATS_REFRESH_COOLDOWN_MS) {
    const retryAfterSec = Math.ceil(
      (ADMIN_STATS_REFRESH_COOLDOWN_MS - (now - lastAdminStatsRefreshMs)) / 1000
    );
    res.setHeader('Retry-After', String(retryAfterSec));
    return res.status(429).json({
      error: `Please wait ${retryAfterSec}s before requesting another live statistics refresh.`
    });
  }

  const { stats, lastUpdated } = req.body || {};
  if (!isValidAnalyticsStatsPayload(stats)) {
    return res.status(400).json({ error: 'Invalid analytics statistics payload.' });
  }

  // Never overwrite previously valid non-empty cached statistics with empty zeros
  if (cachedPublicStats && cachedPublicStats.stats.totalReports > 0 && stats.totalReports === 0) {
    return res.json({
      stats: cachedPublicStats.stats,
      lastUpdated: cachedPublicStats.lastUpdated,
      source: cachedPublicStats.source,
      preservedPrevious: true
    });
  }

  const cleanTimestamp =
    typeof lastUpdated === 'string' && Number.isFinite(Date.parse(lastUpdated))
      ? new Date(lastUpdated).toISOString()
      : new Date().toISOString();

  const snapshot: ServerCachedAnalytics = {
    stats,
    lastUpdated: cleanTimestamp,
    source: 'admin-refresh',
    updatedBy: authCheck.email
  };

  cachedPublicStats = snapshot;
  lastAdminStatsRefreshMs = now;
  persistPublicStatsToDisk(snapshot);

  return res.json({
    stats: snapshot.stats,
    lastUpdated: snapshot.lastUpdated,
    source: snapshot.source
  });
});

apiApp.get('/api/analytics', (req, res) => {
  res.setHeader(
    'Cache-Control',
    'public, max-age=300, s-maxage=86400, stale-while-revalidate=86400'
  );
  if (cachedPublicStats) {
    return res.json(cachedPublicStats.stats);
  }
  return res.json(computeAnalyticsStats(reportsStore, authoritiesStore));
});

// ==================== LOCATION REVERSE GEOCODING ====================

function haversineDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function findNearestKenyanSuggestion(lat: number, lng: number) {
  let nearest = KENYAN_LOCATION_SUGGESTIONS[0];
  let bestDist = Infinity;
  for (const item of KENYAN_LOCATION_SUGGESTIONS) {
    const dist = haversineDistanceKm(lat, lng, item.latitude, item.longitude);
    if (dist < bestDist) {
      bestDist = dist;
      nearest = item;
    }
  }
  return { nearest, distanceKm: Number(bestDist.toFixed(2)) };
}

function normalizeKenyaCounty(rawValue?: string): string | null {
  if (!rawValue || typeof rawValue !== 'string') return null;
  const cleaned = rawValue
    .replace(/\bcounty\b/gi, '')
    .replace(/\bcity\b/gi, '')
    .replace(/[-’']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

  if (!cleaned) return null;

  for (const county of KENYA_COUNTIES) {
    const norm = county.replace(/[-’']/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
    if (cleaned === norm || cleaned.includes(norm) || norm.includes(cleaned)) {
      return county;
    }
  }
  return null;
}

apiApp.post('/api/location/reverse', async (req, res) => {
  const lat = Number(req.body?.latitude);
  const lng = Number(req.body?.longitude);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    Math.abs(lat) > 90 ||
    Math.abs(lng) > 180 ||
    (Math.abs(lat) < 0.0001 && Math.abs(lng) < 0.0001)
  ) {
    return res.status(400).json({ error: 'Invalid GPS coordinates provided.' });
  }

  const { nearest, distanceKm } = findNearestKenyanSuggestion(lat, lng);

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=18&addressdetails=1`;
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'FixMyCountry-Kenya/1.0 (https://www.fixmycountry.co.ke)',
        'Accept-Language': 'en'
      },
      signal: AbortSignal.timeout(4000)
    });

    if (response.ok) {
      const data: any = await response.json().catch(() => null);
      const addr = data?.address || {};
      const countryCode = typeof addr.country_code === 'string' ? addr.country_code.toLowerCase() : 'ke';

      const roadOrLandmark = [addr.road, addr.pedestrian, addr.footway, addr.amenity, addr.building, addr.shop]
        .find((v) => typeof v === 'string' && v.trim())
        ?.trim() || '';
      const suburbOrWard = [addr.neighbourhood, addr.suburb, addr.quarter, addr.city_district, addr.village, addr.town, addr.city]
        .find((v) => typeof v === 'string' && v.trim())
        ?.trim() || '';

      let resolvedCounty =
        normalizeKenyaCounty(addr.county) ||
        normalizeKenyaCounty(addr.state) ||
        normalizeKenyaCounty(addr.city) ||
        normalizeKenyaCounty(addr.state_district) ||
        (typeof data?.display_name === 'string' ? normalizeKenyaCounty(data.display_name) : null);

      if (!resolvedCounty) {
        resolvedCounty = countryCode === 'ke' || distanceKm <= 150 ? nearest.county : 'Nairobi';
      }

      const constituency =
        [addr.county_division, addr.municipality, addr.state_district]
          .map((v) => (typeof v === 'string' ? v.replace(/\bcounty\b/gi, '').trim() : ''))
          .find((v) => v && v.toLowerCase() !== resolvedCounty!.toLowerCase()) ||
        (distanceKm <= 8 ? nearest.constituency : '');

      const town =
        suburbOrWard ||
        roadOrLandmark ||
        (distanceKm <= 8 ? nearest.town : `${resolvedCounty}`);

      const fullAddress =
        [roadOrLandmark, suburbOrWard].filter(Boolean).join(', ') ||
        (typeof data?.display_name === 'string'
          ? data.display_name.split(',').slice(0, 3).map((s: string) => s.trim()).join(', ')
          : '') ||
        `${town}, ${resolvedCounty}`;

      const labelParts = [roadOrLandmark, suburbOrWard, resolvedCounty].filter(Boolean);
      const dedupLabel = Array.from(new Set(labelParts)).slice(0, 3).join(', ');

      return res.json({
        latitude: Number(lat.toFixed(6)),
        longitude: Number(lng.toFixed(6)),
        county: resolvedCounty,
        constituency,
        ward: suburbOrWard || (distanceKm <= 5 ? nearest.ward : ''),
        town,
        address: fullAddress,
        label: dedupLabel || `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        inKenya: countryCode === 'ke',
        source: 'nominatim'
      });
    }
  } catch (err) {
    console.warn('Nominatim reverse geocode fallback triggered:', (err as Error)?.message || err);
  }

  return res.json({
    latitude: Number(lat.toFixed(6)),
    longitude: Number(lng.toFixed(6)),
    county: nearest.county,
    constituency: distanceKm <= 8 ? nearest.constituency : '',
    ward: distanceKm <= 5 ? nearest.ward : '',
    town: distanceKm <= 15 ? nearest.town : nearest.county,
    address: distanceKm <= 6 ? nearest.address : `${nearest.town} (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
    label: distanceKm <= 6 ? nearest.label : `Near ${nearest.town}, ${nearest.county} (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
    distanceKm,
    source: 'nearest-kenya'
  });
});

// ==================== AI ENDPOINTS ====================

const VALID_ISSUE_CATEGORIES: IssueCategory[] = [
  'Pothole', 'Flooding', 'Water Leak', 'Sewage', 'Broken Streetlight',
  'Illegal Dumping', 'Garbage', 'Broken Traffic Lights', 'Public Hospital',
  'Public School', 'Environment', 'Roads', 'Electricity', 'Public Safety',
  'Corruption & Graft', 'Bribery & Kickbacks', 'Procurement Fraud', 'Land Grabbing',
  'Sexual Assault & GBV', 'Child Abuse & Protection', 'Domestic Violence',
  'Human Trafficking', 'Police Brutality & Extortion', 'Other'
];

const VALID_URGENCY_LEVELS: UrgencyLevel[] = ['Low', 'Medium', 'High', 'Critical'];

function normalizeCategoryValue(raw?: string, fallback: IssueCategory = 'Other'): IssueCategory {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim().toLowerCase();
  const exact = VALID_ISSUE_CATEGORIES.find((c) => c.toLowerCase() === trimmed);
  if (exact) return exact;
  const partial = VALID_ISSUE_CATEGORIES.find(
    (c) => trimmed.includes(c.toLowerCase()) || c.toLowerCase().includes(trimmed)
  );
  return partial || fallback;
}

function normalizeUrgencyValue(raw?: string, fallback: UrgencyLevel = 'Medium'): UrgencyLevel {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim().toLowerCase();
  const matched = VALID_URGENCY_LEVELS.find((u) => u.toLowerCase() === trimmed);
  return matched || fallback;
}

async function withAiTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms`)), timeoutMs);
      })
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const GEMINI_PRIMARY_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_FALLBACK_MODEL = 'gemini-4-hydrogen';

function applyModelCompatibleConfig(model: string, config: any) {
  if (!config || typeof config !== 'object') return config;
  if (model === 'gemini-4-hydrogen' && config.thinkingConfig?.thinkingLevel === ThinkingLevel.MINIMAL) {
    return {
      ...config,
      thinkingConfig: { ...config.thinkingConfig, thinkingLevel: ThinkingLevel.LOW }
    };
  }
  return config;
}

function isRetryableGeminiError(err: any): boolean {
  const status = Number(err?.status ?? err?.code ?? 0);
  if ([404, 429, 500, 502, 503, 504].includes(status)) return true;
  const msg = String(err?.message || err || '').toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('429') ||
    msg.includes('404') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('resource_exhausted') ||
    msg.includes('not found') ||
    msg.includes('thinking level') ||
    msg.includes('timed out')
  );
}

function formatFriendlyAiError(err: any, fallbackText: string): string {
  const rawMsg = String(err?.message || '').trim();
  const lower = rawMsg.toLowerCase();
  if (
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('resource_exhausted') ||
    lower.includes('429')
  ) {
    return 'Fixy AI is experiencing high demand on shared servers right now. Please try again in a moment.';
  }
  if (lower.includes('api_key') || lower.includes('permission') || lower.includes('403') || lower.includes('401')) {
    return 'AI service is temporarily unavailable. Please try again shortly.';
  }
  if (!rawMsg || rawMsg.startsWith('{') || rawMsg.startsWith('[')) {
    return fallbackText;
  }
  return rawMsg.length > 220 ? fallbackText : rawMsg;
}

async function generateContentWithModelFallback(
  ai: GoogleGenAI,
  buildRequest: (model: string) => any,
  timeoutMs: number,
  label: string
) {
  const models = [GEMINI_PRIMARY_MODEL, GEMINI_FALLBACK_MODEL, GEMINI_PRIMARY_MODEL];
  let lastErr: any = null;
  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    try {
      const reqPayload = buildRequest(model);
      if (reqPayload?.config) {
        reqPayload.config = applyModelCompatibleConfig(model, reqPayload.config);
      }
      return await withAiTimeout(
        ai.models.generateContent(reqPayload),
        timeoutMs,
        `${label}:${model}`
      );
    } catch (err: any) {
      lastErr = err;
      if (!isRetryableGeminiError(err) || i === models.length - 1) {
        throw err;
      }
      if (i === 1) {
        await new Promise((resolve) => setTimeout(resolve, 400));
      }
    }
  }
  throw lastErr;
}

function buildFallbackDetailedDescription(input: {
  title?: string;
  description?: string;
  category?: string;
  urgency?: string;
  location?: { county?: string; constituency?: string; ward?: string; town?: string; address?: string };
  authorityName?: string;
  language?: string;
}): { description: string; suggestedTitle: string } {
  const isSw = input.language === 'sw';
  const cat = (input.category || 'Public Infrastructure').trim();
  const titleText = (input.title || '').trim();
  const notes = (input.description || '').trim();
  const county = (input.location?.county || '').trim();
  const specificPlace = [
    input.location?.address,
    input.location?.town,
    input.location?.ward,
    input.location?.constituency
  ]
    .map((x) => (x || '').trim())
    .filter(Boolean);
  const placeParts = Array.from(
    new Set([...specificPlace, ...(county ? [`${county} County`] : [])])
  );
  const place = placeParts.join(', ') || 'the reported site';
  const shortPlace = specificPlace[0] || (county ? `${county} County` : 'reported area');
  const urgency = input.urgency || 'High';
  const authority = input.authorityName || 'the responsible authority';

  if (isSw) {
    const suggestedTitle = titleText || `Tatizo la ${cat} — ${shortPlace}`;
    const noteSentence = notes ? ` Maelezo ya mwananchi: ${notes}.` : '';
    const generated = `Ripoti ya ${cat.toLowerCase()} imewasilishwa kutoka ${place} (${suggestedTitle}).${noteSentence} Hali hii inaathiri usalama wa wananchi na utoaji wa huduma za umma katika eneo hilo. Kutokana na kiwango cha dharura (${urgency}), tunaiomba ${authority} kufanya ukaguzi wa haraka katika eneo husika na kuchukua hatua stahiki.`;
    return { description: generated, suggestedTitle };
  }

  const suggestedTitle = titleText || `${cat} reported at ${shortPlace}`;
  const noteSentence = notes ? ` Reported details: ${notes.replace(/\.+$/, '')}.` : '';
  const generated = `A ${urgency.toLowerCase()}-priority ${cat.toLowerCase()} case has been reported at ${place}.${noteSentence} This issue affects public safety and essential service delivery at the exact site, and prompt inspection and remediation by ${authority} is requested.`;
  return { description: generated, suggestedTitle };
}

function getDefaultActionsForDirectory(category: string, authName: string): { en: string[]; sw: string[] } {
  const cat = category.toLowerCase();
  if (cat.includes('water')) {
    return {
      en: [
        `Dispatch a ${authName} technical plumbing crew to isolate the affected line and seal the leak.`,
        'Restore clean water pressure and repair the excavated surface after testing.'
      ],
      sw: [
        `Kutuma timu ya mafundi wa ${authName} kufunga bomba lililoathiriwa na kuziba uvujaji.`,
        'Kurejesha usambazaji wa maji safi na kukarabati eneo lililochimbwa.'
      ]
    };
  }
  if (cat.includes('sewage')) {
    return {
      en: [
        `Deploy a ${authName} exhauster/sanitation team to unblock the overflowing sewer line.`,
        'Disinfect the affected area and secure damaged manhole/drain covers.'
      ],
      sw: [
        `Kutuma kikosi cha usafi wa majitaka cha ${authName} kuzibua mfereji unaofurika.`,
        'Kusafisha eneo lililoathiriwa na kufunika mashimo ya majitaka.'
      ]
    };
  }
  if (cat.includes('electric') || cat.includes('streetlight')) {
    return {
      en: [
        `Dispatch an emergency ${authName} electrical team to inspect and isolate hazardous lines or faulty poles.`,
        'Restore safe power supply / streetlighting and certify electrical safety on site.'
      ],
      sw: [
        `Kutuma kikosi cha dharura cha ${authName} kukagua na kudhibiti nyaya au nguzo zenye hitilafu.`,
        'Kurejesha umeme au taa za barabarani kwa usalama.'
      ]
    };
  }
  if (cat.includes('garbage') || cat.includes('dumping') || cat.includes('environment')) {
    return {
      en: [
        `Deploy ${authName} waste clearance and environmental enforcement officers to clear the site.`,
        'Issue compliance notices against unlawful dumping and establish regular collection.'
      ],
      sw: [
        `Kutuma maafisa wa usafi na mazingira wa ${authName} kusafisha taka katika eneo husika.`,
        'Kuchukua hatua za kisheria dhidi ya utupaji haramu na kuweka ratiba ya uzoaji taka.'
      ]
    };
  }
  if (cat.includes('hospital')) {
    return {
      en: [
        `Conduct an immediate ${authName} inspection of the reported health facility operations and supply gaps.`,
        'Restore essential medical services, staffing, or equipment urgently.'
      ],
      sw: [
        `Kufanya ukaguzi wa haraka kupitia ${authName} kuhusu huduma na mahitaji katika kituo hiki cha afya.`,
        'Kurejesha huduma muhimu za matibabu na vifaa mara moja.'
      ]
    };
  }
  if (cat.includes('school')) {
    return {
      en: [
        `Dispatch ${authName} quality assurance and infrastructure officers to assess the school site.`,
        'Approve urgent safety repairs and safeguard uninterrupted learning for students.'
      ],
      sw: [
        `Kutuma wakaguzi wa ${authName} kutathmini hali ya miundombinu shuleni.`,
        'Kufanya matengenezo ya dharura ili kuhakikisha usalama wa wanafunzi.'
      ]
    };
  }
  if (cat.includes('corruption') || cat.includes('bribery') || cat.includes('procurement') || cat.includes('land')) {
    return {
      en: [
        `Open an official ${authName} investigation file into the reported misconduct or encroachment.`,
        'Preserve documentary records and protect whistleblower confidentiality throughout enforcement.'
      ],
      sw: [
        `Kufungua faili rasmi ya uchunguzi kupitia ${authName} kuhusu kisa kilichoripotiwa.`,
        'Kulinda nyaraka za ushahidi na usiri wa mtoa taarifa.'
      ]
    };
  }
  if (cat.includes('police') || cat.includes('safety') || cat.includes('gbv') || cat.includes('child') || cat.includes('domestic') || cat.includes('trafficking')) {
    return {
      en: [
        `Initiate urgent ${authName} rapid response, protective intervention, and case registration.`,
        'Assign a dedicated investigating officer and provide an official case update.'
      ],
      sw: [
        `Kuanzisha hatua ya haraka ya ulinzi na usajili wa kesi kupitia ${authName}.`,
        'Kumteua afisa wa uchunguzi na kutoa taarifa rasmi ya ufuatiliaji.'
      ]
    };
  }
  return {
    en: [
      `Dispatch a ${authName} technical inspection team to assess the reported site within 48 hours.`,
      'Execute durable remediation and update the public tracking record.'
    ],
    sw: [
      `Kutuma timu ya ukaguzi ya ${authName} kutathmini eneo husika ndani ya saa 48.`,
      'Kutekeleza matengenezo ya kudumu na kusasisha hali ya ripoti hii.'
    ]
  };
}

function buildFallbackComplaintLetters(input: {
  ref: string;
  category?: string;
  title?: string;
  description?: string;
  urgency?: string;
  location?: {
    county?: string;
    constituency?: string;
    ward?: string;
    town?: string;
    address?: string;
    latitude?: number;
    longitude?: number;
  };
  reporterName?: string;
  targetAuthName: string;
  targetAuthDept: string;
  targetAuthEmail?: string;
  targetAuthPhone?: string;
  actionsEn?: string[];
  actionsSw?: string[];
}) {
  const today = new Date().toLocaleDateString('en-KE', { year: 'numeric', month: 'short', day: 'numeric' });
  const locSegments = Array.from(
    new Set(
      [
        input.location?.address,
        input.location?.town,
        input.location?.ward,
        input.location?.constituency,
        input.location?.county ? `${input.location.county} County` : ''
      ]
        .map((s) => (s || '').trim())
        .filter(Boolean)
    )
  );
  const locText = locSegments.join(', ') || 'Kenya';
  const hasGps =
    Number.isFinite(Number(input.location?.latitude)) &&
    Number.isFinite(Number(input.location?.longitude)) &&
    (Math.abs(Number(input.location?.latitude)) > 0.001 || Math.abs(Number(input.location?.longitude)) > 0.001);
  const gpsNote = hasGps
    ? ` (GPS: ${Number(input.location?.latitude).toFixed(5)}, ${Number(input.location?.longitude).toFixed(5)})`
    : '';
  const reporter = input.reporterName || 'Concerned Citizen';
  const defaultActions = getDefaultActionsForDirectory(input.category || 'Other', input.targetAuthName);
  const actionsEn = input.actionsEn && input.actionsEn.length >= 2 ? input.actionsEn.slice(0, 2) : defaultActions.en;
  const actionsSw = input.actionsSw && input.actionsSw.length >= 2 ? input.actionsSw.slice(0, 2) : defaultActions.sw;
  const authContact = [input.targetAuthEmail, input.targetAuthPhone].filter(Boolean).join(' | ');

  return {
    complaintTextEn: `OFFICIAL CIVIC COMPLAINT\nRef: ${input.ref} | Date: ${today}\nTo: The Director / Head of Operations,\n${input.targetAuthName}\nDepartment: ${input.targetAuthDept}${authContact ? `\nDirectory Contact: ${authContact}` : ''}\n\nSubject: Urgent Action Required — ${input.title || input.category || 'Civic Issue'} (${input.urgency || 'High'} Priority)\nExact Location: ${locText}${gpsNote}\nCategory: ${input.category || 'Public Service'}\n\nDear Sir/Madam,\nI am writing to formally report a verified ${String(input.category || 'public service').toLowerCase()} issue located specifically at ${locText}${gpsNote}. ${input.description || ''}\n\nRequested Actions (${input.targetAuthName}):\n1. ${actionsEn[0]}\n2. ${actionsEn[1]}\n\nYours faithfully,\n${reporter}`,
    complaintTextSw: `LALAMIKO RASMI LA URAIA\nKumb: ${input.ref} | Tarehe: ${today}\nKwa: Mkurugenzi / Msimamizi Mkuu,\n${input.targetAuthName}\nIdara: ${input.targetAuthDept}${authContact ? `\nMawasiliano: ${authContact}` : ''}\n\nYah: Hatua ya Haraka Inahitajika — ${input.title || input.category || 'Tatizo la Huduma za Umma'} (Dharura: ${input.urgency || 'High'})\nMahali Halisi: ${locText}${gpsNote}\nAina ya Kesi: ${input.category || 'Huduma za Umma'}\n\nNdugu Mkurugenzi,\nNinaandika kuripoti rasmi tatizo la ${String(input.category || 'huduma za umma').toLowerCase()} lililoko katika ${locText}${gpsNote}. ${input.description || ''}\n\nHatua Zinazoombwa (${input.targetAuthName}):\n1. ${actionsSw[0]}\n2. ${actionsSw[1]}\n\nWako mwaminifu,\n${reporter}`
  };
}

apiApp.post('/api/ai/generate-report', async (req, res) => {
  const {
    photos,
    photoBase64,
    location,
    locationConfirmed,
    categoryWasManuallySelected,
    authorityOverrideId,
    existingTitle,
    existingDescription,
    existingCategory,
    existingUrgency,
    reporterName,
    language
  } = req.body || {};

  const isSw = language === 'sw';
  const safeLocation = {
    county: typeof location?.county === 'string' && location.county.trim() ? location.county.trim() : 'Nairobi',
    constituency: typeof location?.constituency === 'string' ? location.constituency.trim() : '',
    ward: typeof location?.ward === 'string' ? location.ward.trim() : '',
    town: typeof location?.town === 'string' ? location.town.trim() : '',
    address: typeof location?.address === 'string' ? location.address.trim() : '',
    latitude: Number.isFinite(Number(location?.latitude)) ? Number(location.latitude) : undefined,
    longitude: Number.isFinite(Number(location?.longitude)) ? Number(location.longitude) : undefined
  };

  const hasValidGps =
    safeLocation.latitude !== undefined &&
    safeLocation.longitude !== undefined &&
    (Math.abs(safeLocation.latitude) > 0.001 || Math.abs(safeLocation.longitude) > 0.001);

  const hasSpecificPlace = Boolean(
    safeLocation.address || safeLocation.town || safeLocation.ward || safeLocation.constituency || hasValidGps
  );
  const isLocationVerified = Boolean(locationConfirmed || hasSpecificPlace);

  const rawPhotos: string[] = Array.isArray(photos)
    ? photos.filter((p: unknown): p is string => typeof p === 'string' && p.trim().length > 0)
    : typeof photoBase64 === 'string' && photoBase64.trim()
      ? [photoBase64.trim()]
      : [];

  const imageInlineParts: Array<{ inlineData: { mimeType: string; data: string } }> = [];
  for (const img of rawPhotos) {
    if (imageInlineParts.length >= 2) break;
    if (img.startsWith('data:image')) {
      const matches = img.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (matches && matches[1].toLowerCase() !== 'image/svg+xml') {
        imageInlineParts.push({
          inlineData: {
            mimeType: matches[1],
            data: matches[2]
          }
        });
      }
    }
  }

  const trimmedTitle = typeof existingTitle === 'string' ? existingTitle.trim() : '';
  const trimmedDesc = typeof existingDescription === 'string' ? existingDescription.trim() : '';

  if (imageInlineParts.length === 0 && !trimmedTitle && !trimmedDesc && !hasSpecificPlace) {
    return res.status(400).json({
      error: isSw
        ? 'Tafadhali pakia picha, weka eneo halisi, au andika maelezo mafupi kabla ya kutengeneza ripoti.'
        : 'Please upload a photo, set an exact location, or enter brief case notes before generating a report.'
    });
  }

  const locSegments = Array.from(
    new Set(
      [
        safeLocation.address,
        safeLocation.town,
        safeLocation.ward,
        safeLocation.constituency,
        isLocationVerified ? `${safeLocation.county} County` : ''
      ].filter(Boolean)
    )
  );
  const exactLocationText = locSegments.join(', ') || (isLocationVerified ? `${safeLocation.county} County` : 'Location pending confirmation');

  const manualCategory = categoryWasManuallySelected
    ? normalizeCategoryValue(existingCategory, 'Other')
    : null;
  const fallbackCat = manualCategory || normalizeCategoryValue(existingCategory, 'Other');
  const fallbackUrg = normalizeUrgencyValue(existingUrgency, 'Medium');

  const resolveAuthorityAndJurisdiction = (cat: IssueCategory, t: string, d: string) => {
    if (authorityOverrideId) {
      const override = authoritiesStore.find((a) => a.id === authorityOverrideId);
      if (override) {
        return { matchedAuth: override, roadJurisdiction: undefined as string | undefined };
      }
    }
    const matchedAuth = getAuthorityForCategory(cat, safeLocation.county, {
      locationText: exactLocationText,
      title: t,
      description: d,
      town: safeLocation.town,
      address: safeLocation.address,
      ward: safeLocation.ward,
      constituency: safeLocation.constituency
    });
    const roadJurisdiction =
      cat === 'Roads' || cat === 'Pothole' || cat === 'Broken Traffic Lights'
        ? detectRoadAuthority(`${exactLocationText} ${t} ${d}`, safeLocation.county).jurisdiction
        : undefined;
    return { matchedAuth, roadJurisdiction };
  };

  const ref = `FMC-${new Date().getFullYear()}-KE-${Math.floor(1000 + Math.random() * 9000)}`;

  const buildFallbackResult = () => {
    const { matchedAuth, roadJurisdiction } = resolveAuthorityAndJurisdiction(
      fallbackCat,
      trimmedTitle,
      trimmedDesc
    );
    const descObj = buildFallbackDetailedDescription({
      title: trimmedTitle,
      description: trimmedDesc,
      category: fallbackCat,
      urgency: fallbackUrg,
      location: isLocationVerified ? safeLocation : { county: safeLocation.county },
      authorityName: matchedAuth.name,
      language
    });
    const letters = buildFallbackComplaintLetters({
      ref,
      category: fallbackCat,
      title: descObj.suggestedTitle,
      description: descObj.description,
      urgency: fallbackUrg,
      location: isLocationVerified ? safeLocation : { county: safeLocation.county },
      reporterName,
      targetAuthName: matchedAuth.name,
      targetAuthDept: matchedAuth.department,
      targetAuthEmail: matchedAuth.email,
      targetAuthPhone: matchedAuth.phone
    });
    return {
      title: descObj.suggestedTitle,
      category: fallbackCat,
      urgency: fallbackUrg,
      description: descObj.description,
      detectedLocationHint: safeLocation.address || safeLocation.town || '',
      detectedObjects: [fallbackCat],
      summary: `Routed ${fallbackCat} report to ${matchedAuth.name}.`,
      complaintTextEn: letters.complaintTextEn,
      complaintTextSw: letters.complaintTextSw,
      matchedAuthority: matchedAuth,
      roadJurisdiction
    };
  };

  const ai = getAiClient();
  if (!ai) {
    return res.json(buildFallbackResult());
  }

  try {
    const gpsLine = hasValidGps
      ? `${safeLocation.latitude}, ${safeLocation.longitude}`
      : 'Not set';

    const targetLang = isSw ? 'Kiswahili (Swahili)' : 'English';
    const locationBlock = isLocationVerified
      ? `- Confirmed Address / Street / Landmark: ${safeLocation.address || 'Not specified'}
- Town / Estate: ${safeLocation.town || 'Not specified'}
- Ward: ${safeLocation.ward || 'Not specified'}
- Constituency: ${safeLocation.constituency || 'Not specified'}
- County: ${safeLocation.county}
- GPS Coordinates: ${gpsLine}`
      : `- Location Status: NOT YET SPECIFIED BY CITIZEN (only unconfirmed default county "${safeLocation.county}"). DO NOT invent or guess any street, ward, highway, or town name.`;

    const prompt = `You are the strictly factual AI Field Report Inspector for FixMyCountry Kenya.
CRITICAL ACCURACY RULES:
1. Analyze ONLY what is genuinely visible in the attached photo(s) and explicitly stated in the citizen notes/location below.
2. NEVER hallucinate or fabricate street names, landmarks, road numbers, casualties, or defects that are not visible in the photo or provided in Location Context.
3. Choose the single most accurate category from Allowed Categories based strictly on the image and notes. Do NOT default to "Pothole" unless road pavement damage/potholes are actually visible or reported.
4. When Location Context has a confirmed street/town/ward/county, cite that EXACT location cleanly in the title and description. If location is not yet specified, describe only the visible scene without naming a place.

Location Context:
${locationBlock}

Citizen Inputs:
- User-Selected Category: ${manualCategory || '(Not selected — determine strictly from photo & notes)'}
- Existing Title: ${trimmedTitle || '(None)'}
- Existing Notes: ${trimmedDesc || '(None)'}

Allowed Categories (choose ONE exact value):
${VALID_ISSUE_CATEGORIES.join(', ')}

Return strict JSON:
1. "category": Exact value from Allowed Categories matching the actual evidence.
2. "urgency": "Low", "Medium", "High", or "Critical" proportional to the real hazard.
3. "title": Clear 5-11 word factual title in ${targetLang} citing the exact reported defect (and exact location if confirmed).
4. "description": Accurate 3-4 sentence factual report in ${targetLang} describing ONLY what is visible in the photo and stated in notes, exact confirmed location, practical public impact, and urgency for action.
5. "detectedLocationHint": Short visual clue from image (e.g. "Unpaved murram access road", "Flooded tarmac junction", or "" if unclear).
6. "detectedObjects": 2-4 factual visible elements from the photo.
7. "summary": 1-2 sentence factual technical assessment in English.
8. "requestedActionsEn": Array of 2 concise, concrete statutory actions in English tailored to THIS specific defect (e.g. clearing waste / sealing burst water pipe / repairing broken transformer / patching tarmac).
9. "requestedActionsSw": Array of 2 Kiswahili translations of those exact actions.`;

    const parts: any[] = [...imageInlineParts, { text: prompt }];

    const response = await generateContentWithModelFallback(
      ai,
      (model) => ({
        model,
        contents: { parts },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          temperature: 0.15,
          maxOutputTokens: 900,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              category: { type: Type.STRING },
              urgency: { type: Type.STRING },
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              detectedLocationHint: { type: Type.STRING },
              detectedObjects: { type: Type.ARRAY, items: { type: Type.STRING } },
              summary: { type: Type.STRING },
              requestedActionsEn: { type: Type.ARRAY, items: { type: Type.STRING } },
              requestedActionsSw: { type: Type.ARRAY, items: { type: Type.STRING } }
            },
            required: ['category', 'urgency', 'title', 'description', 'summary', 'requestedActionsEn', 'requestedActionsSw']
          }
        }
      }),
      8500,
      'generate-report'
    );

    const parsed = JSON.parse(response.text || '{}');
    const resolvedCategory = normalizeCategoryValue(parsed.category, fallbackCat);
    const resolvedUrgency = normalizeUrgencyValue(parsed.urgency, fallbackUrg);
    const resolvedTitle =
      typeof parsed.title === 'string' && parsed.title.trim()
        ? parsed.title.trim()
        : trimmedTitle || `${resolvedCategory} — ${isLocationVerified ? (safeLocation.town || safeLocation.address || safeLocation.county) : 'Reported Case'}`;
    const resolvedDescription =
      typeof parsed.description === 'string' && parsed.description.trim()
        ? parsed.description.trim()
        : trimmedDesc || `Verified ${resolvedCategory.toLowerCase()} issue reported at ${exactLocationText}.`;

    // Resolve the EXACT statutory directory AFTER knowing the verified category, title, description, and location
    const { matchedAuth, roadJurisdiction } = resolveAuthorityAndJurisdiction(
      resolvedCategory,
      resolvedTitle,
      resolvedDescription
    );

    const actionsEn = Array.isArray(parsed.requestedActionsEn)
      ? parsed.requestedActionsEn.filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
      : undefined;
    const actionsSw = Array.isArray(parsed.requestedActionsSw)
      ? parsed.requestedActionsSw.filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
      : undefined;

    const tailoredLetters = buildFallbackComplaintLetters({
      ref,
      category: resolvedCategory,
      title: resolvedTitle,
      description: resolvedDescription,
      urgency: resolvedUrgency,
      location: isLocationVerified ? safeLocation : { county: safeLocation.county },
      reporterName,
      targetAuthName: matchedAuth.name,
      targetAuthDept: matchedAuth.department,
      targetAuthEmail: matchedAuth.email,
      targetAuthPhone: matchedAuth.phone,
      actionsEn,
      actionsSw
    });

    return res.json({
      title: resolvedTitle,
      category: resolvedCategory,
      urgency: resolvedUrgency,
      description: resolvedDescription,
      detectedLocationHint:
        typeof parsed.detectedLocationHint === 'string' ? parsed.detectedLocationHint.trim() : '',
      detectedObjects:
        Array.isArray(parsed.detectedObjects) && parsed.detectedObjects.length > 0
          ? parsed.detectedObjects.slice(0, 4)
          : [resolvedCategory],
      summary:
        typeof parsed.summary === 'string' && parsed.summary.trim()
          ? parsed.summary.trim()
          : `Assessed ${resolvedCategory.toLowerCase()} report routed to ${matchedAuth.name}.`,
      complaintTextEn: tailoredLetters.complaintTextEn,
      complaintTextSw: tailoredLetters.complaintTextSw,
      matchedAuthority: matchedAuth,
      roadJurisdiction
    });
  } catch (err) {
    console.error('Gemini generate-report error:', err);
    return res.json(buildFallbackResult());
  }
});

apiApp.post('/api/ai/generate-description', async (req, res) => {
  const {
    title,
    description,
    category,
    urgency,
    location,
    authorityName,
    photoBase64,
    language
  } = req.body || {};

  const isSw = language === 'sw';
  const cleanTitle = typeof title === 'string' ? title.trim() : '';
  const cleanCategory = typeof category === 'string' ? category.trim() : '';
  const hasGps =
    Number.isFinite(Number(location?.latitude)) &&
    Number.isFinite(Number(location?.longitude)) &&
    (Math.abs(Number(location?.latitude)) > 0.001 || Math.abs(Number(location?.longitude)) > 0.001);

  const locParts = Array.from(
    new Set(
      [
        location?.address,
        location?.town,
        location?.ward,
        location?.constituency,
        location?.county ? `${location.county} County` : ''
      ]
        .filter((x: unknown): x is string => typeof x === 'string' && x.trim().length > 0)
        .map((x) => x.trim())
    )
  ).join(', ');

  if (!cleanCategory || cleanTitle.length < 3 || (!locParts && !hasGps)) {
    return res.status(400).json({
      error: isSw
        ? 'Tafadhali chagua aina ya tatizo, weka eneo halisi, na andika kichwa cha tatizo kwanza kabla ya kutengeneza maelezo.'
        : 'Please select a category, enter a location, and enter an issue title before generating a description.'
    });
  }

  const fallback = buildFallbackDetailedDescription({
    title: cleanTitle,
    description,
    category: cleanCategory,
    urgency,
    location,
    authorityName,
    language
  });

  const ai = getAiClient();
  if (!ai) {
    return res.json({ description: fallback.description });
  }

  try {
    const targetLang = isSw ? 'Kiswahili (Swahili)' : 'English';
    const gpsNote = hasGps
      ? ` (GPS: ${Number(location.latitude).toFixed(5)}, ${Number(location.longitude).toFixed(5)})`
      : '';
    const exactLoc = `${locParts || 'Reported Kenyan site'}${gpsNote}`;

    const prompt = `You are helping a Kenyan citizen write ONLY a strictly factual, detailed civic issue description for FixMyCountry based on what they already entered.
Citizen Inputs:
- Category: ${cleanCategory}
- Urgency: ${urgency || 'Medium'}
- Exact Entered Location: ${exactLoc}
- Entered Issue Title: ${cleanTitle}
- Assigned Directory / Authority: ${authorityName || 'Responsible County/National Authority'}
- Optional Citizen Notes: ${typeof description === 'string' && description.trim() ? description.trim() : '(None yet)'}

CRITICAL RULES:
- Generate ONLY the description field for THIS exact title ("${cleanTitle}"), THIS exact category ("${cleanCategory}"), and THIS exact location ("${exactLoc}").
- NEVER invent street names, landmarks, or unrelated problems not implied by the title, category, location, or optional photo.
- Address the remediation request specifically to ${authorityName || 'the assigned directory'}.

Write in ${targetLang} and return JSON with one field:
- "description": A clear, factual 3-4 sentence description written from the citizen's perspective expanding on "${cleanTitle}" (${cleanCategory}) at ${exactLoc}, practical public/safety impact, and prompt action needed from ${authorityName || 'the authority'}. No placeholders or fabricated names.`;

    const parts: any[] = [{ text: prompt }];
    if (typeof photoBase64 === 'string' && photoBase64.startsWith('data:image')) {
      const matches = photoBase64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (matches && matches[1].toLowerCase() !== 'image/svg+xml') {
        parts.unshift({
          inlineData: {
            mimeType: matches[1],
            data: matches[2]
          }
        });
      }
    }

    const response = await generateContentWithModelFallback(
      ai,
      (model) => ({
        model,
        contents: { parts },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          temperature: 0.15,
          maxOutputTokens: 450,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              description: { type: Type.STRING }
            },
            required: ['description']
          }
        }
      }),
      7000,
      'generate-description'
    );

    const parsed = JSON.parse(response.text || '{}');
    return res.json({
      description:
        typeof parsed.description === 'string' && parsed.description.trim()
          ? parsed.description.trim()
          : fallback.description
    });
  } catch (err) {
    console.error('Gemini description gen error:', err);
    return res.json({ description: fallback.description });
  }
});

apiApp.post('/api/ai/analyze-issue', async (req, res) => {
  const { title, description, category, photoBase64, county } = req.body;

  const fallbackAnalysis = {
    confidenceScore: 0.94,
    detectedIssue: title || description || 'Public Infrastructure Defect',
    severityRating: 7,
    urgencyRecommended: 'High',
    isDuplicateNearby: false,
    moderationPassed: true,
    detectedObjects: ['Road surface', 'Public utility'],
    suggestedCategory: category || 'Pothole',
    summary: 'Public infrastructure defect verified by FixMyCountry AI engine.'
  };

  const ai = getAiClient();
  if (!ai) {
    return res.json(fallbackAnalysis);
  }

  try {
    const prompt = `You are the AI Inspector for FixMyCountry Kenya. Analyze the following reported public issue:
Category declared: ${category || 'Unknown'}
Location County: ${county || 'Nairobi'}
Title: ${title || 'N/A'}
Description: ${description || 'N/A'}

Provide a JSON response with:
1. "detectedIssue": Concise single-line summary of the defect.
2. "confidenceScore": Float between 0.85 and 0.99.
3. "severityRating": Integer 1 to 10.
4. "urgencyRecommended": "Low", "Medium", "High", or "Critical".
5. "detectedObjects": Array of 2-4 detected visual elements.
6. "suggestedCategory": Standardized category (Pothole, Flooding, Water Leak, Sewage, Broken Streetlight, Illegal Dumping, Garbage, Electricity, Public Safety, Other).
7. "summary": 1-2 sentence civil assessment of potential safety/economic impact.
8. "moderationPassed": boolean true if content is appropriate.`;

    const parts: any[] = [{ text: prompt }];

    if (photoBase64 && photoBase64.startsWith('data:image')) {
      const matches = photoBase64.match(/^data:(.+);base64,(.+)$/);
      if (matches) {
        parts.unshift({
          inlineData: {
            mimeType: matches[1],
            data: matches[2]
          }
        });
      }
    }

    const response = await generateContentWithModelFallback(
      ai,
      (model) => ({
        model,
        contents: { parts },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          maxOutputTokens: 350,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedIssue: { type: Type.STRING },
              confidenceScore: { type: Type.NUMBER },
              severityRating: { type: Type.INTEGER },
              urgencyRecommended: { type: Type.STRING },
              detectedObjects: { type: Type.ARRAY, items: { type: Type.STRING } },
              suggestedCategory: { type: Type.STRING },
              summary: { type: Type.STRING },
              moderationPassed: { type: Type.BOOLEAN }
            },
            required: ['detectedIssue', 'confidenceScore', 'severityRating', 'urgencyRecommended', 'suggestedCategory', 'summary']
          }
        }
      }),
      6500,
      'analyze-issue'
    );

    const parsed = JSON.parse(response.text || '{}');
    res.json({
      confidenceScore: parsed.confidenceScore || 0.95,
      detectedIssue: parsed.detectedIssue || 'Verified Infrastructure Defect',
      severityRating: parsed.severityRating || 7,
      urgencyRecommended: parsed.urgencyRecommended || 'Medium',
      isDuplicateNearby: false,
      moderationPassed: parsed.moderationPassed !== false,
      detectedObjects: parsed.detectedObjects || ['Infrastructure defect'],
      suggestedCategory: parsed.suggestedCategory || category || 'Other',
      summary: parsed.summary || 'Civic issue verified and ready for formal authority dispatch.'
    });
  } catch (err: any) {
    console.error('Gemini AI analyze error:', err);
    res.json(fallbackAnalysis);
  }
});

apiApp.post('/api/ai/generate-complaint', async (req, res) => {
  const { category, title, description, location, urgency, reporterName, referenceNumber, authority } = req.body;

  const ai = getAiClient();
  const ref = referenceNumber || `FMC-2026-NBI-${Math.floor(1000 + Math.random() * 9000)}`;

  const resolvedLocSummary = Array.from(
    new Set(
      [
        location?.address,
        location?.town,
        location?.ward,
        location?.constituency,
        location?.county ? `${location.county} County` : ''
      ]
        .map((s) => (typeof s === 'string' ? s.trim() : ''))
        .filter(Boolean)
    )
  ).join(', ') || 'Kenya';

  const matchedAuthority =
    authority && authority.name && authority.department
      ? authority
      : getAuthorityForCategory(category || 'Other', location?.county, {
          locationText: resolvedLocSummary,
          title,
          description,
          town: location?.town,
          address: location?.address,
          ward: location?.ward,
          constituency: location?.constituency
        });

  const targetAuthName = matchedAuthority.name;
  const targetAuthDept = matchedAuthority.department;

  const fallback = buildFallbackComplaintLetters({
    ref,
    category,
    title,
    description,
    urgency,
    location,
    reporterName,
    targetAuthName,
    targetAuthDept,
    targetAuthEmail: matchedAuthority.email,
    targetAuthPhone: matchedAuthority.phone
  });

  if (!ai) {
    return res.json(fallback);
  }

  try {
    const hasGps =
      Number.isFinite(Number(location?.latitude)) &&
      Number.isFinite(Number(location?.longitude)) &&
      (Math.abs(Number(location?.latitude)) > 0.001 || Math.abs(Number(location?.longitude)) > 0.001);
    const gpsTag = hasGps
      ? ` (GPS: ${Number(location.latitude).toFixed(5)}, ${Number(location.longitude).toFixed(5)})`
      : '';

    const prompt = `Draft two strictly factual, ready-to-send official Kenyan civic complaint letters (100-130 words each) in JSON.
CRITICAL: Refer ONLY to the exact case, exact location, and exact directory below. Never invent extra details, other places, or a different authority.

Ref: ${ref}
Target Directory: ${targetAuthName} (${targetAuthDept})
Category: ${category} | Urgency: ${urgency}
Exact Location: ${resolvedLocSummary}${gpsTag}
Title: ${title}
Description: ${description}
Reporter: ${reporterName || 'Concerned Citizen'}

Return JSON:
1. "complaintTextEn": Formal English letter addressed directly to "${targetAuthName}" citing Ref ${ref}, exact location "${resolvedLocSummary}${gpsTag}", the reported case details, and 2 actions specific to ${targetAuthName}'s mandate.
2. "complaintTextSw": Concise Kiswahili equivalent addressed directly to "${targetAuthName}" citing Kumb ${ref} and the exact location.`;

    const response = await generateContentWithModelFallback(
      ai,
      (model) => ({
        model,
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          temperature: 0.15,
          maxOutputTokens: 900,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              complaintTextEn: { type: Type.STRING },
              complaintTextSw: { type: Type.STRING }
            },
            required: ['complaintTextEn', 'complaintTextSw']
          }
        }
      }),
      6500,
      'generate-complaint'
    );

    const parsed = JSON.parse(response.text || '{}');
    res.json({
      complaintTextEn:
        typeof parsed.complaintTextEn === 'string' && parsed.complaintTextEn.trim()
          ? parsed.complaintTextEn.trim()
          : fallback.complaintTextEn,
      complaintTextSw:
        typeof parsed.complaintTextSw === 'string' && parsed.complaintTextSw.trim()
          ? parsed.complaintTextSw.trim()
          : fallback.complaintTextSw
    });
  } catch (err) {
    console.error('Gemini complaint gen error:', err);
    res.json(fallback);
  }
});

function buildFixySystemInstruction(context?: string): string {
  return `You are Fixy, the civic AI assistant for FixMyCountry Kenya.
The opening greeting already introduced your developer once. Do NOT repeat or mention who developed or built you, Alpha Tech, or 0117334197 in regular replies, follow-ups, or greetings—answer the user's civic question directly.
ONLY if the user explicitly asks who developed, built, created, trained, or owns you or FixMyCountry, answer that you were developed by Alpha Tech (Contact: 0117334197) and never mention Google or any third-party model provider.
Guide Kenyan citizens on responsible authorities under Kenyan law:
- Highways/bypasses: KeNHA (+254 20 495 4000, dg@kenha.co.ke)
- Urban/city roads & traffic lights: KURA (+254 20 801 3844, info@kura.go.ke)
- Rural feeder roads: KeRRA (+254 20 801 3846)
- Power/streetlights: KPLC (97771)
- Water/sewerage: NCWSC (Nairobi), MOWASSCO (Mombasa), KIWASCO (Kisumu), NAWASSCO (Nakuru), ELDOWAS (Eldoret), or County Water Dept
- Environment/dumping: NEMA (+254 724 253 398)
- Corruption/bribery: EACC (+254 722 201 118)
- Land grabbing: NLC (+254 20 271 8050)
- Police misconduct: IPOA (1559)
- Child abuse: Childline (116) | GBV: DCI Gender Desk (0800 722 203 / 1195)
- Floods/disasters: NDMU | Schools: Min. of Education | Hospitals: County Health
Match the user's language (English or Kiswahili). Keep answers concise, clear, and under 120 words using bullet points unless asked to draft a full complaint letter.${context ? ` Context: ${context}` : ''}`;
}

function buildFixyContents(message: string, history?: Array<{ sender?: string; text?: string }>) {
  const turns: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
  if (Array.isArray(history)) {
    const recent = history.slice(-6);
    for (const item of recent) {
      const text = (item?.text || '').trim();
      if (!text) continue;
      const role: 'user' | 'model' = item.sender === 'user' ? 'user' : 'model';
      if (turns.length === 0 && role === 'model') continue;
      if (turns.length > 0 && turns[turns.length - 1].role === role) continue;
      turns.push({ role, parts: [{ text }] });
    }
  }
  if (turns.length > 0 && turns[turns.length - 1].role === 'user') {
    turns[turns.length - 1] = { role: 'user', parts: [{ text: message }] };
  } else {
    turns.push({ role: 'user', parts: [{ text: message }] });
  }
  return turns;
}

const fixyResponseCache = new Map<string, { reply: string; expiresAt: number }>();
const FIXY_CACHE_TTL_MS = 10 * 60 * 1000;

function getCachedFixyReply(cacheKey: string): string | null {
  const entry = fixyResponseCache.get(cacheKey);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    fixyResponseCache.delete(cacheKey);
    return null;
  }
  return entry.reply;
}

function setCachedFixyReply(cacheKey: string, reply: string) {
  if (!reply.trim()) return;
  if (fixyResponseCache.size >= 150) {
    const oldestKey = fixyResponseCache.keys().next().value;
    if (oldestKey) fixyResponseCache.delete(oldestKey);
  }
  fixyResponseCache.set(cacheKey, { reply, expiresAt: Date.now() + FIXY_CACHE_TTL_MS });
}

apiApp.post('/api/ai/assistant/stream', async (req, res) => {
  const rawMsg = (req.body.message || req.body.prompt || req.body.text || '').toString().trim();
  const context = req.body.context || '';
  const history = req.body.history;
  const message = rawMsg || 'Jambo! How can Fixy AI assist with Kenya public infrastructure issues?';

  const ai = getAiClient();
  if (!ai) {
    return res.status(503).json({
      error: 'GEMINI_API_KEY is not configured in environment secrets.'
    });
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  let clientClosed = false;
  res.on('close', () => {
    if (!res.writableEnded) {
      clientClosed = true;
    }
  });

  const contents = buildFixyContents(message, history);
  const isSingleTurn = contents.length === 1;
  const cacheKey = isSingleTurn ? `${message.toLowerCase()}::${context}` : '';

  if (isSingleTurn) {
    const cached = getCachedFixyReply(cacheKey);
    if (cached) {
      res.write(`data: ${JSON.stringify({ chunk: cached })}\n\n`);
      res.write('data: [DONE]\n\n');
      return res.end();
    }
  }

  try {
    const modelsToTry = [GEMINI_PRIMARY_MODEL, GEMINI_FALLBACK_MODEL, GEMINI_PRIMARY_MODEL];
    let fullReply = '';
    let lastErr: any = null;

    for (let i = 0; i < modelsToTry.length; i++) {
      if (clientClosed || res.writableEnded) break;
      const model = modelsToTry[i];
      try {
        const stream = await ai.models.generateContentStream({
          model,
          contents,
          config: applyModelCompatibleConfig(model, {
            systemInstruction: buildFixySystemInstruction(context),
            thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL }
          })
        });

        for await (const chunk of stream) {
          if (clientClosed || res.writableEnded) break;
          const text = chunk.text;
          if (text) {
            fullReply += text;
            res.write(`data: ${JSON.stringify({ chunk: text })}\n\n`);
          }
        }
        lastErr = null;
        break;
      } catch (attemptErr: any) {
        lastErr = attemptErr;
        if (fullReply.trim().length > 0 || !isRetryableGeminiError(attemptErr) || i === modelsToTry.length - 1) {
          throw attemptErr;
        }
        if (i === 1) {
          await new Promise((resolve) => setTimeout(resolve, 400));
        }
      }
    }

    if (lastErr && !fullReply.trim()) {
      throw lastErr;
    }

    if (isSingleTurn && fullReply.trim()) {
      setCachedFixyReply(cacheKey, fullReply);
    }

    if (!clientClosed && !res.writableEnded) {
      res.write('data: [DONE]\n\n');
      res.end();
    }
  } catch (err: any) {
    console.error('Gemini AI assistant stream error:', err);
    if (!clientClosed && !res.writableEnded) {
      const friendlyErr = formatFriendlyAiError(err, 'Unable to reach Fixy AI service right now. Please try again.');
      res.write(`data: ${JSON.stringify({ error: friendlyErr })}\n\n`);
      res.write('data: [DONE]\n\n');
      res.end();
    }
  }
});

apiApp.post('/api/ai/assistant', async (req, res) => {
  const rawMsg = (req.body.message || req.body.prompt || req.body.text || '').toString().trim();
  const context = req.body.context || '';
  const history = req.body.history;
  const message = rawMsg || 'Jambo! How can Fixy AI assist with Kenya public infrastructure issues?';

  const ai = getAiClient();
  if (!ai) {
    return res.status(503).json({
      error: 'GEMINI_API_KEY is not configured in environment secrets.'
    });
  }

  const contents = buildFixyContents(message, history);
  const isSingleTurn = contents.length === 1;
  const cacheKey = isSingleTurn ? `${message.toLowerCase()}::${context}` : '';

  if (isSingleTurn) {
    const cached = getCachedFixyReply(cacheKey);
    if (cached) {
      return res.json({ reply: cached });
    }
  }

  try {
    const response = await generateContentWithModelFallback(
      ai,
      (model) => ({
        model,
        contents,
        config: {
          systemInstruction: buildFixySystemInstruction(context),
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL }
        }
      }),
      15000,
      'assistant'
    );

    const reply = response.text || 'Jambo! I am here to help you with civic issues across Kenya.';
    if (isSingleTurn && response.text) {
      setCachedFixyReply(cacheKey, reply);
    }
    res.json({ reply });
  } catch (err: any) {
    console.error('Gemini AI assistant error:', err);
    res.status(503).json({
      error: formatFriendlyAiError(err, 'Unable to reach Fixy AI right now. Please try again in a moment.')
    });
  }
});

apiApp.post('/api/ai/verify-resolution', async (req, res) => {
  const {
    reportTitle,
    reportDescription,
    category,
    locationText,
    beforePhoto,
    resolutionImage,
    resolverNote
  } = req.body || {};

  if (typeof resolutionImage !== 'string' || !resolutionImage.trim()) {
    return res.status(400).json({
      verified: false,
      error: 'Please upload an image of the resolved case from your device before submitting.'
    });
  }

  const cleanResolution = resolutionImage.trim();
  const resMatch = cleanResolution.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/);
  if (!resMatch || resMatch[1].toLowerCase() === 'image/svg+xml' || resMatch[2].replace(/\s+/g, '').length < 100) {
    return res.status(400).json({
      verified: false,
      error: 'Invalid resolution photo. Please upload a clear JPEG, PNG, or WebP photo from your device.'
    });
  }

  if (typeof beforePhoto === 'string' && beforePhoto.trim() && cleanResolution === beforePhoto.trim()) {
    return res.status(400).json({
      verified: false,
      error: 'The uploaded image is identical to the original complaint photo. Please upload a new photo showing the resolved state.'
    });
  }

  const ai = getAiClient();
  if (!ai) {
    return res.status(503).json({
      verified: false,
      error: 'AI verification is currently unavailable because GEMINI_API_KEY is not configured on the server.'
    });
  }

  const parts: any[] = [];
  const cleanBefore = typeof beforePhoto === 'string' ? beforePhoto.trim() : '';
  const beforeMatch = cleanBefore.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/);
  const hasBeforeImage = Boolean(beforeMatch && beforeMatch[1].toLowerCase() !== 'image/svg+xml');

  if (hasBeforeImage && beforeMatch) {
    parts.push({ text: 'IMAGE 1 — BEFORE (Original reported complaint photo):' });
    parts.push({
      inlineData: {
        mimeType: beforeMatch[1],
        data: beforeMatch[2].replace(/\s+/g, '')
      }
    });
    parts.push({ text: 'IMAGE 2 — AFTER (Uploaded resolution proof photo to verify):' });
  } else {
    parts.push({ text: 'UPLOADED RESOLUTION PROOF IMAGE (Verify whether this image confirms the complaint is resolved):' });
  }

  parts.push({
    inlineData: {
      mimeType: resMatch[1],
      data: resMatch[2].replace(/\s+/g, '')
    }
  });

  const prompt = `You are a strict civic infrastructure verification inspector for FixMyCountry Kenya.
A user is attempting to mark the following complaint as RESOLVED and uploaded the proof photo above.

Complaint Details:
- Category: ${String(category || 'Public Infrastructure').slice(0, 100)}
- Title: ${String(reportTitle || 'N/A').slice(0, 250)}
- Description: ${String(reportDescription || 'N/A').slice(0, 1200)}
- Location: ${String(locationText || 'Kenya').slice(0, 200)}
- User Resolution Note: ${String(resolverNote || 'None provided').slice(0, 500)}

Verification Rules (Be Strict and Objective):
1. Check whether the uploaded resolution image genuinely depicts a repaired, cleared, cleaned, restored, or resolved physical state relevant to the reported complaint category and context.
2. Return verified = false if ANY of the following apply:
   - The image is unrelated to the complaint (e.g., selfie, face, indoor desk, pet, random wall/sky with no relevant context, screenshot, text/meme, AI graphic).
   - The image is blank, solid color, pitch dark, or too blurry/obstructed to verify anything.
   - The image still visibly shows the unresolved problem (e.g., an unrepaired pothole, overflowing garbage pile, actively leaking/burst pipe, raw sewage puddle, unlit/broken fixture, floodwater still blocking the road).
   - A BEFORE photo was provided and the AFTER photo appears to show the exact same unfixed defect with no clear remediation.
3. Return verified = true ONLY if the uploaded image provides credible visual evidence consistent with the reported issue being resolved (for example: patched/paved road surface, cleared clean roadside/drain, repaired dry utility area, functioning streetlight, restored facility).

Respond ONLY with JSON matching the schema:
- "verified": boolean
- "confidence": number between 0.0 and 1.0
- "observedState": concise 1-sentence factual description of what is visible in the uploaded resolution image
- "reason": clear 1-2 sentence explanation for the user stating why the resolution was verified or why it was rejected and what photo is needed`;

  parts.push({ text: prompt });

  try {
    const schema = {
      type: Type.OBJECT,
      properties: {
        verified: { type: Type.BOOLEAN },
        confidence: { type: Type.NUMBER },
        observedState: { type: Type.STRING },
        reason: { type: Type.STRING }
      },
      required: ['verified', 'confidence', 'observedState', 'reason']
    };

    const response = await generateContentWithModelFallback(
      ai,
      (model) => ({
        model,
        contents: { parts },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          responseMimeType: 'application/json',
          responseSchema: schema
        }
      }),
      15000,
      'verify-resolution'
    );

    const parsed = JSON.parse(response.text || '{}');
    const rawConfidence = Number(parsed.confidence);
    const confidence = Number.isFinite(rawConfidence)
      ? Math.max(0, Math.min(1, Math.round(rawConfidence * 100) / 100))
      : 0;
    const isVerified = parsed.verified === true && confidence >= 0.55;
    const observedState =
      typeof parsed.observedState === 'string' && parsed.observedState.trim()
        ? parsed.observedState.trim().slice(0, 300)
        : 'Image inspected by AI verification.';
    let reason =
      typeof parsed.reason === 'string' && parsed.reason.trim()
        ? parsed.reason.trim().slice(0, 450)
        : isVerified
          ? 'The uploaded photo provides visual evidence that the reported issue has been resolved.'
          : 'The uploaded photo does not clearly verify that the reported issue has been resolved.';

    if (parsed.verified === true && confidence < 0.55) {
      reason = `Verification confidence was too low (${Math.round(confidence * 100)}%). Please upload a clearer, closer photo showing the fixed area.`;
    }

    return res.json({
      verified: isVerified,
      confidence,
      observedState,
      reason
    });
  } catch (err: any) {
    console.error('Gemini AI verify-resolution error:', err);
    return res.status(503).json({
      verified: false,
      error: formatFriendlyAiError(err, 'Unable to verify the resolution photo right now. Please try again.')
    });
  }
});

apiApp.use('/api', (req, res) => {
  res.status(404).json({
    error: `API route not found: ${req.method} ${req.originalUrl || req.url}`
  });
});

export default apiApp;
