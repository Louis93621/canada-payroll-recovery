'use strict';

const assert = require('node:assert/strict');
const {readFile} = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright-core');

const report = path.join(__dirname, '..', 'docs', 'canada.html');
const url = 'https://study.test/';

async function checkDownload(page) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator('#export').click()]);
  assert.equal(file.suggestedFilename(), 'canada-payroll-index.csv');
  const lines = (await readFile(await file.path(), 'utf8')).trimEnd().split(/\r?\n/);
  assert.equal(lines.length, 361);
  assert.equal(lines.shift(), 'month,naics,industry,payroll_jobs,index_feb2020_100');
  const bases = [17101811, 2116506, 1341553];
  for (const [i, line] of lines.entries()) {
    const [month, code, industry, jobs, index] = line.split(',');
    const expected = new Date(Date.UTC(2015, Math.floor(i / 3))).toISOString().slice(0, 7);
    assert.equal(month, expected);
    assert.equal(code, ['00-91N', '62', '72'][i % 3]);
    assert.ok(industry && Number(jobs) > 0);
    assert.equal(index, (100 * Number(jobs) / bases[i % 3]).toFixed(6));
  }
  assert.match(lines[83 * 3], /,17108140,/);
  assert.match(lines[84 * 3], /,17095422,/);
  assert.match(lines.at(-1), /,1303583,/);
}

async function checkControls(page, zh) {
  const el = selector => page.locator(selector);
  const month = el('#month');
  const readings = el('#readout .reading');
  const paths = el('#paths tbody tr');
  const defaults = async () => {
    for (const [id, value] of Object.entries({
      month: '119', base: 'feb2020', run: 'sustained', sector: '72', lag: '12',
    })) assert.equal(await el('#' + id).inputValue(), value, id);
    assert.equal(await el('#span [aria-pressed=true]').getAttribute('value'), '48');
    assert.ok(await el('#next').isDisabled());
    assert.equal(await readings.first().locator('strong').textContent(), '18,305,414');
  };
  await defaults();
  assert.equal(await el('#vintages tbody tr').count(), 8);
  assert.equal(await paths.count(), 9);
  assert.equal(await el('#cursor g').count(), 3);
  await el('#jump').click();
  assert.equal(await month.inputValue(), '64');
  assert.equal(await readings.last().locator('strong').textContent(), '577,685');
  await el('#jump').click();
  await el('#span [value="0"]').click();
  await month.press('Home');
  assert.equal(await month.inputValue(), '0');
  assert.ok(await el('#prev').isDisabled());
  await el('#span [value="48"]').click();
  assert.equal(await month.inputValue(), '48');

  async function crossing(value, jobs, change) {
    assert.equal(await month.inputValue(), value);
    assert.equal(await readings.first().locator('strong').textContent(), jobs);
    assert.equal(await readings.first().locator('b').textContent(), change);
    assert.equal(await month.getAttribute('aria-valuetext'), await el('#selected').textContent());
  }
  await month.fill('83');
  await crossing('83', '17,108,140', '+0.04%');
  await month.press('ArrowRight');
  await crossing('84', '17,095,422', '−0.04%');
  await el('#prev').click();
  await crossing('83', '17,108,140', '+0.04%');
  await el('#next').click();
  await crossing('84', '17,095,422', '−0.04%');
  await month.press('End');
  await checkDownload(page);

  // Compare displayed start and confirmation months, including localized abbreviations.
  async function recovery(rule, start, end) {
    await el('#run').selectOption(rule);
    const expected = await page.evaluate(([locale, ...dates]) => dates.map(key => {
      const [year, month] = key.split('-').map(Number);
      return new Date(year, month - 1).toLocaleDateString(locale, {month: 'short', year: 'numeric'});
    }), [zh ? 'zh-TW' : 'en-CA', start, end]);
    const cells = await paths.first().locator('td').allTextContents();
    assert.deepEqual(cells.slice(2, 4), expected);
  }
  await recovery('first', '2021-12', '2021-12');
  await recovery('six_months', '2022-02', '2022-07');
  await el('#base').selectOption('avg2019');
  await recovery('sustained', '2021-11', '2022-01');
  assert.equal(await paths.nth(5).locator('td').nth(2).textContent(), zh ? '未達標' : 'Unreached');
  await el('#base').selectOption('feb2020');
  await recovery('sustained', '2022-02', '2022-04');
  assert.equal(await paths.nth(5).locator('td').last().textContent(), '+0.22%');

  for (const [code, count, peak] of [['00-91N', 13, '+17.20%'], ['62', 13, '+30.02%'], ['72', 4, '+41.56%']]) {
    await el('#sector').selectOption(code);
    const changes = await el('#places tbody td:last-child').allTextContents();
    assert.equal(changes.length, 13);
    assert.equal(changes[0], peak);
    assert.equal(changes.filter(v => v.startsWith('+')).length, count);
    assert.equal(await el('#regional-note strong').textContent(), count + (zh ? ' / ' : ' of ') + '13');
  }
  for (const [lag, goods, services] of [
    ['6', '+7,593', '+81,382'], ['18', '−42,277', '−223,052'], ['12', '−22,421', '−102,946'],
  ]) {
    await el('#lag').selectOption(lag);
    const intervals = await el('#estimates tbody td:last-child').allTextContents();
    assert.deepEqual(intervals.map(v => v.split(' ')[0]), [goods, services]);
  }
  await defaults();
}

async function auditViewport(page, width) {
  await page.setViewportSize({width, height: 900});
  return page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(requestAnimationFrame);
    const root = document.documentElement;
    const issues = [];
    if (root.scrollWidth > root.clientWidth) issues.push('Page width ' + root.scrollWidth);
    for (const table of document.querySelectorAll('table')) {
      const rect = table.getBoundingClientRect();
      if (rect.left < -1 || rect.right > root.clientWidth + 1 ||
          table.scrollWidth > table.clientWidth + 1 || rect.width > table.parentElement.clientWidth + 1) {
        issues.push('Table overflow #' + table.id);
      }
    }
    const rules = axe.getRules().filter(({tags}) =>
      tags.some(tag => /^wcag2[12]?aa?$/.test(tag)) &&
      !tags.includes('experimental') && !tags.includes('best-practice')
    ).map(rule => rule.ruleId);
    if (!rules.length) throw new Error('No WCAG checks selected');
    const {violations} = await axe.run(document, {runOnly: {type: 'rule', values: rules}});
    for (const {id, nodes} of violations) {
      for (const node of nodes.slice(0, 3)) {
        issues.push([id, node.target.join(' '), node.failureSummary].join(' '));
      }
    }
    return issues.map(issue => [root.lang, root.clientWidth, issue].join(' '));
  });
}

async function check() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/usr/bin/chromium', headless: true,
  });
  try {
    const page = await browser.newPage({serviceWorkers: 'block', reducedMotion: 'reduce'});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => {
      const request = route.request();
      if (request.url() === url && request.isNavigationRequest() && request.method() === 'GET') {
        return route.fulfill({path: report, contentType: 'text/html; charset=utf-8'});
      }
      errors.push('Unexpected request ' + request.url());
      return route.abort();
    });
    await page.addInitScript({path: require.resolve('axe-core/axe.min.js')});
    await page.goto(url);
    assert.deepEqual(await page.evaluate(async () => {
      await document.fonts.ready;
      return Array.from(document.fonts).filter(f => f.status === 'loaded').map(f => f.family).sort();
    }), ['Besley', 'CourierPrime', 'CourierPrime', 'SourceSerif']);
    for (const language of ['en', 'zh-Hant']) {
      assert.equal(await page.locator('html').getAttribute('lang'), language);
      await checkControls(page, language === 'zh-Hant');
      for (const width of [320, 390, 768, 1440]) errors.push(...await auditViewport(page, width));
      await page.locator('#language').click();
    }
    assert.equal(await page.locator('html').getAttribute('lang'), 'en');
    assert.deepEqual(errors, []);
    console.log('Offline controls, CSV, layout and automated WCAG checks passed in both languages.');
  } finally {
    await browser.close();
  }
}

check().catch(error => { console.error(error); process.exitCode = 1; });
