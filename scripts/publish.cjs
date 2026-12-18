'use strict';

// Run from the repository root after rebuilding docs/canada.html.
const path = require('node:path');
const {chromium} = require('playwright-core');

async function publish() {
  const browser = await chromium.launch({executablePath: process.env.CHROME_PATH || '/usr/bin/chromium'});
  try {
    const page = await browser.newPage({viewport: {width: 1440, height: 1080}, deviceScaleFactor: 1, reducedMotion: 'reduce'});
    const url = 'https://study.test/';
    await page.route('**/*', route => route.request().url() === url
      ? route.fulfill({path: path.resolve('docs/canada.html'), contentType: 'text/html; charset=utf-8'})
      : route.abort());
    page.on('pageerror', error => { throw error; });
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    for (const suffix of ['', '-zh']) {
      const bottom = await page.locator('.under').evaluate(el => Math.ceil(el.getBoundingClientRect().bottom));
      await page.screenshot({path: 'docs/overview' + suffix + '.png', clip: {x: 0, y: 0, width: 1440, height: bottom + 24}});
      await page.mouse.move(0, 0);
      await page.locator('#language').evaluate(el => el.click());
    }
    await page.emulateMedia({media: 'print'});
    await page.setViewportSize({width: 680, height: 1000});
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    for (const suffix of ['', '-zh']) {
      if (suffix) await page.locator('#language').evaluate(el => el.click());
      await page.evaluate(() => document.fonts.ready);
      await page.pdf({path: 'docs/canada' + suffix + '.pdf', printBackground: true, preferCSSPageSize: true, tagged: true});
    }
  } finally {
    await browser.close();
  }
}
publish().catch(error => { console.error(error); process.exitCode = 1; });
