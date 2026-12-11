import React, { useCallback, useEffect, useState } from 'react';
import { CalendarDays, CheckCircle2, Clock3, Link2, UserRound, X } from 'lucide-react';
import { Navbar } from '../../components/layout/Navbar';
import { Footer } from '../../components/layout/Footer';
import { useApp } from '../../context/AppContext';
import { apiClient, apiErrorMessage } from '../../services/api';
import { notify } from '../../services/toast';
import { WebinarEvent } from '../../types';

const roleLabels: Record<WebinarEvent['role'], string> = {
  BATTING: 'Batting',
  BOWLING: 'Bowling',
  FIELDING: 'Fielding',
  WICKETKEEPING: 'Wicketkeeping',
  FITNESS: 'Fitness',
  GENERAL: 'General',
};

const webinarDate = (startsAt: string) =>
  new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(startsAt));

export const WebinarsPage: React.FC = () => {
  const { currentUser, registerWebinar } = useApp();
  const [webinars, setWebinars] = useState<WebinarEvent[]>([]);
  const [selected, setSelected] = useState<WebinarEvent | null>(null);
  const [whatsappNumber, setWhatsappNumber] = useState(currentUser?.phone || '');
  const [whatsappConsent, setWhatsappConsent] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [emailVerifiedForPurchase, setEmailVerifiedForPurchase] = useState(
    Boolean(currentUser?.subscriptionEmailVerified),
  );
  const [emailOtp, setEmailOtp] = useState('');
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailOtpBusy, setEmailOtpBusy] = useState(false);
  const [emailOtpError, setEmailOtpError] = useState('');

  const loadWebinars = useCallback(async () => {
    const response = await apiClient.get<{ webinars: WebinarEvent[] }>('/webinars');
    setWebinars(response.data.webinars);
  }, []);

  useEffect(() => {
    loadWebinars()
      .catch((error) => notify.error(apiErrorMessage(error)))
      .finally(() => setLoading(false));
    const interval = window.setInterval(() => {
      loadWebinars().catch((error) => {
        console.error('Unable to refresh webinar availability:', apiErrorMessage(error));
      });
    }, 60_000);
    return () => window.clearInterval(interval);
  }, [loadWebinars]);

  const openRegistration = (webinar: WebinarEvent) => {
    setSelected(webinar);
    setWhatsappNumber(currentUser?.phone || '');
    setWhatsappConsent(false);
    setEmailVerifiedForPurchase(Boolean(currentUser?.subscriptionEmailVerified));
    setEmailOtp('');
    setEmailOtpSent(false);
    setEmailOtpError('');
  };

  const sendPurchaseEmailCode = async () => {
    setEmailOtpBusy(true);
    setEmailOtpError('');
    try {
      const { data } = await apiClient.post('/subscriptions/email-verification/request');
      if (data.verified) {
        setEmailVerifiedForPurchase(true);
        return;
      }
      setEmailOtpSent(true);
    } catch (error) {
      setEmailOtpError(apiErrorMessage(error));
    } finally {
      setEmailOtpBusy(false);
    }
  };

  const verifyPurchaseEmailCode = async () => {
    setEmailOtpBusy(true);
    setEmailOtpError('');
    try {
      await apiClient.post('/subscriptions/email-verification/verify', { otp: emailOtp });
      setEmailVerifiedForPurchase(true);
    } catch (error) {
      setEmailOtpError(apiErrorMessage(error));
    } finally {
      setEmailOtpBusy(false);
    }
  };

  const handleRegister = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected || !whatsappConsent || !whatsappNumber.trim()) return;
    if (!emailVerifiedForPurchase) {
      setEmailOtpError('Verify your email before continuing to registration.');
      return;
    }
    setSubmitting(true);
    try {
      await registerWebinar(selected.id, whatsappNumber.trim());
      await loadWebinars();
      setSelected(null);
    } catch (error) {
      notify.error(apiErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <Navbar />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8">
          <span className="text-xs font-bold uppercase tracking-wider text-[#008f7d]">
            CricketVault Academy
          </span>
          <h1 className="mt-2 text-3xl font-extrabold text-slate-900">Live Webinars</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Learn directly from cricket coaches. Webinar times are shown in India Standard Time.
          </p>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Loading webinars…
          </div>
        ) : webinars.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No webinars are available right now. Please check again soon.
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {webinars.map((webinar) => (
              <article
                key={webinar.id}
                className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="relative h-52 bg-slate-200">
                  <img
                    src={webinar.coverImageUrl}
                    alt={webinar.title}
                    className="h-full w-full object-cover"
                  />
                  <span className={`absolute right-3 top-3 rounded-full px-3 py-1 text-[11px] font-bold ${
                    webinar.status === 'ACTIVE'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-200 text-slate-700'
                  }`}>
                    {webinar.status === 'ACTIVE' ? 'Active' : 'Expired'}
                  </span>
                  <span className="absolute left-3 top-3 rounded-full bg-[#0F172A]/85 px-3 py-1 text-[11px] font-bold text-white">
                    {roleLabels[webinar.role]}
                  </span>
                </div>
                <div className="space-y-4 p-5">
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900">{webinar.title}</h2>
                    <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-600">
                      {webinar.description}
                    </p>
                  </div>
                  <div className="space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                    <div className="flex items-start gap-2">
                      <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-[#008f7d]" />
                      <span>{webinarDate(webinar.startsAt)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock3 className="h-4 w-4 shrink-0 text-[#008f7d]" />
                      <span>{webinar.durationMinutes} minutes</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <UserRound className="h-4 w-4 shrink-0 text-[#008f7d]" />
                      <span>{webinar.coachName}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-lg font-extrabold text-slate-900">
                      {webinar.pricePaise === 0 ? 'Free' : `₹${(webinar.pricePaise / 100).toFixed(2)}`}
                    </span>
                    {webinar.registrationStatus === 'VERIFIED' ? (
                      webinar.joinLink ? (
                        <a
                          href={webinar.joinLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-xl bg-[#00BFA6] px-4 py-2.5 text-xs font-extrabold text-[#0F172A]"
                        >
                          <Link2 className="h-4 w-4" />
                          Join webinar
                        </a>
                      ) : (
                        <span className="inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
                          <CheckCircle2 className="h-4 w-4" />
                          Registered
                        </span>
                      )
                    ) : (
                      <button
                        type="button"
                        disabled={webinar.status === 'EXPIRED'}
                        onClick={() => openRegistration(webinar)}
                        className="rounded-xl bg-[#00BFA6] px-4 py-2.5 text-xs font-extrabold text-[#0F172A] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                      >
                        {webinar.registrationStatus === 'PENDING'
                          ? 'Complete registration'
                          : webinar.pricePaise === 0
                            ? 'Register free'
                            : 'Register & pay'}
                      </button>
                    )}
                  </div>
                  {webinar.registrationStatus === 'VERIFIED' && !webinar.joinLink && webinar.status === 'ACTIVE' && (
                    <p className="text-[11px] text-slate-500">
                      The Zoom link will be available five minutes before the webinar starts.
                    </p>
                  )}
                  {webinar.paymentId && (
                    <p className="text-[10px] text-slate-400">Payment ID: {webinar.paymentId}</p>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
      <Footer />

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close registration"
            className="fixed inset-0 bg-black/60"
            onClick={() => setSelected(null)}
          />
          <form
            onSubmit={handleRegister}
            className="relative z-10 w-full max-w-lg space-y-5 rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-extrabold text-slate-900">Register for webinar</h2>
                <p className="mt-1 text-sm text-slate-600">{selected.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <label className="block space-y-1.5 text-xs font-bold text-slate-700">
              WhatsApp number
              <input
                type="tel"
                required
                value={whatsappNumber}
                onChange={(event) => setWhatsappNumber(event.target.value)}
                placeholder="+91 98765 43210"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm font-medium outline-none focus:border-[#00BFA6] focus:ring-2 focus:ring-[#00BFA6]/15"
              />
              <span className="block font-normal text-slate-500">
                Use an Indian mobile number. We’ll send your confirmation and event reminders here.
              </span>
            </label>
            {!emailVerifiedForPurchase && (
              <section className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <div>
                  <p className="text-xs font-extrabold text-amber-900">Verify your email to continue</p>
                  <p className="mt-1 text-[11px] leading-5 text-amber-800">
                    We’ll send a one-time code to {currentUser?.email}. This is required before webinar checkout.
                  </p>
                </div>
                {!emailOtpSent ? (
                  <button
                    type="button"
                    disabled={emailOtpBusy}
                    onClick={() => void sendPurchaseEmailCode()}
                    className="rounded-lg bg-white px-3 py-2 text-xs font-bold text-slate-800 disabled:opacity-60"
                  >
                    {emailOtpBusy ? 'Sending code…' : 'Send email code'}
                  </button>
                ) : (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]{6}"
                      maxLength={6}
                      value={emailOtp}
                      onChange={(event) => setEmailOtp(event.target.value.replace(/\D/g, ''))}
                      placeholder="6-digit code"
                      className="min-w-0 flex-1 rounded-lg border border-amber-200 px-3 py-2 text-sm outline-none focus:border-[#00BFA6]"
                    />
                    <button
                      type="button"
                      disabled={emailOtpBusy || emailOtp.length !== 6}
                      onClick={() => void verifyPurchaseEmailCode()}
                      className="rounded-lg bg-white px-3 py-2 text-xs font-bold text-slate-800 disabled:opacity-60"
                    >
                      {emailOtpBusy ? 'Verifying…' : 'Verify code'}
                    </button>
                  </div>
                )}
                {emailOtpError && <p className="text-xs text-rose-700">{emailOtpError}</p>}
              </section>
            )}
            <label className="flex items-start gap-2.5 text-xs leading-5 text-slate-600">
              <input
                type="checkbox"
                required
                checked={whatsappConsent}
                onChange={(event) => setWhatsappConsent(event.target.checked)}
                className="mt-1 accent-[#00BFA6]"
              />
              <span>
                I agree to receive webinar registration and reminder messages from CricketVault on WhatsApp.
              </span>
            </label>
            <div className="flex gap-3">
              <button
                type="submit"
                disabled={submitting || !whatsappConsent || !emailVerifiedForPurchase}
                className="flex-1 rounded-xl bg-[#00BFA6] px-4 py-3 text-sm font-extrabold text-[#0F172A] disabled:cursor-wait disabled:opacity-60"
              >
                {submitting
                  ? 'Processing…'
                  : selected.pricePaise === 0
                    ? 'Confirm registration'
                    : `Continue to payment · ₹${(selected.pricePaise / 100).toFixed(2)}`}
              </button>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-xl bg-slate-100 px-4 py-3 text-sm font-bold text-slate-700"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
