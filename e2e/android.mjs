/**
 * Parcours complet de l'appli Android de KEVARCHE sur un vrai Android (émulateur de la CI ou
 * téléphone branché en USB) : installation, démarrage, polices embarquées, pont natif, campagne et
 * fondation au doigt, vraie construction au doigt (allée glissée, enclos dessiné, espèce choisie,
 * animal accueilli), bouton retour (écrans, fiche, outil, pause, fin de partie, titre),
 * arrière-plan (réserve en pause, partie sauvegardée), paysage, cadence d'images, sortie de l'appli.
 *
 * Lancer : npm run mobile:test -- [chemin/vers/app.apk]
 * (APK de debug par défaut : il autorise l'inspection de la WebView par adb)
 */
import { back, check, diag, finish, front, homeAndBack, inForeground, launch, measureFps, MIN_FPS, rotate, screenPoint, sh, shot, sleep, tapOn, until, VERSION } from './android-kit.mjs';

const APK = process.argv[2] || 'android/app/build/outputs/apk/debug/app-debug.apk';
const resume = (page) => page.evaluate(() => window.__kevarche.summary());
const ecran = (page) => page.evaluate(() => window.__kevarche.app.screens.current);
const outil = (page) => page.evaluate(() => window.__kevarche.app.tools.tool.kind);

/** Remet l'appli au premier plan et la réserve hors pause (l'écran d'accueil d'Android repasse
 * parfois devant l'appli sur l'émulateur, ce qui la met en pause). */
async function enJeu(page) {
  await front();
  if ((await ecran(page)) !== 'pause') return;
  await tapOn(page, '[data-testid=resume]');
  await page.waitForFunction(() => window.__kevarche.app.screens.current === 'jeu', null, { timeout: 5000 }).catch(() => {});
}

/** Point de l'écran du téléphone au centre d'une case (caméra centrée sur `focus` d'abord). */
async function caseEcran(page, x, y, focus) {
  if (focus) await page.evaluate(([fx, fy]) => window.__kevarche.screenOf(fx, fy, true), focus);
  await sleep(250);
  const c = await page.evaluate(([cx, cy]) => window.__kevarche.screenOf(cx, cy, false), [x, y]);
  return screenPoint(page, c.x, c.y);
}

/** Vrai glissement du doigt d'une case à une autre. */
async function glisser(page, a, b, focus) {
  const pa = await caseEcran(page, a[0], a[1], focus);
  const pb = await caseEcran(page, b[0], b[1]);
  await sh(`input swipe ${pa.x} ${pa.y} ${pb.x} ${pb.y} 1200`);
  await sleep(900);
}

/** Vrai toucher sur une case. */
async function toucherCase(page, x, y, focus) {
  const p = await caseEcran(page, x, y, focus);
  await sh(`input tap ${p.x} ${p.y}`);
  await sleep(800);
}

let error = null;
try {
  const t0 = Date.now();
  const page = await launch(APK);
  await until(page, 'le jeu démarre', () => window.__kevarche?.app.screens.current === 'title' && !!document.querySelector('[data-testid=campaign]'), 60000);
  check(true, `appli ouverte et écran titre affiché en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  check(await page.evaluate(() => window.__kevarche.world.s.animals.length > 5), 'la réserve de démonstration vit derrière le titre');
  // Charge les polices depuis les fichiers de l'appli (elles ne sont lues qu'à leur premier usage).
  await page.evaluate(() => Promise.all(['800 20px Fraunces', '700 20px Nunito'].map((f) => document.fonts.load(f))).then(() => document.fonts.ready)).catch(() => {});
  check(
    await page.evaluate(() => ['Fraunces', 'Nunito'].every((n) => [...document.fonts].some((f) => f.family.replace(/"/g, '') === n && f.status === 'loaded'))),
    'polices embarquées chargées (hors ligne)',
  );
  check(await page.evaluate(() => window.Capacitor?.isNativePlatform() && document.documentElement.classList.contains('natif')), 'pont natif Capacitor actif');
  check((await sh('logcat -d -s Capacitor/Console:*')).includes(`KEVARCHE natif prêt v${VERSION}`), `plugin App branché (journal : « natif prêt v${VERSION} »)`);
  check(await page.evaluate(() => !navigator.serviceWorker?.controller), "pas de service worker dans l'appli (fichiers déjà embarqués)");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'portrait : aucun débordement horizontal');
  await shot('1-titre');

  // Campagne puis fondation au doigt ; le bouton retour remonte écran par écran.
  await tapOn(page, '[data-testid=campaign]');
  await until(page, 'campagne au toucher', () => window.__kevarche.app.screens.current === 'campaign' && !!document.querySelector('[data-testid=scen-lunebrise]'));
  await tapOn(page, '[data-testid=scen-lunebrise]');
  await until(page, 'fondation de la réserve', () => !!document.querySelector('[data-testid=start]'));
  await shot('2-fondation');
  await back();
  if (await until(page, 'retour sur la fondation : campagne', () => window.__kevarche.app.screens.current === 'campaign', 8000)) check(true, 'retour sur la fondation : la campagne');
  else await diag('retour sur la fondation');
  await back();
  if (await until(page, 'retour sur la campagne : titre', () => window.__kevarche.app.screens.current === 'title', 8000)) check(true, 'retour sur la campagne : le titre');
  else await diag('retour sur la campagne');

  // Nouvelle réserve au doigt.
  await tapOn(page, '[data-testid=campaign]');
  await until(page, 'campagne', () => !!document.querySelector('[data-testid=scen-lunebrise]'));
  await tapOn(page, '[data-testid=scen-lunebrise]');
  await until(page, 'fondation', () => !!document.querySelector('[data-testid=start]'));
  await tapOn(page, '[data-testid=start]');
  if (!(await until(page, 'la partie commence', () => window.__kevarche.app.playing && window.__kevarche.app.screens.current === 'jeu' && !!document.querySelector('[data-testid=toolbar]'), 30000))) throw new Error('la partie n’a pas commencé');
  await tapOn(page, '[data-testid=speed-0]');
  await sleep(600);

  // Terrain dégagé (arbres, eau) là où l'on va bâtir, comme le parcours du navigateur.
  const ey = await page.evaluate(() => {
    const w = window.__kevarche.world;
    const cy = Math.floor(w.s.entrance / w.s.w);
    for (let y = cy - 6; y <= cy; y++) for (let x = 3; x <= 12; x++) { w.s.flora[w.idx(x, y)] = 0; if (!w.walkable(x, y) || w.s.biome[w.idx(x, y)] === 5) w.s.biome[w.idx(x, y)] = 0; }
    w.terrainRev++;
    return cy;
  });
  const allees = () => page.evaluate((cy) => { const w = window.__kevarche.world; let n = 0; for (let x = 4; x <= 11; x++) n += w.isPath(x, cy) ? 1 : 0; return n; }, ey);

  // Allée tracée au doigt (un vrai glissement sur la carte), rejouée si l'émulateur perd le geste.
  await tapOn(page, '[data-testid=cat-allee]');
  await tapOn(page, '[data-testid=tool-path]');
  // Le doigt part une case avant et finit une case après : les deux bouts comptent même si Android
  // avale le tout premier ou le tout dernier mouvement du glissement.
  for (let k = 0; k < 3 && (await allees()) < 8; k++) {
    await enJeu(page);
    await glisser(page, [3, ey], [12, ey], [8, ey]);
  }
  const n = await allees();
  check(n === 8, `allée tracée au doigt : ${n} cases sur 8`);
  await shot('3-allee');

  // Le bouton retour repose l'outil en main (et ne quitte pas la partie).
  await back();
  if (await until(page, "retour avec un outil en main : outil reposé", () => window.__kevarche.app.tools.tool.kind === 'inspect' && window.__kevarche.app.screens.current === 'jeu', 8000)) check(true, "retour avec un outil en main : l'outil est reposé, la partie continue");
  else await diag('retour avec un outil');

  // Enclos dessiné au doigt (grillage), le long de l'allée.
  await tapOn(page, '[data-testid=cat-enclos]');
  await tapOn(page, '[data-testid="tool-enclos:2"]');
  for (let k = 0; k < 3 && (await resume(page)).enclosures < 1; k++) {
    await enJeu(page);
    await glisser(page, [5, ey - 6], [10, ey - 1], [8, ey - 3]);
  }
  check((await resume(page)).enclosures === 1, 'enclos dessiné au doigt');
  await back();
  await until(page, 'outil reposé', () => window.__kevarche.app.tools.tool.kind === 'inspect', 8000);

  // Fiche de l'enclos au toucher ; le bouton retour la referme ; puis l'espèce et un animal.
  const ficheEnclos = () => page.evaluate(() => window.__kevarche.app.panels.current?.kind === 'enc');
  for (let k = 0; k < 3 && !(await ficheEnclos()); k++) {
    await enJeu(page);
    await toucherCase(page, 8, ey - 3, [8, ey - 3]);
  }
  check(await ficheEnclos(), "toucher l'enclos ouvre sa fiche");
  await back();
  if (await until(page, 'retour sur la fiche : fiche fermée', () => !window.__kevarche.app.panels.current && window.__kevarche.app.screens.current === 'jeu', 8000)) check(true, 'retour avec une fiche ouverte : elle se referme (pas de pause)');
  else await diag('retour sur la fiche');
  for (let k = 0; k < 3 && !(await ficheEnclos()); k++) {
    await enJeu(page);
    await toucherCase(page, 8, ey - 3, [8, ey - 3]);
  }
  await until(page, 'choix des espèces', () => !!document.querySelector('[data-testid^=species-]'), 5000);
  const espece = await page.evaluate(() => document.querySelector('[data-testid^=species-]')?.dataset.testid);
  await tapOn(page, `[data-testid=${espece}]`);
  await until(page, 'espèce choisie', () => !!document.querySelector('[data-testid=buy-animal]'), 5000);
  for (let k = 0; k < 3 && (await resume(page)).animals < 1; k++) {
    await tapOn(page, '[data-testid=buy-animal]');
    await sleep(500);
  }
  const s = await resume(page);
  check(s.animals >= 1, `espèce choisie (${espece.replace('species-', '')}) et ${s.animals} animal accueilli au doigt`);
  await shot('4-enclos');
  await back();
  await until(page, 'fiche refermée', () => !window.__kevarche.app.panels.current, 5000);

  // La réserve tourne : cadence d'images.
  await enJeu(page);
  await tapOn(page, '[data-testid=speed-1]');
  await sleep(1000);
  const fps = await measureFps(page);
  check(fps >= MIN_FPS, `cadence en partie : ${fps.toFixed(0)} images/s (minimum ${MIN_FPS} sur l'émulateur sans carte graphique)`);

  // Bouton retour du téléphone en partie : pause (réserve figée), puis reprise.
  await enJeu(page);
  check((await outil(page)) === 'inspect' && (await page.evaluate(() => window.__kevarche.app.speed)) === 1, 'réserve en marche, aucun outil en main');
  await back();
  if (await until(page, 'retour en partie : pause', () => window.__kevarche.app.screens.current === 'pause', 8000)) check(true, "retour en partie : pause (l'appli ne se ferme pas)");
  else await diag('retour en partie');
  const t = await page.evaluate(() => window.__kevarche.world.s.tick);
  await sleep(1500);
  check((await page.evaluate(() => window.__kevarche.app.speed)) === 0 && (await page.evaluate(() => window.__kevarche.world.s.tick)) === t, 'la réserve est figée en pause');
  await shot('5-pause');
  await back();
  if (await until(page, 'retour en pause : reprise', () => window.__kevarche.app.screens.current === 'jeu' && window.__kevarche.app.speed === 1, 8000)) check(true, 'retour en pause : la réserve repart');

  // Arrière-plan (bouton accueil) : réserve en pause, partie sauvegardée.
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('kevarche.save.auto')).forEach((k) => localStorage.removeItem(k)));
  await homeAndBack();
  await sleep(1500);
  const sauve = await page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('kevarche.save.auto')));
  const pause = (await ecran(page)) === 'pause' && (await page.evaluate(() => window.__kevarche.app.speed)) === 0;
  if (!check(sauve && pause, `après un passage en arrière-plan : réserve en pause, partie sauvegardée (${sauve})`)) await diag('après accueil');

  // Paysage (téléphone tenu à l'horizontale), en pause.
  if (!pause) await back();
  await rotate(page, 1);
  const land = await page.evaluate(() => {
    const inside = (sel) => { const b = document.querySelector(sel)?.getBoundingClientRect(); return !!b && b.width > 0 && b.left >= -1 && b.right <= innerWidth + 1 && b.top >= -1 && b.bottom <= innerHeight + 1; };
    const c = document.querySelector('canvas').getBoundingClientRect();
    return { w: innerWidth, h: innerHeight, landscape: innerWidth > innerHeight, overflow: document.documentElement.scrollWidth > innerWidth + 1, canvas: c.width >= innerWidth - 1 && c.height >= innerHeight - 1, reprendre: inside('[data-testid=resume]'), titre: inside('[data-testid=to-title]') };
  });
  check(land.landscape && !land.overflow && land.canvas && land.reprendre && land.titre, `paysage : réserve plein écran et menu de pause entier (${JSON.stringify(land)})`);
  await shot('6-paysage');
  await rotate(page, 0);

  // Retour au titre depuis la pause, « Continuer » proposé, puis sortie par le bouton retour.
  await tapOn(page, '[data-testid=to-title]');
  await until(page, 'titre après « Retour au titre »', () => window.__kevarche.app.screens.current === 'title' && !window.__kevarche.app.playing, 15000);
  check(await page.evaluate(() => !!document.querySelector('[data-testid=continue]')), 'au titre : « Continuer » reprend la réserve sauvegardée');
  await sleep(800);
  await back();
  await sleep(2500);
  if (!check(!(await inForeground()), "retour depuis le titre : l'appli se ferme")) await diag('retour au titre');
} catch (e) {
  error = e;
  // Page de la WebView disparue : on garde la trace d'Android (plantage du moteur de rendu ?).
  if (/closed/.test(String(e))) {
    await diag('page de la WebView fermée').catch(() => {});
    console.log((await sh('logcat -d -v time').catch(() => '')).split('\n').filter((l) => /chromium|WebView|renderer|lowmem|lmkd|kill|crash|SIGSEGV|OOM/i.test(l)).slice(-40).map((l) => '      | ' + l.trim()).join('\n'));
  }
}
await finish(error);
