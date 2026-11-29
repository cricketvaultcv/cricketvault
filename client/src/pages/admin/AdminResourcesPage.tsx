import React, { useState } from 'react';
import { DashboardLayout } from '../../components/layout/DashboardLayout';
import { useApp } from '../../context/AppContext';
import { BookOpen, Plus, Trash2, FileUp, ImagePlus, Images, Link as LinkIcon } from 'lucide-react';
import { CricketResource } from '../../types';
import { notify } from '../../services/toast';

export const AdminResourcesPage: React.FC = () => {
  const { resources, addResource, deleteResource, currentUser } = useApp();
  const [showAddModal, setShowAddModal] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CricketResource['category']>('Batting');
  const [price, setPrice] = useState(99);
  const [isFree, setIsFree] = useState(false);
  const [author, setAuthor] = useState('');
  const [description, setDescription] = useState('');
  const [externalBookUrl, setExternalBookUrl] = useState('');
  const [ebookFile, setEbookFile] = useState<File | undefined>();
  const [coverFile, setCoverFile] = useState<File | undefined>();
  const [previewFiles, setPreviewFiles] = useState<File[]>([]);
  const inputClass = 'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-800 outline-none transition focus:border-[#00BFA6] focus:ring-2 focus:ring-[#00BFA6]/15 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400';
  const fileBoxClass = 'block cursor-pointer rounded-xl border border-dashed border-slate-300 bg-white p-3 transition hover:border-[#00BFA6] hover:bg-emerald-50/30';

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || (!ebookFile && !externalBookUrl.trim())) return;

    try {
      await addResource({
      title,
      category,
      price: isFree ? 0 : price,
      isFree,
      level: 'All Levels',
      rating: 0,
      reviewsCount: 0,
      description,
      coverImage: '',
      previewPageUrls: [],
      author: author.trim() || currentUser?.name || '',
      whatInside: [],
      ebookFile,
      coverFile,
      previewFiles,
      externalBookUrl: externalBookUrl.trim() || undefined,
      });

      setShowAddModal(false);
      setTitle('');
      setDescription('');
      setExternalBookUrl('');
      setEbookFile(undefined);
      setCoverFile(undefined);
      setPreviewFiles([]);
    } catch (error) {
      notify.error(error instanceof Error ? error.message : 'Unable to publish resource.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteResource(id);
    } catch (error) {
      notify.error(error instanceof Error ? error.message : 'Unable to delete resource.');
    }
  };

  return (
    <DashboardLayout role="admin">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">Training Resources Manager</h1>
            <p className="text-xs text-slate-500 mt-1">
              Publish and maintain official e-books, drill guides, and downloadable resources.
            </p>
          </div>

          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2.5 rounded-xl bg-[#00BFA6] hover:bg-[#00D6BA] text-[#0F172A] font-extrabold text-xs flex items-center gap-2 self-start sm:self-auto shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Publish New Resource</span>
          </button>
        </div>

        {/* Resources Table */}
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                <tr>
                  <th className="p-4">Resource</th>
                  <th className="p-4">Category</th>
                  <th className="p-4">Author</th>
                  <th className="p-4">Price</th>
                  <th className="p-4">Rating</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {resources.map((res) => (
                  <tr key={res.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="p-4 flex items-center gap-3">
                      <img src={res.coverImage} alt={res.title} className="w-12 h-10 rounded-lg object-cover" />
                      <div className="font-bold text-slate-900 max-w-xs truncate">{res.title}</div>
                    </td>
                    <td className="p-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                        {res.category}
                      </span>
                    </td>
                    <td className="p-4 text-slate-600">{res.author}</td>
                    <td className="p-4 font-bold text-slate-900">
                      {res.isFree ? 'Free' : `₹${res.price}`}
                    </td>
                    <td className="p-4 text-amber-500 font-bold">★ {res.rating}</td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => handleDelete(res.id)}
                        className="p-1 text-slate-400 hover:text-rose-600"
                        title="Delete Resource"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Add Resource Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" onClick={() => setShowAddModal(false)} />
          <div className="relative z-50 flex max-h-[calc(100vh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="border-b border-slate-100 px-6 py-5">
              <h3 className="text-lg font-extrabold text-slate-900">Publish New Cricket Resource</h3>
              <p className="mt-1 text-xs text-slate-500">Upload a PDF or add an external e-book link. Cover and preview images are optional.</p>
            </div>
            <form onSubmit={handleCreate} className="space-y-5 overflow-y-auto px-6 py-5 text-xs">
              <div>
                <label className="mb-1.5 block font-bold text-slate-700">Resource Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Masterclass on Playing Spin"
                  className={inputClass}
                />
              </div>

              <section className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                <div className="flex items-center gap-2"><FileUp className="h-4 w-4 text-[#00BFA6]" /><p className="font-extrabold text-slate-800">E-book file or external link</p></div>
                <p className="text-[11px] text-slate-500">Choose a PDF file or provide an external e-book URL. At least one is required.</p>
                <label className={fileBoxClass}><span className="flex items-center gap-2 font-bold text-slate-700"><FileUp className="h-4 w-4 text-slate-500" />Upload PDF</span><span className="mt-1 block truncate text-[11px] text-slate-500">{ebookFile?.name || 'No file selected'}</span><input type="file" accept="application/pdf" className="sr-only" onChange={(event) => setEbookFile(event.target.files?.[0])} /></label>
                <p className="text-center text-[10px] text-slate-400">or</p>
                <input type="url" value={externalBookUrl} onChange={(event) => setExternalBookUrl(event.target.value)} placeholder="https://… external book link" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                <div className="grid gap-3 sm:grid-cols-2"><label className={fileBoxClass}><span className="flex items-center gap-2 font-bold text-slate-700"><ImagePlus className="h-4 w-4 text-slate-500" />Cover image</span><span className="mt-1 block truncate text-[11px] text-slate-500">{coverFile?.name || 'PNG, JPG, or WEBP'}</span><input type="file" accept="image/*" className="sr-only" onChange={(event) => setCoverFile(event.target.files?.[0])} /></label><label className={fileBoxClass}><span className="flex items-center gap-2 font-bold text-slate-700"><Images className="h-4 w-4 text-slate-500" />Preview pages</span><span className="mt-1 block text-[11px] text-slate-500">{previewFiles.length ? `${previewFiles.length} selected` : 'Up to 4 images'}</span><input type="file" accept="image/*" multiple className="sr-only" onChange={(event) => setPreviewFiles(Array.from(event.target.files || []).slice(0, 4))} /></label></div>
              </section>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as any)}
                    className={inputClass}
                  >
                    <option value="Batting">Batting</option>
                    <option value="Bowling">Bowling</option>
                    <option value="Fielding">Fielding</option>
                    <option value="Wicketkeeping">Wicketkeeping</option>
                    <option value="Fitness">Fitness</option>
                    <option value="Home Practice">Home Practice</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Price (₹ INR)</label>
                  <input
                    type="number"
                    disabled={isFree}
                    value={price}
                    onChange={(e) => setPrice(Number(e.target.value))}
                    className={inputClass}
                  />
                  <label className="inline-flex items-center gap-1.5 mt-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isFree}
                      onChange={(e) => setIsFree(e.target.checked)}
                      className="accent-[#00BFA6]"
                    />
                    <span>Offer as Free Resource</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Author Coach</label>
                <input
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Summary of drills, techniques, and practice tips..."
                  className={`${inputClass} min-h-24 resize-y`}
                />
              </div>

              <div className="sticky bottom-0 -mx-6 flex gap-2 border-t border-slate-100 bg-white px-6 pt-4">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#00BFA6] text-[#0F172A] font-bold"
                >
                  Publish Resource
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};
