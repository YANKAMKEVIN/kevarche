// Outils de mesure de la grille « top 10 mobile » : serveur de prévisualisation, tailles des cibles
// tactiles et contraste réel des textes (alpha et dégradés composés jusqu'au premier fond opaque).
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chromium } from 'playwright';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Sert dist/ sur le port donné et attend que la page servie soit bien celle de Kevarche. */
export async function serve(port) {
  const url = `http://127.0.0.1:${port}/`;
  const server = spawn(process.execPath, [join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', '--port', String(port), '--strictPort', '--host', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  const until = Date.now() + 30000;
  for (;;) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        // La machine peut héberger d'autres jeux sur le même port : on vérifie le titre de la page.
        if (!/<title>Kevarche<\/title>/.test(await res.text())) throw new Error(`le port ${port} sert un autre jeu`);
        break;
      }
    } catch (e) {
      if (String(e.message).includes('autre jeu')) {
        server.kill();
        throw e;
      }
    }
    if (Date.now() > until) {
      server.kill();
      throw new Error('le serveur de prévisualisation ne répond pas');
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return { url, stop: () => server.kill() };
}

export function launch() {
  const local = '/opt/pw-browsers/chromium';
  const opts = process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : existsSync(local) && !process.env.CI ? { executablePath: local } : {};
  return chromium.launch(opts);
}

/**
 * Exécutée dans la page : mesure toutes les cibles tactiles visibles et le contraste de chaque
 * texte visible. Le fond d'un texte est recomposé couche par couche (couleurs à alpha, dégradés :
 * chaque arrêt compte, opacité des parents) et l'on garde le pire cas. Un texte posé sans fond
 * opaque au-dessus de la carte est évalué sur une carte très claire puis très sombre.
 * `ignorer` : sélecteur des éléments en train de disparaître (fondu de sortie), non mesurés.
 */
export function mesurer(ignorer = '.toast.out') {
  const rgba = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    return [p[0], p[1], p[2], p[3] === undefined ? 1 : p[3]];
  };
  const all = (s) => [...s.matchAll(/rgba?\([^)]+\)/g)].map((m) => rgba(m[0]));
  const over = (top, bot) => [0, 1, 2].map((k) => top[k] * top[3] + bot[k] * (1 - top[3]));
  const lum = (c) => {
    const f = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  };
  const ratio = (a, b) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const CARTE = [[250, 250, 245], [18, 22, 40]];
  const uniq = (list) => [...new Map(list.map((c) => [c.map(Math.round).join(), c])).values()].slice(0, 24);
  const layers = (el, cs) => {
    if (cs.backgroundClip === 'text' || cs.webkitBackgroundClip === 'text') return [];
    const out = [];
    const bg = rgba(cs.backgroundColor);
    if (bg && bg[3] > 0) out.push([bg]);
    if (cs.backgroundImage.includes('gradient')) out.push(all(cs.backgroundImage));
    return out;
  };
  /** Couleurs opaques possibles de la surface de `el` (son fond posé sur ce qu'il y a derrière). */
  const surface = (el) => {
    if (!el || el === document.documentElement) return { cols: CARTE, carte: true };
    const cs = getComputedStyle(el);
    const below = el.id === 'ui' || el === document.body ? { cols: CARTE, carte: true } : surface(el.parentElement);
    let cols = below.cols;
    let carte = below.carte;
    for (const layer of layers(el, cs)) {
      if (layer.every((c) => c[3] >= 0.999)) carte = false;
      cols = uniq(layer.flatMap((c) => cols.map((b) => over(c, b))));
    }
    const op = Number(cs.opacity);
    if (op < 1) cols = uniq(cols.flatMap((c) => below.cols.map((b) => over([...c, op], b))));
    return { cols, carte };
  };
  const shown = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    if (r.width < 1 || r.height < 1 || cs.visibility === 'hidden' || cs.display === 'none') return false;
    if (r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) return false;
    for (let p = el; p; p = p.parentElement) if (getComputedStyle(p).display === 'none') return false;
    return true;
  };
  const name = (el) => {
    const id = el.getAttribute('data-testid');
    return `${el.tagName.toLowerCase()}${id ? `[${id}]` : el.className && typeof el.className === 'string' ? `.${el.className.trim().split(/\s+/).join('.')}` : ''}`;
  };
  const cibles = [];
  for (const el of document.querySelectorAll('#ui button, #ui a, #ui input, #ui select, #ui [role=button]')) {
    if (!shown(el)) continue;
    const r = el.getBoundingClientRect();
    cibles.push({ nom: name(el), texte: (el.textContent || el.getAttribute('title') || '').trim().slice(0, 30), w: Math.round(r.width * 10) / 10, h: Math.round(r.height * 10) / 10 });
  }
  const textes = [];
  const walker = document.createTreeWalker(document.querySelector('#ui'), NodeFilter.SHOW_TEXT);
  const seen = new Set();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!n.textContent.trim() || !el || seen.has(el) || !shown(el) || el.closest(ignorer)) continue;
    seen.add(el);
    const cs = getComputedStyle(el);
    const clip = cs.backgroundClip === 'text' || cs.webkitBackgroundClip === 'text';
    const fgs = clip ? all(cs.backgroundImage) : [rgba(cs.color)];
    let op = 1;
    for (let p = el; p && p.id !== 'ui'; p = p.parentElement) op *= Number(getComputedStyle(p).opacity);
    const s = surface(el);
    let worst = Infinity;
    let pair = null;
    for (const fg of fgs) {
      for (const bg of s.cols) {
        const c = over([fg[0], fg[1], fg[2], fg[3] * op], bg);
        const k = ratio(c, bg);
        if (k < worst) {
          worst = k;
          pair = [c.map(Math.round).join(','), bg.map(Math.round).join(',')];
        }
      }
    }
    textes.push({ nom: name(el), texte: n.textContent.trim().slice(0, 36), ratio: Math.round(worst * 100) / 100, sur: pair, carte: s.carte, px: parseFloat(cs.fontSize) });
  }
  return { cibles, textes };
}
