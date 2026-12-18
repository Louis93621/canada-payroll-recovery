'use strict';

const $ = selector => document.querySelector(selector);
const root = document.documentElement;
root.classList.add('boot');
const D = (() => {
  try {
    return JSON.parse($('#data').textContent);
  } catch (error) {
    const box = $('#failure');
    const pdf = 'https://github.com/Louis93621/canada-payroll-recovery/blob/main/docs/';
    box.innerHTML = '<p>The embedded data could not be read, so the charts and tables cannot be shown. ' +
      'The <a href="' + pdf + 'canada.pdf">English PDF</a> on GitHub shows the default views; ' +
      'in a copy of the repository it sits beside this file as <a href="canada.pdf">canada.pdf</a>.</p>' +
      '<p lang="zh-Hant">無法讀取內嵌資料，因此無法顯示圖表與表格。請改看 GitHub 上的<a href="' + pdf + 'canada-zh.pdf">繁體中文 PDF</a>；' +
      '在儲存庫的副本中，它與本檔案位於同一資料夾：<a href="canada-zh.pdf" lang="en">canada-zh.pdf</a>。</p>';
    box.hidden = false;
    root.classList.add('no-data');
    root.classList.remove('boot');
    throw error;
  }
})();
const total = '00-91N';
const featured = [total, '62', '72'];
const series = ['s0', 's1', 's2'];
const names = {
  [total]: ['All industries', '全部產業'],
  '11-33N': ['Goods producing', '商品生產業'],
  '41-91N': ['Service producing', '服務業'],
  '21': ['Mining, quarrying, oil and gas', '採礦、採石與油氣開採業'],
  '23': ['Construction', '營建業'],
  '31-33': ['Manufacturing', '製造業'],
  '48-49': ['Transportation and warehousing', '運輸及倉儲業'],
  '62': ['Health care and social assistance', '醫療保健及社會援助業'],
  '72': ['Accommodation and food services', '住宿與餐飲業'],
};
// Short labels for the chart ends and the compact readout.
const shortNames = {
  [total]: [['All industries'], ['全部產業']],
  '62': [['Health care'], ['醫療保健']],
  '72': [['Accommodation', 'and food'], ['住宿餐飲']],
};
const provinces = {
  'Newfoundland and Labrador': '紐芬蘭與拉布拉多省', 'Prince Edward Island': '愛德華王子島省',
  'Nova Scotia': '新斯科細亞省', 'New Brunswick': '新不倫瑞克省', Quebec: '魁北克省',
  Ontario: '安大略省', Manitoba: '曼尼托巴省', Saskatchewan: '薩斯喀徹溫省',
  Alberta: '亞伯達省', 'British Columbia': '卑詩省', Yukon: '育空地區',
  'Northwest Territories': '西北地區', Nunavut: '努納福特地區',
};
const stored = 'canada-at-work-language';
function preferChinese() {
  const query = new URLSearchParams(location.search).get('lang');
  if (query) return /^zh/i.test(query);
  if (/^#zh(-hant)?$/i.test(location.hash)) return true;
  try { return localStorage.getItem(stored) === 'zh-Hant'; } catch { return false; }
}
let zh = preferChinese();
const t = (en, tw) => zh ? tw : en;
const nameOf = code => t(...names[code]);
const shortOf = code => t(...shortNames[code]);
const number = x => Math.round(x).toLocaleString('en-US');
const sign = x => x < 0 ? '−' : x > 0 ? '+' : '';
const jobs = x => sign(x) + number(Math.abs(x));
const pct = (value, digits = 2) => sign(value) + Math.abs(value).toFixed(digits) + '%';
const tone = value => value < 0 ? 'loss' : value > 0 ? 'gain' : '';
const ratio = (code, i) => D.values[code][i] / D.values[code][D.dates.indexOf('2020-02')];
const escape = text => String(text).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
function date(key, long = false) {
  const [year, month] = key.split('-').map(Number);
  return new Date(year, month - 1).toLocaleDateString(zh ? 'zh-TW' : 'en-CA',
    {month: long ? 'long' : 'short', year: 'numeric'});
}
const slider = $('#month');
let scale;
function marker(x, y, idx, size = 1) {
  const shape = [
    '<circle r="4.6"/>',
    '<path d="M0 -6 6 0 0 6 -6 0Z"/>',
    '<rect x="-4.4" y="-4.4" width="8.8" height="8.8"/>'
  ][idx];
  return '<g class="mark ' + series[idx] + '" transform="translate(' + x + ' ' + y + ') scale(' + size + ')">' +
    shape + '</g>';
}
function key(idx) {
  return '<svg class="key" viewBox="0 0 28 16" aria-hidden="true"><path class="' + series[idx] +
    '" d="M1 8H27"/>' + marker(14, 8, idx) + '</svg>';
}
function line(values, x, y) {
  return values.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(2) + ' ' + y(v).toFixed(2)).join('');
}
// Text extents for placing chart labels; the canvas uses the same faces as the chart.
const ruler = document.createElement('canvas').getContext('2d');
function measure(content, weightSize, family, tracking = 0, upper = false) {
  ruler.font = weightSize + ' ' + getComputedStyle(root).getPropertyValue(family);
  const m = ruler.measureText(upper ? content.toUpperCase() : content);
  const size = parseFloat(weightSize.split(' ')[1]);
  return {width: m.width + tracking * size * content.length, ascent: m.actualBoundingBoxAscent, descent: m.actualBoundingBoxDescent};
}
function text(x, y, content, cls = '', anchor = 'start') {
  return '<text class="' + cls + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" text-anchor="' + anchor + '">' +
    content + '</text>';
}

function plot() {
  const parent = $('#graph');
  const w = parent.clientWidth, h = parent.clientHeight;
  if (!w || !h) return;
  const wide = w >= 600;
  const labelSpace = wide ? (zh ? 96 : 132) : 0;
  const left = 34, right = w - 10 - labelSpace, top = 30, bottom = h - 30;
  const start = +slider.min, stop = +slider.max;
  const x = i => left + (right - left) * (i - start) / (stop - start);
  const y = index => top + (120 - index) / 80 * (bottom - top);
  scale = {x, y, left, right, start, stop, bottom, top};
  const shock = D.dates.indexOf('2020-03');
  const trough = D.dates.indexOf('2020-05');
  let svg = '<svg width="100%" height="100%" aria-hidden="true">' +
    '<defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">' +
    '<rect width="6" height="6" class="hatch-bg"/><path d="M0 0V6" class="hatch"/></pattern></defs>';
  // Graph paper: feint minor rules every 5 points and every quarter, firmer rules at 20 points and each January.
  let grid = '';
  for (let tick = 40; tick <= 120; tick += 5) {
    if (tick % 20) grid += 'M' + left + ' ' + y(tick).toFixed(1) + 'H' + right;
  }
  for (let i = start; i <= stop; i += 3) {
    if (i % 12) grid += 'M' + x(i).toFixed(1) + ' ' + top + 'V' + bottom;
  }
  svg += '<path class="feint" d="' + grid + '"/>';
  let major = '';
  for (let tick = 40; tick <= 120; tick += 20) {
    if (tick !== 100) major += 'M' + left + ' ' + y(tick).toFixed(1) + 'H' + right;
    svg += text(left - 8, y(tick) + 4, tick, tick === 100 ? 'axis key-tick' : 'axis', 'end');
  }
  const step = (right - left) * 12 / (stop - start) < 44 ? 24 : 12;
  for (let i = start; i <= stop; i += 12) major += 'M' + x(i).toFixed(1) + ' ' + top + 'V' + bottom;
  for (let i = start; i <= stop; i += step) svg += text(x(i), bottom + 21, D.dates[i].slice(0, 4), 'axis', 'middle');
  svg += '<path class="major" d="' + major + '"/>';
  // The low window, March to December 2020, labelled in the top margin.
  const bandLeft = x(shock), bandWidth = x(shock + 9) - x(shock);
  const lowNote = t('Low window · Mar–Dec 2020', '低點區間 · 2020 年 3–12 月');
  const noteX = Math.min(bandLeft + 5, w - 4 - measure(lowNote, '700 10.5px', '--mono', zh ? .02 : .08, !zh).width);
  svg += '<rect class="band" x="' + bandLeft + '" y="' + top + '" width="' + bandWidth + '" height="' + (bottom - top) + '"/>' +
    '<path class="band-edge" d="M' + bandLeft + ' ' + (noteX < bandLeft ? top : top - 14) + 'V' + bottom + '"/>' +
    text(noteX, top - 9, lowNote, 'note');
  // The benchmark line, labelled where no series runs above it.
  svg += '<path class="benchmark" d="M' + left + ' ' + y(100) + 'H' + right + '"/>' +
    text(left + 6, y(100) - 7, t('benchmark', '基準'), 'note bench');
  const traces = featured.map(code => D.dates.slice(start).map((_, i) => 100 * ratio(code, i + start)));
  for (const idx of [2, 1, 0]) {
    svg += '<path class="trace ' + series[idx] + '" pathLength="1" d="' +
      line(traces[idx], i => x(start + i), y) + '"/>';
  }
  // Direct labels at the right-hand ends of the lines.
  const ends = featured.map((code, idx) => ({idx, code, y: y(100 * ratio(code, stop)), lines: shortOf(code)}));
  if (wide) {
    const lineHeight = 15;
    const placed = [...ends].sort((a, b) => a.y - b.y);
    let floor = -Infinity;
    for (const end of placed) {
      const height = end.lines.length * lineHeight;
      end.label = Math.max(end.y - (end.lines.length - 1) * lineHeight / 2, floor);
      floor = end.label + height + 3;
    }
    for (const end of ends) {
      const lx = right + 10;
      svg += '<path class="leader ' + series[end.idx] + '" d="M' + right + ' ' + end.y.toFixed(1) + 'L' + (lx - 2) + ' ' +
        (end.label).toFixed(1) + '"/>' + marker(lx + 6, end.label, end.idx, .9) +
        '<text class="end ' + series[end.idx] + '" x="' + (lx + 15) + '" y="' + (end.label + 4.5).toFixed(1) + '">' +
        end.lines.map((part, i) => '<tspan x="' + (lx + 15) + '" dy="' + (i ? lineHeight : 0) + '">' + part + '</tspan>').join('') +
        '</text>';
    }
  }
  const troughX = x(trough), troughY = y(100 * ratio('72', trough));
  const note = date(D.dates[trough]) + ' · ' + pct(100 * (ratio('72', trough) - 1), 1);
  const troughLabel = measure(note, '700 12px', '--mono');
  // The note reads to the right of the low unless that would run past the chart; then it reads to the left.
  const length = (w < 480 ? 14 : 40) * (troughX + (w < 480 ? 21 : 47) + troughLabel.width > w - 2 ? -1 : 1);
  const noteStart = length > 0 ? troughX + length + 7 : troughX + length - 7 - troughLabel.width;
  svg += '<path class="trough" d="M' + troughX + ' ' + troughY + 'h' + length + '"/>' +
    text(noteStart, troughY + 4, note, 'loss trough-note');
  if (!wide) {
    // Narrow: each label sits beside its own line, in space that no line, the benchmark, the frame or a note crosses.
    const size = 11, clear = 2.5;
    const month = px => start + (px - left) * (stop - start) / (right - left);
    const spread = (idx, x0, x1) => {
      let lo = Infinity, hi = -Infinity;
      for (let i = Math.max(start, Math.floor(month(x0))); i <= Math.min(stop, Math.ceil(month(x1))); i++) {
        lo = Math.min(lo, y(traces[idx][i - start]));
        hi = Math.max(hi, y(traces[idx][i - start]));
      }
      return [lo, hi];
    };
    const benchLabel = measure(t('benchmark', '基準'), '700 10.5px', '--mono', zh ? .02 : .08, !zh);
    const taken = [
      [left + 6, y(100) - 7 - benchLabel.ascent, left + 6 + benchLabel.width, y(100) - 7],
      [noteStart, troughY + 4 - troughLabel.ascent, noteStart + troughLabel.width, troughY + 4 + troughLabel.descent],
    ];
    const free = r => r[1] >= top + clear && r[3] <= bottom - clear &&
      !(r[1] < y(100) + 1.5 && r[3] > y(100) - 1.5) &&
      [0, 1, 2].every(k => { const [lo, hi] = spread(k, r[0], r[2]); return hi + clear <= r[1] || lo - clear >= r[3]; }) &&
      taken.every(o => o[0] - 3 >= r[2] || o[2] + 3 <= r[0] || o[1] - 3 >= r[3] || o[3] + 3 <= r[1]);
    // One line or two; the spot closest to the line's right-hand end wins.
    const leading = Math.round(size * 1.15);
    for (const idx of [1, 0, 2]) {
      const words = shortOf(featured[idx]).join(' ');
      const cut = words.lastIndexOf(' ', words.length / 2 + 2);
      const layouts = [[words]];
      if (cut > 0) layouts.push([words.slice(0, cut), words.slice(cut + 1)]);
      let best;
      for (const parts of layouts) {
        const sizes = parts.map(part => measure(part, '700 ' + size + 'px', '--display'));
        const width = Math.max(...sizes.map(m => m.width));
        const ascent = sizes[0].ascent, depth = (parts.length - 1) * leading + sizes[parts.length - 1].descent;
        for (let x1 = right - 9; x1 - width >= left + 40; x1 -= 4) {
          const [lo, hi] = spread(idx, x1 - width, x1);
          for (const base of [lo - clear - depth, hi + clear + ascent]) {
            const r = [x1 - width, base - ascent, x1, base + depth];
            const score = right - 9 - x1 + Math.abs((r[1] + r[3]) / 2 - ends[idx].y) + 6 * (parts.length - 1);
            if ((!best || score < best.score) && free(r)) best = {parts, x1, base, r, score};
          }
        }
      }
      if (!best) continue;
      taken.push(best.r);
      svg += '<text class="end small ' + series[idx] + '" x="' + best.x1.toFixed(1) + '" y="' + best.base.toFixed(1) +
        '" text-anchor="end" style="font-size:' + size + 'px">' + best.parts.map((part, i) =>
          '<tspan x="' + best.x1.toFixed(1) + '" dy="' + (i ? leading : 0) + '">' + part + '</tspan>').join('') + '</text>';
    }
  }
  parent.innerHTML = svg + '<g id="cursor"></g></svg>';
  describe();
  inspect(+slider.value);
}

function describe() {
  const span = date(D.dates[+slider.min], true) + t(' to ', '至') + date(D.dates[+slider.max], true);
  const lows = featured.map(code => D.recovery.find(row => row.naics === code && row.reference === 'feb2020'));
  $('#chart-desc').textContent = t(
    'Line chart of the payroll employment index, ' + span + ', with the February 2020 benchmark at 100. ' +
    lows.map(row => nameOf(row.naics) + ': low of ' + pct(row.low_pct) + ' in ' + date(row.low_month, true) +
      ', ' + pct(row.end_pct) + ' in December 2024.').join(' ') +
    ' A shaded band marks the low window, March to December 2020. Use the Inspect month slider for monthly values.',
    '受薪就業指數折線圖，' + span + '，以基準月 2020 年 2 月為 100。' +
    lows.map(row => nameOf(row.naics) + '：' + date(row.low_month, true) + '低點為 ' + pct(row.low_pct) +
      '，2024 年 12 月為 ' + pct(row.end_pct) + '。').join('') +
    '陰影區為 2020 年 3 至 12 月的低點區間。可用「選取月份」滑桿查看各月數值。');
}

let announceTimer;
function announce() {
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => {
    const i = +slider.value;
    $('#announce').textContent = date(D.dates[i], true) + t(': ', '：') + featured.map(code =>
      nameOf(code) + ' ' + number(D.values[code][i]) + t(', ', '，') + pct(100 * (ratio(code, i) - 1))).join(t('; ', '；'));
  }, 650);
}
function inspect(month, speak = false) {
  slider.value = month;
  const i = +slider.value;
  if (!scale) return;
  const {x, y, top, bottom} = scale;
  $('#prev').disabled = i === +slider.min;
  $('#next').disabled = i === +slider.max;
  const title = date(D.dates[i], true);
  slider.setAttribute('aria-valuetext', title);
  $('#stamp').textContent = date(D.dates[i]);
  $('#selected').textContent = title;
  $('#jump').textContent = i === +slider.max ?
    t('See the May 2020 low', '回到 2020 年 5 月低點') : t('Return to December 2024', '回到 2024 年 12 月');
  let cursor = '<path class="cursor" d="M' + x(i) + ' ' + top + 'V' + bottom + '"/>';
  $('#readout').innerHTML = featured.map((code, idx) => {
    const change = 100 * (ratio(code, i) - 1);
    cursor += marker(x(i), y(change + 100), idx);
    return '<div class="reading" style="--n:' + idx + '">' +
      '<div class="who">' + key(idx) + '<span class="long">' + nameOf(code) + '</span>' +
      '<span class="short">' + shortOf(code).join(' ') + '</span></div>' +
      '<strong>' + number(D.values[code][i]) + '</strong><b class="' + tone(change) + '">' + pct(change) + '</b></div>';
  }).join('');
  $('#cursor').innerHTML = cursor;
  if (speak) announce();
}
function chartCSV() {
  const rows = [['month', 'naics', 'industry', 'payroll_jobs', 'index_feb2020_100']];
  D.dates.forEach((d, i) => {
    for (const code of featured) {
      rows.push([d, code, names[code][0], D.values[code][i], (100 * ratio(code, i)).toFixed(6)]);
    }
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([rows.map(row => row.join(',')).join('\r\n') + '\r\n'],
    {type:'text/csv;charset=utf-8'}));
  a.download = 'canada-payroll-index.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// Column heads double as labels when a table is stacked on a phone.
const heads = table => Array.from($(table + ' thead tr').cells, cell => escape(cell.textContent));
const cell = (label, content, cls = '') =>
  '<td' + (cls ? ' class="' + cls + '"' : '') + ' data-label="' + label + '">' + content + '</td>';
const delta = (label, value, text = pct(value)) => cell(label, text, tone(value));

function sparkline(row) {
  const counts = D.values[row.naics].slice(48);
  const path = line(counts, i => 112 * i / (counts.length - 1), n => 12 + (1 - n / row.base) * 37);
  return '<svg viewBox="0 0 112 38" aria-hidden="true"><path class="spark-base" d="M0 12H112"/>' +
    '<path class="spark-line' + (row.end_pct < 0 ? ' below' : '') + '" d="' + path + '"/></svg>';
}
function industries() {
  const base = $('#base').value, rule = $('#run').value;
  const count = +$('#run').selectedOptions[0].textContent;
  const rows = D.recovery.filter(row => row.reference === base);
  const label = heads('#paths');
  $('#rules').textContent = $('#base').selectedOptions[0].textContent + '  /  ' + count + t(count === 1 ? ' month' : ' consecutive months', ' 個月連續達標');
  $('#paths tbody').innerHTML = rows.map(row => {
    const start = row[rule];
    const end = start && D.dates[D.dates.indexOf(start) + count - 1];
    return '<tr><th scope="row">' + nameOf(row.naics) + '</th>' + cell(label[1], sparkline(row), 'spark') +
      delta(label[2], row.low_pct, pct(row.low_pct, 1)) +
      cell(label[3], start ? date(start) : t('Unreached', '未達標'), start ? '' : 'none') +
      cell(label[4], end ? date(end) : '—', 'confirm' + (end ? '' : ' none')) + delta(label[5], row.end_pct) + '</tr>';
  }).join('');
  $('#manufacturing').textContent = base === 'avg2019'
    ? t('Manufacturing never regained its 2019 average after the spring 2020 trough. Even in December 2024, payrolls were still 1.03% below that mark.',
        '製造業在 2020 年春季低點後，始終未回到 2019 年平均水準。到了 2024 年 12 月，職位數仍低於基準 1.03%。')
    : t('Manufacturing reached its February 2020 level in September 2022. Even after three months above the line, it fell below it in five later months. A completed run does not guarantee a lasting recovery.',
        '製造業在 2022 年 9 月回到 2020 年 2 月的水準。即使連續三個月達標，之後仍有五個月低於基準。達標不表示從此穩定。');
}
function regions() {
  const code = $('#sector').value;
  const rows = D.regions.filter(row => row.naics === code).sort((a, b) => b.pct - a.pct);
  const count = rows.filter(row => row.gap > 0).length;
  const label = heads('#places');
  $('#series').textContent = nameOf(code);
  $('#regional-note').innerHTML = '<strong>' + count + t(' of ', ' / ') + rows.length + '</strong>' +
    t(' provinces and territories had more payroll jobs in December 2024 than in February 2020 in this series.',
      ' 個省及地區在 2024 年 12 月的受薪職位數高於 2020 年 2 月。');
  const min = Math.min(0, ...rows.map(row => row.pct));
  const span = Math.max(...rows.map(row => row.pct)) - min;
  $('#places tbody').innerHTML = rows.map(row => {
    const left = 100 * (Math.min(row.pct, 0) - min) / span;
    const bar = '<div style="--zero:' + (-100 * min / span) + '%"><i class="' + (row.gap > 0 ? 'up' : 'down') +
      '" style="left:' + left + '%;width:' + 100 * Math.abs(row.pct) / span + '%"></i></div>';
    return '<tr><th scope="row">' + t(row.geo, provinces[row.geo]) + '</th>' +
      cell(label[1], number(row.base), 'confirm') + cell(label[2], number(row.end)) +
      delta(label[3], row.gap, jobs(row.gap)) + cell('', bar, 'bars') + delta(label[5], row.pct) + '</tr>';
  }).join('');
  const top = rows[0], largest = rows.reduce((a, b) => Math.abs(a.gap) > Math.abs(b.gap) ? a : b);
  $('#context').textContent = t(
    top.geo + ' had the largest percentage gain (' + pct(top.pct) + '), adding ' + number(top.gap) +
    ' jobs to a base of ' + number(top.base) + '. The biggest change in job count was in ' + largest.geo + ' (' + jobs(largest.gap) + ').',
    provinces[top.geo] + '的增幅最高（' + pct(top.pct) + '），從 ' + number(top.base) + ' 個職位增加了 ' + number(top.gap) +
    ' 個。若看職位增減數，變動最大的是' + provinces[largest.geo] + '（' + jobs(largest.gap) + ' 個）。');
}
function methods() {
  const vintage = heads('#vintages');
  $('#vintages tbody').innerHTML = D.replication.map(row =>
    '<tr><th scope="row">' + nameOf(row.naics) + '</th>' + delta(vintage[1], row.original_pct) +
    delta(vintage[2], row.revised_pct57) + delta(vintage[3], row.revised_pct60) + '</tr>').join('');
  const lag = +$('#lag').value;
  const intervals = D.inference.filter(row => row.lag === lag);
  const label = heads('#estimates');
  $('#lags').textContent = t('Maximum lag · ', '最大落後期 · ') + lag + t(' months', ' 個月');
  $('#estimates tbody').innerHTML = intervals.map(row =>
    '<tr><th scope="row">' + nameOf(row.naics) + '</th>' + delta(label[1], row.difference, jobs(row.difference)) +
    cell(label[2], jobs(row.lower) + t(' to ', ' 至 ') + jobs(row.upper)) + '</tr>').join('');
  $('#uncertainty').textContent = intervals.every(row => row.lower > 0)
    ? t('At six months, both intervals lie above zero. At 12 or 18 months, both include zero.',
        '落後 6 個月時，兩個區間都高於零。調至 12 或 18 個月後，兩者都包含零。')
    : t('Both intervals include zero at this setting. At six months, both lie above zero. The estimated differences stay the same.',
        '目前的兩個區間都包含零。改為 6 個月時，兩者都高於零。平均差的估計值並未改變。');
}

// Running text sits on the ledger's feint rules: each block starts on the line pitch. Only padding above a block
// changes, so nothing is clipped; positions are read from layout, without the opening animation's transforms, so
// the result is final from the first frame. Without script, and in print, the blocks keep their plain spacing.
const ruled = '.kicker, .deck, .intro, .story, .legend, section > p, footer p';
function layoutTop(el) {
  let top = el.getBoundingClientRect().top;
  for (let node = el; node && node !== document.body; node = node.parentElement) {
    const shift = getComputedStyle(node).transform;
    if (shift && shift !== 'none') top -= new DOMMatrixReadOnly(shift).m42;
  }
  return top;
}
let snapping = 0;
function snap() {
  cancelAnimationFrame(snapping);
  snapping = requestAnimationFrame(() => {
    const style = getComputedStyle(root);
    const pitch = style.getPropertyValue('--snap').trim() === '1' && parseFloat(style.getPropertyValue('--pitch'));
    const blocks = document.querySelectorAll(ruled);
    if (!pitch) {
      blocks.forEach(el => { el.style.paddingTop = ''; });
      return;
    }
    const origin = document.body.getBoundingClientRect().top;
    blocks.forEach(el => {
      if (!el.offsetParent) return;
      const top = layoutTop(el) - origin;
      const pad = ((-top % pitch) + pitch) % pitch;
      el.style.paddingTop = pad > .5 && pad < pitch - .5 ? pad.toFixed(2) + 'px' : '';
    });
  });
}

function translate() {
  root.lang = t('en', 'zh-Hant');
  $('#language').textContent = t('繁體中文', 'English');
  $('#language').lang = t('zh-Hant', 'en');
  for (const [key, attr] of [['zh', 'textContent'], ['label', 'ariaLabel']]) {
    document.querySelectorAll('[data-' + key + ']').forEach(el => {
      if (!el.dataset.en) el.dataset.en = el[attr];
      el[attr] = t(el.dataset.en, el.dataset[key]);
    });
  }
  document.title = $('h1 span').textContent.replace('\u200b', '') + ' · Canada at Work';
  const sector = $('#sector');
  const code = sector.value || '72';
  sector.replaceChildren(...featured.map(key => new Option(nameOf(key), key)));
  sector.value = code;
  industries();
  regions();
  methods();
  plot();
  snap();
}
function remember() {
  try { localStorage.setItem(stored, t('en', 'zh-Hant')); } catch { /* storage unavailable */ }
  try {
    const url = new URL(location.href);
    if (zh) url.searchParams.set('lang', 'zh-Hant');
    else url.searchParams.delete('lang');
    if (!zh && /^#zh/i.test(url.hash)) url.hash = '';
    history.replaceState(history.state, '', url);
  } catch { /* the address cannot change for local files in some browsers */ }
}
$('#language').onclick = () => { zh = !zh; translate(); remember(); };
$('#print').onclick = () => window.print();
$('#export').onclick = chartCSV;
$('#span').querySelectorAll('button').forEach(button => {
  button.onclick = () => {
    for (const el of button.parentElement.children) el.setAttribute('aria-pressed', el === button);
    slider.min = button.value;
    plot();
  };
});
slider.oninput = () => inspect(+slider.value, true);
$('#prev').onclick = () => inspect(+slider.value - 1, true);
$('#next').onclick = () => inspect(+slider.value + 1, true);
$('#jump').onclick = () => inspect(slider.value === slider.max ? D.dates.indexOf('2020-05') : +slider.max, true);
function pointer(event) {
  const {left, right, start, stop} = scale;
  const dx = event.clientX - $('#graph').getBoundingClientRect().left - left;
  inspect(Math.round(start + (stop - start) * dx / (right - left)), true);
}
$('#graph').onpointerdown = pointer;
$('#graph').onpointermove = event => {
  if (event.pointerType === 'mouse' || event.buttons) pointer(event);
};
$('#base').onchange = $('#run').onchange = () => { industries(); snap(); };
$('#sector').onchange = () => { regions(); snap(); };
$('#lag').onchange = () => { methods(); snap(); };

// The index tab of the section being read stands forward.
const tabs = Array.from(document.querySelectorAll('nav a'));
function mark(id) {
  for (const tab of tabs) {
    if (tab.hash === '#' + id) tab.setAttribute('aria-current', 'true');
    else tab.removeAttribute('aria-current');
  }
}
mark('national');
if ('IntersectionObserver' in window) {
  const seen = new Map();
  const watcher = new IntersectionObserver(entries => {
    for (const entry of entries) seen.set(entry.target.id, entry.isIntersecting);
    const current = Array.from(document.querySelectorAll('main section')).find(section => seen.get(section.id));
    if (current) mark(current.id);
  }, {rootMargin: '-35% 0px -60% 0px'});
  document.querySelectorAll('main section').forEach(section => watcher.observe(section));
}

// On narrow screens the binding folds away its title row once the reader scrolls; the tabs stay.
const fold = () => root.classList.toggle('scrolled', scrollY > 40);
addEventListener('scroll', fold, {passive: true});
fold();

translate();
new ResizeObserver(plot).observe($('#graph'));
new ResizeObserver(snap).observe(document.body);
document.fonts.ready.then(() => { plot(); snap(); });
window.addEventListener('beforeprint', () => { plot(); snap(); });
window.addEventListener('afterprint', () => { plot(); snap(); });
setTimeout(() => root.classList.remove('boot'), 1600);
