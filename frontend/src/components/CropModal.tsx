'use client';

import { useCallback, useRef, useState } from 'react';
import ReactCrop, {
  type Crop,
  type PixelCrop,
  centerCrop,
  makeAspectCrop,
} from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';

interface Props {
  imageSrc: string;
  onConfirm: (blob: Blob) => void;
  onClose: () => void;
}

function centerSquareCrop(w: number, h: number): Crop {
  return centerCrop(makeAspectCrop({ unit: '%', width: 80 }, 1, w, h), w, h);
}

/**
 * Crops the image to a 400×400 JPEG blob.
 * Uses image.width (the current CSS rendered width) so zoom via CSS width scaling works correctly.
 */
function cropToBlob(image: HTMLImageElement, crop: PixelCrop): Promise<Blob> {
  const OUTPUT = 400;
  const canvas = document.createElement('canvas');
  canvas.width = OUTPUT;
  canvas.height = OUTPUT;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';

  // image.width reflects the CSS width (includes zoom scaling).
  const scaleX = image.naturalWidth / image.width;
  const scaleY = image.naturalHeight / image.height;

  ctx.drawImage(
    image,
    crop.x * scaleX,
    crop.y * scaleY,
    crop.width * scaleX,
    crop.height * scaleY,
    0, 0, OUTPUT, OUTPUT,
  );

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Canvas export failed'))),
      'image/jpeg',
      0.92,
    ),
  );
}

export default function CropModal({ imageSrc, onConfirm, onClose }: Props) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [crop, setCrop] = useState<Crop>();
  const [completedCrop, setCompletedCrop] = useState<PixelCrop>();
  const [zoom, setZoom] = useState(1);
  const [working, setWorking] = useState(false);

  // Natural image dimensions captured on load to compute base display width
  const naturalRef = useRef({ w: 0, h: 0 });

  const onImageLoad = useCallback((e: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth, naturalHeight, width, height } = e.currentTarget;
    naturalRef.current = { w: naturalWidth, h: naturalHeight };
    setCrop(centerSquareCrop(width, height));
  }, []);

  async function handleConfirm() {
    if (!imgRef.current || !completedCrop) return;
    setWorking(true);
    try {
      const blob = await cropToBlob(imgRef.current, completedCrop);
      onConfirm(blob);
    } finally {
      setWorking(false);
    }
  }

  // Base display width is capped at 340px; zoom multiplies it so the image
  // grows inside the ReactCrop container, giving a true zoom-in effect.
  const BASE_WIDTH = 340;
  const imgDisplayWidth = Math.round(BASE_WIDTH * zoom);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="bg-navy-surface border border-navy-border rounded-2xl p-6 w-full max-w-md shadow-2xl">
        <h2 className="text-white font-semibold text-base mb-4">Crop Photo</h2>

        {/* Crop area — overflow hidden so zoomed image is clipped to box */}
        <div
          className="flex justify-center rounded-xl overflow-hidden bg-black/40 mb-4"
          style={{ maxHeight: '55vh', overflow: 'hidden' }}
        >
          <div style={{ overflow: 'auto', maxHeight: '55vh' }}>
            <ReactCrop
              crop={crop}
              onChange={(c) => setCrop(c)}
              onComplete={(c) => setCompletedCrop(c)}
              aspect={1}
              circularCrop
              minWidth={60}
              minHeight={60}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={imgRef}
                src={imageSrc}
                alt="Crop preview"
                onLoad={onImageLoad}
                style={{ width: imgDisplayWidth, display: 'block', height: 'auto' }}
              />
            </ReactCrop>
          </div>
        </div>

        {/* Zoom slider */}
        <div className="mb-5">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-slate-400 text-xs">Zoom</span>
            <span className="text-slate-500 text-xs tabular-nums">{zoom.toFixed(1)}×</span>
          </div>
          <input
            type="range"
            min={1}
            max={3}
            step={0.05}
            value={zoom}
            onChange={(e) => {
              setZoom(Number(e.target.value));
              // Re-center crop when zooming so selection stays in view
              if (imgRef.current) {
                const newW = BASE_WIDTH * Number(e.target.value);
                setCrop(centerSquareCrop(newW, newW));
              }
            }}
            className="w-full accent-electric cursor-pointer"
          />
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={onClose}
            disabled={working}
            className="flex-1 py-2.5 rounded-xl border border-navy-border text-slate-400 hover:text-white text-sm font-medium transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={!completedCrop || working}
            className="flex-1 py-2.5 rounded-xl bg-electric hover:bg-electric-dark text-white text-sm font-semibold transition-colors disabled:opacity-40"
          >
            {working ? 'Processing…' : 'Use Photo'}
          </button>
        </div>
      </div>
    </div>
  );
}
