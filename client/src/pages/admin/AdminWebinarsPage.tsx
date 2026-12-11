import React, { useEffect, useState } from 'react';
import { CalendarDays, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { apiClient, apiErrorMessage } from '../../services/api';
import { notify } from '../../services/toast';
import { WebinarRole } from '../../types';

interface AdminWebinar {
  _id: string;
  title: string;
  startsAt: string;
  durationMinutes: number;
  pricePaise: number;
  role: WebinarRole;
  coachName: string;
  description: string;
  zoomLink: string;
  coverImageUrl: string;
  coverImagePublicId: string;
  published: boolean;
  registrationCounts: { total: number; verified: number };
}

interface WebinarForm {
  id?: string;
  title: string;
  dateTime: string;
  durationMinutes: number;
  price: string;
  role: WebinarRole;
  coachName: string;
  description: string;
  zoomLink: string;
  coverImageUrl: string;
  coverImagePublicId: string;
  coverFile?: File;
  published: boolean;
}

const roleOptions: Array<{ value: WebinarRole; label: string }> = [
  { value: 'BATTING', label: 'Batting' },
  { value: 'BOWLING', label: 'Bowling' },
  { value: 'FIELDING', label: 'Fielding' },
  { value: 'WICKETKEEPING', label: 'Wicketkeeping' },
  { value: 'FITNESS', label: 'Fitness' },
  { value: 'GENERAL', label: 'General' },
];

const inputClass = 'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-[#00BFA6] focus:ring-2 focus:ring-[#00BFA6]/15';

const toIstInput = (value: string) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(value));
  const part = (type: string) => parts.find((item) => item.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}`;
};

const fromIstInput = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return '';
  const date = new Date(`${value}:00+05:30`);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
};

const formatDate = (value: string) =>
  new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(value));

export const AdminWebinarsPage: React.FC = () => {
  const [webinars, setWebinars] = useState<AdminWebinar[]>([]);
  const [form, setForm] = useState<WebinarForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const loadWebinars = async () => {
    const response = await apiClient.get<{ webinars: AdminWebinar[] }>('/admin/webinars');
    setWebinars(response.data.webinars);
  };

  useEffect(() => {
    loadWebinars()
      .catch((error) => notify.error(apiErrorMessage(error)))
      .finally(() => setLoading(false));
  }, []);

  const editWebinar = (webinar?: AdminWebinar) => {
    setForm(webinar
      ? {
          id: webinar._id,
          title: webinar.title,
          dateTime: toIstInput(webinar.startsAt),
          durationMinutes: webinar.durationMinutes,
          price: (webinar.pricePaise / 100).toString(),
          role: webinar.role,
          coachName: webinar.coachName,
          description: webinar.description,
          zoomLink: webinar.zoomLink,
          coverImageUrl: webinar.coverImageUrl,
          coverImagePublicId: webinar.coverImagePublicId,
          published: webinar.published,
        }
      : {
          title: '',
          dateTime: '',
          durationMinutes: 60,
          price: '0',
          role: 'BATTING',
          coachName: '',
          description: '',
          zoomLink: '',
          coverImageUrl: '',
          coverImagePublicId: '',
          published: true,
        });
  };

  const saveWebinar = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form) return;
    const startsAt = fromIstInput(form.dateTime);
    const price = Number(form.price);
    const pricePaise = Math.round(price * 100);
    if (!startsAt || !Number.isSafeInteger(pricePaise) || pricePaise < 0) {
      notify.error('Enter a valid date, time, and non-negative price.');
      return;
    }
    if (!form.id && !form.coverFile) {
      notify.error('Choose a cover image for the webinar.');
      return;
    }
    setBusy(true);
    try {
      let cover = {
        secureUrl: form.coverImageUrl,
        publicId: form.coverImagePublicId,
      };
      if (form.coverFile) {
        const upload = new FormData();
        upload.append('cover', form.coverFile);
        const response = await apiClient.post('/admin/webinars/assets', upload);
        cover = response.data.cover;
      }
      const payload = {
        title: form.title.trim(),
        startsAt,
        durationMinutes: Number(form.durationMinutes),
        pricePaise,
        role: form.role,
        coachName: form.coachName.trim(),
        description: form.description.trim(),
        zoomLink: form.zoomLink.trim(),
        coverImageUrl: cover.secureUrl,
        coverImagePublicId: cover.publicId,
        published: form.published,
      };
      if (form.id) await apiClient.patch(`/admin/webinars/${form.id}`, payload);
      else await apiClient.post('/admin/webinars', payload);
      await loadWebinars();
      setForm(null);
      notify.success(form.id ? 'Webinar updated.' : 'Webinar created.');
    } catch (error) {
      notify.error(apiErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const deleteWebinar = async (webinar: AdminWebinar) => {
    if (!window.confirm(`Delete "${webinar.title}"? Webinars with registrations cannot be deleted.`)) return;
    try {
      await apiClient.delete(`/admin/webinars/${webinar._id}`);
      await loadWebinars();
      notify.success('Webinar deleted.');
    } catch (error) {
      notify.error(apiErrorMessage(error));
    }
  };

  return (
    <DashboardLayout role="admin">
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">Webinar Manager</h1>
            <p className="mt-1 text-xs text-slate-500">
              Create and manage webinars, schedules, payment details, and attendee access.
            </p>
          </div>
          <button
            type="button"
            onClick={() => editWebinar()}
            className="inline-flex items-center gap-2 self-start rounded-xl bg-[#00BFA6] px-4 py-2.5 text-xs font-extrabold text-[#0F172A]"
          >
            <Plus className="h-4 w-4" />
            Create webinar
          </button>
        </div>

        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="p-4">Webinar</th>
                  <th className="p-4">Focus</th>
                  <th className="p-4">Date and time (IST)</th>
                  <th className="p-4">Price</th>
                  <th className="p-4">Attendees</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr><td className="p-6 text-center text-slate-500" colSpan={6}>Loading webinars…</td></tr>
                ) : webinars.length === 0 ? (
                  <tr><td className="p-6 text-center text-slate-500" colSpan={6}>No webinars created yet.</td></tr>
                ) : webinars.map((webinar) => (
                  <tr key={webinar._id} className="hover:bg-slate-50/70">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <img src={webinar.coverImageUrl} alt="" className="h-12 w-16 rounded-lg object-cover" />
                        <div>
                          <p className="font-bold text-slate-900">{webinar.title}</p>
                          <p className="mt-1 text-[10px] text-slate-500">{webinar.coachName}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 text-slate-600">{roleOptions.find((role) => role.value === webinar.role)?.label}</td>
                    <td className="p-4 text-slate-600">{formatDate(webinar.startsAt)}</td>
                    <td className="p-4 font-bold text-slate-800">
                      {webinar.pricePaise === 0 ? 'Free' : `₹${(webinar.pricePaise / 100).toFixed(2)}`}
                    </td>
                    <td className="p-4 text-slate-600">
                      {webinar.registrationCounts.verified} / {webinar.registrationCounts.total}
                    </td>
                    <td className="p-4 text-right">
                      <button
                        type="button"
                        onClick={() => editWebinar(webinar)}
                        className="mr-3 inline-flex items-center gap-1 font-bold text-slate-600 hover:text-[#008f7d]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteWebinar(webinar)}
                        className="inline-flex items-center gap-1 font-bold text-rose-600 hover:text-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {form && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close webinar editor"
            className="fixed inset-0 bg-black/60"
            onClick={() => setForm(null)}
          />
          <form
            onSubmit={saveWebinar}
            className="relative z-10 max-h-[calc(100vh-2rem)] w-full max-w-3xl space-y-4 overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  {form.id ? 'Update webinar' : 'Create webinar'}
                </h2>
                <p className="mt-1 text-xs text-slate-500">Webinar schedule uses India Standard Time (IST).</p>
              </div>
              <button type="button" onClick={() => setForm(null)} aria-label="Close" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-1 text-xs font-bold text-slate-700 sm:col-span-2">
                Webinar title
                <input required minLength={3} maxLength={120} className={inputClass} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
              </label>
              <label className="space-y-1 text-xs font-bold text-slate-700">
                Date and time (IST)
                <input required type="datetime-local" className={inputClass} value={form.dateTime} onChange={(event) => setForm({ ...form, dateTime: event.target.value })} />
              </label>
              <label className="space-y-1 text-xs font-bold text-slate-700">
                Duration
                <select className={inputClass} value={form.durationMinutes} onChange={(event) => setForm({ ...form, durationMinutes: Number(event.target.value) })}>
                  {[30, 45, 60, 90, 120, 180, 240, 300, 360].map((minutes) => (
                    <option key={minutes} value={minutes}>{minutes} minutes</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 text-xs font-bold text-slate-700">
                Price (₹ INR, 0 for free)
                <input required type="number" min="0" step="0.01" className={inputClass} value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} />
              </label>
              <label className="space-y-1 text-xs font-bold text-slate-700">
                Focus area
                <select className={inputClass} value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value as WebinarRole })}>
                  {roleOptions.map((role) => <option key={role.value} value={role.value}>{role.label}</option>)}
                </select>
              </label>
              <label className="space-y-1 text-xs font-bold text-slate-700">
                Coach name
                <input required minLength={2} maxLength={100} className={inputClass} value={form.coachName} onChange={(event) => setForm({ ...form, coachName: event.target.value })} />
              </label>
              <label className="space-y-1 text-xs font-bold text-slate-700 sm:col-span-2">
                Description
                <textarea required minLength={10} maxLength={1200} rows={4} className={inputClass} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
              </label>
              <label className="space-y-1 text-xs font-bold text-slate-700 sm:col-span-2">
                Zoom link (HTTPS)
                <input required type="url" pattern="https://.*" className={inputClass} value={form.zoomLink} onChange={(event) => setForm({ ...form, zoomLink: event.target.value })} />
                <span className="block font-normal text-slate-500">Only registered users can access this link, starting five minutes before the webinar.</span>
              </label>
              <label className="space-y-1 text-xs font-bold text-slate-700 sm:col-span-2">
                Cover image
                <span className="flex items-center gap-2 rounded-xl border border-dashed border-slate-300 p-3 font-medium text-slate-600">
                  <Upload className="h-4 w-4 text-[#008f7d]" />
                  <span className="flex-1 truncate">{form.coverFile?.name || (form.coverImageUrl ? 'Current cover image selected' : 'Choose an image (max 8 MB)')}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/gif,image/webp"
                    required={!form.id && !form.coverImageUrl}
                    className="sr-only"
                    onChange={(event) => setForm({ ...form, coverFile: event.target.files?.[0] })}
                  />
                </span>
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input type="checkbox" checked={form.published} onChange={(event) => setForm({ ...form, published: event.target.checked })} className="accent-[#00BFA6]" />
                Publish in webinar catalog
              </label>
            </div>

            <div className="flex gap-3 border-t border-slate-100 pt-4">
              <button type="submit" disabled={busy} className="flex-1 rounded-xl bg-[#00BFA6] px-4 py-3 text-sm font-extrabold text-[#0F172A] disabled:opacity-60">
                {busy ? 'Saving…' : form.id ? 'Save changes' : 'Create webinar'}
              </button>
              <button type="button" onClick={() => setForm(null)} className="rounded-xl bg-slate-100 px-5 py-3 text-sm font-bold text-slate-700">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </DashboardLayout>
  );
};
