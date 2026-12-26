import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { cropPhoto, placePhoto, type Crop } from '../avatar';

const FRAME = 264;
const STEPS: Record<string, [number, number]> = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] };

/** Lets the user choose which square of the photo is shown in the circle. */
export default function PhotoCrop({ image, onSave, onBack }: { image: HTMLImageElement; onSave: (photo: string) => void; onBack: () => void }) {
  const [crop, setCrop] = useState<Crop>({ zoom: 1, x: 0, y: 0 });
  const frame = useRef<HTMLDivElement>(null);
  // The button that was used is gone now, so the arrow keys work at once.
  useEffect(() => { frame.current?.focus(); }, []);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const place = (next: Crop) => placePhoto(image.naturalWidth, image.naturalHeight, FRAME, next);
  // Store the limited position, so moving back after hitting an edge responds at once.
  const move = (dx: number, dy: number) => setCrop((now) => { const { x, y } = place({ ...now, x: now.x + dx, y: now.y + dy }); return { ...now, x, y }; });
  const zoomTo = (zoom: number) => setCrop((now) => { const { x, y } = place({ zoom, x: now.x * zoom / now.zoom, y: now.y * zoom / now.zoom }); return { zoom, x, y }; });
  const down = (event: PointerEvent<HTMLDivElement>) => { event.currentTarget.setPointerCapture(event.pointerId); drag.current = { x: event.clientX, y: event.clientY }; };
  const dragTo = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    move(event.clientX - drag.current.x, event.clientY - drag.current.y);
    drag.current = { x: event.clientX, y: event.clientY };
  };
  const stop = () => { drag.current = null; };
  const key = (event: KeyboardEvent) => { const step = STEPS[event.key]; if (step) { event.preventDefault(); move(...step); } };
  const { w, h, x, y } = place(crop);
  return <>
    <p className="sub">Geser foto untuk mengatur posisi.</p>
    <div ref={frame} className="crop-frame" style={{ width: FRAME, height: FRAME }} tabIndex={0} role="group" aria-label="Posisi foto, geser atau pakai tombol panah" onPointerDown={down} onPointerMove={dragTo} onPointerUp={stop} onPointerCancel={stop} onKeyDown={key}>
      <img src={image.src} alt="" draggable={false} style={{ width: w, height: h, left: (FRAME - w) / 2 + x, top: (FRAME - h) / 2 + y }} />
    </div>
    <label className="crop-zoom">Perbesar<input type="range" min={1} max={3} step={0.01} value={crop.zoom} onChange={(event) => zoomTo(Number(event.target.value))} /></label>
    <div className="profile-actions"><button type="button" className="btn primary" onClick={() => onSave(cropPhoto(image, FRAME, crop))}>Simpan foto</button><button type="button" className="btn" onClick={onBack}>Batal</button></div>
  </>;
}
