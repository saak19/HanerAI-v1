'use client';

import { useState } from 'react';
import { updateMyProfile, type UserProfile, type UpdateProfileData } from '@/lib/api';

interface Props {
  profile: UserProfile;
  onSaved: (updated: UserProfile) => void;
  onCancel: () => void;
}

export default function EditProfileForm({ profile, onSaved, onCancel }: Props) {
  const [form, setForm] = useState<UpdateProfileData>({
    name:  profile.name,
    bio:   profile.bio  ?? '',
    title: profile.title ?? '',
    photo: profile.photo ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function set(field: keyof UpdateProfileData, value: string) {
    setForm(prev => ({ ...prev, [field]: value }));
  }

  async function handleSave() {
    if (!form.name?.trim()) { setError('Name is required'); return; }
    setError('');
    setSaving(true);
    try {
      const updated = await updateMyProfile({
        name:  form.name?.trim()  || undefined,
        bio:   form.bio?.trim()   || undefined,
        title: form.title?.trim() || undefined,
        photo: form.photo?.trim() || undefined,
      });
      onSaved(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="bg-navy-surface border border-navy-border rounded-2xl p-6 space-y-4">
      <h3 className="text-white font-semibold">Edit Profile</h3>

      <div className="space-y-3">
        <div>
          <label className="text-xs text-slate-400 mb-1 block">Full name *</label>
          <input
            type="text"
            value={form.name}
            onChange={e => set('name', e.target.value)}
            className="w-full bg-navy border border-navy-border rounded-xl px-4 py-2.5 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-electric focus:ring-1 focus:ring-electric transition-colors"
          />
        </div>

        <div>
          <label className="text-xs text-slate-400 mb-1 block">Title / role</label>
          <input
            type="text"
            placeholder="e.g. Product Designer"
            value={form.title}
            onChange={e => set('title', e.target.value)}
            className="w-full bg-navy border border-navy-border rounded-xl px-4 py-2.5 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-electric focus:ring-1 focus:ring-electric transition-colors"
          />
        </div>

        <div>
          <label className="text-xs text-slate-400 mb-1 block">Bio</label>
          <textarea
            rows={3}
            placeholder="A short description about you…"
            value={form.bio}
            onChange={e => set('bio', e.target.value)}
            className="w-full bg-navy border border-navy-border rounded-xl px-4 py-2.5 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-electric focus:ring-1 focus:ring-electric transition-colors resize-none"
          />
        </div>

        <div>
          <label className="text-xs text-slate-400 mb-1 block">Photo URL</label>
          <input
            type="url"
            placeholder="https://…"
            value={form.photo}
            onChange={e => set('photo', e.target.value)}
            className="w-full bg-navy border border-navy-border rounded-xl px-4 py-2.5 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-electric focus:ring-1 focus:ring-electric transition-colors"
          />
        </div>
      </div>

      {error && <p className="text-red-400 text-xs">{error}</p>}

      <div className="flex gap-2 pt-1">
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex-1 py-2.5 bg-electric hover:bg-electric-dark disabled:opacity-60 text-white font-semibold rounded-xl text-sm transition-colors"
        >
          {saving ? 'Saving…' : 'Save Changes'}
        </button>
        <button
          onClick={onCancel}
          className="px-4 py-2.5 bg-navy-light hover:bg-navy-border text-slate-300 font-semibold rounded-xl text-sm transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
