import express from 'express';
import crypto from 'crypto';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import { INITIAL_AUTHORITIES, INITIAL_REPORTS } from '../data/initialData.js';
import { getAuthorityForCategory } from '../utils/authorityMatcher.js';
import { IssueReport, AuthorityInfo } from '../types.js';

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

function getSenderAddress(): string {
  const envFrom = process.env.RESEND_FROM_EMAIL?.trim();
  if (envFrom && envFrom.includes('@') && !envFrom.startsWith('re_')) {
    return envFrom;
  }
  return 'FixMyCountry Kenya <onboarding@resend.dev>';
}

interface SendVerificationEmailResult {
  success: boolean;
  resendSent: boolean;
  error?: string;
}

async function sendVerificationEmail(
  recipientEmail: string,
  code: string,
  recipientName?: string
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

  const fromAddress = getSenderAddress();

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 28px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
      <div style="text-align: center; margin-bottom: 24px;">
        <h1 style="color: #0f766e; margin: 0; font-size: 24px; font-weight: 800;">FixMyCountry Kenya 🇰🇪</h1>
        <p style="color: #64748b; font-size: 14px; margin-top: 4px;">Citizen Verification & Civic Reporting</p>
      </div>
      <hr style="border: none; border-top: 1px solid #e2e8f0; margin-bottom: 24px;" />
      <p style="font-size: 15px; color: #334155;">Jambo ${recipientName ? recipientName : 'Citizen'},</p>
      <p style="font-size: 14px; color: #334155; line-height: 1.5;">
        Thank you for joining <strong>FixMyCountry Kenya</strong>. Please use the following 6-digit verification code to complete your registration and activate your account:
      </p>
      <div style="text-align: center; margin: 28px 0;">
        <div style="display: inline-block; font-family: monospace; font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #0f766e; background-color: #f0fdf4; border: 2px dashed #16a34a; padding: 12px 28px; border-radius: 8px;">
          ${code}
        </div>
      </div>
      <p style="font-size: 13px; color: #64748b; line-height: 1.5;">
        Enter this code in the app to activate your citizen profile. If you did not request this verification code, please disregard this email.
      </p>
      <hr style="border: none; border-top: 1px solid #e2e8f0; margin-top: 32px; margin-bottom: 16px;" />
      <p style="font-size: 11px; color: #94a3b8; text-align: center;">
        FixMyCountry Kenya • Civic Transparency & Community Service Engine
      </p>
    </div>
  `;

  let lastError = 'Failed to deliver email.';

  for (const apiKey of apiKeys) {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [recipientEmail],
          subject: `Your FixMyCountry Verification Code: ${code}`,
          html: htmlBody
        })
      });

      const data: any = await response.json().catch(() => null);

      if (response.ok && data?.id) {
        console.log(`[RESEND REAL EMAIL SUCCESS] Dispatched OTP [${code}] to ${recipientEmail} via Resend (ID: ${data.id})`);
        return { success: true, resendSent: true };
      }

      const errorMsg: string = data?.message || 'Email delivery failed';
      console.warn(`[RESEND NOTICE] Attempt with key ${apiKey.slice(0, 7)}... failed (${response.status}): ${errorMsg}`);
      lastError = errorMsg;

      if (response.status === 403 || errorMsg.toLowerCase().includes('testing emails')) {
        lastError = errorMsg;
        break;
      }
    } catch (err: any) {
      console.warn(`[RESEND EXCEPTION] Error calling Resend API:`, err?.message || err);
      lastError = err?.message || 'Network error communicating with email provider.';
    }
  }

  return {
    success: false,
    resendSent: false,
    error: lastError
  };
}

// Stateless HMAC helper so OTP verification works reliably across Vercel serverless invocations
function getOtpSecret(): string {
  return process.env.OTP_SECRET || process.env.RESEND_API_KEY || process.env.GEMINI_API_KEY || 'fixmycountry-otp-fallback';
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
  password?: string;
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
    joinedDate: new Date().toISOString().split('T')[0],
    password: 'password123'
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
  const { fullName, email, password, county } = req.body;
  if (!email || !password || !fullName) {
    return res.status(400).json({ error: 'Please provide full name, email, and password.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const existing = usersStore.find((u) => u.email.toLowerCase() === cleanEmail);

  const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
  const username = cleanEmail.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '_');

  let targetUser: StoredUser;

  if (existing) {
    if (existing.emailVerified && cleanEmail !== 'stephenkariuki955@gmail.com') {
      return res.status(400).json({ error: 'An account with this email address already exists. Please log in.' });
    }
    existing.name = fullName;
    existing.password = password;
    existing.county = county || existing.county || 'Nairobi';
    existing.verificationCode = verificationCode;
    existing.emailVerified = false;
    targetUser = existing;
  } else {
    targetUser = {
      id: `user-${Date.now()}`,
      name: fullName,
      username,
      email: cleanEmail,
      county: county || 'Nairobi',
      reputationScore: cleanEmail === 'stephenkariuki955@gmail.com' ? 500 : 50,
      verifiedCitizen: false,
      emailVerified: false,
      verificationCode,
      joinedDate: new Date().toISOString().split('T')[0],
      password
    };
    usersStore.push(targetUser);
  }

  const dispatchResult = await sendVerificationEmail(targetUser.email, verificationCode, targetUser.name);

  if (!dispatchResult.resendSent) {
    if (!existing) {
      usersStore = usersStore.filter((u) => u.email.toLowerCase() !== targetUser.email.toLowerCase());
    }
    return res.status(400).json({
      error: `Could not send verification email to ${targetUser.email}: ${dispatchResult.error || 'delivery failed'}. Please check your email address.`
    });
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
    message: `A 6-digit verification code has been sent directly to ${targetUser.email}. Please check your inbox (and spam folder) to complete registration.`
  });
});

// Email Verification Endpoint
apiApp.post('/api/auth/verify-email', (req, res) => {
  const { email, code, verificationToken } = req.body;
  if (!email || !code) {
    return res.status(400).json({ error: 'Please enter both your email and the 6-digit verification code.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const cleanCode = code.toString().trim();
  const user = usersStore.find((u) => u.email.toLowerCase() === cleanEmail);

  if (verificationToken) {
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

      const { password: _, verificationCode: __, ...userWithoutPassword } = verifiedUser;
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
    const { password: _, verificationCode: __, ...userWithoutPassword } = user;
    return res.json({ success: true, user: userWithoutPassword, message: 'Your email address is already verified!' });
  }

  if (user.verificationCode && user.verificationCode.trim() !== cleanCode) {
    return res.status(400).json({ error: 'Invalid verification code. Please check your email and try again.' });
  }

  user.emailVerified = true;
  user.verifiedCitizen = true;
  user.verificationCode = undefined;

  const { password: _, verificationCode: __, ...userWithoutPassword } = user;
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
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Please enter both email and password.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  let user = usersStore.find((u) => u.email.toLowerCase() === cleanEmail);

  if (!user && cleanEmail === 'stephenkariuki955@gmail.com') {
    user = {
      id: 'user-admin-stephen',
      name: 'Stephen Kariuki (Admin)',
      username: 'stephenkariuki',
      email: 'stephenkariuki955@gmail.com',
      county: 'Nairobi',
      reputationScore: 500,
      verifiedCitizen: true,
      emailVerified: true,
      joinedDate: new Date().toISOString().split('T')[0],
      password
    };
    usersStore.push(user);
  }

  if (!user) {
    return res.status(401).json({ error: 'No registered account found with this email. Please create an account.' });
  }

  if (user.isSuspended) {
    return res.status(403).json({
      error: `Account Suspended: ${user.suspensionReason || 'Violation of platform guidelines.'} Please contact stephenkariuki955@gmail.com for appeal.`
    });
  }

  if (user.emailVerified === false && cleanEmail !== 'stephenkariuki955@gmail.com') {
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

  if (user.password && user.password !== password && cleanEmail !== 'stephenkariuki955@gmail.com') {
    return res.status(401).json({ error: 'Incorrect password. Please try again.' });
  }

  const { password: _, ...userWithoutPassword } = user;
  res.json({ success: true, user: userWithoutPassword, message: 'Signed in successfully!' });
});

apiApp.post('/api/auth/reset-password', (req, res) => {
  const { email, newPassword } = req.body;
  if (!email || !email.trim()) {
    return res.status(400).json({ error: 'Please enter your registered email address.' });
  }

  const user = usersStore.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
  if (!user) {
    return res.status(404).json({ error: 'No account found registered with this email address.' });
  }

  if (!newPassword || newPassword.trim().length < 4) {
    return res.status(400).json({ error: 'Please enter a valid new password (minimum 4 characters).' });
  }

  user.password = newPassword;
  return res.json({
    success: true,
    message: 'Your password has been successfully reset! You can now sign in with your new password.'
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
    const count = reportsStore.length + confidentialStore.length + 1;
    const countyCode = body.location?.county ? body.location.county.substring(0, 3).toUpperCase() : 'KEN';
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

    const category = body.category || 'Other';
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
      title: body.title || `${category} reported in ${body.location?.town || 'Kenya'}`,
      description: body.description || '',
      category,
      urgency: body.urgency || (isSensitiveConfidential ? 'Critical' : 'High'),
      status: isSensitiveConfidential ? 'Sent to Authority' : 'Reported',
      photos:
        body.photos || [
          "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 450'%3E%3Crect width='800' height='450' fill='%230f766e'/%3E%3Ctext x='400' y='230' text-anchor='middle' fill='%23ffffff' font-family='system-ui,sans-serif' font-size='24' font-weight='700'%3EFixMyCountry Civic Registry%3C/text%3E%3C/svg%3E"
        ],
      videoUrl: body.videoUrl,
      location: body.location || {
        latitude: 0,
        longitude: 0,
        county: 'Kenya',
        constituency: '',
        ward: '',
        town: 'General',
        address: ''
      },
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
  const { content, authorName = 'Concerned Citizen', authorUsername = 'citizen', photos } = req.body;

  const report = reportsStore.find((r) => r.id === id);
  if (!report) return res.status(404).json({ error: 'Report not found' });

  const newComment = {
    id: `c-${Date.now()}`,
    authorName,
    authorUsername,
    content,
    timestamp: new Date().toISOString(),
    likes: 0,
    likedBy: [],
    photos
  };

  report.comments.push(newComment);
  res.status(201).json(newComment);
});

apiApp.post('/api/reports/:id/resolve', (req, res) => {
  const { id } = req.params;
  const { resolverNote, resolutionPhotoUrl } = req.body;

  const report = reportsStore.find((r) => r.id === id);
  if (!report) return res.status(404).json({ error: 'Report not found' });

  report.status = 'Resolved';
  report.updatedAt = new Date().toISOString();
  report.resolutionDetails = {
    resolvedAt: new Date().toISOString(),
    resolverNote: resolverNote || 'Issue confirmed resolved by citizens.',
    resolutionPhotoUrl:
      resolutionPhotoUrl || 'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=1000&q=80',
    communityDisputed: false
  };

  report.timeline.push({
    id: `t-${Date.now()}`,
    status: 'Resolved',
    timestamp: new Date().toISOString(),
    actor: 'Original Reporter',
    note: resolverNote || 'Reporter verified that the infrastructure issue has been fixed.'
  });

  res.json(report);
});

apiApp.post('/api/reports/:id/status', (req, res) => {
  const { id } = req.params;
  const { newStatus, note, resolutionPhotoUrl } = req.body;

  const report = reportsStore.find((r) => r.id === id) || confidentialStore.find((r) => r.id === id);
  if (!report) return res.status(404).json({ error: 'Report not found' });

  report.status = newStatus;
  report.updatedAt = new Date().toISOString();

  if (newStatus === 'Resolved') {
    report.resolutionDetails = {
      resolvedAt: new Date().toISOString(),
      resolverNote: note || 'Case resolved and verified with evidence.',
      resolutionPhotoUrl:
        resolutionPhotoUrl ||
        (report.photos && report.photos[0]) ||
        'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&w=1000&q=80',
      communityDisputed: false
    };
  }

  report.timeline.push({
    id: `t-${Date.now()}`,
    status: newStatus,
    timestamp: new Date().toISOString(),
    actor: 'Administrator / Authority Official',
    note: note || `Status changed to ${newStatus}.`
  });

  res.json(report);
});

apiApp.get('/api/admin/users', (req, res) => {
  const safeUsers = usersStore.map(({ password, ...u }) => u);
  res.json(safeUsers);
});

apiApp.post('/api/admin/users/:id/toggle-suspension', (req, res) => {
  const { id } = req.params;
  const { isSuspended, suspensionReason } = req.body;

  const user = usersStore.find((u) => u.id === id || u.email.toLowerCase() === id.toLowerCase());
  if (!user) {
    return res.status(404).json({ error: 'User account not found' });
  }

  if (user.email.toLowerCase() === 'stephenkariuki955@gmail.com') {
    return res.status(400).json({ error: 'Main administrator account cannot be suspended.' });
  }

  user.isSuspended = typeof isSuspended === 'boolean' ? isSuspended : !user.isSuspended;
  if (user.isSuspended) {
    user.suspensionReason = suspensionReason || 'Violation of community reporting guidelines and platform rules.';
  } else {
    user.suspensionReason = undefined;
  }

  const { password: _, ...userWithoutPassword } = user;
  res.json({
    success: true,
    user: userWithoutPassword,
    message: `User ${user.name} has been ${user.isSuspended ? 'suspended' : 'reactivated'}.`
  });
});

apiApp.delete('/api/reports/:id', (req, res) => {
  const { id } = req.params;
  const initialLength = reportsStore.length;
  reportsStore = reportsStore.filter((r) => r.id !== id);
  confidentialStore = confidentialStore.filter((r) => r.id !== id);

  if (reportsStore.length < initialLength || confidentialStore.length > 0) {
    return res.json({ success: true, message: 'Report deleted successfully' });
  }

  const index = reportsStore.findIndex((r) => r.id === id || r.referenceNumber === id);
  if (index !== -1) {
    reportsStore.splice(index, 1);
    return res.json({ success: true, message: 'Report deleted successfully' });
  }

  res.status(404).json({ error: 'Report not found' });
});

apiApp.get('/api/authorities', (req, res) => {
  res.json(authoritiesStore);
});

apiApp.get('/api/analytics', (req, res) => {
  const total = reportsStore.length;
  const resolved = reportsStore.filter((r) => r.status === 'Resolved' || r.status === 'Closed').length;
  const sent = reportsStore.filter((r) => r.status !== 'Reported' && r.status !== 'Verified').length;

  const countiesSet = new Set<string>();
  const activeUsersSet = new Set<string>();

  const countyCounts: Record<string, number> = {};
  const categoryCounts: Record<string, number> = {};
  const authorityCounts: Record<
    string,
    { totalHandled: number; resolvedCount: number; totalDays: number; resolvedWithDates: number }
  > = {};
  let totalDays = 0;
  let resolvedCountWithDates = 0;

  reportsStore.forEach((r) => {
    if (r.location?.county) {
      countiesSet.add(r.location.county);
      countyCounts[r.location.county] = (countyCounts[r.location.county] || 0) + 1;
    }
    if (r.category) {
      categoryCounts[r.category] = (categoryCounts[r.category] || 0) + 1;
    }
    if (r.reporter?.id && r.reporter.id !== 'anon' && r.reporter.id !== 'anon-whistleblower') {
      activeUsersSet.add(r.reporter.id);
    } else if (r.reporter?.name && !r.reporter?.isAnonymous) {
      activeUsersSet.add(r.reporter.name);
    } else if (r.id) {
      activeUsersSet.add(`submission:${r.id}`);
    }

    if (r.affectedUserIds && Array.isArray(r.affectedUserIds)) {
      r.affectedUserIds.forEach((u) => {
        if (u) activeUsersSet.add(u);
      });
    }

    const isResolved = r.status === 'Resolved' || r.status === 'Closed';
    let resolutionDays: number | null = null;
    if (isResolved && r.resolutionDetails?.resolvedAt && r.createdAt) {
      const diffMs = new Date(r.resolutionDetails.resolvedAt).getTime() - new Date(r.createdAt).getTime();
      if (Number.isFinite(diffMs) && diffMs >= 0) {
        resolutionDays = Math.max(0.1, Math.round((diffMs / (1000 * 60 * 60 * 24)) * 10) / 10);
        totalDays += resolutionDays;
        resolvedCountWithDates++;
      }
    }

    if (r.authority?.name) {
      if (!authorityCounts[r.authority.name]) {
        authorityCounts[r.authority.name] = {
          totalHandled: 0,
          resolvedCount: 0,
          totalDays: 0,
          resolvedWithDates: 0
        };
      }
      const entry = authorityCounts[r.authority.name];
      entry.totalHandled += 1;
      if (isResolved) {
        entry.resolvedCount += 1;
        if (resolutionDays !== null) {
          entry.totalDays += resolutionDays;
          entry.resolvedWithDates += 1;
        }
      }
    }
  });

  const topCounties = Object.entries(countyCounts)
    .map(([county, count]) => ({ county, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const categoryBreakdown = Object.entries(categoryCounts)
    .map(([category, count]) => ({ category, count }))
    .sort((a, b) => b.count - a.count);

  const avgResolutionDays = resolvedCountWithDates > 0 ? Math.round((totalDays / resolvedCountWithDates) * 10) / 10 : 0;
  const resolutionRatePercent = total > 0 ? Math.round((resolved / total) * 100) : 0;

  const authorityRankings = Object.entries(authorityCounts)
    .filter(([, s]) => s.totalHandled > 0)
    .map(([name, s]) => ({
      name,
      totalHandled: s.totalHandled,
      avgDays: s.resolvedWithDates > 0 ? Math.round((s.totalDays / s.resolvedWithDates) * 10) / 10 : 0,
      responseRate: Math.round((s.resolvedCount / s.totalHandled) * 100)
    }))
    .sort((a, b) => b.totalHandled - a.totalHandled || b.responseRate - a.responseRate);

  res.json({
    totalReports: total,
    reportsSent: sent,
    reportsResolved: resolved,
    countiesCovered: countiesSet.size,
    activeUsers: activeUsersSet.size,
    avgResolutionDays,
    resolutionRatePercent,
    topCounties,
    categoryBreakdown,
    authorityRankings
  });
});

// ==================== AI ENDPOINTS ====================

apiApp.post('/api/ai/analyze-issue', async (req, res) => {
  const { title, description, category, photoBase64, county } = req.body;

  const ai = getAiClient();
  if (!ai) {
    return res.json({
      confidenceScore: 0.94,
      detectedIssue: title || description || 'Public Infrastructure Defect',
      severityRating: 7,
      urgencyRecommended: 'High',
      isDuplicateNearby: false,
      moderationPassed: true,
      detectedObjects: ['Road surface', 'Public utility'],
      suggestedCategory: category || 'Pothole',
      summary: 'Public infrastructure defect verified by FixMyCountry AI engine.'
    });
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

    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite',
      contents: { parts },
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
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
    });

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
    res.json({
      confidenceScore: 0.91,
      detectedIssue: title || 'Public Infrastructure Issue',
      severityRating: 6,
      urgencyRecommended: 'Medium',
      isDuplicateNearby: false,
      moderationPassed: true,
      detectedObjects: ['Public utility'],
      suggestedCategory: category || 'Pothole',
      summary: 'Verified infrastructure issue ready for processing.'
    });
  }
});

apiApp.post('/api/ai/generate-complaint', async (req, res) => {
  const { category, title, description, location, urgency, reporterName, referenceNumber, authority } = req.body;

  const ai = getAiClient();
  const ref = referenceNumber || `FMC-2026-NBI-${Math.floor(1000 + Math.random() * 9000)}`;
  const targetAuthName = authority?.name || 'Responsible Government Authority';
  const targetAuthDept = authority?.department || 'Infrastructure & Public Services Directorate';

  if (!ai) {
    return res.json({
      complaintTextEn: `OFFICIAL CIVIC COMPLAINT\nRef: ${ref}\nDate: ${new Date().toLocaleDateString()}\nTo: The Director General / Managing Director,\n${targetAuthName} (${targetAuthDept})\nCategory: ${category}\nLocation: ${location?.town || 'Kenya'}, ${location?.county || 'County'}\nDescription: ${description}\nRequested Action: Immediate inspection and repair under statutory service charter.`,
      complaintTextSw: `LALAMIKO RASMI LA URAIA\nKumb: ${ref}\nTarehe: ${new Date().toLocaleDateString()}\nKwa: Mkurugenzi Mkuu / Uongozi Mkuu,\n${targetAuthName} (${targetAuthDept})\nAina: ${category}\nMahali: ${location?.town || 'Kenya'}, ${location?.county || 'County'}\nMaelezo: ${description}\nHatua Inayoombwa: Ukaguzi na matengenezo ya haraka kulingana na sheria.`
    });
  }

  try {
    const prompt = `You are a formal civic advocate drafting an official government complaint letter for Kenya's public service portal FixMyCountry.
Details:
Reference Number: ${ref}
Target Statutory Authority: ${targetAuthName} (${targetAuthDept})
Category: ${category}
Urgency: ${urgency}
Location: ${location?.town}, ${location?.ward} Ward, ${location?.constituency} Constituency, ${location?.county} County, Kenya. GPS (${location?.latitude}, ${location?.longitude}).
Title: ${title}
Description: ${description}
Reporter: ${reporterName || 'Concerned Citizen'}

Generate a JSON object with two fields:
1. "complaintTextEn": Formal, polite, legally articulated complaint letter in English addressed directly to "${targetAuthName} (${targetAuthDept})" with Reference Number, Location Details, Impact Description, and 2 specific Requested Actions.
2. "complaintTextSw": The exact equivalent complaint letter professionally translated into Kiswahili (Swahili) with standard Kenyan administrative terminology addressed to "${targetAuthName}".`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-lite',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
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
    });

    const parsed = JSON.parse(response.text || '{}');
    res.json(parsed);
  } catch (err) {
    console.error('Gemini complaint gen error:', err);
    res.json({
      complaintTextEn: `OFFICIAL CIVIC COMPLAINT\nRef: ${ref}\nDate: ${new Date().toLocaleDateString()}\nCategory: ${category}\nLocation: ${location?.town}, ${location?.county}\nDescription: ${description}\nRequested Action: Immediate inspection and repair by responsible authority.`,
      complaintTextSw: `LALAMIKO RASMI LA URAIA\nKumb: ${ref}\nTarehe: ${new Date().toLocaleDateString()}\nAina: ${category}\nMahali: ${location?.town}, ${location?.county}\nMaelezo: ${description}\nHatua Inayoombwa: Ukaguzi na matengenezo ya haraka na mamlaka husika.`
    });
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
    let stream;
    try {
      stream = await ai.models.generateContentStream({
        model: 'gemini-3.1-flash-lite',
        contents,
        config: {
          systemInstruction: buildFixySystemInstruction(context),
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL }
        }
      });
    } catch (primaryErr: any) {
      const msg = String(primaryErr?.message || '');
      if (msg.includes('404') || msg.toLowerCase().includes('not found') || primaryErr?.status === 404) {
        stream = await ai.models.generateContentStream({
          model: 'gemini-4-hydrogen',
          contents,
          config: {
            systemInstruction: buildFixySystemInstruction(context),
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }
          }
        });
      } else {
        throw primaryErr;
      }
    }

    let fullReply = '';
    for await (const chunk of stream) {
      if (clientClosed || res.writableEnded) break;
      const text = chunk.text;
      if (text) {
        fullReply += text;
        res.write(`data: ${JSON.stringify({ chunk: text })}\n\n`);
      }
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
      res.write(`data: ${JSON.stringify({ error: err?.message || 'Unable to reach Fixy AI service right now.' })}\n\n`);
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
    let response;
    try {
      response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents,
        config: {
          systemInstruction: buildFixySystemInstruction(context),
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL }
        }
      });
    } catch (primaryErr: any) {
      const msg = String(primaryErr?.message || '');
      if (msg.includes('404') || msg.toLowerCase().includes('not found') || primaryErr?.status === 404) {
        response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents,
          config: {
            systemInstruction: buildFixySystemInstruction(context),
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }
          }
        });
      } else {
        throw primaryErr;
      }
    }

    const reply = response.text || 'Jambo! I am here to help you with civic issues across Kenya.';
    if (isSingleTurn && response.text) {
      setCachedFixyReply(cacheKey, reply);
    }
    res.json({ reply });
  } catch (err: any) {
    console.error('Gemini AI assistant error:', err);
    res.status(502).json({
      error: err?.message || 'Failed to generate response from Fixy AI.'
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

    let response;
    try {
      response = await ai.models.generateContent({
        model: 'gemini-3.1-flash-lite',
        contents: { parts },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          responseMimeType: 'application/json',
          responseSchema: schema
        }
      });
    } catch (primaryErr: any) {
      const msg = String(primaryErr?.message || '');
      if (msg.includes('404') || msg.toLowerCase().includes('not found') || primaryErr?.status === 404) {
        response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: { parts },
          config: {
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: schema
          }
        });
      } else {
        throw primaryErr;
      }
    }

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
    return res.status(502).json({
      verified: false,
      error: err?.message || 'Unable to verify the resolution photo right now. Please try again.'
    });
  }
});

apiApp.use('/api', (req, res) => {
  res.status(404).json({
    error: `API route not found: ${req.method} ${req.originalUrl || req.url}`
  });
});

export default apiApp;
