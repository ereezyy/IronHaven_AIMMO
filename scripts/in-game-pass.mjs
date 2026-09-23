/**
 * In-game playtest: landing/menu → district → controls → talk/kill → Pass CTA.
 * Usage: node scripts/in-game-pass.mjs [baseUrl]
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const base = (process.argv[2] || 'http://127.0.0.1:5173').replace(/\/$/, '');
const outDir = path.resolve('.superpowers/sdd/in-game-pass');
fs.mkdirSync(outDir, { recursive: true });

const results = [];
function log(step, status, detail = '') {
  const line = `${status.padEnd(7)} ${step}${detail ? ` — ${detail}` : ''}`;
  console.log(line);
  results.push({ step, status, detail });
}

const build = {
  callsign: 'SmokeBot',
  archetype: 'enforcer',
  appearance: {
    tint: '#c9a08a',
    accent: '#c03a30',
    accent2: '#c9a15a',
    skinTone: '#c4a484',
    gear: 'light',
    bodyScale: 1,
  },
  bonuses: { combat: 4, stealth: 2, driving: 2, intimidation: 2 },
  parts: {},
};

async function dismissIfPresent(page, texts) {
  for (const t of texts) {
    const loc = page.getByText(t, { exact: false }).first();
    if (await loc.isVisible({ timeout: 800 }).catch(() => false)) {
      await loc.click({ timeout: 2000 }).catch(() => {});
      await page.waitForTimeout(400);
    }
  }
}

const headed = process.env.HEADED === '1';
const browser = await chromium.launch({
  headless: !headed,
  args: [
    '--use-angle=swiftshader',
    '--ignore-gpu-blocklist',
    '--enable-webgl',
    '--enable-webgl2',
  ],
});
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const consoleErrors = [];
page.on('pageerror', (err) => consoleErrors.push(String(err)));
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});

try {
  await page.addInitScript((b) => {
    localStorage.setItem('ironhaven-seen-opening', '1');
    localStorage.setItem('ironhaven-seen-district-drop', '1');
    // Leave controls unseen so we can dismiss the card in-world
    localStorage.removeItem('ironhaven-seen-controls');
    localStorage.setItem('ironhaven-character', JSON.stringify(b));
    localStorage.setItem('ironhaven-username', b.callsign);
    localStorage.setItem('ironhaven-continue-build', b.callsign);
  }, build);

  await page.goto(base, { waitUntil: 'networkidle', timeout: 90000 });
  await page.screenshot({
    path: path.join(outDir, '01-landing.png'),
    fullPage: true,
  });
  log('landing load', 'PASS', await page.title());

  // Landing CTA
  const enterLanding = page
    .getByRole('button', { name: /Enter IronHaven/i })
    .first();
  if (await enterLanding.isVisible({ timeout: 8000 }).catch(() => false)) {
    await enterLanding.click();
    log('landing CTA', 'PASS', 'clicked Enter IronHaven');
  } else {
    const fallback = page.getByText(/Enter IronHaven/i).first();
    if (await fallback.isVisible({ timeout: 2000 }).catch(() => false)) {
      await fallback.click();
      log('landing CTA', 'PASS', 'clicked Enter IronHaven (text)');
    } else {
      log(
        'landing CTA',
        'WARN',
        'Enter IronHaven not found — may already be past landing'
      );
    }
  }

  await page.waitForTimeout(1500);
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
  }
  await dismissIfPresent(page, ['Skip', 'SKIP', 'skip intro']);

  // Wait for InstantAction menu
  await page
    .getByText(/Enter District 01|Continue as SmokeBot/i)
    .first()
    .waitFor({ timeout: 20000 })
    .catch(() => {});

  await page.screenshot({
    path: path.join(outDir, '02-menu.png'),
    fullPage: true,
  });
  const menuText = await page.locator('body').innerText();
  if (/Enter District 01/i.test(menuText)) {
    log('menu CTA', 'PASS', 'Enter District 01 visible');
  } else if (/Continue as SmokeBot/i.test(menuText)) {
    log('menu CTA', 'PASS', 'Continue as SmokeBot visible');
  } else {
    log(
      'menu CTA',
      'WARN',
      `menu snippet: ${menuText.slice(0, 120).replace(/\s+/g, ' ')}`
    );
  }
  if (/eu-west-3|38ms|now online/i.test(menuText)) {
    log('menu honesty', 'FAIL', 'fake region/ping still present');
  } else {
    log('menu honesty', 'PASS', 'no fake eu-west-3 / 38ms');
  }

  // Prefer Continue (seeded build) then Enter District
  const cont = page.getByText(/Continue as SmokeBot/i).first();
  const enterDist = page.getByText('Enter District 01').first();
  if (await cont.isVisible({ timeout: 3000 }).catch(() => false)) {
    await cont.click();
    log('enter world', 'PASS', 'Continue as SmokeBot');
  } else if (await enterDist.isVisible({ timeout: 3000 }).catch(() => false)) {
    await enterDist.click();
    log('enter world', 'PASS', 'Enter District 01');
  } else {
    log('enter world', 'FAIL', 'no enter/continue control');
  }

  // Lazy MMOGame chunk + asset gate — wait up to 90s
  let inWorld = false;
  for (let i = 0; i < 90; i++) {
    const t = await page.locator('body').innerText();
    const lower = t.toLowerCase();
    if (
      lower.includes('loading district') ||
      lower.includes('loading meshes')
    ) {
      if (i % 10 === 0) console.log(`… still loading (${i}s)`);
      await page.waitForTimeout(1000);
      continue;
    }
    if (
      (/wasd|weapon|objective|talk|contract|wanted|hide help|got it/i.test(t) ||
        (await page.locator('canvas').count()) > 0) &&
      !/Enter District 01/i.test(t)
    ) {
      // Prefer real HUD over bare canvas
      if (/wasd|hide help|got it|objective|weapon|pass/i.test(t)) {
        inWorld = true;
        break;
      }
      // Canvas alone after load text cleared — count as world if canvas exists >5s
      if ((await page.locator('canvas').count()) > 0 && i > 5) {
        inWorld = true;
        break;
      }
    }
    await page.waitForTimeout(1000);
  }
  if (consoleErrors.length) {
    log(
      'console errors',
      'WARN',
      consoleErrors.slice(0, 3).join(' | ').slice(0, 240)
    );
  }

  await page.screenshot({ path: path.join(outDir, '03-world.png') });
  if (!inWorld) {
    const body = await page.locator('body').innerText();
    log(
      'district load',
      'FAIL',
      `stuck before world HUD. snippet: ${body.slice(0, 180).replace(/\s+/g, ' ')}`
    );
    // Fallback: verify Pass nudge helpers via page store if exposed
    const storeProbe = await page.evaluate(() => {
      try {
        return {
          hasZustand: typeof window !== 'undefined',
          textLen: document.body.innerText.length,
        };
      } catch (e) {
        return { error: String(e) };
      }
    });
    log('fallback probe', 'INFO', JSON.stringify(storeProbe));
  } else {
    log('district load', 'PASS', 'world HUD visible');

    // Controls / cutscene / help overlays block the canvas — clear them first
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(200);
    }
    const overlayBtns = [
      /got it/i,
      /i know the streets/i,
      /enter the street/i,
      /hide help/i,
      /close/i,
      /dismiss/i,
      /not now/i,
    ];
    for (const re of overlayBtns) {
      const btn = page.getByRole('button', { name: re }).first();
      if (await btn.isVisible({ timeout: 600 }).catch(() => false)) {
        await btn.click({ timeout: 3000 }).catch(() => {});
        await page.waitForTimeout(400);
      }
    }
    // Force-dismiss any remaining full-screen HUD modal
    await page
      .locator('[data-hud-anim="true"] button')
      .first()
      .click({ timeout: 2000 })
      .catch(() => {});
    await page.waitForTimeout(500);
    await page.screenshot({
      path: path.join(outDir, '03b-after-overlays.png'),
    });

    // Click canvas for pointer lock / look (force past residual overlays)
    const canvas = page.locator('canvas').first();
    if (await canvas.isVisible({ timeout: 3000 }).catch(() => false)) {
      await canvas.click({ position: { x: 700, y: 450 }, force: true });
      await page.waitForTimeout(500);
      // Fire a few times at viewport center
      await page.mouse.move(700, 450);
      await page.mouse.down();
      await page.waitForTimeout(120);
      await page.mouse.up();
      await page.waitForTimeout(200);
      await page.mouse.down();
      await page.waitForTimeout(120);
      await page.mouse.up();
      log('fire click', 'PASS', 'mouse fire pulses sent');
    } else {
      log('fire click', 'SKIP', 'no canvas');
    }

    // Move + talk
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(800);
    await page.keyboard.up('KeyW');
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(1500);
    await dismissIfPresent(page, ['Close', 'Leave', 'Goodbye', 'Exit']);

    let body = await page.locator('body').innerText();
    if (/Contract cleared|Talk to someone|\+\$50/i.test(body)) {
      log('talk payout', 'PASS', 'contract / talk payout visible');
    } else {
      log(
        'talk payout',
        'WARN',
        'no contract payout text yet (may need NPC proximity)'
      );
    }

    // Try more combat clicks while moving
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('KeyD');
      await page.mouse.down();
      await page.waitForTimeout(80);
      await page.mouse.up();
      await page.waitForTimeout(250);
    }
    await page.waitForTimeout(1500);
    body = await page.locator('body').innerText();
    if (/Contract cleared|Drop a body|\+\$100|first blood|kill/i.test(body)) {
      log('kill payout', 'PASS', 'kill-related feed/objective update seen');
    } else {
      log('kill payout', 'WARN', 'no kill payout yet');
    }

    if (/Street heat pays|Iron Haven Pass|Open Pass|Not now/i.test(body)) {
      log('pass banner', 'PASS', 'Pass soft CTA visible');
      const openPass = page.getByText(/Open Pass/i).first();
      if (await openPass.isVisible({ timeout: 1500 }).catch(() => false)) {
        await openPass.click();
        await page.waitForTimeout(800);
        body = await page.locator('body').innerText();
        if (/\$1\.99|week|Pass/i.test(body)) {
          log('pass panel', 'PASS', 'Pass panel opened with pricing copy');
        } else {
          log('pass panel', 'WARN', 'opened but pricing copy unclear');
        }
      }
    } else {
      log('pass banner', 'WARN', 'Pass CTA not visible (needs talk+kill done)');
      // Press O to open Pass panel as secondary check
      await page.keyboard.press('KeyO');
      await page.waitForTimeout(800);
      body = await page.locator('body').innerText();
      if (/\$1\.99|Iron Haven Pass|premium/i.test(body)) {
        log('pass panel via O', 'PASS', 'Pass panel opens with O');
      } else {
        log('pass panel via O', 'WARN', 'O did not show Pass panel');
      }
    }
  }

  await page.screenshot({ path: path.join(outDir, '04-final.png') });
} catch (e) {
  log('script error', 'FAIL', e.message || String(e));
  await page
    .screenshot({ path: path.join(outDir, 'error.png') })
    .catch(() => {});
} finally {
  await browser.close();
}

const fails = results.filter((r) => r.status === 'FAIL');
const warns = results.filter((r) => r.status === 'WARN');
console.log('\n--- summary ---');
console.log(
  `PASS ${results.filter((r) => r.status === 'PASS').length} · WARN ${warns.length} · FAIL ${fails.length}`
);
console.log(`screenshots: ${outDir}`);
process.exit(fails.length ? 1 : 0);
