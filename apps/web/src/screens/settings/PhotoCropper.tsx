import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Cropper, { type Area } from 'react-easy-crop';
import { cropPhoto } from '../../lib/image';

const css = `
.photo-crop{position:absolute;inset:0;z-index:30;display:flex;flex-direction:column;background:var(--ink);color:var(--bg);font-family:var(--font-body)}
.photo-crop header,.photo-crop footer{display:flex;align-items:center;gap:12px;padding:12px 16px}
.photo-crop header{padding-top:calc(var(--sb) + 12px)}
.photo-crop footer{flex-direction:column;align-items:stretch;padding-bottom:calc(var(--sab) + 16px)}
.photo-crop h2{flex:1;min-width:0;margin:0;text-align:center;font-family:var(--font-display);font-size:22px;line-height:28px;font-weight:400;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.photo-crop .area{position:relative;flex:1;min-height:0}
.photo-crop .row{display:flex;align-items:center;gap:12px}
.photo-crop input[type=range]{flex:1;accent-color:var(--gold);height:44px}
.photo-crop .btn{min-height:44px;padding:0 16px;border-radius:12px;border:1px solid color-mix(in srgb,var(--bg) 30%,transparent);background:transparent;color:var(--bg);font:600 16px var(--font-body);cursor:pointer}
.photo-crop .btn.main{background:var(--bg);color:var(--ink);border-color:var(--bg)}
.photo-crop .btn:disabled{opacity:.5}
.photo-crop .icon{width:44px;padding:0;display:grid;place-items:center}
.photo-crop :focus-visible{outline:2px solid var(--gold);outline-offset:2px}
@media (max-width:359px){.photo-crop header{gap:8px;padding-left:12px;padding-right:12px}.photo-crop header .btn{padding:0 10px;font-size:14px}.photo-crop h2{font-size:18px}}
.photo-crop p{margin:0;text-align:center;font-size:14px;color:color-mix(in srgb,var(--bg) 75%,transparent)}
`;

type Props = { src: string; onDone: (photo: Blob) => void; onCancel: () => void };

/** "Adjust photo": move, zoom and turn the photo inside the round frame, then send only that square. */
export default function PhotoCropper({ src, onDone, onCancel }: Props) {
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const { t } = useTranslation();
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [busy, setBusy] = useState(false);
  const area = useRef<Area | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
      if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(4, z + 0.2));
      if (e.key === '-') setZoom((z) => Math.max(1, z - 0.2));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const use = async () => {
    if (!area.current) return;
    setBusy(true);
    try {
      onDone(await cropPhoto(src, area.current, rotation));
    } catch {
      setBusy(false);
    }
  };

  return (
    <div className="photo-crop" role="dialog" aria-modal="true" aria-labelledby="photo-crop-title">
      <style href="photo-crop" precedence="components">{css}</style>
      <header>
        <button className="btn" onClick={onCancel}>{t('common.cancel')}</button>
        <h2 id="photo-crop-title">{t('cropper.title')}</h2>
        <button className="btn main" onClick={use} disabled={busy}>{t(busy ? 'common.saving' : 'cropper.use')}</button>
      </header>
      <div className="area">
        <Cropper
          image={src}
          crop={crop}
          zoom={zoom}
          rotation={rotation}
          aspect={1}
          minZoom={1}
          maxZoom={4}
          cropShape="round"
          showGrid={false}
          objectFit="contain"
          onCropChange={setCrop}
          onZoomChange={setZoom}
          onCropComplete={(_, pixels) => (area.current = pixels)}
          mediaProps={{ alt: t('cropper.alt') }}
          cropperProps={{ 'aria-label': t('cropper.frame') } as never}
          keyboardStep={8}
        />
      </div>
      <footer>
        <div className="row">
          <button className="btn icon" onClick={() => setZoom((z) => Math.max(1, z - 0.2))} aria-label={t('cropper.zoomOut')}>−</button>
          <input type="range" min={1} max={4} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} aria-label={t('cropper.zoom')} />
          <button className="btn icon" onClick={() => setZoom((z) => Math.min(4, z + 0.2))} aria-label={t('cropper.zoomIn')}>+</button>
          <button className="btn icon" onClick={() => setRotation((r) => (r + 90) % 360)} aria-label={t('cropper.turn')}>
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />
            </svg>
          </button>
        </div>
        <p>{t('cropper.hint')}</p>
      </footer>
    </div>
  );
}
