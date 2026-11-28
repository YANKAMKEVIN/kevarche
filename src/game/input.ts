import type { Camera } from '../render/camera';

export interface InputHandlers {
  /** Appui principal (outil actif ou sélection). Renvoie true si l'outil consomme le geste. */
  toolActive: () => boolean;
  down: (sx: number, sy: number) => void;
  move: (sx: number, sy: number) => void;
  up: (sx: number, sy: number) => void;
  tap: (sx: number, sy: number) => void;
  hover: (sx: number, sy: number) => void;
  key: (k: string) => void;
}

/** Souris, tactile (pincer, glisser à deux doigts) et clavier. */
export function bindInput(canvas: HTMLCanvasElement, cam: Camera, hd: InputHandlers): void {
  const pts = new Map<number, { x: number; y: number }>();
  let mode: 'none' | 'tool' | 'pan' | 'pinch' = 'none';
  let startX = 0;
  let startY = 0;
  let moved = false;
  let pinchDist = 0;
  let pinchMid = { x: 0, y: 0 };
  const local = (e: PointerEvent): { x: number; y: number } => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    const p = local(e);
    pts.set(e.pointerId, p);
    if (pts.size === 2) {
      if (mode === 'tool') hd.up(p.x, p.y);
      mode = 'pinch';
      const [a, b] = [...pts.values()] as [{ x: number; y: number }, { x: number; y: number }];
      pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      pinchMid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      return;
    }
    startX = p.x;
    startY = p.y;
    moved = false;
    if (e.button === 1 || e.button === 2) mode = 'pan';
    else if (hd.toolActive()) {
      mode = 'tool';
      hd.down(p.x, p.y);
    } else mode = 'pan';
  });

  canvas.addEventListener('pointermove', (e) => {
    const p = local(e);
    const prev = pts.get(e.pointerId);
    if (!prev) {
      hd.hover(p.x, p.y);
      return;
    }
    pts.set(e.pointerId, p);
    if (Math.hypot(p.x - startX, p.y - startY) > 6) moved = true;
    if (mode === 'pinch' && pts.size >= 2) {
      const [a, b] = [...pts.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (pinchDist > 0) cam.zoomAt(d / pinchDist, mid.x, mid.y);
      cam.pan(mid.x - pinchMid.x, mid.y - pinchMid.y);
      pinchDist = d;
      pinchMid = mid;
    } else if (mode === 'pan') {
      cam.pan(p.x - prev.x, p.y - prev.y);
    } else if (mode === 'tool') hd.move(p.x, p.y);
  });

  const end = (e: PointerEvent): void => {
    const p = local(e);
    const had = pts.delete(e.pointerId);
    if (!had) return;
    if (mode === 'tool') hd.up(p.x, p.y);
    else if (mode === 'pan' && !moved && e.button === 0) hd.tap(p.x, p.y);
    if (pts.size === 0) mode = 'none';
    else if (mode === 'pinch' && pts.size === 1) mode = 'pan';
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      cam.zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
    },
    { passive: false },
  );
  window.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    const step = 40;
    switch (e.key) {
      case 'ArrowLeft':
      case 'q':
      case 'a':
        cam.pan(step, 0);
        break;
      case 'ArrowRight':
      case 'd':
        cam.pan(-step, 0);
        break;
      case 'ArrowUp':
      case 'z':
      case 'w':
        cam.pan(0, step);
        break;
      case 'ArrowDown':
      case 's':
        cam.pan(0, -step);
        break;
      case '+':
      case '=':
        cam.zoomAt(1.15, cam.vw / 2, cam.vh / 2);
        break;
      case '-':
        cam.zoomAt(1 / 1.15, cam.vw / 2, cam.vh / 2);
        break;
      default:
        hd.key(e.key);
        return;
    }
    e.preventDefault();
  });
}
