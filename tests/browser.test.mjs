import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import axe from 'axe-core';
import { chromium } from 'playwright';
import { serve } from '../scripts/serve.mjs';

const capture = process.env.LENS_CAPTURE === '1';
const folder = 'docs/assets/screenshots';
const browserErrors = [];

async function until(testValue, label, timeout = 6000) {
  const end = performance.now() + timeout;
  let value;
  while (performance.now() < end) {
    value = await testValue();
    if (value) return value;
    await delay(35);
  }
  assert.fail(`Timed out: ${label}`);
}

function nestedProtocol(cdp, sessionId) {
  let sequence = 0;
  return async (method, params = {}) => {
    const id = ++sequence;
    const wait = new AbortController();
    const timer = setTimeout(() => wait.abort(new Error(`No response for ${method}`)), 6000);
    const result = (async () => {
      while (!wait.signal.aborted) {
        const [event] = await once(cdp, 'Target.receivedMessageFromTarget', { signal: wait.signal });
        const message = JSON.parse(event.message);
        if (event.sessionId !== sessionId || message.id !== id) continue;
        if (message.error) throw new Error(message.error.message);
        return message.result;
      }
    })();
    result.catch(() => {});
    try {
      await cdp.send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id, method, params }) });
      return await result;
    } finally {
      clearTimeout(timer);
      wait.abort();
    }
  };
}

async function action(cdp, id, page) {
  const { targetInfos } = await cdp.send('Target.getTargets', { filter: [{}] });
  const tab = targetInfos.find(info => info.type === 'tab' && info.url === page.url());
  assert.ok(tab, `No browser tab for ${page.url()}`);
  await cdp.send('Extensions.triggerAction', { id, targetId: tab.targetId });
  const url = `chrome-extension://${id}/popup.html`;
  const popup = await until(async () => {
    const result = await cdp.send('Target.getTargets');
    return result.targetInfos.find(info => info.url === url && info.type === 'page');
  }, 'native action popup');
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId: popup.targetId, flatten: false });
  const call = nestedProtocol(cdp, sessionId);
  async function evaluate(expression) {
    const result = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  }
  return {
    evaluate,
    async click(selector) {
      const point = await evaluate(`(() => {
        const item = document.querySelector(${JSON.stringify(selector)});
        const box = item.getBoundingClientRect();
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      })()`);
      await call('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...point });
      await call('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...point });
    },
    screenshot: async name => {
      if (!capture) return;
      await evaluate('document.fonts.ready.then(() => true)');
      const { data } = await call('Page.captureScreenshot', { format: 'png' });
      await writeFile(`${folder}/${name}.png`, Buffer.from(data, 'base64'));
    },
  };
}

function visit(node, testNode) {
  if (!node) return;
  if (testNode(node)) return node;
  for (const child of [...(node.shadowRoots ?? []), ...(node.children ?? [])]) {
    const result = visit(child, testNode);
    if (result) return result;
  }
}

async function dockFor(cdp, page) {
  const { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true });
  const host = visit(root, item => item.localName === 'lens-layer');
  assert.ok(host?.shadowRoots?.[0], 'Expected isolated viewer shadow root');
  const { object } = await cdp.send('DOM.resolveNode', { nodeId: host.shadowRoots[0].nodeId });
  async function evalInDock(callback, ...args) {
    const { result, exceptionDetails } = await cdp.send('Runtime.callFunctionOn', {
      objectId: object.objectId,
      functionDeclaration: `function(...args) { return (${callback.toString()})(this, ...args); }`,
      arguments: args.map(value => ({ value })),
      returnByValue: true,
      awaitPromise: true,
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description || exceptionDetails.text);
    return result.value;
  }
  return {
    evalInDock,
    async click(selector) {
      const point = await evalInDock((root, selector) => {
        const box = root.querySelector(selector).getBoundingClientRect();
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      }, selector);
      assert.ok(point.x > 0 && point.y > 0, `Visible hit target: ${selector}`);
      await page.mouse.click(point.x, point.y);
    },
  };
}

function trackErrors(page) {
  page.on('pageerror', error => browserErrors.push(error.message));
}

async function accessibility(page) {
  await page.evaluate(axe.source);
  const result = await page.evaluate(async () => {
    const assessment = await axe.run({ runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } });
    return assessment.violations.map(({ id, nodes }) => ({ id, selectors: nodes.map(node => node.target) }));
  });
  assert.deepEqual(result, []);
}

async function screenshotRow(page, screenshot, { x, y, width }) {
  return page.evaluate(async ({ data, x, y, width }) => {
    const bytes = Uint8Array.from(atob(data), character => character.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext('2d');
    context.drawImage(bitmap, 0, 0);
    return Array.from(context.getImageData(x, y ?? Math.floor(bitmap.height / 2), width, 1).data);
  }, { data: screenshot.toString('base64'), x, y, width });
}

async function stripeContrast(page, screenshot, x = 110) {
  const row = await screenshotRow(page, screenshot, { x, width: 320 });
  const red = row.filter((_, index) => index % 4 === 0);
  return Math.max(...red) - Math.min(...red);
}

test('unpacked Chrome extension runs through native action, original media, and bilingual options', { timeout: 75000 }, async t => {
  const { server, url: loopback } = await serve('tests');
  const url = loopback.replace('127.0.0.1', 'lens.test');
  t.after(() => server.close());
  const dir = resolve('dist');
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium', headless: true, colorScheme: 'dark', viewport: { width: 1120, height: 740 },
    args: [
      `--disable-extensions-except=${dir}`, `--load-extension=${dir}`, '--enable-unsafe-extension-debugging',
      '--host-resolver-rules=MAP lens.test 127.0.0.1', '--no-proxy-server',
    ],
  });
  t.after(() => context.close());
  const page = context.pages()[0];
  page.setDefaultTimeout(6500);
  trackErrors(page);
  const browserCdp = await context.browser().newBrowserCDPSession();
  const mediaCdp = await context.newCDPSession(page);
  const pageFontRequests = [];
  await mediaCdp.send('Network.enable');
  mediaCdp.on('Network.requestWillBeSent', ({ request }) => {
    if (/^chrome-extension:.*\/fonts\/.*\.woff2$/.test(request.url)) pageFontRequests.push(request.url);
  });
  const { extensions } = await browserCdp.send('Extensions.getExtensions');
  const id = extensions.find(extension => extension.name === 'LENS')?.id;
  assert.ok(id, 'LENS installed');

  await page.goto(`${url}/fixture.html`);
  assert.equal(await page.evaluate(() => isSecureContext), false);
  await page.waitForFunction(() => document.querySelector('#primary').readyState >= 2 && document.querySelector('#primary').seekable.length > 0);
  await page.evaluate(() => {
    window.originalVideo = document.querySelector('#primary');
    window.originalParent = window.originalVideo.parentNode;
  });
  const popup = await action(browserCdp, id, page);
  await until(() => popup.evaluate('document.querySelectorAll(".video-result").length === 2'), 'two discovered videos');
  assert.match(await popup.evaluate('document.body.innerText'), /Coastal Light/);
  assert.equal(await popup.evaluate('document.querySelector(".popup-ui").getBoundingClientRect().width'), 380);
  await popup.screenshot('popup-en-dark');
  await page.evaluate(() => {
    const large = document.createDocumentFragment();
    for (let i = 0; i < 5000; i++) large.append(document.createElement('span'));
    const holder = document.createElement('div');
    holder.id = 'scan-load';
    holder.hidden = true;
    holder.append(large);
    document.body.append(holder);
  });
  const p95 = await popup.evaluate(`(async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const samples = [];
    for (let i = 0; i < 25; i++) {
      const start = performance.now();
      await chrome.tabs.sendMessage(tab.id, { kind: 'lens.scan' });
      samples.push(performance.now() - start);
    }
    samples.sort((a, b) => a - b);
    return samples[Math.ceil(.95 * samples.length) - 1];
  })()`);
  await page.evaluate(() => document.querySelector('#scan-load').remove());
  assert.ok(p95 < 120, `25-scan p95 is ${p95}ms`);
  console.log(`Scan p95 ${p95.toFixed(1)}ms, ${(await mediaCdp.send('Browser.getVersion')).product}.`);

  await popup.click('.video-result');
  await page.waitForSelector('lens-layer');
  await page.waitForFunction(() => document.querySelector('#primary').matches(':popover-open'));
  await until(async () => {
    assert.equal(pageFontRequests.length, 0, 'The host tab must not fetch any extension fonts');
    return page.evaluate(() => {
      const weights = family => [...document.fonts].filter(face =>
        face.family === family && face.status === 'loaded').map(face => face.weight).sort().join(',');
      return weights('Lens Plex') === '400,600' && weights('Lens Arabic') === '400,600';
    });
  }, 'packaged fonts load in both languages on a page with restrictive CSP');
  assert.deepEqual(await page.evaluate(() => [
    document.querySelector('#primary') === window.originalVideo, window.originalVideo.parentNode === window.originalParent,
    window.originalVideo.paused, window.originalVideo.currentTime,
  ]), [true, true, true, 0]);
  const dock = await dockFor(mediaCdp, page);
  await page.keyboard.press('Tab');
  await dock.evalInDock(root => root.querySelector('.viewer-ui').focus());
  assert.deepEqual(await dock.evalInDock(root => {
    const viewer = root.querySelector('.viewer-ui');
    return [root.activeElement === viewer, viewer.matches(':focus-visible'), getComputedStyle(viewer).outlineStyle];
  }), [true, true, 'none'], 'the programmatic viewer focus target paints no container outline');
  const dockTopAtRest = await dock.evalInDock(root => {
    const wrap = root.querySelector('.dock-wrap');
    wrap.addEventListener('transitionrun', event => {
      if (!event.target.matches('.dock') || event.propertyName !== 'opacity') return;
      const key = wrap.hidden ? 'testRetreatTop' : 'testRevealTop';
      wrap.dataset[key] = String(wrap.getBoundingClientRect().top);
    });
    return wrap.getBoundingClientRect().top;
  });
  const desktopDockHidden = () => dock.evalInDock(root => root.querySelector('.dock-wrap').hidden);
  await until(desktopDockHidden, 'a video opened while paused hides its idle dock', 3600);
  const retreatTop = await until(() => dock.evalInDock(root => root.querySelector('.dock-wrap').dataset.testRetreatTop),
    'the idle dock fades out');
  assert.equal(Number(retreatTop), dockTopAtRest, 'the recovery button does not move the dock while it fades out');
  assert.equal(await dock.evalInDock(root => root.querySelector('.dock-wrap').inert), true);
  const hiddenTree = await mediaCdp.send('Accessibility.getFullAXTree');
  assert.ok(hiddenTree.nodes.some(node => node.role?.value === 'button' && node.name?.value === 'Show playback controls'));
  assert.ok(!hiddenTree.nodes.some(node => node.role?.value === 'slider' && node.name?.value === 'Timeline'));
  await mediaCdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  try {
    await mediaCdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 560, y: 250 }] });
    await mediaCdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await until(async () => !(await desktopDockHidden()), 'tapping the video reveals the paused dock');
    const revealTop = await until(() => dock.evalInDock(root => root.querySelector('.dock-wrap').dataset.testRevealTop),
      'the dock fades back in after a tap');
    assert.equal(Number(revealTop), dockTopAtRest);
  } finally {
    await mediaCdp.send('Emulation.setTouchEmulationEnabled', { enabled: false });
  }
  await page.mouse.move(2, 2);
  assert.equal(await dock.evalInDock(root => getComputedStyle(root.querySelector('.dock-wrap'), '::before').backdropFilter), 'blur(10px)');
  assert.equal(await dock.evalInDock(root => getComputedStyle(root.querySelector('.dock'), '::after').content), 'none');
  assert.match(await dock.evalInDock(root => getComputedStyle(root.querySelector('.dock-wrap'), '::before').boxShadow), /rgba\(0, 0, 0, 0\.45\)/);
  const clip = await dock.evalInDock(async root => {
    const surface = root.querySelector('.dock');
    await Promise.allSettled(surface.getAnimations().map(animation => animation.finished));
    const rect = surface.getBoundingClientRect();
    return { x: rect.x + 12, y: rect.y + 12, width: rect.width - 24, height: rect.height - 24 };
  });
  const previewMaterial = async (name, value) => {
    await dock.evalInDock((root, name, value) => {
      root.querySelector('.viewer-ui').style.setProperty(name, value);
      return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    }, name, value);
    return page.screenshot({ clip, animations: 'disabled' });
  };
  await dock.evalInDock(root => root.querySelector('.viewer-ui').style.setProperty('--glass-tint-level', '0'));
  const sharpBackdrop = await previewMaterial('--glass-blur', '0px');
  const softBackdrop = await previewMaterial('--glass-blur', '24px');
  await dock.evalInDock(root => root.querySelector('.viewer-ui').style.setProperty('--glass-blur', '10px'));
  assert.ok(!sharpBackdrop.equals(softBackdrop), 'Blur changes pixels over the original video in theater at minimum tint');
  const lightTint = await previewMaterial('--glass-tint-level', '0');
  const fullTint = await previewMaterial('--glass-tint-level', '1');
  assert.ok(!lightTint.equals(fullTint), 'Tint changes the rendered glass over the original video');
  assert.equal(await dock.evalInDock(root => getComputedStyle(root.querySelector('.dock')).opacity), '1');
  await dock.evalInDock(root => root.querySelector('.viewer-ui').style.setProperty('--glass-tint-level', '.2'));
  assert.match(await dock.evalInDock(root => getComputedStyle(root.querySelector('.dock-wrap'), '::before').filter), /lens-glass-refraction/);
  assert.match(await dock.evalInDock(root => getComputedStyle(root.querySelector('.dock-wrap'), '::before').clipPath), /inset\(0px round 22px\)/);
  const { nodes } = await mediaCdp.send('Accessibility.getFullAXTree');
  assert.ok(nodes.some(node => node.role?.value === 'slider' && node.name?.value === 'Timeline'));
  assert.equal(await dock.evalInDock(root => root.querySelector('.dock [data-icon="move"]')), null);
  const desktopTransport = await dock.evalInDock(root => {
    const bar = root.querySelector('.transport');
    const buttons = [...bar.querySelectorAll('button')].map(button => {
      const { left, width } = button.getBoundingClientRect();
      return { icon: button.dataset.icon, center: left + width / 2 };
    }).sort((a, b) => a.center - b.center);
    const { left, width } = bar.getBoundingClientRect();
    const offset = icon => buttons.find(button => button.icon === icon).center - left - width / 2;
    return {
      icons: buttons.map(button => button.icon),
      playOffset: offset('play'),
      presentationOffset: offset('maximize') + offset('pip'),
    };
  });
  assert.deepEqual(desktopTransport.icons, ['volume', 'maximize', 'rewind', 'play', 'forward', 'pip', 'more', 'close']);
  assert.ok(Math.abs(desktopTransport.playOffset) < 1, 'Play is centered between the side groups');
  assert.ok(Math.abs(desktopTransport.presentationOffset) < 1, 'Fullscreen and PiP are equally spaced from the dock center');

  const audioSlider = '.audio-group > .range';
  assert.deepEqual(await dock.evalInDock((root, selector) => {
    const style = getComputedStyle(root.querySelector(selector));
    return [style.getPropertyValue('--track-height').trim(), style.getPropertyValue('--thumb-size').trim()];
  }, audioSlider), ['4px', '12px'], 'the volume slider matches the playback thumb and track proportions');
  const volumeOpacity = () => dock.evalInDock((root, selector) => getComputedStyle(root.querySelector(selector)).opacity, audioSlider);
  await page.mouse.move(2, 2);
  await until(async () => (await volumeOpacity()) === '0', 'volume rests hidden away from the audio group');
  assert.equal(await dock.evalInDock((root, selector) => getComputedStyle(root.querySelector(selector)).pointerEvents, audioSlider), 'none');
  const mutePoint = await dock.evalInDock(root => {
    const box = root.querySelector('.audio-group button').getBoundingClientRect();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  });
  await page.mouse.move(mutePoint.x, mutePoint.y);
  await until(async () => (await volumeOpacity()) === '1', 'hovering Mute reveals the volume slider');
  await dock.click(audioSlider);
  await page.waitForFunction(() => window.originalVideo.volume > .4 && window.originalVideo.volume < .6);
  await page.mouse.move(2, 2);
  await until(async () => (await volumeOpacity()) === '0', 'volume hides after leaving the audio group');
  await dock.evalInDock(root => root.querySelector('.viewer-ui').focus());
  await page.keyboard.press('Tab');
  assert.deepEqual(await dock.evalInDock(root => {
    const style = getComputedStyle(root.activeElement);
    return [root.activeElement.matches('button:focus-visible'), style.outlineStyle, style.outlineWidth];
  }), [true, 'solid', '2px'], 'keyboard focus remains visible on dock controls');
  assert.equal(await volumeOpacity(), '1');
  await page.keyboard.press('Tab');
  assert.equal(await dock.evalInDock((root, selector) => root.activeElement.matches(selector), audioSlider), true);
  await page.keyboard.press('ArrowLeft');
  await page.waitForFunction(() => window.originalVideo.volume < .5);

  await dock.click('.play-main');
  await page.waitForFunction(() => !window.originalVideo.paused);
  if (capture || process.env.LENS_MEASURE_PLAYBACK === '1') {
    await page.keyboard.press('Tab');
    await dock.evalInDock(root => root.querySelector('.timeline input').focus());
    assert.equal(await dock.evalInDock(root => root.activeElement.matches('.timeline input:focus-visible')), true);
    await page.evaluate(() => new Promise(resolve => {
      const longTasks = [];
      const observer = new PerformanceObserver(list => longTasks.push(...list.getEntries().map(entry => entry.duration)));
      observer.observe({ type: 'longtask' });
      setTimeout(() => {
        observer.disconnect();
        resolve(longTasks);
      }, 10_000);
    })).then(durations => {
      console.log(`10s playback, main-thread long tasks: ${JSON.stringify(durations)}.`);
      assert.deepEqual(durations, []);
    });
    assert.equal(await dock.evalInDock(root => root.querySelector('.dock-wrap').hidden), false);
    await page.evaluate(() => {
      window.originalVideo.pause();
      window.originalVideo.currentTime = 0;
    });
  } else {
    await dock.click('.play-main');
  }
  await page.waitForFunction(() => window.originalVideo.paused);
  await dock.click('[data-icon="forward"]');
  await page.waitForFunction(() => window.originalVideo.currentTime >= 10);
  if (capture) {
    await page.mouse.move(2, 2);
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await page.waitForFunction(() => [...document.fonts].some(face => face.family === 'Lens Plex' && face.status === 'loaded'));
    await page.screenshot({ path: `${folder}/viewer-en-dark.png`, animations: 'disabled' });
  }
  await dock.click('.audio-group button');
  await page.waitForFunction(() => window.originalVideo.muted);
  await dock.click('.audio-group button');
  await page.waitForFunction(() => !window.originalVideo.muted);
  await page.evaluate(() => { window.originalVideo.playbackRate = 1.1; });
  const morePoint = await dock.evalInDock(root => {
    const { x, y, width, height } = root.querySelector('[data-icon="more"]').getBoundingClientRect();
    return { x: x + width / 2, y: y + height / 2 };
  });
  await page.mouse.move(morePoint.x, morePoint.y);
  const moreTipStyle = () => dock.evalInDock(root => {
    const tip = root.querySelector('[data-icon="more"] .tip');
    const { visibility, opacity, backgroundColor } = getComputedStyle(tip);
    return { visibility, opacity, backgroundColor };
  });
  await until(async () => (await moreTipStyle()).opacity === '1', 'the More tooltip appears on hover');
  assert.equal((await moreTipStyle()).backgroundColor, 'rgb(22, 22, 22)');
  await page.keyboard.press('Escape');
  await until(async () => (await moreTipStyle()).visibility === 'hidden', 'Escape hides the tooltip');
  await dock.click('[data-icon="more"]');
  const menuTree = await mediaCdp.send('Accessibility.getFullAXTree');
  assert.ok(menuTree.nodes.some(node => node.role?.value === 'button' && node.name?.value === 'Move playback controls'));
  assert.equal(await dock.evalInDock(root => root.querySelector('.move-dock-action svg')), null,
    'the Move playback controls action is text-only');
  assert.deepEqual(await dock.evalInDock(root => [
    root.activeElement.type,
    root.activeElement.getAttribute('aria-valuetext'),
    root.querySelector('.speed-value').textContent,
  ]), ['range', '1.1×', '1.1×']);
  assert.equal(await dock.evalInDock(root => getComputedStyle(root.querySelector('.speed-value')).color), 'rgb(242, 228, 204)');
  assert.match(await dock.evalInDock(root => getComputedStyle(root.querySelector('.dock-menu')).backdropFilter), /blur\(12px\)/);
  await page.keyboard.press('End');
  await page.waitForFunction(() => window.originalVideo.playbackRate === 3);
  await page.keyboard.press('Escape');
  assert.equal(await dock.evalInDock(root => root.querySelector('.dock-menu').hidden), true);
  const priorTime = await page.evaluate(() => window.originalVideo.currentTime);
  await dock.evalInDock(root => root.querySelector('.timeline input').focus());
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(previous => window.originalVideo.currentTime > previous, priorTime);

  const dockRect = () => dock.evalInDock(root => root.host.getBoundingClientRect().toJSON());
  for (const [edge, dx, dy] of [
    ['top', 140, -210], ['right', -100, 60], ['bottom', 70, -40], ['left', -60, 50],
  ]) {
    const before = await dockRect();
    const x = edge === 'left' ? before.left + 4 : edge === 'right' ? before.right - 4 : before.left + before.width / 2;
    const y = edge === 'top' ? before.top + 4 : edge === 'bottom' ? before.bottom - 4 : before.top + before.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 5 });
    await page.mouse.up();
    await until(async () => {
      const box = await dockRect();
      return Math.abs(box.x - before.x - dx) < 1 && Math.abs(box.y - before.y - dy) < 1;
    }, `dock follows a drag from the ${edge} edge`);
  }
  const moved = await dockRect();
  const seekBar = await dock.evalInDock(root => root.querySelector('.timeline input').getBoundingClientRect().toJSON());
  await page.mouse.move(seekBar.left + seekBar.width * .28, seekBar.top + seekBar.height / 2);
  await page.mouse.down();
  await page.mouse.move(seekBar.left + seekBar.width * .75, seekBar.top + seekBar.height / 2, { steps: 5 });
  await page.mouse.up();
  await page.waitForFunction(() => window.originalVideo.currentTime > 20);
  assert.deepEqual(await dockRect(), moved);
  await page.evaluate(time => { window.originalVideo.currentTime = time; }, priorTime);

  await page.evaluate(() => {
    document.addEventListener('fullscreenchange', () => {
      // A site can reinsert the player on fullscreen, which closes the video's popover.
      const player = window.originalParent;
      const { parentNode, nextSibling } = player;
      window.originalVideo.style.setProperty('width', 'calc(100vw - 240px)', 'important');
      player.remove();
      parentNode.insertBefore(player, nextSibling);
      window.playerRelocated = true;
    }, { once: true });
  });
  await page.bringToFront();
  await dock.click('[data-icon="maximize"]');
  const fullscreenExit = '[aria-label="Exit fullscreen"]';
  await until(() => dock.evalInDock((root, selector) => root.querySelector(selector)?.getClientRects().length, fullscreenExit), 'LENS dock is visible during fullscreen');
  assert.ok(await dock.evalInDock(root => root.querySelector('.dock-wrap').getAnimations().some(
    animation => animation.effect.getKeyframes().some(frame => frame.translate && frame.translate !== 'none'),
  )), 'the dock glides into the fullscreen presentation');
  await page.waitForFunction(() => {
    const video = window.originalVideo;
    const { left, top, width, height } = video.getBoundingClientRect();
    return window.playerRelocated && document.fullscreenElement === document.documentElement && video.matches(':popover-open') &&
      Math.abs(left - 120) < 1 && Math.abs(top) < 1 && width === innerWidth - 240 && height === innerHeight &&
      document.elementFromPoint(innerWidth / 2, innerHeight / 2) === video;
  });
  const side = await page.evaluate(() => {
    const { left, top } = document.querySelector('#site-fullscreen-controls').getBoundingClientRect();
    return { x: left + 12, y: top + 12 };
  });
  await page.mouse.click(side.x, side.y);
  assert.equal(await page.evaluate(() => document.fullscreenElement === document.documentElement), true);
  assert.deepEqual(await page.evaluate(() => [
    document.querySelector('#primary') === window.originalVideo,
    window.originalVideo.parentNode === window.originalParent,
    window.originalVideo.controls,
  ]), [true, true, false]);
  const fullscreenTree = await mediaCdp.send('Accessibility.getFullAXTree');
  assert.ok(fullscreenTree.nodes.some(node => node.role?.value === 'button' && node.name?.value === 'Exit fullscreen'));
  assert.ok(fullscreenTree.nodes.some(node => node.role?.value === 'slider' && node.name?.value === 'Timeline'));
  const fullscreenTime = await page.evaluate(() => window.originalVideo.currentTime);
  await dock.evalInDock(root => root.querySelector('.timeline input').focus());
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(time => window.originalVideo.currentTime > time, fullscreenTime);
  const playFrom = await page.evaluate(() => window.originalVideo.currentTime);
  await dock.click('.play-main');
  await page.waitForFunction(time => !window.originalVideo.paused && window.originalVideo.currentTime > time + .05, playFrom);
  await until(() => dock.evalInDock(root =>
    Math.abs(root.querySelector('.timeline input').valueAsNumber - window.originalVideo.currentTime) < .15),
  'the timeline follows the original video in fullscreen');
  const fullscreenShot = await page.screenshot({ scale: 'css' });
  assert.ok(await stripeContrast(page, fullscreenShot, 160) >= 30, 'The fullscreen screenshot shows the original video image');
  const pixel = await screenshotRow(page, fullscreenShot, { ...side, width: 1 });
  assert.ok(pixel.slice(0, 3).every(channel => channel < 20), 'The site controls are covered by the fullscreen backdrop');
  assert.equal(await page.evaluate(({ x, y }) =>
    document.elementFromPoint(x, y).id === 'site-fullscreen-controls', side), false, 'Site playback controls cannot be clicked in LENS fullscreen');
  await dock.click('.play-main');
  await page.waitForFunction(() => window.originalVideo.paused);
  await page.mouse.click(4, 4);
  await until(desktopDockHidden, 'the dock hides while fullscreen and paused');
  await page.mouse.move(8, 8);
  await until(async () => !(await desktopDockHidden()), 'pointer movement reveals the dock in fullscreen');
  await page.evaluate(() => {
    document.addEventListener('fullscreenchange', () => {
      // Some players apply their inline layout after LENS exits fullscreen.
      requestAnimationFrame(() => {
        Object.assign(window.originalVideo.style, {
          left: '0px', top: '0px', transform: 'none', width: '640px', height: '360px',
        });
        window.playerResetLayout = true;
      });
    }, { once: true });
  });
  await dock.click(fullscreenExit);
  await until(() => dock.evalInDock(root => root.querySelector('[aria-label="Fullscreen"]') !== null), 'exit returns to theater controls');
  assert.equal(await page.evaluate(() => document.fullscreenElement), null);
  const centeredTheater = () => page.evaluate(() => {
    const video = window.originalVideo;
    const { left, top, width, height } = video.getBoundingClientRect();
    const { clientWidth, clientHeight } = document.documentElement;
    return window.playerResetLayout && video.matches(':popover-open') &&
      Math.abs(2 * left + width - clientWidth) < 2 && Math.abs(2 * top + height - clientHeight) < 2;
  });
  await until(centeredTheater, 'theater remains centered after the site reapplies inline layout on fullscreen exit');
  assert.deepEqual(await dockRect(), moved);
  await dock.click('[data-icon="maximize"]');
  await until(() => dock.evalInDock((root, selector) => root.querySelector(selector) !== null, fullscreenExit), 'enter fullscreen again');
  await page.evaluate(() => document.exitFullscreen());
  await until(() => dock.evalInDock(root => root.querySelector('[aria-label="Fullscreen"]') !== null), 'browser exit returns to theater controls');
  await until(centeredTheater, 'browser exit also returns the video to the center');
  await dock.click('[data-icon="pip"]');
  await until(() => page.evaluate(() => document.pictureInPictureElement === window.originalVideo), 'enter Picture-in-Picture');
  await dock.click('[data-icon="pip"]');
  await until(() => page.evaluate(() => document.pictureInPictureElement === null), 'exit Picture-in-Picture');
  await dock.click('[data-icon="maximize"]');
  await until(() => dock.evalInDock((root, selector) => root.querySelector(selector) !== null, fullscreenExit), 'enter fullscreen before closing viewer');
  await dock.click('[data-icon="close"]');
  await page.waitForSelector('lens-layer', { state: 'detached' });
  await page.waitForFunction(() => document.fullscreenElement === null);
  assert.deepEqual(await page.evaluate(() => [
    window.originalVideo.style.borderRadius, window.originalVideo.style.left, window.originalVideo.style.top,
    window.originalVideo.style.transform, window.originalVideo.style.width, window.originalVideo.style.height,
    window.originalVideo.hasAttribute('popover'), window.originalVideo.controls,
  ]), ['8px', '0px', '0px', 'none', '640px', '360px', false, false]);

  const settings = await context.newPage();
  trackErrors(settings);
  await settings.goto(`chrome-extension://${id}/settings.html`);
  await settings.getByLabel('Language', { exact: true }).selectOption('ar');
  await settings.getByLabel('نظام الألوان', { exact: true }).selectOption('light');
  assert.ok((await settings.locator('#appearance').boundingBox()).width > 500, 'The desktop settings panel keeps room for labels and controls');
  const blur = settings.getByRole('slider', { name: 'تمويه خلفية الشريط' });
  assert.equal(await blur.inputValue(), '10');
  await blur.fill('16');
  await blur.press('ArrowRight');
  assert.equal(await blur.inputValue(), '17');
  const tint = settings.getByRole('slider', { name: 'درجة تعتيم الشريط' });
  assert.equal(await tint.inputValue(), '20');
  await tint.fill('58');
  await tint.press('ArrowRight');
  assert.equal(await tint.inputValue(), '59');
  const refraction = settings.getByRole('slider', { name: 'درجة انكسار الزجاج' });
  assert.equal(await refraction.inputValue(), '60');
  await refraction.fill('72');
  await refraction.press('ArrowRight');
  assert.equal(await refraction.inputValue(), '73');
  if (capture) {
    await settings.evaluate(() => document.fonts.ready.then(() => true));
    await settings.screenshot({ path: `${folder}/settings-ar-light.png`, fullPage: true });
  }
  await settings.getByLabel('عناصر تحكّم معتمة', { exact: true }).check();
  await settings.getByLabel('أخفِ أدوات التحكّم عند الخمول', { exact: true }).check();
  const playbackColor = settings.getByLabel('لون التشغيل', { exact: true });
  await playbackColor.fill('#008a68');
  await settings.waitForFunction(async () => (await chrome.storage.local.get('preferences')).preferences?.playbackColor === '#008a68');
  await settings.getByText('تم حفظ التفضيلات.').waitFor();
  await settings.reload();
  await settings.getByRole('heading', { name: 'الإعدادات' }).waitFor();
  assert.equal(await settings.locator('html').getAttribute('dir'), 'rtl');
  assert.equal(await settings.getByLabel('نظام الألوان', { exact: true }).inputValue(), 'light');
  assert.equal(await playbackColor.inputValue(), '#008a68');
  assert.equal(await settings.getByLabel('عناصر تحكّم معتمة', { exact: true }).isChecked(), true);
  assert.equal(await blur.inputValue(), '17');
  assert.equal(await blur.isDisabled(), true);
  assert.equal(await tint.inputValue(), '59');
  assert.equal(await tint.isDisabled(), true);
  assert.equal(await refraction.inputValue(), '73');
  assert.equal(await refraction.isDisabled(), true);
  assert.equal(await settings.getByLabel('أخفِ أدوات التحكّم عند الخمول', { exact: true }).isChecked(), true);
  await accessibility(settings);
  await settings.close();

  await page.bringToFront();
  await page.setViewportSize({ width: 390, height: 680 });
  const rtlPopup = await action(browserCdp, id, page);
  await until(() => rtlPopup.evaluate('document.querySelector(".popup-ui[dir=rtl]") && document.querySelector(".video-result") !== null'), 'Arabic popup');
  await rtlPopup.screenshot('popup-ar-light');
  await rtlPopup.click('.video-result');
  await page.waitForSelector('lens-layer');
  const compact = await dockFor(mediaCdp, page);
  assert.deepEqual(await compact.evalInDock(root => [
    root.querySelector('.viewer-ui').dir,
    root.querySelector('.viewer-ui').dataset.opaque,
    root.querySelector('input[aria-label="الخط الزمني"]').dir,
    getComputedStyle(root.querySelector('.wide-action')).display,
  ]), ['rtl', 'true', 'ltr', 'none']);
  const stageBottom = await page.evaluate(() => window.originalVideo.getBoundingClientRect().bottom);
  const dockTop = await compact.evalInDock(root => root.querySelector('.dock').getBoundingClientRect().top);
  assert.ok(dockTop >= stageBottom, 'The compact dock leaves the short video unobstructed');
  assert.equal(await compact.evalInDock(root => getComputedStyle(root.querySelector('.dock-wrap'), '::before').backdropFilter), 'none');
  if (capture) {
    await page.screenshot({ path: `${folder}/viewer-ar-light-390.png`, animations: 'disabled' });
  }
  await compact.click('[data-icon="more"]');
  assert.equal(await compact.evalInDock(root => root.querySelector('.dock-menu').hidden), false);
  assert.equal(await compact.evalInDock(root => getComputedStyle(root.querySelector('.dock-menu')).right), '13px',
    'the Arabic More menu stays anchored to the right-side More control');
  assert.equal(await compact.evalInDock(root => getComputedStyle(root.querySelector('.dock-menu')).backdropFilter), 'none');
  assert.ok(await compact.evalInDock(root => {
    const speed = root.querySelector('.speed-value');
    const track = root.querySelector('.timeline input');
    const accent = getComputedStyle(speed).getPropertyValue('--accent');
    return accent.includes('#008a68') && accent === getComputedStyle(track).getPropertyValue('--accent')
      && getComputedStyle(speed).color !== 'rgb(66, 60, 52)';
  }), 'the saved color is shared by playback speed and the timeline');
  await compact.click('.dock-menu-actions button:nth-child(3)');
  await page.waitForFunction(() => document.fullscreenElement === document.documentElement);
  await until(() => compact.evalInDock(root => root.querySelector('.dock-menu-actions button:nth-child(3)').textContent === 'إنهاء ملء الشاشة'), 'Arabic fullscreen action changes to Exit fullscreen');
  await compact.click('[data-icon="more"]');
  await compact.evalInDock(async root => {
    const menu = root.querySelector('.dock-menu');
    await Promise.allSettled(menu.getAnimations().map(animation => animation.finished));
  });
  await page.evaluate(() => { window.originalVideo.playbackRate = 1.75; });
  await until(() => compact.evalInDock(root => {
    const speed = root.querySelector('.speed-field input');
    const value = `${new Intl.NumberFormat('ar', { maximumFractionDigits: 2 }).format(1.75)}×`;
    return speed.getAttribute('aria-label') === 'سرعة التشغيل' && speed.getAttribute('aria-valuetext') === value
      && root.querySelector('.speed-value').textContent === value;
  }), 'a site speed change updates the Arabic fullscreen viewer');
  await compact.click('.dock-menu-actions button:nth-child(3)');
  await page.waitForFunction(() => !document.fullscreenElement && window.originalVideo.matches(':popover-open'));
  await until(() => compact.evalInDock(root => root.querySelector('.dock-menu-actions button:nth-child(3)').textContent === 'ملء الشاشة'), 'compact action resets after exiting fullscreen');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await until(() => compact.evalInDock(root => matchMedia('(prefers-reduced-motion: reduce)').matches
    && root.querySelector('.dock-wrap').getAnimations().length === 0), 'reduced motion cancels the returning dock animation');
  await compact.click('[data-icon="more"]');
  assert.deepEqual(await compact.evalInDock(root => {
    const menu = root.querySelector('.dock-menu');
    return [menu.hidden, menu.getAnimations().length];
  }), [false, 0], 'Arabic More opens immediately with reduced motion');
  await page.keyboard.press('Escape');
  await page.emulateMedia({ reducedMotion: null });
  await compact.click('[data-icon="more"]');
  await page.keyboard.press('Escape');
  assert.equal(await compact.evalInDock(root => root.querySelector('.dock-menu').hidden), true);
  const compactTop = () => compact.evalInDock(root => root.querySelector('.dock').getBoundingClientRect().top);
  const oldTop = await compactTop();
  await compact.click('[data-icon="more"]');
  assert.equal(await compact.evalInDock(root => root.querySelector('.move-dock-action').textContent), 'حرّك أدوات التشغيل');
  await compact.evalInDock(root => root.querySelector('.move-dock-action').focus());
  await page.keyboard.press('Enter');
  assert.equal(await compact.evalInDock(root => root.activeElement.dataset.icon), 'more');
  assert.equal(await compact.evalInDock(root => {
    const dock = root.querySelector('.dock').getBoundingClientRect();
    const hint = root.querySelector('.dock-placement-help');
    const box = hint.getBoundingClientRect();
    return !hint.hidden && box.left >= dock.left && box.right <= dock.right;
  }), true, 'the placement hint fits inside the dock width in compact Arabic');
  await page.keyboard.press('ArrowUp');
  await until(async () => (await compactTop()) < oldTop, 'keyboard moves the Arabic dock');
  await page.keyboard.press('Enter');
  assert.equal(await compact.evalInDock(root => root.querySelector('.dock-menu').hidden), true);
  await compact.click('[data-icon="more"]');
  await compact.click('.move-dock-action');
  await page.mouse.click(195, 5);
  await until(async () => Math.abs((await compactTop()) - 12) < 1, 'click placement clamps the dock to the viewport');
  await compact.click('[data-icon="more"]');
  await until(() => compact.evalInDock(root => root.querySelector('.viewer-ui').dataset.menuBelow === 'true'), 'options open below the raised dock');
  await page.keyboard.press('Escape');

  await page.evaluate(() => {
    window.originalVideo.playbackRate = 1;
    window.originalVideo.currentTime = 0;
  });
  await compact.click('.play-main');
  await page.waitForFunction(() => !window.originalVideo.paused);
  const hiddenDock = () => compact.evalInDock(root => root.querySelector('.dock-wrap').hidden);
  await until(hiddenDock, 'dock hides with a stationary pointer after clicking Play');
  assert.equal(await compact.evalInDock(root => getComputedStyle(root.querySelector('.reveal-controls')).opacity), '0');
  await page.mouse.move(170, 290);
  await until(async () => !(await hiddenDock()), 'pointer motion reveals the dock');
  assert.equal(await compactTop(), 12, 'the dock fades in at its placed position');
  await until(hiddenDock, 'dock hides again after pointer motion');
  await page.keyboard.press('Tab');
  assert.equal(await compact.evalInDock(root => root.activeElement.matches('.reveal-controls')), true);
  await page.keyboard.press('Enter');
  assert.deepEqual(await compact.evalInDock(root => {
    const wrap = root.querySelector('.dock-wrap');
    return [wrap.hidden, getComputedStyle(wrap.querySelector('.dock')).opacity, getComputedStyle(wrap, '::before').opacity];
  }), [false, '1', '1'], 'keyboard recovery shows the dock immediately');
  await page.keyboard.press('Tab');
  assert.equal(await compact.evalInDock(root => root.activeElement.dataset.icon), 'more');
  await compact.click('.play-main');
  await page.waitForFunction(() => window.originalVideo.paused);
  await until(hiddenDock, 'dock hides with a stationary pointer after clicking Pause');
  const hiddenRtlTree = await mediaCdp.send('Accessibility.getFullAXTree');
  assert.ok(hiddenRtlTree.nodes.some(node => node.role?.value === 'button' && node.name?.value === 'أظهر أدوات التشغيل'));
  await page.keyboard.press('Tab');
  assert.equal(await compact.evalInDock(root => root.activeElement.matches('.reveal-controls')), true);
  await page.keyboard.press('Enter');
  await delay(2500);
  assert.equal(await hiddenDock(), false, 'keyboard focus keeps the paused dock visible');
  await page.mouse.click(170, 290);
  await page.evaluate(async () => {
    const video = window.originalVideo;
    video.currentTime = video.duration - .1;
    await video.play();
  });
  await page.waitForFunction(() => window.originalVideo.ended);
  await until(hiddenDock, 'dock hides again after the video ends');
  const liveSettings = await context.newPage();
  await liveSettings.goto(`chrome-extension://${id}/settings.html`);
  await liveSettings.getByRole('button', { name: 'استعد اللون الافتراضي' }).click();
  await until(() => compact.evalInDock(root => getComputedStyle(root.querySelector('.speed-value')).color === 'rgb(66, 60, 52)'),
    'restoring the default recolors the open viewer');
  await liveSettings.getByLabel('عناصر تحكّم معتمة', { exact: true }).uncheck();
  const liveBlur = liveSettings.getByRole('slider', { name: 'تمويه خلفية الشريط' });
  await liveBlur.fill('21');
  await until(() => compact.evalInDock(root =>
    getComputedStyle(root.querySelector('.dock-wrap'), '::before').backdropFilter.includes('blur(21px)')
  ), 'blur preference updates the open viewer');
  const liveRefraction = liveSettings.getByRole('slider', { name: 'درجة انكسار الزجاج' });
  await liveRefraction.fill('0');
  await until(() => compact.evalInDock(root => {
    const surface = getComputedStyle(root.querySelector('.dock-wrap'), '::before');
    return surface.filter === 'none' && surface.backdropFilter.includes('blur(21px)');
  }), 'zero refraction disables edge displacement without disabling blur');
  await liveRefraction.fill('100');
  await until(() => compact.evalInDock(root => {
    const scale = Number(root.querySelector('feDisplacementMap').getAttribute('scale'));
    const surface = getComputedStyle(root.querySelector('.dock-wrap'), '::before');
    return scale === 0.4 && surface.filter.includes('lens-glass-refraction');
  }), 'maximum refraction updates the open viewer');
  const previousTint = await compact.evalInDock(root => getComputedStyle(root.querySelector('.dock-wrap'), '::before').backgroundImage);
  await liveSettings.getByRole('slider', { name: 'درجة تعتيم الشريط' }).fill('85');
  await until(() => compact.evalInDock((root, previousTint) => {
    const material = getComputedStyle(root.querySelector('.dock-wrap'), '::before');
    return material.backgroundImage !== previousTint && material.backdropFilter.includes('blur(21px)')
      && getComputedStyle(root.querySelector('.dock')).getPropertyValue('--glass-tint-level').trim() === '0.85';
  }, previousTint), 'tint updates the open viewer independently of blur');
  assert.equal(await compact.evalInDock(root => getComputedStyle(root.querySelector('.dock'), '::after').content), 'none');
  assert.match(await compact.evalInDock(root => getComputedStyle(root.querySelector('.dock-wrap'), '::before').boxShadow), /rgba\(0, 0, 0, 0\.24\)/);
  // An in-memory test chart exercises the original video layer, rather than a page background.
  await liveSettings.getByLabel('أخفِ أدوات التحكّم عند الخمول', { exact: true }).uncheck();
  await liveSettings.getByRole('slider', { name: 'درجة تعتيم الشريط' }).fill('0');
  await liveRefraction.fill('0');
  await until(() => compact.evalInDock(root => {
    const dock = root.querySelector('.dock');
    const material = getComputedStyle(dock.parentElement, '::before');
    return material.filter === 'none'
      && getComputedStyle(dock.querySelector('.play-main')).color === 'rgb(255, 255, 255)'
      && root.querySelector('.viewer-ui').getAttribute('data-clear-glass') !== null;
  }), 'zero tint gives the live dock neutral controls and zero refraction');
  await page.setViewportSize({ width: 1120, height: 740 });
  await page.bringToFront();
  await delay(2500);
  assert.equal(await hiddenDock(), false, 'the open dock stays visible with auto-hide disabled');
  await compact.click('[data-icon="more"]');
  await compact.click('.move-dock-action');
  await page.mouse.click(560, 580);
  await until(async () => (await compactTop()) > 500, 'place the dock over the video for the backdrop test');
  await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 540;
    const context = canvas.getContext('2d');
    for (let x = 0; x < canvas.width; x += 18) {
      context.fillStyle = x % 36 ? '#ffffff' : '#000000';
      context.fillRect(x, 0, 18, canvas.height);
    }
    window.originalVideo.muted = true;
    window.originalVideo.srcObject = canvas.captureStream(15);
    await window.originalVideo.play();
  });
  await page.waitForFunction(() => window.originalVideo.videoWidth === 960 && !window.originalVideo.paused);
  const chart = await compact.evalInDock(root => {
    const dock = root.querySelector('.dock');
    for (const child of dock.children) child.style.visibility = 'hidden';
    const rect = dock.getBoundingClientRect();
    return { x: rect.x + 10, y: rect.y + 10, width: rect.width - 20, height: rect.height - 20 };
  });
  const measureLiveBlur = async value => {
    await liveSettings.bringToFront();
    await liveBlur.fill(String(value));
    await until(() => compact.evalInDock((root, value) =>
      getComputedStyle(root.querySelector('.dock-wrap'), '::before').backdropFilter.includes(`blur(${value}px)`)
    , value), `open viewer applies ${value}px blur to the test chart`);
    await page.bringToFront();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    return stripeContrast(page, await page.screenshot({ clip: chart, animations: 'disabled' }));
  };
  const sharpVideo = await measureLiveBlur(0);
  const softVideo = await measureLiveBlur(24);
  assert.ok(sharpVideo >= 230 && softVideo < sharpVideo / 2,
    `Zero effects preserve the original black and white levels and blur still works independently (${sharpVideo} → ${softVideo})`);
  console.log(`Playing video at minimum tint, rendered stripe contrast from blur 0px to 24px: ${sharpVideo} → ${softVideo}.`);
  await liveSettings.close();
  await page.bringToFront();
  await page.evaluate(() => {
    for (const track of window.originalVideo.srcObject.getTracks()) track.stop();
    window.originalVideo.remove();
  });
  await page.waitForSelector('lens-layer', { state: 'detached' });

  await page.evaluate(() => {
    const siteVideo = document.querySelector('#secondary');
    siteVideo.setAttribute('popover', 'manual');
    siteVideo.showPopover();
  });
  const fallbackPopup = await action(browserCdp, id, page);
  await until(() => fallbackPopup.evaluate('document.querySelector(".video-result") !== null'), 'site-owned popover video');
  await fallbackPopup.click('.video-result');
  await page.waitForSelector('lens-layer');
  assert.equal(await page.locator('div[popover="manual"]').count(), 0);
  const fallback = await dockFor(mediaCdp, page);
  await fallback.click('[aria-label="ملء الشاشة"]');
  await until(() => fallback.evalInDock(root => root.querySelector('.dock-status').textContent === 'ملء الشاشة غير متاح لهذا الفيديو.'), 'site-owned open popover prevents fullscreen and shows a localized error');
  await fallback.click('[data-icon="close"]');
  await page.waitForSelector('lens-layer', { state: 'detached' });
  assert.equal(await page.evaluate(() => document.querySelector('#secondary').matches(':popover-open')), true);

  await page.goto(`${url}/playground.html`);
  const empty = await action(browserCdp, id, page);
  await until(() => empty.evaluate('document.body?.innerText.includes("لم يُعثر على فيديو")'), 'Arabic empty state');
  await page.goto('chrome://version/');
  const restricted = await action(browserCdp, id, page);
  await until(() => restricted.evaluate('document.body?.innerText.includes("قراءة هذه الصفحة")'), 'restricted page guidance');
  assert.deepEqual(pageFontRequests, []);
  assert.deepEqual(browserErrors, []);
});

test('toolbar finds authorized embedded videos and opens the bilingual video site directory', { timeout: 35000 }, async t => {
  const { server, url: loopback } = await serve('tests');
  t.after(() => server.close());
  const url = loopback.replace('127.0.0.1', 'lens.test');
  const other = loopback.replace('127.0.0.1', 'ungranted.test');
  const dir = resolve('dist');
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium', headless: true, viewport: { width: 1120, height: 850 },
    args: [
      `--disable-extensions-except=${dir}`, `--load-extension=${dir}`, '--enable-unsafe-extension-debugging',
      '--host-resolver-rules=MAP lens.test 127.0.0.1, MAP ungranted.test 127.0.0.1', '--no-proxy-server',
    ],
  });
  t.after(() => context.close());
  const page = context.pages()[0];
  const video = (title, src = '') =>
    `<main><video preload="auto" playsinline style="width:320px;height:180px" aria-label="${title}" ${src ? `src="${src}"` : ''}></video></main>`;
  await context.route(/\/frame-fixture\.html(?:\?|$)/, route => {
    const address = new URL(route.request().url());
    const frame = address.searchParams.get('frame');
    const embed = (id, src, style = '') => `<iframe id="${id}" src="${src}" style="width:400px;height:245px;${style}"></iframe>`;
    let body = '';
    if (frame === 'parent') body = embed('inner', '/frame-fixture.html?frame=inner');
    else if (frame === 'inner') body = video('Course inside a nested frame', '/fixture.webm');
    else if (frame === 'hidden') body = video('Hidden player');
    else if (address.origin === other) body = video('Unapproved provider');
    else {
      body = video('Top-level player', '/fixture.webm') + embed('parent', '/frame-fixture.html?frame=parent')
        + embed('provider', 'https://www.youtube.com/embed/lens-fixture')
        + embed('unapproved', `${other}/frame-fixture.html?frame=unapproved`)
        + embed('hidden', '/frame-fixture.html?frame=hidden', 'display:none');
    }
    return route.fulfill({ contentType: 'text/html', body: `<!doctype html><meta charset="utf-8">${body}` });
  });
  await context.route('https://www.youtube.com/embed/lens-fixture', route => route.fulfill({
    contentType: 'text/html', body: video('Already authorized video provider'),
  }));

  await page.goto(`${url}/frame-fixture.html`);
  const nested = page.frames().find(frame => frame.url().includes('?frame=inner'));
  assert.ok(nested);
  await nested.waitForSelector('video');
  const cdp = await context.browser().newBrowserCDPSession();
  const { extensions } = await cdp.send('Extensions.getExtensions');
  const id = extensions.find(extension => extension.name === 'LENS')?.id;
  assert.ok(id);
  const frameCdp = await context.newCDPSession(page);
  const executions = new Map();
  const injected = [];
  frameCdp.on('Runtime.executionContextCreated', ({ context }) => executions.set(context.id, context.auxData.frameId));
  frameCdp.on('Debugger.scriptParsed', ({ url, executionContextId }) => {
    if (url === `chrome-extension://${id}/viewer.js`) injected.push(executions.get(executionContextId));
  });
  await frameCdp.send('Runtime.enable');
  await frameCdp.send('Debugger.enable');
  const { frameTree } = await frameCdp.send('Page.getFrameTree');
  const parentFrame = frameTree.childFrames.find(({ frame }) => frame.url.includes('?frame=parent'));
  const nestedId = parentFrame.childFrames.find(({ frame }) => frame.url.includes('?frame=inner')).frame.id;
  const popup = await action(cdp, id, page);
  await until(() => popup.evaluate('document.querySelectorAll(".video-result").length === 3'), 'three accessible videos');
  const names = await popup.evaluate('Array.from(document.querySelectorAll(".video-result .label"), element => element.textContent)');
  assert.deepEqual(names.sort(), ['Already authorized video provider', 'Course inside a nested frame', 'Top-level player']);
  assert.deepEqual(injected, [], 'scans leave the playback bundle unloaded');
  async function select(popup, title) {
    const index = await popup.evaluate(`Array.from(document.querySelectorAll('.video-result .label'))
      .findIndex(label => label.textContent === ${JSON.stringify(title)})`);
    assert.ok(index >= 0, title);
    await popup.click(`.video-list > li:nth-child(${index + 1}) .video-result`);
  }
  await frameCdp.send('HeapProfiler.collectGarbage');
  await nested.evaluate(() => { window.fixtureVideo = document.querySelector('video'); });
  await select(popup, 'Course inside a nested frame');
  await nested.waitForSelector('lens-layer');
  assert.deepEqual(injected, [nestedId], 'only the selected document executes the playback bundle');
  assert.equal(await nested.evaluate(() => window.fixtureVideo === document.querySelector('video')
    && window.fixtureVideo.parentNode.localName === 'main'), true);
  assert.equal(await page.locator('lens-layer').count(), 0);

  const next = await action(cdp, id, page);
  await until(() => next.evaluate('document.querySelectorAll(".video-result").length === 3'), 'videos are available on rescan');
  await select(next, 'Top-level player');
  await page.waitForSelector('lens-layer');
  await nested.waitForSelector('lens-layer', { state: 'detached' });
  await nested.waitForFunction(() => ![...document.fonts].some(face => face.family.startsWith('Lens ')));
  assert.deepEqual(injected, [nestedId, frameTree.frame.id]);

  const entry = await action(cdp, id, page);
  await until(() => entry.evaluate('document.querySelectorAll(".video-result").length === 3'), 'the toolbar finishes scanning');
  const directoryOpened = context.waitForEvent('page', { timeout: 6500 });
  await entry.click('.directory-link');
  const directory = await directoryOpened;
  await directory.waitForURL('**/settings.html#videoSites');
  const catalog = directory.getByRole('region', { name: 'Video sites' });
  await catalog.waitFor();
  assert.equal(await catalog.getByRole('link').count(), 33);
  const search = catalog.getByRole('searchbox', { name: 'Search video sites' });
  await search.fill('ادراك');
  assert.equal(await catalog.getByRole('link', { name: /Edraak/ }).count(), 1);
  assert.equal(await catalog.getByRole('link').count(), 1);
  await search.fill('zz-no-site');
  await catalog.getByRole('status').filter({ hasText: 'No sites match your search.' }).waitFor();
  await search.fill('ted.com');
  const ted = catalog.getByRole('link', { name: /TED Talks/ });
  assert.equal(await ted.getAttribute('href'), 'https://www.ted.com/talks');
  assert.match(await ted.getAttribute('rel'), /noopener/);
  await context.route('https://www.ted.com/talks', route => route.fulfill({
    contentType: 'text/html', body: '<title>Site destination</title>',
  }));
  const opened = directory.waitForEvent('popup');
  await ted.click();
  const site = await opened;
  await site.waitForURL('https://www.ted.com/talks');
  await site.close();

  await directory.getByLabel('Language', { exact: true }).selectOption('ar');
  await directory.setViewportSize({ width: 340, height: 720 });
  const arabic = directory.getByRole('region', { name: 'مواقع الفيديو' });
  const arabicSearch = arabic.getByRole('searchbox', { name: 'ابحث في مواقع الفيديو' });
  assert.equal(await arabicSearch.inputValue(), 'ted.com');
  await arabicSearch.fill('اكاديمية خان');
  await arabic.getByRole('link', { name: /أكاديمية خان/ }).waitFor();
  assert.equal(await arabic.getByRole('link').count(), 1);
  assert.equal(await arabic.evaluate(element =>
    element.closest('[dir]').dir === 'rtl' && element.scrollWidth <= element.clientWidth), true);
});

test('playback follows the video clock and coalesces timeline and speed input', { timeout: 30000 }, async t => {
  const { server, url } = await serve('playground');
  t.after(() => server.close());
  const browser = await chromium.launch({ channel: 'chromium' });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1100, height: 1000 } });
  await page.goto(url);
  await page.waitForFunction(() => document.querySelector('video')?.readyState >= 2);
  await page.locator('.dock').scrollIntoViewIfNeeded();
  await page.evaluate(() => document.querySelector('video').play());
  await page.waitForFunction(() => document.querySelector('video').currentTime > .15);
  const maximumLag = await page.evaluate(async () => {
    const video = document.querySelector('video');
    const slider = document.querySelector('.timeline input');
    let lag = 0;
    for (let frame = 0; frame < 50; frame++) {
      await new Promise(requestAnimationFrame);
      lag = Math.max(lag, Math.abs(video.currentTime - slider.valueAsNumber));
    }
    video.pause();
    return lag;
  });
  console.log(`Maximum timeline drift over 50 playback frames: ${(1000 * maximumLag).toFixed(1)}ms.`);
  assert.ok(maximumLag <= .15, `Timeline drift was ${maximumLag}s`);

  const seekBar = page.getByRole('slider', { name: 'Timeline' });
  const { x, y, width, height } = await seekBar.boundingBox();
  await page.mouse.move(x + width * .2, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width * .7, y + height / 2, { steps: 6 });
  await page.waitForFunction(() => document.querySelector('video').currentTime > 24);
  await page.mouse.up();
  await seekBar.press('Home');
  await page.waitForFunction(() => document.querySelector('video').currentTime === 0);
  await seekBar.press('ArrowRight');
  await page.waitForFunction(() => Math.abs(document.querySelector('video').currentTime - .1) < .01);
  await seekBar.press('End');
  await page.waitForFunction(() => {
    const video = document.querySelector('video');
    return video.currentTime > 35 && !video.seeking;
  });

  await page.getByRole('button', { name: 'More controls' }).click();
  const inputBurst = await page.evaluate(async () => {
    const video = document.querySelector('video');
    const slider = document.querySelector('.timeline input');
    const speed = document.querySelector('.speed-field input');
    const trace = { currentTime: [], playbackRate: [] };
    for (const property of Object.keys(trace)) {
      const accessor = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, property);
      Object.defineProperty(video, property, {
        get() { return accessor.get.call(this); },
        set(value) { trace[property].push(value); accessor.set.call(this, value); },
        configurable: true,
      });
    }
    for (const [input, values] of [[slider, [5, 10, 15, 20]], [speed, [1, 4, 6, 8]]]) {
      for (const value of values) {
        input.valueAsNumber = value;
        input.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
    const preview = [slider.previousElementSibling.textContent, speed.getAttribute('aria-valuetext')];
    await new Promise(requestAnimationFrame);
    const writes = [trace.currentTime.slice(), trace.playbackRate.slice()];
    slider.valueAsNumber = 25;
    slider.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector('.dock-close').click();
    await new Promise(requestAnimationFrame);
    return { preview, writes, afterClose: trace.currentTime };
  });
  assert.deepEqual(inputBurst, { preview: ['00:20', '3×'], writes: [[20], [3]], afterClose: [20] });

  await page.getByRole('button', { name: 'Show playback controls' }).click();
  await page.getByRole('button', { name: 'More controls' }).click();
  const rateRejected = await page.evaluate(() => {
    const video = document.querySelector('video');
    const speed = document.querySelector('.speed-field input');
    Object.defineProperty(video, 'playbackRate', {
      get: () => 1.1,
      set: () => { throw new DOMException('Unsupported rate', 'NotSupportedError'); },
    });
    video.dispatchEvent(new Event('ratechange'));
    speed.valueAsNumber = 0;
    speed.dispatchEvent(new Event('input', { bubbles: true }));
    speed.dispatchEvent(new Event('change', { bubbles: true }));
    return [speed.getAttribute('aria-valuetext'), document.querySelector('.dock-status').textContent];
  });
  assert.deepEqual(rateRejected, ['1.1×', 'This player couldn’t change speed.']);

  const liveWindow = await page.evaluate(async () => {
    const video = document.querySelector('video');
    const slider = document.querySelector('.timeline input');
    let spans = [[100, 104], [109, 120]];
    let time = 102;
    let seeking = false;
    const seeks = [];
    Object.defineProperties(video, {
      duration: { get: () => Infinity },
      seeking: { get: () => seeking },
      seekable: { get: () => ({ length: spans.length, start: i => spans[i][0], end: i => spans[i][1] }) },
      currentTime: {
        get: () => time,
        set: value => { time = value; seeks.push(value); },
      },
    });
    const pointer = type => slider.dispatchEvent(new PointerEvent(type, { pointerId: 4, isPrimary: true }));
    const input = value => {
      slider.valueAsNumber = value;
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    };
    video.dispatchEvent(new Event('durationchange'));
    pointer('pointerdown');
    input(6);
    await new Promise(requestAnimationFrame);
    const acrossGap = [time, slider.valueAsNumber];
    spans = [[102, 104], [109, 121]];
    video.dispatchEvent(new Event('progress'));
    const movedWindow = [slider.max, slider.valueAsNumber];
    seeking = true;
    input(8);
    await new Promise(requestAnimationFrame);
    const whileSeeking = time;
    seeking = false;
    video.dispatchEvent(new Event('seeked'));
    await new Promise(requestAnimationFrame);
    const resumed = time;
    seeking = true;
    input(9);
    pointer('pointerup');
    const released = time;
    pointer('pointerdown');
    input(12);
    pointer('pointercancel');
    await new Promise(requestAnimationFrame);
    const cancelled = slider.valueAsNumber;
    time = 116;
    video.dispatchEvent(new Event('seeking'));
    const external = [slider.valueAsNumber, slider.previousElementSibling.textContent];
    input(9);
    spans = [];
    video.dispatchEvent(new Event('emptied'));
    await new Promise(requestAnimationFrame);
    return { acrossGap, movedWindow, whileSeeking, resumed, released, cancelled, external, disabled: slider.disabled, seeks };
  });
  assert.deepEqual(liveWindow, {
    acrossGap: [104, 6], movedWindow: ['19', 4], whileSeeking: 104, resumed: 110, released: 111, cancelled: 9,
    external: [14, '00:14'], disabled: true, seeks: [104, 110, 111],
  });

  const mobile = await browser.newPage({ hasTouch: true, isMobile: true, viewport: { width: 420, height: 900 } });
  await mobile.goto(url);
  const touchBar = mobile.getByRole('slider', { name: 'Timeline' });
  await touchBar.scrollIntoViewIfNeeded();
  await mobile.waitForFunction(() => !document.querySelector('.timeline input').disabled);
  const touchBox = await touchBar.boundingBox();
  const session = await mobile.context().newCDPSession(mobile);
  const touch = (type, part) => session.send('Input.dispatchTouchEvent', {
    type, touchPoints: part === undefined ? [] : [{
      x: Math.round(touchBox.x + touchBox.width * part), y: Math.round(touchBox.y + touchBox.height / 2),
    }],
  });
  await touch('touchStart', .2);
  await touch('touchMove', .7);
  await mobile.waitForFunction(() => document.querySelector('video').currentTime > 24, undefined, { timeout: 4000 });
  await touch('touchEnd');
  await mobile.waitForFunction(() => {
    const slider = document.querySelector('.timeline input');
    return Math.abs(document.querySelector('video').currentTime - slider.valueAsNumber) < .1;
  });
});

test('playground exercises shared controls, compact states and Arabic forced colors', { timeout: 30000 }, async t => {
  const { server, url } = await serve('playground');
  t.after(() => server.close());
  const browser = await chromium.launch({ channel: 'chromium' });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1000, height: 900 } });
  await page.goto(url);
  await page.getByRole('heading', { name: 'Design system playground' }).waitFor();
  await page.getByRole('slider', { name: 'Backdrop blur' }).fill('0');
  await page.getByRole('heading', { name: 'Glass material' }).scrollIntoViewIfNeeded();
  await page.addStyleTag({ content: `
    .playground-stage::before {
      content: "";
      position: absolute;
      inset: 0;
      background: repeating-linear-gradient(136deg, #123553 0 19px, #faac73 20px 39px);
    }
    .playground-stage video { visibility: hidden; }
  ` });
  const material = page.locator('.dock');
  await material.scrollIntoViewIfNeeded();
  const captureMaterial = async () => {
    await material.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    return material.screenshot({ animations: 'disabled' });
  };
  const refraction = page.getByRole('slider', { name: 'Glass refraction' });
  assert.equal(await refraction.inputValue(), '60');
  assert.equal(await page.locator('feDisplacementMap').getAttribute('scale'), '0.24');
  await refraction.fill('100');
  const refracted = await captureMaterial();
  await refraction.fill('0');
  const withoutRefraction = await captureMaterial();
  assert.ok(!refracted.equals(withoutRefraction), 'The refraction slider changes the rendered synthetic backdrop');
  await refraction.fill('60');
  const tint = page.getByRole('slider', { name: 'Glass tint strength' });
  const blur = page.getByRole('slider', { name: 'Backdrop blur' });
  const chart = await page.addStyleTag({ content: '.dock > * { visibility: hidden; }' });
  await tint.fill('0');
  const clearIcons = await page.locator('.transport-icon:enabled').evaluateAll(buttons => buttons.map(button => {
    const style = getComputedStyle(button);
    return [style.backgroundImage, style.backgroundColor, getComputedStyle(button.querySelector('.glyph-edge')).display];
  }));
  assert.ok(clearIcons.length > 0);
  assert.ok(clearIcons.every(([image, fill, edge]) => image === 'none' && fill === 'rgba(0, 0, 0, 0)' && edge === 'inline'));
  await blur.fill('0');
  const sharpAtMinTint = await stripeContrast(page, await captureMaterial());
  await blur.fill('24');
  const softAtMinTint = await stripeContrast(page, await captureMaterial());
  assert.ok(sharpAtMinTint >= 20 && softAtMinTint < sharpAtMinTint / 2,
    `Native blur reduces rendered contrast at minimum tint (${sharpAtMinTint} → ${softAtMinTint})`);
  console.log(`Minimum tint, rendered stripe contrast from blur 0px to 24px: ${sharpAtMinTint} → ${softAtMinTint}.`);
  await material.evaluate(element => element.querySelector('.dock-close').click());
  await material.waitFor({ state: 'hidden' });
  const fadeCount = await page.evaluate(() => {
    document.querySelector('.reveal-controls').click();
    const fades = document.querySelector('.dock-wrap').getAnimations({ subtree: true })
      .filter(animation => animation.effect.getKeyframes().some(frame => 'opacity' in frame));
    for (const fade of fades) {
      fade.pause();
      fade.currentTime = 120;
    }
    return fades.length;
  });
  assert.ok(fadeCount, 'Reopening the dock starts a fade');
  const midFadeContrast = await stripeContrast(page, await material.screenshot());
  assert.ok(midFadeContrast < sharpAtMinTint / 3,
    `The backdrop is already blurred during the fade (${midFadeContrast} vs. ${sharpAtMinTint} unblurred)`);
  await page.locator('.dock-wrap').evaluate(element => {
    for (const animation of element.getAnimations({ subtree: true })) animation.finish();
  });
  await chart.evaluate(style => style.remove());
  await page.getByLabel('Language', { exact: true }).selectOption('ar');
  await page.getByRole('heading', { name: 'معمل نظام التصميم' }).waitFor();
  const arabicActions = await page.locator('.transport button').evaluateAll(buttons => buttons
    .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)
    .map(button => button.dataset.icon));
  assert.deepEqual(arabicActions, ['volume', 'maximize', 'rewind', 'play', 'forward', 'pip', 'more', 'close']);
  const desktopVolume = page.locator('.audio-group > .range');
  await page.mouse.move(0, 0);
  assert.equal(await desktopVolume.evaluate(element => new DOMMatrixReadOnly(getComputedStyle(element).transform).m41), -4);
  await page.getByRole('button', { name: 'كتم الصوت' }).hover();
  await until(() => desktopVolume.evaluate(element => getComputedStyle(element).opacity === '1'), 'the volume slider is revealed in Arabic');
  await page.getByLabel('تقليل الحركة').check();
  assert.deepEqual(await desktopVolume.evaluate(element => {
    const style = getComputedStyle(element);
    return [style.opacity, style.transform, style.transitionDuration];
  }), ['0', 'none', '0s']);
  await page.getByLabel('تخطيط مدمج').check();
  await page.getByRole('button', { name: 'المزيد من أدوات التحكّم' }).click();
  assert.equal(await page.getByRole('slider', { name: 'سرعة التشغيل' }).evaluate(element => document.activeElement === element), true);
  assert.equal(await page.getByRole('slider', { name: 'مستوى الصوت' }).isVisible(), true);
  assert.equal(await page.locator('.dock-menu').getByRole('button', { name: 'ملء الشاشة', exact: true }).isVisible(), true);
  await page.keyboard.press('Escape');
  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  await page.getByLabel('اللغة', { exact: true }).focus();
  const focusBorder = await page.getByLabel('اللغة', { exact: true }).evaluate(element => getComputedStyle(element).borderBottomWidth);
  assert.equal(focusBorder, '3px');
  await accessibility(page);

  const touchPage = await browser.newPage({ viewport: { width: 1000, height: 900 }, isMobile: true, hasTouch: true });
  await touchPage.goto(url);
  assert.ok(await touchPage.evaluate(() => matchMedia('(hover: none)').matches));
  assert.equal(await touchPage.getByRole('slider', { name: 'Volume', exact: true }).evaluate(element => getComputedStyle(element).opacity), '1');
});

test('YouTube quick-launch stays in the player corner and opens the bilingual viewer', { timeout: 30000 }, async t => {
  const dir = resolve('dist');
  const webm = await readFile(resolve('tests/fixture.webm'));
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium', headless: true, colorScheme: 'dark', viewport: { width: 1120, height: 740 },
    args: [`--disable-extensions-except=${dir}`, `--load-extension=${dir}`, '--enable-unsafe-extension-debugging'],
  });
  t.after(() => context.close());
  await context.route('https://www.youtube.com/**', async route => {
    if (route.request().url().endsWith('/fixture.webm')) {
      await route.fulfill({ status: 200, contentType: 'video/webm', body: webm });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'text/html; charset=utf-8',
      body: `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>YouTube Player Fixture</title>
        <style>
          .html5-video-player { position: relative; width: min(100%, 800px); aspect-ratio: 16 / 9; background: #fff; overflow: hidden; border-radius: 12px; }
          .html5-video-player video { width: 100%; height: 100%; }
          #masthead-container { position: fixed; inset: 0 0 auto; height: 56px; z-index: 2020; }
          .ytp-chrome-top { display: none; position: absolute; inset: 0 0 auto; height: 56px; z-index: 58; }
          .ytp-embed > .ytp-chrome-top { display: block; }
          .ytp-overlays-container { position: absolute; inset: 8px 12px 48px; z-index: 59; pointer-events: none; }
          .fixture-overlay-action { position: absolute; top: 0; left: 0; width: 96px; height: 44px; pointer-events: auto; }
          .ytp-chrome-controls { position: absolute; left: 0; right: 0; bottom: 0; height: 48px; display: flex; justify-content: flex-end; }
          .ytp-right-controls { display: flex; align-items: center; }
          .ytp-button { width: 48px; height: 40px; border: 0; background: transparent; color: #fff; cursor: pointer; }
        </style></head><body>
        <div id="movie_player" class="html5-video-player">
          <video class="html5-main-video" src="/fixture.webm" playsinline preload="auto"></video>
          <div class="ytp-chrome-top"><button type="button" aria-label="Video title"></button></div>
          <div class="ytp-chrome-controls"><div class="ytp-right-controls">
            <button class="ytp-button ytp-subtitles-button" type="button" aria-label="Subtitles"></button>
            <button class="ytp-button ytp-settings-button" type="button" aria-label="Settings"></button>
            <button class="ytp-button ytp-size-button" type="button" aria-label="Theater mode"></button>
            <button class="ytp-button ytp-fullscreen-button" type="button" aria-label="Full screen"></button>
          </div></div>
        </div></body></html>`,
    });
  });

  const page = context.pages()[0];
  page.setDefaultTimeout(6500);
  const ytErrors = [];
  page.on('pageerror', error => ytErrors.push(error.message));
  const browserCdp = await context.browser().newBrowserCDPSession();
  const mediaCdp = await context.newCDPSession(page);
  const { extensions } = await browserCdp.send('Extensions.getExtensions');
  const id = extensions.find(extension => extension.name === 'LENS')?.id;
  assert.ok(id, 'LENS installed');

  await page.goto('https://www.youtube.com/watch?v=lensFixture');
  await page.waitForFunction(() => document.querySelector('#movie_player video').readyState >= 2);
  const player = page.locator('#movie_player');
  const trigger = player.locator(':scope > .lens-yt-trigger');
  const triggerLayout = () => trigger.evaluate(button => {
    const playerBox = button.parentElement.getBoundingClientRect();
    const box = button.getBoundingClientRect();
    const mark = button.firstElementChild.getBoundingClientRect();
    const icon = button.querySelector('svg').getBoundingClientRect();
    return {
      offset: [mark.left - playerBox.left, mark.top - playerBox.top],
      target: [box.width, box.height],
      centerDifference: [mark.left + mark.width / 2 - (box.left + box.width / 2),
        mark.top + mark.height / 2 - (box.top + box.height / 2)],
      circle: [mark.width, mark.height],
      icon: [icon.width, icon.height],
    };
  });
  const standardLayout = { offset: [8, 8], target: [44, 44], centerDifference: [0, 0], circle: [28, 28], icon: [18, 18] };
  await trigger.waitFor();
  assert.deepEqual(await triggerLayout(), standardLayout);
  assert.deepEqual(await player.locator('.ytp-right-controls button').evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label'))),
    ['Subtitles', 'Settings', 'Theater mode', 'Full screen']);
  assert.equal(await trigger.getAttribute('aria-pressed'), 'false');
  assert.equal(await trigger.getAttribute('aria-label'), 'Open LENS viewer');

  await page.setViewportSize({ width: 360, height: 640 });
  await player.evaluate(element => element.classList.add('ytp-small-mode', 'ytp-embed'));
  assert.deepEqual(await triggerLayout(), { offset: [8, 64], target: [36, 36], centerDifference: [0, 0], circle: [24, 24], icon: [18, 18] });
  await player.evaluate(element => element.classList.remove('ytp-small-mode', 'ytp-embed'));
  await page.setViewportSize({ width: 1120, height: 740 });

  await page.emulateMedia({ reducedMotion: 'reduce', forcedColors: 'active' });
  await player.evaluate(element => element.classList.add('ytp-autohide'));
  assert.deepEqual(await trigger.evaluate(button => {
    const css = getComputedStyle(button);
    return [css.transitionDuration, css.opacity, css.pointerEvents, css.backgroundColor];
  }), ['0s', '0', 'none', 'rgba(0, 0, 0, 0)']);
  await page.keyboard.press('Tab');
  assert.deepEqual(await trigger.evaluate(button => {
    const css = getComputedStyle(button);
    const mark = getComputedStyle(button.firstElementChild);
    return [button === document.activeElement, css.opacity, mark.outlineWidth, mark.outlineStyle];
  }), [true, '1', '2px', 'solid']);

  await page.keyboard.press('Space');
  await page.waitForSelector('lens-layer');
  await page.waitForFunction(() => document.querySelector('#movie_player video').matches(':popover-open'));
  await until(() => page.evaluate(() => {
    const weights = family => [...document.fonts].filter(face =>
      face.family === family && face.status === 'loaded').map(face => face.weight).sort().join(',');
    return weights('Lens Plex') === '400,600' && weights('Lens Arabic') === '400,600';
  }), 'YouTube quick-launch installs bundled viewer fonts');
  assert.equal(await trigger.getAttribute('aria-pressed'), 'true');
  assert.equal(await trigger.getAttribute('aria-label'), 'Close viewer');

  const dock = await dockFor(mediaCdp, page);
  await dock.click('[data-icon="close"]');
  await page.waitForSelector('lens-layer', { state: 'detached' });
  await page.waitForFunction(() => ![...document.fonts].some(face => face.family.startsWith('Lens ')));
  await until(async () => (await trigger.getAttribute('aria-pressed')) === 'false', 'closing viewer resets YouTube button state');
  assert.equal(await trigger.getAttribute('aria-label'), 'Open LENS viewer');
  assert.equal(await trigger.evaluate(button => button === document.activeElement), true);
  await page.emulateMedia({ reducedMotion: null, forcedColors: null });
  await player.evaluate(element => {
    element.classList.remove('ytp-autohide');
    const controls = element.querySelector('.ytp-right-controls');
    controls.replaceWith(controls.cloneNode(true));
  });
  assert.equal(await trigger.count(), 1);

  await page.evaluate(() => {
    const clone = document.createElement('div');
    clone.id = 'secondary_player';
    clone.className = 'html5-video-player';
    clone.innerHTML = `<video src="/fixture.webm" playsinline></video>
      <div class="ytp-chrome-controls"><div class="ytp-right-controls">
        <button class="ytp-button ytp-fullscreen-button" type="button" aria-label="Full screen"></button>
      </div></div>`;
    document.body.append(clone);
  });
  await page.locator('#secondary_player .lens-yt-trigger').waitFor();
  assert.equal(await page.locator('#movie_player .lens-yt-trigger').count(), 1);
  await page.locator('#secondary_player .lens-yt-trigger').evaluate(button => button.remove());
  await page.locator('#secondary_player .lens-yt-trigger').waitFor();

  const settings = await context.newPage();
  await settings.goto(`chrome-extension://${id}/settings.html`);
  await settings.getByLabel('Language', { exact: true }).selectOption('ar');
  await settings.getByText('تم حفظ التفضيلات.').waitFor();
  await settings.close();

  await until(async () => (await trigger.getAttribute('aria-label')) === 'افتح مشغّل LENS', 'YouTube button updates label to Arabic');
  await page.locator('html').evaluate(root => { root.dir = 'rtl'; });
  assert.equal(await trigger.getAttribute('lang'), 'ar');
  assert.deepEqual(await triggerLayout(), standardLayout);
  await trigger.click({ position: { x: 40, y: 40 } });
  await page.waitForSelector('lens-layer');
  const arabicDock = await dockFor(mediaCdp, page);
  assert.equal(await arabicDock.evalInDock(root => root.querySelector('.viewer-ui').dir), 'rtl');
  assert.deepEqual(await arabicDock.evalInDock(root => [...root.querySelectorAll('.transport button')]
    .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)
    .map(button => button.dataset.icon)), ['volume', 'maximize', 'rewind', 'play', 'forward', 'pip', 'more', 'close'],
  'Arabic playback controls keep the same physical order as English');
  assert.equal(await trigger.getAttribute('aria-label'), 'أغلق المشغّل');

  await page.keyboard.press('Escape');
  await page.waitForSelector('lens-layer', { state: 'detached' });
  await trigger.evaluate(button => button.blur());
  await player.evaluate(element => {
    const overlays = document.createElement('div');
    overlays.className = 'ytp-overlays-container';
    overlays.innerHTML = '<button class="fixture-overlay-action" type="button" aria-label="YouTube overlay action"></button>';
    element.append(overlays);
  });
  assert.deepEqual(await trigger.evaluate(button => {
    const mark = button.firstElementChild.getBoundingClientRect();
    return [2, mark.width / 2, mark.width - 2].map(offset =>
      document.elementFromPoint(mark.left + offset, mark.top + mark.height / 2) === button);
  }), [true, true, true], 'the left, center and right of the icon receive clicks over a player overlay');
  assert.equal(await player.locator('.fixture-overlay-action').evaluate(action => {
    const box = action.getBoundingClientRect();
    return document.elementFromPoint(box.right - 2, box.top + box.height / 2) === action;
  }), true, 'the host action remains clickable beyond the LENS target');
  const mark = await trigger.locator('span').boundingBox();
  await page.mouse.move(mark.x + mark.width / 2, mark.y + mark.height / 2);
  await page.mouse.down();
  assert.equal(await trigger.evaluate(button => button.matches(':focus-visible')), false);
  await player.evaluate(element => element.classList.add('ytp-autohide'));
  await page.mouse.up();
  await page.waitForSelector('lens-layer', { timeout: 2500 });
  assert.equal(await trigger.getAttribute('aria-pressed'), 'true');

  await page.keyboard.press('Escape');
  await page.waitForSelector('lens-layer', { state: 'detached' });
  await page.evaluate(() => {
    const header = document.createElement('header');
    header.id = 'masthead-container';
    document.body.append(header);
    document.body.style.marginTop = '80px';
    window.scrollTo(0, 0);
  });
  assert.deepEqual(await triggerLayout(), standardLayout);
  await page.evaluate(() => window.scrollTo(0, 80));
  await until(() => trigger.evaluate(button => {
    const header = document.getElementById('masthead-container').getBoundingClientRect();
    const mark = button.firstElementChild.getBoundingClientRect();
    return mark.top === header.bottom + 8;
  }), 'the icon clears the fixed YouTube header over the player', 2500);
  await trigger.click();
  await page.waitForSelector('lens-layer');
  await page.keyboard.press('Escape');
  await page.waitForSelector('lens-layer', { state: 'detached' });
  await page.evaluate(() => window.scrollTo(0, 0));
  await until(async () => (await triggerLayout()).offset[1] === 8, 'the icon returns to the corner once the header clears');
  assert.deepEqual(ytErrors, []);
});
