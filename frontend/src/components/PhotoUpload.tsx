'use client';

import { useRef, useState } from 'react';
import CropModal from './CropModal';
import { uploadPhoto, resolvePhotoUrl } from '@/lib/api';

interface Props {
  photoUrl: string | null;
  name: string;
  onUploadComplete: (relPath: string) => void;
  onError: (msg: string) => void;
}

const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

export default function PhotoUpload({ photoUrl, name, onUploadComplete, onError }: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const initial = name.trim()[0]?.toUpperCase() ?? '?';
  const displayUrl = resolvePhotoUrl(photoUrl);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ACCEPTED.includes(file.type)) {
      onError('Please choose a JPG, PNG, or WEBP image.');
      return;
    }
    if (file.size > MAX_BYTES) {
      onError('File is too large — maximum size is 5 MB.');
      return;
    }

    setCropSrc(URL.createObjectURL(file));
  }

  async function handleCropConfirm(blob: Blob) {
    setCropSrc((prev) => { if (prev) URL.revokeObjectURL(prev); return null; });
    setProgress(0);
    try {
      const { url } = await uploadPhoto(blob, setProgress);
      onUploadComplete(url);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setProgress(null);
    }
  }

  function handleCropClose() {
    setCropSrc((prev) => { if (prev) URL.revokeObjectURL(prev); return null; });
  }

  return (
    <>
      {/* Avatar with camera overlay */}
      <div
        className="relative flex-shrink-0 group cursor-pointer"
        onClick={() => fileInputRef.current?.click()}
        title="Change photo"
      >
        {displayUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={displayUrl}
            alt={name}
            className="w-16 h-16 rounded-2xl object-cover border-2 border-electric/30"
          />
        ) : (
          <div className="w-16 h-16 rounded-2xl bg-electric/10 border-2 border-electric/30 flex items-center justify-center text-electric text-2xl font-bold select-none">
            {initial}
          </div>
        )}

        {/* Camera overlay */}
        <div className="absolute inset-0 rounded-2xl bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
            <circle cx="12" cy="13" r="4" />
          </svg>
        </div>

        {/* Upload progress ring */}
        {progress !== null && (
          <div className="absolute inset-0 rounded-2xl bg-black/70 flex items-center justify-center">
            <span className="text-white text-xs font-semibold tabular-nums">{progress}%</span>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp"
          className="hidden"
          onChange={handleFileChange}
        />
      </div>

      {/* Progress bar (below avatar) */}
      {progress !== null && (
        <div className="absolute left-0 right-0 bottom-0 h-0.5 bg-navy-border rounded-b-2xl overflow-hidden">
          <div
            className="h-full bg-electric transition-all duration-200"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {cropSrc && (
        <CropModal
          imageSrc={cropSrc}
          onConfirm={handleCropConfirm}
          onClose={handleCropClose}
        />
      )}
    </>
  );
}
