// Grille « top 10 mobile », mesurée sur téléphone (412 × 915 et 360 × 640) :
// accueil à un seul gros bouton sous le pouce, un toucher avant de jouer, premier geste guidé par
// la main fantôme (et fait en moins de 10 s), cibles d'au moins 44 px, textes à 4,5:1 au moins,
// fin de partie qui arrive en file et finit sur la suite, faillite relancée en un toucher.
// Usage : npm run build && npm run e2e:grille   (captures dans e2e/out/)
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch, mesurer, ROOT, serve } from './grille-kit.mjs';

const out = join(ROOT, 'e2e', 'out');
mkdirSync(out, { recursive: true });
const PORT = Number(process.env.E2E_PORT) || 4322;
// Le verbe du carnet de naturaliste (src/ui/carnet/vocabulaire.ts) : on ne « joue » pas, on part en relevé.
const VERBE = 'Partir en relevé';
const TITRES = ['Réserve accomplie !', 'Mission réussie !', 'Quel beau refuge !', 'La nature te dit merci !', 'Une réserve modèle !', 'Pari gagné !', 'Chapeau bas !'];

const step = (msg) => console.log(`▸ ${msg}`);
function assert(cond, msg) {
  if (!cond) throw new Error(`Échec : ${msg}`);
}

const { url, stop } = await serve(PORT);
const browser = await launch();
const errors = [];
const t0 = Date.now();

const summary = (page) => page.evaluate(() => window.__kevarche.summary());
const box = async (page, sel) => {
  const b = await page.locator(sel).first().boundingBox();
  assert(b, `${sel} introuvable à l'écran`);
  return b;
};

/** Toutes les cibles visibles font 44 × 44 au moins et tous les textes visibles tiennent 4,5:1. */
async function lisible(page, ou) {
  // Les arrivées (rebond, file) sont finies : on mesure l'écran posé.
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity));
  const m = await page.evaluate(mesurer);
  const petites = m.cibles.filter((c) => c.w < 44 || c.h < 44).map((c) => `${c.nom} « ${c.texte} » ${c.w} × ${c.h}`);
  const faibles = m.textes.filter((t) => t.ratio < 4.5).map((t) => `${t.nom} « ${t.texte} » ${t.ratio}:1 (${t.sur?.join(' sur ')})`);
  assert(m.cibles.length > 0 && m.textes.length > 0, `${ou} : rien à mesurer`);
  assert(petites.length === 0, `${ou} : cibles de moins de 44 px\n  ${petites.join('\n  ')}`);
  assert(faibles.length === 0, `${ou} : contraste sous 4,5:1\n  ${faibles.join('\n  ')}`);
  return { cibles: m.cibles.length, textes: m.textes.length, pire: Math.min(...m.textes.map((t) => t.ratio)) };
}

/** Le gros bouton de l'écran : seul de son espèce, 240 × 52 au moins. */
async function grosBouton(page, sel, ou) {
  assert((await page.locator('.screens .btn.hero').count()) === 1, `${ou} : un seul gros bouton attendu`);
  // Le bouton arrive avec un rebond : on le mesure une fois posé.
  await page.locator(sel).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const b = await box(page, sel);
  assert(b.width >= 240 && b.height >= 52, `${ou} : gros bouton de ${b.width.toFixed(0)} × ${b.height.toFixed(0)} (minimum 240 × 52)`);
  return b;
}

/** Vrai glissement du doigt (événements tactiles), de a vers b. */
async function glisser(page, a, b, steps = 10) {
  const cdp = await page.context().newCDPSession(page);
  const pt = (p) => [{ x: Math.round(p.x), y: Math.round(p.y), id: 1 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(a) });
  for (let k = 1; k <= steps; k++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt({ x: a.x + ((b.x - a.x) * k) / steps, y: a.y + ((b.y - a.y) * k) / steps }) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

/**
 * La page de garde du carnet : les entrées du menu (verbe, étiquettes), leur accessibilité (noms,
 * focus clavier visible) et le mouvement signature (le tampon qui s'imprime), coupé en mouvement réduit.
 */
async function carnet(page, tag) {
  step(`${tag} · carnet : entrées du menu, focus visible, tampon coupé en mouvement réduit`);
  const entrees = await page.locator('.screens button').evaluateAll((els) => els.map((el) => ({ id: el.dataset.testid, nom: el.textContent.trim(), etiquette: el.classList.contains('btn') })));
  assert(JSON.stringify(entrees.map((e) => e.id)) === JSON.stringify(['play', 'campaign', 'free']), `accueil : entrées inattendues ${JSON.stringify(entrees)}`);
  assert(entrees[0].nom.startsWith(VERBE) && entrees[1].nom === 'Campagne' && entrees[2].nom === 'Réserve libre', `accueil : libellés ${entrees.map((e) => e.nom).join(' / ')}`);
  assert(entrees.every((e) => e.etiquette), 'accueil : toutes les entrées sont des étiquettes');
  assert((await page.locator('.title-head h1').textContent()) === 'Kevarche', 'le titre est écrit sur la page de garde');
  assert((await page.locator('.title-head h1').evaluate((el) => getComputedStyle(el).fontFamily)).startsWith('Kalam'), 'le titre est lettré en Kalam');
  assert(await page.evaluate(() => document.fonts.check('700 20px Kalam')), 'la police Kalam embarquée est chargée');
  // Focus clavier : un trait terre cuite autour de l'étiquette.
  await page.keyboard.press('Tab');
  const focus = await page.evaluate(() => { const el = document.activeElement; const cs = getComputedStyle(el); return { id: el.dataset.testid, style: cs.outlineStyle, w: parseFloat(cs.outlineWidth) }; });
  assert(focus.id === 'play' && focus.style === 'solid' && focus.w >= 2, `focus clavier peu visible : ${JSON.stringify(focus)}`);
  // Le tampon est décoratif (lu nulle part) et s'imprime en boucle, en transform et opacity seulement.
  const tampon = page.locator('.tampon-titre');
  assert((await tampon.getAttribute('aria-hidden')) === 'true', 'le tampon est caché aux lecteurs d’écran');
  const anim = await tampon.evaluate((el) => el.getAnimations().map((a) => ({ nom: a.animationName, fois: a.effect.getComputedTiming().iterations, props: [...new Set(a.effect.getKeyframes().flatMap((k) => Object.keys(k).filter((p) => !['offset', 'easing', 'composite', 'computedOffset'].includes(p))))] })));
  assert(anim.length === 1 && anim[0].nom === 'imprime' && anim[0].fois === Infinity, `le tampon ne s'imprime pas en boucle : ${JSON.stringify(anim)}`);
  assert(anim[0].props.every((p) => p === 'transform' || p === 'opacity'), `le tampon anime autre chose que transform et opacity : ${anim[0].props}`);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert((await tampon.evaluate((el) => el.getAnimations().length)) === 0, 'mouvement réduit : le tampon ne bouge plus');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
}

async function parcours(vw, vh) {
  const tag = `${vw}x${vh}`;
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  const shot = (name) => page.screenshot({ path: join(out, `grille-${tag}-${name}.png`) });

  // ---------------- Accueil ----------------
  step(`${tag} · accueil : un seul gros bouton, sous le pouce`);
  const debut = Date.now();
  await page.goto(url);
  await page.waitForSelector('[data-testid=play]');
  const tTitre = Date.now() - debut;
  const hero = await grosBouton(page, '[data-testid=play]', 'accueil');
  const centre = ((hero.y + hero.height / 2) / vh) * 100;
  assert(centre >= 72 && centre <= 79, `accueil : gros bouton centré à ${centre.toFixed(1)} % de la hauteur (attendu 72 à 79 %)`);
  assert((await page.textContent('[data-testid=play] b')) === VERBE, `accueil : le gros bouton dit « ${VERBE} »`);
  assert((await page.locator('.screens .btn:not(.ghost)').count()) === 1, 'accueil : une seule couleur d’action (les autres boutons sont discrets)');
  assert((await page.locator('.screens button').count()) <= 4, 'accueil : pas plus de 4 boutons');
  assert((await page.locator('[data-testid=campaign]').count()) === 1, 'accueil : la campagne reste accessible');
  const chrono = [`titre ${tTitre}`];

  // ---------------- Un toucher, et l'on joue ----------------
  step(`${tag} · un toucher avant de jouer, premier geste guidé`);
  let touchers = 0;
  await page.tap('[data-testid=play]');
  touchers++;
  await page.waitForSelector('[data-testid=toolbar]');
  chrono.push(`jeu ${Date.now() - debut}`);
  assert(touchers <= 2, `${touchers} touchers avant de jouer (2 au plus)`);
  let s = await summary(page);
  assert(s.playing && s.scenario === 'lunebrise' && s.day === 0, 'la première réserve commence tout de suite');

  // Étape 1 : la main désigne l'onglet Allées, éclairé ; le reste est assombri.
  await page.waitForFunction(() => window.__kevarche.summary().guide === 'onglet');
  const main = async () => {
    const b = await box(page, '[data-testid=main-guide]');
    assert(b.x >= -2 && b.y >= -2 && b.x + b.width <= vw + 2 && b.y + b.height <= vh + 2, `la main sort de l'écran (${JSON.stringify(b)})`);
    return b;
  };
  await main();
  assert(await page.locator('[data-testid=cat-allee].guide-cible').count(), 'l’onglet Allées est éclairé');
  const sombre = (sel) => page.locator(sel).first().evaluate((el) => getComputedStyle(el).filter);
  assert((await sombre('.topbar')).startsWith('brightness(0.55)'), 'la barre du haut est assombrie pendant le guidage');
  assert((await sombre('[data-testid=cat-enclos]')).startsWith('brightness(0.55)'), 'les autres onglets sont assombris');
  assert((await sombre('[data-testid=cat-allee]')) === 'none', 'la cible reste en pleine lumière');
  assert((await page.locator('[data-testid=coach]').evaluate((el) => getComputedStyle(el).pointerEvents)) === 'none', 'la main ne capte pas le doigt');
  assert((await page.textContent('[data-testid=coach-bulle]')).includes('Allées'), 'la consigne nomme l’onglet');
  // On touche à l'endroit exact où la main se pose : le toucher passe à travers.
  const pointe = (sel) => page.locator(sel).evaluate((el) => ({ x: parseFloat(el.style.left), y: parseFloat(el.style.top) }));
  let p = await pointe('[data-testid=main-guide]');
  await page.touchscreen.tap(p.x, p.y);
  await page.waitForFunction(() => window.__kevarche.summary().guide === 'outil');
  chrono.push(`onglet ${Date.now() - debut}`);

  // Étape 2 : l'outil Allée.
  await page.waitForSelector('[data-testid=tool-path].guide-cible');
  await main();
  p = await pointe('[data-testid=main-guide]');
  await page.touchscreen.tap(p.x, p.y);
  await page.waitForFunction(() => window.__kevarche.summary().guide === 'tracer');
  chrono.push(`outil ${Date.now() - debut}`);
  // Plan d'ouverture : sur téléphone, la caméra s'est rapprochée (cases assez grandes pour le doigt).
  const zoom = await page.evaluate(() => window.__kevarche.app.renderer.cam.zoom);
  if (vw < 700) assert(zoom * 32 >= 22, `plan d'ouverture trop lointain sur téléphone (demi-case ${(zoom * 32).toFixed(1)} px)`);

  // Étape 3 : glisser depuis l'entrée, là où la main le montre.
  await main();
  p = await pointe('[data-testid=main-guide]');
  const d = await page.locator('[data-testid=main-guide]').evaluate((el) => ({ x: parseFloat(el.style.getPropertyValue('--dx')), y: parseFloat(el.style.getPropertyValue('--dy')) }));
  assert(Math.hypot(d.x, d.y) >= 44, `le glissement montré est trop court (${Math.hypot(d.x, d.y).toFixed(0)} px)`);
  const allees = () => page.evaluate(() => window.__kevarche.world.s.path.reduce((n, v) => n + v, 0));
  const avant = await allees();
  await glisser(page, p, { x: p.x + d.x, y: p.y + d.y });
  await page.waitForFunction((n) => window.__kevarche.world.s.path.reduce((a, v) => a + v, 0) > n, avant);
  const tGeste = Date.now() - debut;
  assert(tGeste < 10000, `premier geste de jeu en ${(tGeste / 1000).toFixed(1)} s (moins de 10 s attendu ; ${chrono.join(', ')} ms)`);
  const posees = (await allees()) - avant;
  assert(posees >= 2, `allée tracée en suivant la main : ${posees} cases`);

  // La main s'efface, pour de bon.
  await page.waitForFunction(() => window.__kevarche.summary().guide === null);
  assert(await page.locator('[data-testid=coach]').isHidden(), 'la main a disparu après le premier geste');
  assert((await page.evaluate(() => document.body.dataset.guide)) === undefined, 'plus rien n’est assombri');
  assert((await sombre('.topbar')) === 'none', 'la barre du haut retrouve sa lumière');
  assert((await page.evaluate(() => JSON.parse(localStorage.getItem('kevarche.progress')).guide)) === true, 'le guidage fait est enregistré dans la progression');
  await shot('1-premiere-allee');

  // ---------------- Cibles et contrastes, écran par écran ----------------
  step(`${tag} · cibles de 44 px et contrastes de 4,5:1 sur tous les écrans de jeu`);
  await page.tap('[data-testid=speed-0]');
  const mesures = [];
  mesures.push(await lisible(page, 'jeu'));
  await page.tap('[data-testid=goals-head]');
  mesures.push(await lisible(page, 'objectifs dépliés'));
  // Glisser ou tapoter sur les objectifs ne surligne pas le texte (c'est un jeu, pas une page web)
  {
    const objectif = page.locator('.goal em').first();
    const r = await objectif.boundingBox();
    await page.evaluate(() => window.getSelection()?.removeAllRanges());
    await page.mouse.move(r.x + 2, r.y + r.height / 2);
    await page.mouse.down();
    await page.mouse.move(r.x + r.width - 2, r.y + r.height * 3, { steps: 10 });
    await page.mouse.up();
    await objectif.click({ clickCount: 3 });
    const surligne = await page.evaluate(() => window.getSelection()?.toString() ?? '');
    assert(surligne === '', `${tag} : du texte se surligne au glisser (« ${surligne.slice(0, 60)} »)`);
  }
  await page.tap('[data-testid=goals-head]');
  for (const cat of ['allee', 'enclos', 'terrain', 'habitat', 'visiteurs', 'deco']) {
    await page.tap(`[data-testid=cat-${cat}]`);
    mesures.push(await lisible(page, `tiroir ${cat}`));
  }
  for (const cat of ['personnel', 'recherche', 'finances']) {
    await page.tap(`[data-testid=cat-${cat}]`);
    await page.waitForSelector('[data-testid=panel]:not(.hidden)');
    mesures.push(await lisible(page, `fiche ${cat}`));
  }
  await page.tap('[data-testid=panel-close]');
  // Une réserve qui vit (jouée par le bot) : fiche d'enclos, appel à l'aide, messages.
  await page.evaluate(() => { window.__kevarche.autoplay(true); window.__kevarche.turbo(6); window.__kevarche.autoplay(false); });
  await page.tap('[data-testid=cat-main]');
  // L'enclos est cadré sous le milieu de l'écran : un bandeau d'appel à l'aide peut occuper le haut.
  const e = await page.evaluate(() => {
    const k = window.__kevarche;
    const en = k.world.s.enclosures[0];
    k.screenOf(en.x + en.w / 2, en.y + en.h / 2, true);
    k.app.renderer.cam.pan(0, innerHeight * 0.12);
    return k.screenOf(en.x + en.w / 2, en.y + en.h / 2, false);
  });
  assert(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.id === 'world', [e.x, e.y]), 'rien ne recouvre le milieu de la carte');
  await page.touchscreen.tap(e.x, e.y);
  await page.waitForSelector('[data-testid=welfare]');
  mesures.push(await lisible(page, 'fiche d’enclos'));
  await shot('2-fiche-enclos');
  await page.tap('[data-testid=panel-close]');
  await page.tap('[data-testid=menu]');
  mesures.push(await lisible(page, 'pause'));
  await page.tap('[data-testid=saves]');
  mesures.push(await lisible(page, 'sauvegardes'));
  await page.tap('[data-testid=screen-close]');
  assert(!(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), 'débordement horizontal');

  // ---------------- La main ne revient pas ----------------
  step(`${tag} · après rechargement : « Continuer », et la main ne revient pas`);
  await page.evaluate(() => window.__kevarche.app.save('auto'));
  await page.reload();
  await page.waitForSelector('[data-testid=continue]');
  const cont = await grosBouton(page, '[data-testid=continue]', 'accueil (partie en cours)');
  const c2 = ((cont.y + cont.height / 2) / vh) * 100;
  assert(c2 >= 72 && c2 <= 79, `accueil (partie en cours) : gros bouton à ${c2.toFixed(1)} %`);
  await lisible(page, 'accueil (partie en cours)');
  await shot('3-accueil-continuer');
  await page.tap('[data-testid=continue]');
  await page.waitForSelector('[data-testid=toolbar]');
  await page.waitForTimeout(300);
  s = await summary(page);
  assert(s.playing && s.guide === null && s.guideFait === true, 'la main ne revient pas à la reprise');
  assert(await page.locator('[data-testid=coach]').isHidden(), 'aucune main à la reprise');

  // ---------------- Victoire ----------------
  step(`${tag} · victoire : titre, exploit nommé, file de 300 ms, la suite en dernier`);
  await page.evaluate(() => window.__kevarche.autoplay(true));
  for (let i = 0; i < 30 && !(await summary(page)).victory; i++) await page.evaluate(() => window.__kevarche.turbo(3));
  await page.evaluate(() => window.__kevarche.autoplay(false));
  // La fête passe d'abord (1,5 à 2,5 s) mais ne bloque pas la main : un toucher l'abrège.
  await page.waitForSelector('[data-testid=fete]', { timeout: 8000 });
  await page.waitForTimeout(500);
  await shot('3b-fete');
  const avantToucher = Date.now();
  await page.touchscreen.tap(vw / 2, vh * 0.55);
  await page.waitForSelector('[data-testid=end-title]', { timeout: 1500 });
  assert(Date.now() - avantToucher < 1200, 'un toucher abrège la fête');
  const titre = await page.textContent('[data-testid=end-title]');
  assert(TITRES.includes(titre), `titre de victoire inattendu : « ${titre} »`);
  const exploit = await page.textContent('[data-testid=end-feat]');
  assert(/Médaille (d’or|d’argent|de bronze) : objectifs atteints au jour \d+/.test(exploit), `la phrase ne nomme pas la performance : « ${exploit} »`);
  const file = await page.locator('.file [style*="--i"]').evaluateAll((els) => els.map((el) => ({ i: Number(el.style.getPropertyValue('--i')), id: el.dataset.testid ?? '', delai: parseFloat(getComputedStyle(el).animationDelay) })));
  assert(file.length >= 6 && file.every((f, k) => f.i === k), `la file n'est pas numérotée de 0 à ${file.length - 1}`);
  assert(file.every((f) => Math.abs(f.delai - f.i * 0.3) < 0.005), 'un élément toutes les 300 ms');
  assert(file[file.length - 1].id === 'end-next', 'la prochaine récompense arrive en dernier');
  assert((await page.textContent('[data-testid=end-next]')).includes('La Savane d’Okavi'), 'la suite annonce la réserve débloquée');
  // La célébration ne bloque pas la main : le gros bouton répond avant la fin de la file.
  const suivant = await grosBouton(page, '[data-testid=next-reserve]', 'victoire');
  assert(suivant.y + suivant.height <= vh, 'victoire : le gros bouton est à l’écran sans défiler');
  await lisible(page, 'victoire');
  await shot('4-victoire');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert((await page.locator('[data-testid=end-next]').evaluate((el) => parseFloat(getComputedStyle(el).animationDelay))) === 0, 'mouvement réduit : aucun délai');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.tap('[data-testid=next-reserve]');
  await page.waitForSelector('[data-testid=start]');
  await lisible(page, 'fondation');
  await page.tap('[data-testid=screen-close]');
  await page.waitForSelector('[data-testid=scen-okavi]:not(.locked)');
  assert((await page.locator('[data-testid=scen-lunebrise] .medal').textContent()).startsWith('★'), 'la médaille porte un symbole');
  assert((await page.locator('[data-testid=scen-roseaux] .m-verrou').count()) === 1, 'une réserve verrouillée porte un cadenas, pas seulement du gris');
  await lisible(page, 'campagne');
  await shot('5-campagne');

  // ---------------- Faillite ----------------
  step(`${tag} · faillite : la raison, les chiffres, relance en un toucher`);
  await page.tap('[data-testid=scen-okavi]');
  await page.tap('[data-testid=start]');
  await page.waitForSelector('[data-testid=toolbar]');
  assert((await summary(page)).guide === null, 'pas de main dans la deuxième réserve');
  await page.evaluate(() => { const k = window.__kevarche; k.world.s.money = -90000; k.turbo(12); });
  await page.waitForSelector('[data-testid=end-why]', { timeout: 8000 });
  assert((await summary(page)).gameOver, 'la réserve a fermé');
  assert((await page.textContent('[data-testid=end-why]')).includes('10 jours de suite'), 'la faillite dit la règle enfreinte');
  assert(/Caisse finale : −\d/.test(await page.textContent('[data-testid=end-facts]')), 'la faillite montre les chiffres');
  await grosBouton(page, '[data-testid=retry]', 'faillite');
  await lisible(page, 'faillite');
  await shot('6-faillite');
  await page.tap('[data-testid=retry]');
  await page.waitForSelector('[data-testid=toolbar]');
  s = await summary(page);
  assert(s.playing && !s.gameOver && s.day === 0 && s.scenario === 'okavi' && s.money > 0, 'un toucher relance la même réserve');

  await ctx.close();

  // Accueil d'un nouveau joueur, mesuré à part pour ne pas compter dans le chrono du premier geste.
  const neuf = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const np = await neuf.newPage();
  await np.goto(url);
  await np.waitForSelector('[data-testid=play]');
  mesures.push(await lisible(np, 'accueil'));
  await np.screenshot({ path: join(out, `grille-${tag}-0-accueil.png`) });
  await carnet(np, tag);
  await neuf.close();
  const pire = Math.min(...mesures.map((m) => m.pire));
  console.log(`  ${tag} : titre en ${tTitre} ms, premier geste en ${(tGeste / 1000).toFixed(1)} s, ${touchers} toucher avant de jouer, gros bouton ${hero.width.toFixed(0)} × ${hero.height.toFixed(0)} à ${centre.toFixed(1)} % (${chrono.join(', ')} ms), contraste le plus faible ${pire}:1`);
}

try {
  await parcours(412, 915);
  await parcours(360, 640);
  assert(errors.length === 0, `erreurs dans la page :\n${errors.join('\n')}`);
  console.log(`✔ Grille vérifiée en ${Math.round((Date.now() - t0) / 1000)} s. Captures : e2e/out/grille-*.png`);
} catch (err) {
  console.error(err.message ?? err);
  if (errors.length) console.error(errors.join('\n'));
  process.exitCode = 1;
} finally {
  await browser.close();
  stop();
}
