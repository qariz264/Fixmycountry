import React, { useState } from 'react';
import { X, Lock, Mail, User, ShieldCheck, MapPin, LogOut, Loader2, CheckCircle2, UserCheck, KeyRound, RefreshCw, Eye, EyeOff } from 'lucide-react';
import { KENYA_COUNTIES } from '../data/initialData';
import { UserProfile } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: 'en' | 'sw';
  currentUser: UserProfile | null;
  onLogin: (user: UserProfile) => void;
  onLogout: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  language,
  currentUser,
  onLogin,
  onLogout
}) => {
  const [mode, setMode] = useState<'login' | 'signup' | 'verify_email' | 'forgot_password' | 'admin_setup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [county, setCounty] = useState('Nairobi');
  const [verificationCodeInput, setVerificationCodeInput] = useState('');
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState('');
  const [verificationToken, setVerificationToken] = useState('');
  const [resetCodeSent, setResetCodeSent] = useState(false);
  const [resetCodeInput, setResetCodeInput] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [otpResent, setOtpResent] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resendingCode, setResendingCode] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  if (!isOpen) return null;

  const isSw = language === 'sw';

  const executeCodeVerification = async (codeToVerify: string) => {
    if (!codeToVerify || codeToVerify.length !== 6 || loading) return;
    setErrorMessage('');
    setSuccessMessage('');
    setLoading(true);

    try {
      const targetEmail = pendingVerificationEmail || email;
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: targetEmail,
          code: codeToVerify,
          verificationToken: verificationToken || undefined
        })
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || (isSw ? 'Msimbo wa uhakiki si sahihi.' : 'Verification code is invalid. Please check your email.'));
      }

      const authenticatedUser: UserProfile = {
        id: data.user.id || `user-${Date.now()}`,
        name: data.user.name || fullName || 'Citizen User',
        username: data.user.username || targetEmail.split('@')[0],
        email: data.user.email || targetEmail,
        county: data.user.county || county || 'Nairobi',
        emailVerified: true,
        reputationScore: data.user.reputationScore || 100,
        reportsSubmitted: 0,
        reportsResolved: 0,
        commentsMade: 0,
        bookmarkedReportIds: [],
        isGuest: false
      };

      onLogin(authenticatedUser);
      setLoading(false);
      onClose();
    } catch (err: any) {
      setErrorMessage(err.message || (isSw ? 'Shida imetokea. Tafadhali jaribu tena.' : 'An error occurred during verification. Please try again.'));
      setLoading(false);
    }
  };

  const handleResendCode = async () => {
    const targetEmail = pendingVerificationEmail || email;
    if (!targetEmail || resendingCode) return;
    setResendingCode(true);
    setErrorMessage('');

    try {
      const endpoint = mode === 'forgot_password' ? '/api/auth/request-password-reset' : '/api/auth/resend-verification';
      const payload = mode === 'forgot_password' ? { email: targetEmail } : { email: targetEmail, fullName, county };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || (isSw ? 'Imeshindwa kutuma msimbo tena.' : 'Failed to resend code.'));
      }
      if (data.verificationToken) {
        if (mode === 'forgot_password') {
          setResetToken(data.verificationToken);
        } else {
          setVerificationToken(data.verificationToken);
        }
      }
      setOtpResent(true);
    } catch (err: any) {
      setErrorMessage(err.message || (isSw ? 'Hitilafu imetokea.' : 'Error resending verification code.'));
    } finally {
      setResendingCode(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    setLoading(true);

    try {
      if (mode === 'admin_setup') {
        const res = await fetch('/api/auth/admin-claim', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password: newPassword })
        });
        const data = await res.json();
        if (!res.ok || data.error) {
          throw new Error(data.error || 'Failed to configure administrator password.');
        }

        const authenticatedAdmin: UserProfile = {
          id: data.user.id || `user-admin-${Date.now()}`,
          name: data.user.name || 'Stephen Kariuki (Admin)',
          username: data.user.username || 'stephenkariuki',
          email: data.user.email || email,
          county: data.user.county || 'Nairobi',
          emailVerified: true,
          reputationScore: data.user.reputationScore || 500,
          reportsSubmitted: 0,
          reportsResolved: 0,
          commentsMade: 0,
          bookmarkedReportIds: [],
          isGuest: false
        };

        onLogin(authenticatedAdmin);
        setLoading(false);
        onClose();
        return;
      }

      if (mode === 'forgot_password') {
        if (!resetCodeSent) {
          const res = await fetch('/api/auth/request-password-reset', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email })
          });
          const data = await res.json();
          if (!res.ok || data.error) {
            throw new Error(data.error || (isSw ? 'Imeshindwa kutuma msimbo wa kuweka upya.' : 'Failed to send password reset code.'));
          }
          setResetToken(data.verificationToken || '');
          setResetCodeInput('');
          setOtpResent(false);
          setResetCodeSent(true);
          setLoading(false);
          return;
        }

        const res = await fetch('/api/auth/reset-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email,
            code: resetCodeInput,
            verificationToken: resetToken,
            newPassword
          })
        });

        const data = await res.json();

        if (!res.ok || data.error) {
          throw new Error(data.error || (isSw ? 'Imeshindwa kubadilisha nenosiri.' : 'Password reset failed.'));
        }

        setLoading(false);
        setMode('login');
        setResetCodeSent(false);
        setResetCodeInput('');
        setResetToken('');
        setOtpResent(false);
        setPassword('');
        setNewPassword('');
        setSuccessMessage(data.message || (isSw ? 'Nenosiri limebadilishwa kikamilifu!' : 'Password reset successfully. Sign in below.'));
        return;
      }

      if (mode === 'verify_email') {
        await executeCodeVerification(verificationCodeInput);
        return;
      }

      if (mode === 'signup') {
        const res = await fetch('/api/auth/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fullName, email, password, county })
        });

        const data = await res.json();

        if (!res.ok || data.error) {
          throw new Error(data.error || (isSw ? 'Kosa limetokea wakati wa kusajili.' : 'Registration failed. Please check your details.'));
        }

        if (data.requiresVerification) {
          setPendingVerificationEmail(email);
          if (data.verificationToken) {
            setVerificationToken(data.verificationToken);
          }
          setVerificationCodeInput('');
          setOtpResent(false);
          setErrorMessage('');
          setSuccessMessage('');
          setMode('verify_email');
          setLoading(false);
          return;
        }
      }

      if (mode === 'login') {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password })
        });

        const data = await res.json();

        if (!res.ok || data.error) {
          if (data.requiresAdminSetup) {
            setMode('admin_setup');
            setNewPassword('');
            setErrorMessage('');
            setSuccessMessage(
              data.error || 'First-time administrator setup required. Set a strong password (8+ characters) to claim your admin account.'
            );
            setLoading(false);
            return;
          }
          if (data.requiresVerification) {
            setPendingVerificationEmail(data.email || email);
            if (data.verificationToken) {
              setVerificationToken(data.verificationToken);
            }
            setVerificationCodeInput('');
            setOtpResent(false);
            setErrorMessage('');
            setSuccessMessage('');
            setMode('verify_email');
            setLoading(false);
            return;
          }
          throw new Error(data.error || (isSw ? 'Kosa limetokea wakati wa kuingia.' : 'Authentication failed. Please check credentials.'));
        }

        const authenticatedUser: UserProfile = {
          id: data.user.id || `user-${Date.now()}`,
          name: data.user.name || 'Citizen User',
          username: data.user.username || email.split('@')[0],
          email: data.user.email || email,
          county: data.user.county || county || 'Nairobi',
          emailVerified: true,
          reputationScore: data.user.reputationScore || 100,
          reportsSubmitted: 0,
          reportsResolved: 0,
          commentsMade: 0,
          bookmarkedReportIds: [],
          isGuest: false
        };

        onLogin(authenticatedUser);
        setLoading(false);
        onClose();
        return;
      }

    } catch (err: any) {
      setErrorMessage(err.message || (isSw ? 'Shida imetokea. Tafadhali jaribu tena.' : 'An error occurred during authentication. Please try again.'));
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-md overflow-hidden transition-all">
        
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center space-x-2">
            <div className="p-1.5 rounded-xl bg-teal-500/20 text-teal-300">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h2 className="font-bold text-base font-serif">
              {currentUser
                ? (isSw ? 'Akaunti Yangu ya Raia' : 'Citizen Profile')
                : (mode === 'login' 
                    ? (isSw ? 'Ingia Kwenye Jukwaa' : 'Citizen Sign In') 
                    : mode === 'signup'
                      ? (isSw ? 'Sajili Akaunti Mpya' : 'Register Citizen Account')
                      : mode === 'verify_email'
                        ? (isSw ? 'Thibitisha Barua Pepe' : 'Verify Your Email')
                        : mode === 'admin_setup'
                          ? 'Administrator First-Time Setup'
                          : (isSw ? 'Badilisha Nenosiri' : 'Reset Account Password'))}
            </h2>
          </div>
          <button 
            onClick={onClose} 
            className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* If user is ALREADY logged in: show Profile Dashboard */}
        {currentUser ? (
          <div className="p-6 space-y-6">
            <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-100 dark:border-slate-800 flex items-center space-x-4">
              <div className="w-14 h-14 rounded-2xl bg-teal-700 text-white flex items-center justify-center text-xl font-extrabold shadow-md shadow-teal-700/20">
                {currentUser.name.charAt(0)}
              </div>
              <div className="flex-1">
                <div className="flex items-center space-x-2">
                  <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                    {currentUser.name}
                  </h3>
                  <span className="p-1 bg-teal-100 dark:bg-teal-950 text-teal-700 dark:text-teal-300 rounded-full" title="Verified Citizen">
                    <UserCheck className="w-3.5 h-3.5" />
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  @{currentUser.username} • {currentUser.email}
                </p>
                <div className="mt-1 flex items-center space-x-2 text-[11px]">
                  <span className="flex items-center text-slate-600 dark:text-slate-300 font-semibold">
                    <MapPin className="w-3 h-3 mr-0.5 text-teal-600" />
                    {currentUser.county} County
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-teal-50 dark:bg-teal-950/40 p-4 rounded-2xl border border-teal-200 dark:border-teal-800 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="p-2.5 rounded-xl bg-teal-500/20 text-teal-600 dark:text-teal-400">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-lg font-black text-teal-900 dark:text-teal-200">
                    {currentUser.reportsSubmitted || 1}
                  </div>
                  <div className="text-[10px] font-bold text-teal-700 dark:text-teal-400 uppercase tracking-wider">
                    {isSw ? 'Ripoti Zilizotumwa na Raia' : 'Total Reports Submitted'}
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-teal-100 dark:bg-teal-900 text-teal-800 dark:text-teal-200 font-bold text-xs">
                {isSw ? 'Raia Aliyeidhinishwa' : 'Verified Citizen'}
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between">
              <span className="flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-teal-600" />
                <span>{isSw ? 'Akaunti ya Raia Iliyohakikiwa' : 'Official Verified Citizen Status'}</span>
              </span>
              <span className="font-bold text-teal-700 dark:text-teal-400">{isSw ? 'Imeidhinishwa' : 'Active'}</span>
            </div>

            <div className="pt-2 flex items-center space-x-3">
              <button
                onClick={onLogout}
                className="flex-1 h-11 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-bold text-xs flex items-center justify-center space-x-2 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>{isSw ? 'Toka Kwenye Akaunti' : 'Sign Out / Log Out'}</span>
              </button>
              <button
                onClick={onClose}
                className="h-11 px-6 rounded-xl bg-slate-900 text-white font-bold text-xs hover:bg-slate-800 transition-colors flex items-center justify-center"
              >
                {isSw ? 'Funga' : 'Close'}
              </button>
            </div>
          </div>
        ) : (
          /* Form for LOGIN, SIGNUP & FORGOT PASSWORD */
          <form onSubmit={handleSubmit} className="p-6 space-y-4">

            {/* Mode Switcher Tabs */}
            {mode !== 'forgot_password' && mode !== 'verify_email' && mode !== 'admin_setup' && (
              <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl mb-2">
                <button
                  type="button"
                  onClick={() => { setMode('login'); setShowPassword(false); setErrorMessage(''); setSuccessMessage(''); }}
                  className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    mode === 'login'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {isSw ? 'Ingia' : 'Sign In'}
                </button>
                <button
                  type="button"
                  onClick={() => { setMode('signup'); setShowPassword(false); setErrorMessage(''); setSuccessMessage(''); }}
                  className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    mode === 'signup'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {isSw ? 'Sajili' : 'Create Account'}
                </button>
              </div>
            )}

            {mode === 'admin_setup' && (
              <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl text-teal-900 text-xs">
                Set a strong administrator password (at least 8 characters). This one-time setup locks automatically once configured.
              </div>
            )}

            {mode === 'forgot_password' && !resetCodeSent && (
              <p className="text-xs text-slate-600">
                {isSw
                  ? 'Weka barua pepe yako kupokea msimbo wa kuweka upya nenosiri.'
                  : 'Enter your registered email address to receive a 6-digit reset code.'}
              </p>
            )}

            {mode === 'forgot_password' && resetCodeSent && (
              <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-xs font-medium flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                <span className="break-all">
                  {otpResent
                    ? (isSw ? `Msimbo mpya umetumwa kwa "${email}"` : `New reset code sent to "${email}"`)
                    : (isSw ? `Msimbo umetumwa kwa "${email}"` : `Reset code sent to "${email}"`)}
                </span>
              </div>
            )}

            {errorMessage && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                {errorMessage}
              </div>
            )}

            {successMessage && mode !== 'verify_email' && !(mode === 'forgot_password' && resetCodeSent) && (
              <div className="p-3 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-900 text-teal-700 dark:text-teal-300 text-xs font-semibold flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                <span>{successMessage}</span>
              </div>
            )}

            {mode === 'verify_email' ? (
              <div className="space-y-4">
                <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-xs font-medium flex items-center space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
                  <span className="break-all">
                    {otpResent
                      ? (isSw ? `Msimbo mpya umetumwa kwa "${pendingVerificationEmail || email}"` : `New verification code sent to "${pendingVerificationEmail || email}"`)
                      : (isSw ? `Msimbo umetumwa kwa "${pendingVerificationEmail || email}"` : `Verification code sent to "${pendingVerificationEmail || email}"`)}
                  </span>
                </div>

                <div>
                  <label htmlFor="otp-code-input" className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                    {isSw ? 'Ingiza msimbo wa tarakimu 6' : 'Enter 6-digit code'}
                  </label>
                  <input
                    id="otp-code-input"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    autoFocus
                    maxLength={6}
                    value={verificationCodeInput}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                      setVerificationCodeInput(val);
                      if (val.length === 6) {
                        executeCodeVerification(val);
                      }
                    }}
                    placeholder="• • • • • •"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 text-2xl font-mono font-bold tracking-[0.45em] bg-slate-50 text-slate-900 focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 outline-none text-center transition-all"
                    required
                  />
                </div>

                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={handleResendCode}
                    disabled={resendingCode}
                    className="text-teal-700 font-semibold hover:underline flex items-center space-x-1.5 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${resendingCode ? 'animate-spin' : ''}`} />
                    <span>{resendingCode ? (isSw ? 'Inatuma...' : 'Sending...') : (isSw ? 'Tuma msimbo tena' : 'Resend code')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMode('signup');
                      setVerificationCodeInput('');
                      setOtpResent(false);
                      setErrorMessage('');
                      setSuccessMessage('');
                    }}
                    className="text-slate-500 hover:text-slate-900 font-medium"
                  >
                    {isSw ? 'Badilisha barua pepe' : 'Change email'}
                  </button>
                </div>
              </div>
            ) : (
              <>
                {mode === 'signup' && (
                  <>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        {isSw ? 'Jina Kamili' : 'Full Name'}
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                        <input
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g. Wanjiku Kamau"
                          className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-teal-500 outline-none"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        {isSw ? 'Kaunti Unakoishi' : 'Home County'}
                      </label>
                      <select
                        value={county}
                        onChange={(e) => setCounty(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold focus:ring-2 focus:ring-teal-500 outline-none"
                      >
                        {KENYA_COUNTIES.map(c => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                {!(mode === 'forgot_password' && resetCodeSent) && (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      {isSw ? 'Barua Pepe Iliyosajiliwa' : 'Registered Email Address'}
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="citizen@example.co.ke"
                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-teal-500 outline-none"
                        required
                      />
                    </div>
                  </div>
                )}

                {mode !== 'forgot_password' && mode !== 'admin_setup' ? (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[11px] font-semibold text-slate-500">
                        {isSw ? 'Nenosiri' : 'Password'}
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => {
                            setMode('forgot_password');
                            setResetCodeSent(false);
                            setResetCodeInput('');
                            setResetToken('');
                            setErrorMessage('');
                            setSuccessMessage('');
                          }}
                          className="text-[11px] font-bold text-teal-700 dark:text-teal-400 hover:underline"
                        >
                          {isSw ? 'Umesahau nenosiri?' : 'Forgot password?'}
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={mode === 'signup' ? 'At least 8 characters' : '••••••••'}
                        minLength={mode === 'signup' ? 8 : undefined}
                        className="w-full pl-9 pr-10 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-teal-500 outline-none"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? (isSw ? 'Ficha nenosiri' : 'Hide password') : (isSw ? 'Onyesha nenosiri' : 'Show password')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 transition-colors"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                ) : mode === 'admin_setup' ? (
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Set Administrator Password (Min 8 Characters)
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Create strong admin password..."
                        className="w-full pl-9 pr-10 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-teal-500 outline-none"
                        required
                        minLength={8}
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 transition-colors"
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                ) : resetCodeSent ? (
                  <div className="space-y-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label htmlFor="reset-otp-input" className="block text-[11px] font-semibold text-slate-500">
                          {isSw ? 'Msimbo wa tarakimu 6' : '6-digit code'}
                        </label>
                        <button
                          type="button"
                          onClick={handleResendCode}
                          disabled={resendingCode}
                          className="text-[11px] font-semibold text-teal-700 hover:underline disabled:opacity-50"
                        >
                          {resendingCode ? (isSw ? 'Inatuma...' : 'Sending...') : (isSw ? 'Tuma tena' : 'Resend code')}
                        </button>
                      </div>
                      <input
                        id="reset-otp-input"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        autoFocus
                        maxLength={6}
                        value={resetCodeInput}
                        onChange={(e) => setResetCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="• • • • • •"
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-base font-mono font-bold tracking-[0.35em] bg-slate-50 text-slate-900 focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 outline-none text-center"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        {isSw ? 'Nenosiri Jipya (Angalau Herufi 8)' : 'New Password (Min 8 Characters)'}
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                        <input
                          type={showNewPassword ? 'text' : 'password'}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Enter new password..."
                          className="w-full pl-9 pr-10 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50 text-slate-800 focus:bg-white focus:ring-2 focus:ring-teal-500 outline-none"
                          required
                          minLength={8}
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((prev) => !prev)}
                          aria-label={showNewPassword ? (isSw ? 'Ficha nenosiri' : 'Hide password') : (isSw ? 'Onyesha nenosiri' : 'Show password')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 transition-colors"
                        >
                          {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : null}
              </>
            )}

            <button
              type="submit"
              disabled={loading || (mode === 'verify_email' && verificationCodeInput.length !== 6)}
              className="w-full py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:bg-teal-400 text-white font-bold text-xs shadow-md shadow-teal-700/20 flex items-center justify-center space-x-2 transition-all"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isSw ? 'Inasindika...' : 'Processing...'}</span>
                </>
              ) : (
                <span>
                  {mode === 'login'
                    ? (isSw ? 'Ingia Kwenye Akaunti' : 'Sign In to FixMyCountry')
                    : mode === 'signup'
                      ? (isSw ? 'Sajili Akaunti ya Raia' : 'Create Verified Citizen Account')
                      : mode === 'verify_email'
                        ? (isSw ? 'Thibitisha Msimbo' : 'Verify Code')
                        : mode === 'admin_setup'
                          ? 'Configure Admin Password & Sign In'
                          : resetCodeSent
                            ? (isSw ? 'Thibitisha na Weka Nenosiri' : 'Verify Code & Reset Password')
                            : (isSw ? 'Tuma Msimbo wa Kuweka Upya' : 'Send Reset Code')}
                </span>
              )}
            </button>

            <div className="text-center pt-2 border-t border-slate-100 dark:border-slate-800">
              {mode === 'login' && (
                <button
                  type="button"
                  onClick={() => { setMode('signup'); setErrorMessage(''); setSuccessMessage(''); }}
                  className="text-xs font-bold text-teal-700 dark:text-teal-400 hover:underline"
                >
                  {isSw ? 'Huna akaunti? Jisajili hapa' : "Don't have an account? Register here"}
                </button>
              )}
              {mode === 'signup' && (
                <button
                  type="button"
                  onClick={() => { setMode('login'); setErrorMessage(''); setSuccessMessage(''); }}
                  className="text-xs font-bold text-teal-700 dark:text-teal-400 hover:underline"
                >
                  {isSw ? 'Umeshajisajili? Ingia hapa' : 'Already registered? Sign in'}
                </button>
              )}
              {(mode === 'forgot_password' || mode === 'verify_email' || mode === 'admin_setup') && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setResetCodeSent(false);
                    setErrorMessage('');
                    setSuccessMessage('');
                  }}
                  className="text-xs font-bold text-teal-700 dark:text-teal-400 hover:underline"
                >
                  {isSw ? '← Rudi Kwenye Kuingia' : '← Back to Sign In'}
                </button>
              )}
            </div>
          </form>
        )}

      </div>
    </div>
  );
};
