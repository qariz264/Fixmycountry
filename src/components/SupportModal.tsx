import React, { useState, useEffect } from 'react';
import {
  X,
  Heart,
  CheckCircle2,
  Loader2,
  Lock,
  ExternalLink
} from 'lucide-react';

interface SupportModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: 'en' | 'sw';
  userEmail?: string;
  userName?: string;
}

interface DonationReceipt {
  amount: number;
  email: string;
  name: string;
  date: string;
  authorizationUrl?: string;
}

declare global {
  interface Window {
    PaystackPop?: any;
  }
}

const PRESET_AMOUNTS = [250, 500, 1000, 2500, 5000];

export const SupportModal: React.FC<SupportModalProps> = ({
  isOpen,
  onClose,
  language,
  userEmail = '',
  userName = ''
}) => {
  const isSw = language === 'sw';

  const [selectedAmount, setSelectedAmount] = useState<number>(500);
  const [customAmount, setCustomAmount] = useState<string>('');
  const [isCustom, setIsCustom] = useState<boolean>(false);
  const [email, setEmail] = useState<string>(userEmail || '');
  const [donorName, setDonorName] = useState<string>(userName || '');
  const [showNoteField, setShowNoteField] = useState<boolean>(false);
  const [note, setNote] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [successData, setSuccessData] = useState<DonationReceipt | null>(null);

  useEffect(() => {
    if (userEmail) setEmail((prev) => prev || userEmail);
    if (userName) setDonorName((prev) => prev || userName);
  }, [userEmail, userName]);

  // Load Paystack Inline JS script dynamically
  useEffect(() => {
    if (!document.getElementById('paystack-js')) {
      const script = document.createElement('script');
      script.id = 'paystack-js';
      script.src = 'https://js.paystack.co/v1/inline.js';
      script.async = true;
      document.body.appendChild(script);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const effectiveAmount = isCustom ? (parseFloat(customAmount) || 0) : selectedAmount;

  const handleDonate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (effectiveAmount < 50) {
      setErrorMessage(
        isSw
          ? 'Tafadhali weka mchango wa angalau KES 50.'
          : 'Please enter a donation amount of at least KES 50.'
      );
      return;
    }

    if (!email || !email.includes('@')) {
      setErrorMessage(
        isSw
          ? 'Tafadhali weka barua pepe halali kwa risiti.'
          : 'Please enter a valid email address for your receipt.'
      );
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/donations/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: effectiveAmount,
          email: email.trim(),
          name: donorName.trim(),
          note: note.trim()
        })
      });

      const data = await res.json();

      if (!res.ok || data.error) {
        throw new Error(data.error || 'Unable to start payment session. Please try again.');
      }

      if (data.authorization_url) {
        setLoading(false);
        setSuccessData({
          amount: effectiveAmount,
          email: email.trim(),
          name: donorName.trim() || (isSw ? 'Mchangiaji' : 'Civic Supporter'),
          date: new Date().toLocaleDateString(),
          authorizationUrl: data.authorization_url
        });
        return;
      }

      if (window.PaystackPop) {
        const handler = window.PaystackPop.setup({
          key: data.publicKey || 'pk_test_a0d81084b6fef162982d6b38466e0777553b302c',
          email: email.trim(),
          amount: Math.round(effectiveAmount * 100),
          currency: 'KES',
          ref: data.reference,
          metadata: {
            custom_fields: [
              {
                display_name: 'Donor Name',
                variable_name: 'donor_name',
                value: donorName.trim() || 'Anonymous Supporter'
              }
            ]
          },
          callback: (response: any) => {
            fetch('/api/donations/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ reference: response.reference })
            }).finally(() => {
              setLoading(false);
              setSuccessData({
                amount: effectiveAmount,
                email: email.trim(),
                name: donorName.trim() || (isSw ? 'Mchangiaji' : 'Civic Supporter'),
                date: new Date().toLocaleDateString()
              });
            });
          },
          onClose: () => {
            setLoading(false);
          }
        });
        handler.openIframe();
      } else {
        setTimeout(() => {
          setLoading(false);
          setSuccessData({
            amount: effectiveAmount,
            email: email.trim(),
            name: donorName.trim() || (isSw ? 'Mchangiaji' : 'Civic Supporter'),
            date: new Date().toLocaleDateString()
          });
        }, 900);
      }
    } catch (err: any) {
      setErrorMessage(
        err.message ||
          (isSw
            ? 'Hitilafu imetokea kuanzisha malipo. Jaribu tena.'
            : 'Unable to connect to the payment service right now. Please try again.')
      );
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="support-modal-title"
    >
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden text-slate-900">
        {/* Clean Header */}
        <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              <Heart className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="support-modal-title"
                className="text-lg font-bold font-serif text-slate-900 leading-snug"
              >
                {isSw ? 'Saidia FixMyCountry' : 'Support FixMyCountry'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isSw
                  ? 'Weka huduma za kuripoti kero bila malipo kwa wote'
                  : 'Keep civic reporting free and accessible across Kenya'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isSw ? 'Funga dirisha' : 'Close dialog'}
            className="p-2 -mr-1 -mt-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {successData ? (
          /* Clean Confirmation / Checkout Receipt */
          <div className="p-6 space-y-6">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 mx-auto rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold font-serif text-slate-900">
                {successData.authorizationUrl
                  ? isSw
                    ? 'Kamilisha Mchango Wako'
                    : 'Complete Your Contribution'
                  : isSw
                    ? 'Asante kwa Mchango Wako'
                    : 'Thank You for Your Support'}
              </h3>
              <p className="text-xs text-slate-600 max-w-xs mx-auto leading-relaxed">
                {successData.authorizationUrl
                  ? isSw
                    ? 'Malipo yako yameandaliwa. Bofya hapa chini kuendelea na malipo salama.'
                    : 'Your contribution session is ready. Open the secure checkout link below to complete payment.'
                  : isSw
                    ? 'Mchango wako unasaidia kuendesha seva na mifumo ya kuripoti kero kote nchini.'
                    : 'Your contribution helps fund hosting, SMS alerts, and public civic infrastructure tracking.'}
              </p>
            </div>

            <dl className="divide-y divide-slate-100 border-y border-slate-100 text-xs">
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500">
                  {isSw ? 'Kiasi' : 'Amount'}
                </dt>
                <dd className="font-bold text-slate-900 tabular-nums">
                  KES {successData.amount.toLocaleString()}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500">
                  {isSw ? 'Mchangiaji' : 'Supporter'}
                </dt>
                <dd className="font-medium text-slate-800 truncate">{successData.name}</dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <dt className="text-slate-500">
                  {isSw ? 'Risiti' : 'Receipt Email'}
                </dt>
                <dd className="font-medium text-slate-800 truncate">{successData.email}</dd>
              </div>
            </dl>

            <div className="space-y-2.5">
              {successData.authorizationUrl && (
                <a
                  href={successData.authorizationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-xs transition-colors flex items-center justify-center gap-2 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
                >
                  <span>
                    {isSw ? 'Endelea Kwenye Malipo Salama' : 'Continue to Secure Checkout'}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}

              <button
                type="button"
                onClick={() => {
                  setSuccessData(null);
                  onClose();
                }}
                className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl font-semibold text-xs transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                  successData.authorizationUrl
                    ? 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                    : 'bg-teal-700 hover:bg-teal-800 text-white'
                }`}
              >
                {isSw ? 'Rudi Kwenye Jukwaa' : 'Back to Platform'}
              </button>
            </div>
          </div>
        ) : (
          /* Clean Donation Form */
          <form onSubmit={handleDonate} className="flex flex-col max-h-[80vh]">
            <div className="px-6 py-5 space-y-5 overflow-y-auto flex-1">
              <p className="text-xs text-slate-600 leading-relaxed">
                {isSw
                  ? 'Michango yote huenda moja kwa moja kwenye gharama za seva, hifadhidata, na huduma za umma bila ada kwa wananchi.'
                  : '100% of contributions go directly toward server hosting, database capacity, and keeping civic reporting free for every Kenyan.'}
              </p>

              {/* Amount Selection */}
              <div className="space-y-2.5">
                <span className="block text-xs font-semibold text-slate-800">
                  {isSw ? 'Chagua Kiasi (KES)' : 'Choose Amount (KES)'}
                </span>

                <div className="grid grid-cols-3 gap-2">
                  {PRESET_AMOUNTS.map((amt) => {
                    const isSelected = !isCustom && selectedAmount === amt;
                    return (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => {
                          setSelectedAmount(amt);
                          setIsCustom(false);
                        }}
                        className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold tabular-nums transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                          isSelected
                            ? 'bg-teal-700 text-white border-teal-700'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        KES {amt.toLocaleString()}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setIsCustom(true)}
                    className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                      isCustom
                        ? 'bg-teal-700 text-white border-teal-700'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {isSw ? 'Kingine' : 'Custom'}
                  </button>
                </div>

                {isCustom && (
                  <div className="relative pt-1">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 mt-0.5 text-xs font-semibold text-slate-400">
                      KES
                    </span>
                    <input
                      type="number"
                      min="50"
                      step="50"
                      placeholder="1500"
                      autoFocus
                      value={customAmount}
                      onChange={(e) => setCustomAmount(e.target.value)}
                      className="w-full min-h-[42px] pl-12 pr-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
                    />
                  </div>
                )}
              </div>

              {/* Supporter Details */}
              <div className="space-y-3 pt-1 border-t border-slate-100">
                <div>
                  <label
                    htmlFor="support-email"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    {isSw ? 'Barua pepe kwa risiti' : 'Email for receipt'}
                  </label>
                  <input
                    id="support-email"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 transition-colors"
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="support-name"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    {isSw ? 'Jina lako (hiari)' : 'Your name (optional)'}
                  </label>
                  <input
                    id="support-name"
                    type="text"
                    placeholder={isSw ? 'Mkenya Mzalendo' : 'Citizen Supporter'}
                    value={donorName}
                    onChange={(e) => setDonorName(e.target.value)}
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 transition-colors"
                  />
                </div>

                {showNoteField ? (
                  <div>
                    <label
                      htmlFor="support-note"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      {isSw ? 'Ujumbe mfupi (hiari)' : 'Short message (optional)'}
                    </label>
                    <input
                      id="support-note"
                      type="text"
                      placeholder={isSw ? 'Kazi nzuri...' : 'Keep up the transparency work'}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 transition-colors"
                    />
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowNoteField(true)}
                    className="text-xs font-medium text-teal-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded"
                  >
                    + {isSw ? 'Ongeza ujumbe mfupi (hiari)' : 'Add an optional message'}
                  </button>
                )}
              </div>
            </div>

            {/* Clean Footer & Primary Action */}
            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/60 space-y-3 shrink-0">
              {errorMessage && (
                <p
                  role="alert"
                  className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2"
                >
                  {errorMessage}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{isSw ? 'Inaunganisha...' : 'Processing...'}</span>
                  </>
                ) : (
                  <span>
                    {isSw
                      ? `Changa KES ${effectiveAmount.toLocaleString()}`
                      : `Donate KES ${effectiveAmount.toLocaleString()}`}
                  </span>
                )}
              </button>

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
                <Lock className="w-3 h-3 text-teal-700 shrink-0" />
                <span>
                  {isSw
                    ? 'M-Pesa · Kadi · Benki · Malipo Salama'
                    : 'M-Pesa · Card · Bank · Encrypted Checkout'}
                </span>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
