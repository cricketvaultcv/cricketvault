import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Loader2, Smartphone, Users, X } from 'lucide-react';
import { Logo } from '../../components/common/Logo';
import { apiClient, apiErrorMessage } from '../../services/api';

export const VerifyPhonePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState(searchParams.get('email') || '');
  const phone = searchParams.get('phone') || '';
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState('');
  const [resendMessage, setResendMessage] = useState('');
  const [communityInviteUrl, setCommunityInviteUrl] = useState('');
  const [showCommunityInvite, setShowCommunityInvite] = useState(false);

  const verify = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { data } = await apiClient.post('/auth/phone-verification/verify', { email, otp });
      setVerified(true);
      if (typeof data.communityInviteUrl === 'string' && data.communityInviteUrl) {
        setCommunityInviteUrl(data.communityInviteUrl);
        setShowCommunityInvite(true);
      }
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    setLoading(true);
    setError('');
    setResendMessage('');
    try {
      const { data } = await apiClient.post('/auth/phone-verification/resend', { email });
      setResendMessage(data.message);
    } catch (requestError) {
      setError(apiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#071420] p-4 text-slate-100">
      <section className="w-full max-w-md rounded-3xl border border-slate-800 bg-[#0F172A] p-8 text-center shadow-2xl">
        <Logo variant="light" className="justify-center" />
        {verified ? (
          <>
            <CheckCircle2 className="mx-auto mt-8 h-12 w-12 text-[#00BFA6]" />
            <h1 className="mt-4 text-xl font-extrabold">Mobile number verified</h1>
            <p className="mt-2 text-sm text-slate-400">Your player account is active. Sign in to continue.</p>
            <Link to="/login" className="mt-6 inline-block rounded-xl bg-[#00BFA6] px-5 py-3 text-sm font-bold text-[#0F172A]">
              Sign in
            </Link>
          </>
        ) : (
          <>
            <Smartphone className="mx-auto mt-8 h-12 w-12 text-[#00BFA6]" />
            <h1 className="mt-4 text-xl font-extrabold">Verify your mobile number</h1>
            <p className="mt-2 text-sm text-slate-400">
              Enter the 6-digit SMS code sent to {phone || 'your mobile number'}. It expires in 10 minutes.
            </p>
            <form onSubmit={verify} className="mt-6 space-y-4 text-left">
              <label htmlFor="signup-email" className="block text-xs font-semibold text-slate-300">Signup email</label>
              <input
                id="signup-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-sm text-white"
                placeholder="name@example.com"
              />
              <label htmlFor="phone-otp" className="block text-xs font-semibold text-slate-300">SMS verification code</label>
              <input
                id="phone-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                value={otp}
                onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-3 text-center text-lg tracking-[0.5em] text-white"
                placeholder="000000"
              />
              {error && <p className="text-sm text-rose-300" role="alert">{error}</p>}
              <button disabled={loading} className="w-full rounded-xl bg-[#00BFA6] px-4 py-3 text-sm font-bold text-[#0F172A] disabled:opacity-60">
                {loading ? <Loader2 className="mx-auto h-5 w-5 animate-spin" /> : 'Verify mobile number'}
              </button>
            </form>
            <button type="button" disabled={loading || !email} onClick={resend} className="mt-4 text-sm font-semibold text-[#00BFA6] disabled:opacity-50">
              Send a new SMS code
            </button>
            {resendMessage && <p className="mt-2 text-xs text-slate-400" role="status">{resendMessage}</p>}
            <div className="mt-5">
              <Link to="/login" className="text-sm text-slate-400 hover:text-white">Return to sign in</Link>
            </div>
          </>
        )}
      </section>
      {showCommunityInvite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <section role="dialog" aria-modal="true" className="w-full max-w-md rounded-3xl bg-white p-6 text-slate-800 shadow-2xl">
            <div className="flex items-start justify-between"><div className="rounded-xl bg-emerald-100 p-3 text-emerald-700"><Users className="h-6 w-6" /></div><button onClick={() => setShowCommunityInvite(false)} className="text-slate-500"><X className="h-5 w-5" /></button></div>
            <h2 className="mt-4 text-xl font-extrabold">Join the CricketVault community</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">Get live-session updates, practice discussions, and community support from fellow cricketers.</p>
            <div className="mt-5 flex gap-3"><a href={communityInviteUrl} target="_blank" rel="noopener noreferrer" className="rounded-xl bg-[#00BFA6] px-4 py-3 text-sm font-bold text-[#0F172A]">Join community</a><button onClick={() => setShowCommunityInvite(false)} className="rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold">Maybe later</button></div>
          </section>
        </div>
      )}
    </main>
  );
};
