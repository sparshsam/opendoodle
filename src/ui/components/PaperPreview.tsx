import { useEffect, useRef } from 'react';
import { getPaper, getPaperTexture, type PaperDef } from '../../engine/content/papers';

/** Small canvas preview of a paper's procedural texture. */
export function PaperPreview({
  paperId,
  size = 72,
  className,
  label,
}: {
  paperId: string;
  size?: number;
  className?: string;
  label?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const paper: PaperDef = getPaper(paperId);
    const tex = getPaperTexture(paper).image;
    const out = new ImageData(size, size);
    const step = tex.width / size;
    for (let y = 0; y < size; y++) {
      const sy = Math.floor(y * step);
      for (let x = 0; x < size; x++) {
        const sx = Math.floor(x * step);
        const si = (sy * tex.width + sx) * 4;
        const di = (y * size + x) * 4;
        out.data[di] = tex.data[si];
        out.data[di + 1] = tex.data[si + 1];
        out.data[di + 2] = tex.data[si + 2];
        out.data[di + 3] = 255;
      }
    }
    ctx.putImageData(out, 0, 0);
  }, [paperId, size]);
  return (
    <canvas
      ref={ref}
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label={label ?? `${getPaper(paperId).name} paper preview`}
    />
  );
}
