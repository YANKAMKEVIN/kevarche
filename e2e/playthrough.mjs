// Parcours complet automatisé : titre → campagne → construction à la main (allée, enclos,
// aménagements, animaux, personnel) → sauvegarde → réserve entière jouée par le bot jusqu'à
// la victoire → rechargement → réserve suivante débloquée → parcours tactile sur téléphone.
// Usage : npm run build && npm run e2e   (captures dans e2e/out/)
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chromium, devices } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'e2e', 'out');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const PORT = Number(process.env.E2E_PORT) || 4321;
const URL = `http://127.0.0.1:${PORT}/`;

const step = (msg) => console.log(`▸ ${msg}`);
function assert(cond, msg) {
  if (!cond) throw new Error(`Échec : ${msg}`);
}

const server = spawn(process.execPath, [join(root, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
{
  const until = Date.now() + 30000;
  for (;;) {
    try {
      if ((await fetch(URL)).ok) break;
    } catch {
      /* pas encore prêt */
    }
    if (Date.now() > until) throw new Error('le serveur de prévisualisation ne répond pas');
    await new Promise((r) => setTimeout(r, 250));
  }
}

const local = '/opt/pw-browsers/chromium';
const launchOpts = process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : existsSync(local) && !process.env.CI ? { executablePath: local } : {};
const browser = await chromium.launch(launchOpts);
const errors = [];
const t0 = Date.now();

async function shot(page, name) {
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(out, `${name}.png`) });
}
function watch(page) {
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
}
const summary = (page) => page.evaluate(() => window.__kevarche.summary());
/** Position écran d'une case (la caméra est d'abord centrée sur `focus`). */
async function screenOf(page, x, y, focus) {
  if (focus) await page.evaluate(([fx, fy]) => window.__kevarche.screenOf(fx, fy, true), focus);
  return page.evaluate(([cx, cy]) => window.__kevarche.screenOf(cx, cy, false), [x, y]);
}
async function drag(page, a, b, steps = 12) {
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps });
  await page.mouse.up();
}

try {
  // ---------------- Ordinateur ----------------
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 820 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  watch(page);
  step('écran titre (réserve de démonstration animée)');
  await page.goto(URL);
  await page.waitForSelector('[data-testid=campaign]');
  await page.waitForTimeout(1500);
  await shot(page, '01-titre');

  step('campagne et fondation');
  await page.click('[data-testid=campaign]');
  await page.waitForSelector('[data-testid=scen-lunebrise]');
  assert(await page.locator('[data-testid=scen-okavi].locked').count() === 1, 'la 2e réserve devrait être verrouillée');
  await shot(page, '02-campagne');
  await page.click('[data-testid=scen-lunebrise]');
  await page.fill('[data-testid=park-name]', 'Les Prés de Kev');
  await shot(page, '03-fondation');
  await page.click('[data-testid=start]');
  await page.waitForSelector('[data-testid=toolbar]');
  let s = await summary(page);
  assert(s.playing && s.park === 'Les Prés de Kev' && s.enclosures === 0, 'nouvelle partie incorrecte');
  await page.click('[data-testid=speed-0]');

  step('tracer une allée à la main');
  const ey = await page.evaluate(() => Math.floor(window.__kevarche.world.s.entrance / window.__kevarche.world.s.w));
  // On dégage la rangée (arbres) comme le ferait un joueur avec l'outil Démolir.
  await page.click('[data-testid=cat-allee]');
  await page.click('[data-testid=tool-demolish]');
  for (let x = 3; x <= 13; x++) {
    const hasTree = await page.evaluate(([cx, cy]) => { const w = window.__kevarche.world; return w.s.flora[w.idx(cx, cy)] > 0 || !w.walkable(cx, cy); }, [x, ey]);
    if (hasTree) {
      const p = await screenOf(page, x, ey, [8, ey]);
      await page.mouse.click(p.x, p.y);
    }
  }
  await page.evaluate((cy) => { const w = window.__kevarche.world; for (let x = 3; x <= 13; x++) if (!w.walkable(x, cy)) w.s.biome[w.idx(x, cy)] = 0; w.terrainRev++; }, ey);
  await page.click('[data-testid=tool-path]');
  const a = await screenOf(page, 3, ey, [8, ey]);
  const b = await screenOf(page, 13, ey);
  await drag(page, a, b, 20);
  const pathLen = await page.evaluate((cy) => { const w = window.__kevarche.world; let n = 0; for (let x = 0; x < 14; x++) n += w.isPath(x, cy) ? 1 : 0; return n; }, ey);
  assert(pathLen === 14, `allée incomplète (${pathLen})`);

  step('dessiner un enclos');
  await page.click('[data-testid=cat-enclos]');
  await page.click('[data-testid="tool-enclos:2"]');
  await page.evaluate((cy) => { const w = window.__kevarche.world; for (let y = cy - 6; y < cy; y++) for (let x = 5; x < 11; x++) { if (w.s.biome[w.idx(x, y)] === 5) w.s.biome[w.idx(x, y)] = 0; } w.terrainRev++; }, ey);
  const c1 = await screenOf(page, 5, ey - 6, [8, ey - 3]);
  const c2 = await screenOf(page, 10, ey - 1);
  await drag(page, c1, c2);
  s = await summary(page);
  assert(s.enclosures === 1, 'enclos non créé');
  await shot(page, '04-enclos');

  step('choisir l’espèce et aménager');
  await page.click('[data-testid=cat-main]');
  const mid = await screenOf(page, 8, ey - 3, [8, ey - 3]);
  await page.mouse.click(mid.x, mid.y);
  await page.waitForSelector('[data-testid=species-loup]');
  await page.click('[data-testid=species-loup]');
  await page.click('[data-testid=cat-terrain]');
  await page.click('[data-testid="tool-terrain:foret"]');
  for (const [x, y] of [[6, ey - 5], [9, ey - 5], [6, ey - 2], [9, ey - 2]]) {
    const p = await screenOf(page, x, y);
    await page.mouse.click(p.x, p.y);
  }
  await page.click('[data-testid=cat-habitat]');
  for (const [type, x, y] of [['mangeoire', 6, ey - 4], ['abreuvoir', 7, ey - 4], ['abri', 9, ey - 4], ['abri', 9, ey - 3], ['rocher', 6, ey - 3], ['tronc', 7, ey - 2]]) {
    await page.click(`[data-testid="tool-item:${type}"]`);
    const p = await screenOf(page, x, y);
    await page.mouse.click(p.x, p.y);
  }
  const items = await page.evaluate(() => window.__kevarche.world.s.items.length);
  assert(items === 6, `aménagements posés : ${items}`);
  await page.click('[data-testid=cat-visiteurs]');
  for (const [type, x, y] of [['kiosque', 4, ey + 1], ['toilettes', 5, ey + 1], ['banc', 6, ey + 1], ['poubelle', 7, ey + 1]]) {
    await page.click(`[data-testid="tool-item:${type}"]`);
    await page.evaluate(([cx, cy]) => { const w = window.__kevarche.world; w.s.flora[w.idx(cx, cy)] = 0; if (!w.walkable(cx, cy)) w.s.biome[w.idx(cx, cy)] = 0; }, [x, y]);
    const p = await screenOf(page, x, y);
    await page.mouse.click(p.x, p.y);
  }

  step('accueillir des loups et embaucher');
  await page.click('[data-testid=cat-main]');
  await page.mouse.click(mid.x, mid.y);
  await page.waitForSelector('[data-testid=buy-animal]');
  for (let k = 0; k < 2; k++) await page.click('[data-testid=buy-animal]');
  s = await summary(page);
  assert(s.animals === 2, `animaux : ${s.animals}`);
  await page.evaluate(() => window.__kevarche.world.enc(window.__kevarche.world.s.enclosures[0].id).food = 100);
  await page.click('[data-testid=cat-personnel]');
  await page.click('[data-testid=hire-soigneur]');
  await page.click('[data-testid=hire-entretien]');
  assert((await page.evaluate(() => window.__kevarche.world.s.staff.length)) === 2, 'embauches');
  await page.click('[data-testid=panel-close]');
  await page.mouse.click(mid.x, mid.y);
  await page.waitForSelector('[data-testid=welfare]');
  await page.click('[data-testid=speed-2]');
  await page.waitForTimeout(3500);
  await shot(page, '05-loups-fiche');
  const welfare = Number(await page.textContent('[data-testid=welfare]'));
  assert(welfare >= 50, `bien-être trop bas : ${welfare}`);

  step('sauvegarder dans un emplacement');
  await page.click('[data-testid=menu]');
  await page.click('[data-testid=saves]');
  await page.click('[data-testid=save-1]');
  await page.click('[data-testid=load-1]');
  s = await summary(page);
  assert(s.animals === 2 && s.enclosures === 1, 'rechargement emplacement 1');

  step('le directeur automatique termine la réserve');
  await page.evaluate(() => window.__kevarche.autoplay(true));
  for (let i = 0; i < 30 && !(await summary(page)).victory; i++) await page.evaluate(() => window.__kevarche.turbo(3));
  s = await summary(page);
  assert(s.victory, `pas de victoire (jour ${s.day})`);
  await page.evaluate(() => window.__kevarche.autoplay(false));
  step('la fête de la réserve : banderole, feux d’artifice, puis la carte');
  await page.waitForSelector('[data-testid=fete]', { timeout: 5000 });
  assert(!(await page.$('[data-testid=end-title]')), 'la fête passe avant la carte de victoire');
  assert((await summary(page)).fete === true, 'la fête est en cours');
  await page.waitForTimeout(1000);
  await shot(page, '05b-fete');
  await page.waitForSelector('[data-testid=keep-playing]', { timeout: 5000 });
  assert(!(await page.$('[data-testid=fete]')), 'la banderole s’efface quand la carte arrive');
  await page.waitForTimeout(2600); // l'écran de victoire arrive en file : on attend qu'il soit complet
  await shot(page, '06-victoire');
  await page.click('[data-testid=keep-playing]');
  await page.click('[data-testid=speed-1]');
  await page.waitForTimeout(1200);
  await page.evaluate(() => { const k = window.__kevarche; const e = k.world.s.enclosures[0]; k.screenOf(e.x + 3, e.y + 3); k.app.renderer.cam.zoom = 1.9; });
  await shot(page, '07-reserve-grandie');

  step('la réserve vit : pièces, naissance, bulles d’humeur');
  await page.click('[data-testid=speed-0]');
  await page.evaluate(() => {
    const k = window.__kevarche;
    const a = k.world.s.animals[0];
    k.world.emit({ kind: 'naissance', x: a.x, y: a.y });
    k.world.emit({ kind: 'billet', x: a.x + 2, y: a.y + 1, amount: 18 });
    k.world.emit({ kind: 'billet', x: a.x + 2.2, y: a.y + 1.1, amount: 18 });
  });
  await page.waitForTimeout(450);
  await page.screenshot({ path: join(out, '07b-la-reserve-vit.png') });
  let fx = await page.evaluate(() => ({ ...window.__kevarche.app.renderer.fxStats, live: window.__kevarche.app.renderer.floaters.map((f) => f.text) }));
  assert(fx.live.includes('Naissance !') && fx.live.includes('+36 €'), `bulles attendues : ${fx.live.join(', ')}`);
  assert(fx.bursts > 0, 'gerbe de naissance');
  let bubbles = 0;
  for (let i = 0; i < 40 && !bubbles; i++) {
    await page.waitForTimeout(200);
    bubbles = await page.evaluate(() => window.__kevarche.app.renderer.fxStats.bubbles);
  }
  assert(bubbles > 0, 'aucune bulle d’humeur au-dessus des animaux');
  await page.click('[data-testid=speed-1]');

  step('le gain vole jusqu’à la caisse');
  const vol0 = await page.evaluate(() => {
    const k = window.__kevarche;
    const a = k.world.s.animals[0];
    k.screenOf(Math.floor(a.x), Math.floor(a.y));
    k.world.emit({ kind: 'billet', x: a.x, y: a.y, amount: 120 });
    return k.app.coins.launched;
  });
  await page.waitForTimeout(250);
  const enVol = await page.evaluate(() => window.__kevarche.app.coins.inFlight);
  assert(enVol >= 3, `une recette de 120 € devrait lancer 3 pièces (en vol : ${enVol})`);
  await page.waitForTimeout(1300);
  const vol = await page.evaluate(() => ({ launched: window.__kevarche.app.coins.launched, inFlight: window.__kevarche.app.coins.inFlight }));
  assert(vol.launched >= vol0 + 3 && vol.inFlight === 0, `pièces arrivées dans la caisse (${JSON.stringify(vol)})`);

  step('recharger la page et continuer');
  await page.evaluate(() => window.__kevarche.app.save('auto'));
  await page.reload();
  await page.waitForSelector('[data-testid=continue]');
  await page.click('[data-testid=continue]');
  const s2 = await summary(page);
  assert(s2.victory && s2.animals >= s.animals - 3 && s2.park === 'Les Prés de Kev', 'reprise de la sauvegarde automatique');

  step('réserve suivante débloquée, savane la nuit');
  await page.click('[data-testid=menu]');
  await page.click('text=Retour au titre');
  await page.click('[data-testid=campaign]');
  assert(await page.locator('[data-testid=scen-okavi].locked').count() === 0, 'la savane devrait être débloquée');
  assert(await page.locator('[data-testid=scen-lunebrise] .medal').count() === 1, 'médaille affichée');
  await page.click('[data-testid=scen-okavi]');
  await page.click('[data-testid=start]');
  await page.evaluate(() => { window.__kevarche.autoplay(true); window.__kevarche.turbo(12); window.__kevarche.autoplay(false); });
  await page.evaluate(() => { const k = window.__kevarche; const e = k.world.s.enclosures[1] ?? k.world.s.enclosures[0]; k.screenOf(e.x + 3, e.y + 3); k.app.renderer.cam.zoom = 1.6; });
  await page.click('[data-testid=speed-1]');
  await shot(page, '08-savane');
  await page.evaluate(() => { const w = window.__kevarche.world; w.s.tick = Math.floor(w.s.tick / 480) * 480 + 470 - 480 + 480 * 0 + Math.round(480 * (21.5 / 24)) - 470 + 470; });
  await page.click('[data-testid=speed-0]');
  await shot(page, '09-savane-nuit');
  const perf = await summary(page);
  console.log(`  rendu : ${perf.lastMs.toFixed(1)} ms par image, qualité ${perf.quality}`);
  await ctx.close();

  // ---------------- Téléphone ----------------
  step('téléphone : titre, campagne, jeu tactile');
  const phone = await browser.newContext({ ...devices['iPhone 13'] });
  const mp = await phone.newPage();
  watch(mp);
  await mp.goto(URL);
  await mp.waitForSelector('[data-testid=campaign]');
  await mp.waitForTimeout(1200);
  await shot(mp, '10-mobile-titre');
  await mp.tap('[data-testid=campaign]');
  await shot(mp, '11-mobile-campagne');
  await mp.tap('[data-testid=scen-lunebrise]');
  await mp.tap('[data-testid=start]');
  await mp.evaluate(() => { window.__kevarche.autoplay(true); window.__kevarche.turbo(6); window.__kevarche.autoplay(false); });
  await mp.tap('[data-testid=cat-habitat]');
  await shot(mp, '12-mobile-outils');
  const hud = await mp.evaluate(() => {
    const c = document.querySelector('.chips');
    const d = document.querySelector('[data-testid=brand-date]');
    return { fits: c.scrollWidth <= c.clientWidth + 1, date: d && getComputedStyle(d).display !== 'none' ? d.textContent : '' };
  });
  assert(hud.fits, 'les compteurs débordent sur téléphone');
  assert(/^J\d+ · /.test(hud.date), `date sous le nom de la réserve : « ${hud.date} »`);
  await mp.tap('[data-testid=cat-main]');
  const e = await mp.evaluate(() => { const k = window.__kevarche; const en = k.world.s.enclosures[0]; return k.screenOf(en.x + en.w / 2, en.y + en.h / 2, true); });
  await mp.touchscreen.tap(e.x, e.y);
  await mp.waitForSelector('[data-testid=welfare]');
  await shot(mp, '13-mobile-fiche');
  const overflow = await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  assert(!overflow, 'débordement horizontal sur téléphone');
  await phone.close();

  assert(errors.length === 0, `erreurs dans la page :\n${errors.join('\n')}`);
  console.log(`✔ Parcours complet réussi en ${Math.round((Date.now() - t0) / 1000)} s. Captures : e2e/out/`);
} catch (err) {
  console.error(err.message ?? err);
  if (errors.length) console.error(errors.join('\n'));
  process.exitCode = 1;
} finally {
  await browser.close();
  server.kill();
}
