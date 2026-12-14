'use strict';

const $ = selector => document.querySelector(selector);
const D = JSON.parse($('#data').textContent);
const total = '00-91N';
const featured = [total, '62', '72'];
const ink = '#153152', teal = '#00777b', red = '#c43b28';
const colors = [ink, teal, red];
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
const provinces = {
  'Newfoundland and Labrador': '紐芬蘭與拉布拉多省', 'Prince Edward Island': '愛德華王子島省',
  'Nova Scotia': '新斯科細亞省', 'New Brunswick': '新不倫瑞克省', Quebec: '魁北克省',
  Ontario: '安大略省', Manitoba: '曼尼托巴省', Saskatchewan: '薩斯喀徹溫省',
  Alberta: '亞伯達省', 'British Columbia': '卑詩省', Yukon: '育空地區',
  'Northwest Territories': '西北地區', Nunavut: '努納福特地區',
};
let zh = false;
const t = (en, tw) => zh ? tw : en;
const nameOf = code => t(...names[code]);
const number = x => Math.round(x).toLocaleString('en-US');
const sign = x => x < 0 ? '−' : x > 0 ? '+' : '';
const jobs = x => sign(x) + number(Math.abs(x));
const pct = (value, digits = 2) => sign(value) + Math.abs(value).toFixed(digits) + '%';
const ratio = (code, i) => D.values[code][i] / D.values[code][D.dates.indexOf('2020-02')];
function date(key, long = false) {
  const [year, month] = key.split('-').map(Number);
  return new Date(year, month - 1).toLocaleDateString(zh ? 'zh-TW' : 'en-CA',
    {month: long ? 'long' : 'short', year: 'numeric'});
}
const slider = $('#month');
let scale;
function marker(x, y, idx, size = 5) {
  const shape = [
    '<circle r="' + size + '"/>',
    '<path d="M0 -6.5 6.5 0 0 6.5 -6.5 0Z"/>',
    '<rect x="-5" y="-5" width="10" height="10" rx="1"/>'
  ][idx];
  return '<g transform="translate(' + x + ' ' + y + ')" fill="' + colors[idx] +
    '" stroke="white" stroke-width="1.7">' + shape + '</g>';
}
function line(values, x, y) {
  return values.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(2) + ' ' + y(v).toFixed(2)).join('');
}

function plot() {
  const parent = $('#graph');
  const w = parent.clientWidth, h = parent.clientHeight;
  if (!w || !h) return;
  const left = 33, right = w - 11, top = 15, bottom = h - 33;
  const start = +slider.min, stop = +slider.max;
  const x = i => left + (right - left) * (i - start) / (stop - start);
  const y = index => top + (120 - index) / 80 * (bottom - top);
  scale = {x, y, left, right, start, stop, bottom, top};
  const shock = D.dates.indexOf('2020-03');
  const trough = D.dates.indexOf('2020-05');
  let svg = '<svg width="100%" height="100%" aria-hidden="true">' +
    '<rect fill="#fcf0eb" x="' + x(shock) + '" y="' + top + '" width="' +
    (x(shock + 10) - x(shock)) + '" height="' + (bottom - top) + '"/>';
  for (let tick = 40; tick <= 120; tick += 20) {
    svg += '<text x="' + (left - 9) + '" y="' + (y(tick) + 4) +
      '" text-anchor="end">' + tick + '</text>' +
      '<path d="M' + left + ' ' + y(tick) + 'H' + right + '" ' +
      (tick === 100 ? 'stroke="#74869a" stroke-dasharray="5 4"' : 'stroke="#dbe1e6"') + '/>';
  }
  const step = (right - left) * 12 / (stop - start) < 44 ? 24 : 12;
  for (let i = start; i <= stop; i += step) {
    svg += '<text x="' + x(i) + '" y="' + (bottom + 23) +
      '" text-anchor="middle">' + D.dates[i].slice(0, 4) + '</text>';
  }
  for (const idx of [2, 1, 0]) {
    const code = featured[idx];
    const indices = D.dates.slice(start).map((_, i) => 100 * ratio(code, i + start));
    svg += '<path fill="none" stroke-linejoin="round" stroke-linecap="round" stroke="' +
      colors[idx] + '" stroke-width="' + (w < 440 ? 2 : 2.9) + '" d="' +
      line(indices, i => x(start + i), y) + '"/>';
  }
  const troughX = x(trough), troughY = y(100 * ratio('72', trough));
  const length = w < 480 ? 14 : 40;
  const noteX = troughX + length + 7;
  const note = pct(100 * (ratio('72', trough) - 1), 1);
  svg += '<path d="M' + troughX + ' ' + troughY + 'h' + length +
    '" stroke="' + red + '" stroke-dasharray="2 2"/>' +
    '<text class="loss" x="' + noteX + '" y="' + (troughY + 4) + '">' +
    date(D.dates[trough]) + ' · ' + note + '</text>';
  parent.innerHTML = svg + '<g id="cursor"></g></svg>';
  inspect(+slider.value);
}
function inspect(month) {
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
  let cursor = '<path stroke="#778ba0" stroke-dasharray="3 4" d="M' + x(i) + ' ' + top + 'V' + bottom + '"/>';
  $('#readout').innerHTML = featured.map((code, idx) => {
    const change = 100 * (ratio(code, i) - 1);
    cursor += marker(x(i), y(change + 100), idx);
    return '<div class="reading" style="--series:' + colors[idx] + '">' +
      '<div><svg viewBox="0 0 28 16" aria-hidden="true"><path d="M0 8H28" stroke="' +
      colors[idx] + '" stroke-width="2.5"/>' + marker(14, 8, idx) + '</svg>' + nameOf(code) + '</div>' +
      '<strong>' + number(D.values[code][i]) + '</strong><b>' + pct(change) + '</b></div>';
  }).join('');
  $('#cursor').innerHTML = cursor;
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

function sparkline(row) {
  const counts = D.values[row.naics].slice(48);
  const path = line(counts, i => 112 * i / (counts.length - 1), n => 12 + (1 - n / row.base) * 37);
  return '<svg viewBox="0 0 112 38" aria-hidden="true"><path stroke="#8898ab" stroke-dasharray="3 2" d="M0 12H112"/>' +
    '<path d="' + path + '" fill="none" stroke="' + (row.end_pct < 0 ? red : ink) + '" stroke-width="1.7"/></svg>';
}
const delta = value => '<td class="' + (value < 0 ? 'loss' : 'gain') + '">' + pct(value) + '</td>';
function industries() {
  const base = $('#base').value, rule = $('#run').value;
  const count = +$('#run').selectedOptions[0].textContent;
  const rows = D.recovery.filter(row => row.reference === base);
  $('#rules').textContent = $('#base').selectedOptions[0].textContent + '  /  ' + count + t(count === 1 ? ' month' : ' consecutive months', ' 個月連續達標');
  $('#paths tbody').innerHTML = rows.map(row => {
    const start = row[rule];
    const end = start && D.dates[D.dates.indexOf(start) + count - 1];
    return '<tr><th scope="row">' + nameOf(row.naics) + '</th><td class="spark">' + sparkline(row) +
      '</td><td>' + pct(row.low_pct, 1) + '</td><td>' + (start ? date(start) : t('Unreached', '未達標')) +
      '</td><td class="confirm">' + (end ? date(end) : '—') + '</td>' + delta(row.end_pct) + '</tr>';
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
  $('#series').textContent = nameOf(code);
  $('#regional-note').innerHTML = '<strong>' + count + t(' of ', ' / ') + rows.length + '</strong>' +
    t(' provinces and territories had more payroll jobs in December 2024 than in February 2020 in this series.',
      ' 個省及地區在 2024 年 12 月的受薪職位數高於 2020 年 2 月。');
  const min = Math.min(0, ...rows.map(row => row.pct));
  const span = Math.max(...rows.map(row => row.pct)) - min;
  $('#places tbody').innerHTML = rows.map(row => {
    const left = 100 * (Math.min(row.pct, 0) - min) / span;
    const bar = '<div style="--zero:' + (-100 * min / span) + '%"><i style="left:' + left +
      '%;width:' + 100 * Math.abs(row.pct) / span + '%;background:' + (row.gap > 0 ? teal : red) + '"></i></div>';
    return '<tr><th scope="row">' + t(row.geo, provinces[row.geo]) + '</th><td class="confirm">' +
      number(row.base) + '</td><td>' + number(row.end) + '</td><td>' + jobs(row.gap) +
      '</td><td class="bars">' + bar + '</td>' + delta(row.pct) + '</tr>';
  }).join('');
  const top = rows[0], largest = rows.reduce((a, b) => Math.abs(a.gap) > Math.abs(b.gap) ? a : b);
  $('#context').textContent = t(
    top.geo + ' had the largest percentage gain (' + pct(top.pct) + '), adding ' + number(top.gap) +
    ' jobs to a base of ' + number(top.base) + '. The biggest change in job count was in ' + largest.geo + ' (' + jobs(largest.gap) + ').',
    provinces[top.geo] + '的增幅最高（' + pct(top.pct) + '），從 ' + number(top.base) + ' 個職位增加了 ' + number(top.gap) +
    ' 個。若看職位增減數，變動最大的是' + provinces[largest.geo] + '（' + jobs(largest.gap) + ' 個）。');
}
function methods() {
  $('#vintages tbody').innerHTML = D.replication.map(row =>
    '<tr><th scope="row">' + nameOf(row.naics) + '</th><td>' + pct(row.original_pct) + '</td><td>' +
    pct(row.revised_pct57) + '</td>' + delta(row.revised_pct60) + '</tr>').join('');
  const lag = +$('#lag').value;
  const intervals = D.inference.filter(row => row.lag === lag);
  $('#lags').textContent = t('Maximum lag · ', '最大落後期 · ') + lag + t(' months', ' 個月');
  $('#estimates tbody').innerHTML = intervals.map(row =>
    '<tr><th scope="row">' + nameOf(row.naics) + '</th><td>' + jobs(row.difference) + '</td><td>' +
    jobs(row.lower) + t(' to ', ' 至 ') + jobs(row.upper) + '</td></tr>').join('');
  $('#uncertainty').textContent = intervals.every(row => row.lower > 0)
    ? t('At six months, both intervals lie above zero. At 12 or 18 months, both include zero.',
        '落後 6 個月時，兩個區間都高於零。調至 12 或 18 個月後，兩者都包含零。')
    : t('Both intervals include zero at this setting. At six months, both lie above zero. The estimated differences stay the same.',
        '目前的兩個區間都包含零。改為 6 個月時，兩者都高於零。平均差的估計值並未改變。');
}

function translate() {
  document.documentElement.lang = t('en', 'zh-Hant');
  $('#language').textContent = t('繁體中文', 'English');
  $('#language').lang = t('zh-Hant', 'en');
  for (const [key, attr] of [['zh', 'textContent'], ['label', 'ariaLabel']]) {
    document.querySelectorAll('[data-' + key + ']').forEach(el => {
      if (!el.dataset.en) el.dataset.en = el[attr];
      el[attr] = t(el.dataset.en, el.dataset[key]);
    });
  }
  document.title = $('h1 span').textContent.replace('\u200b', '') + ' · STAT 184';
  const sector = $('#sector');
  const code = sector.value || '72';
  sector.replaceChildren(...featured.map(key => new Option(nameOf(key), key)));
  sector.value = code;
  industries();
  regions();
  methods();
  plot();
}
$('#language').onclick = () => { zh = !zh; translate(); };
$('#print').onclick = () => window.print();
$('#export').onclick = chartCSV;
$('#span').querySelectorAll('button').forEach(button => {
  button.onclick = () => {
    for (const el of button.parentElement.children) el.setAttribute('aria-pressed', el === button);
    slider.min = button.value;
    plot();
  };
});
slider.oninput = () => inspect(+slider.value);
$('#prev').onclick = () => inspect(+slider.value - 1);
$('#next').onclick = () => inspect(+slider.value + 1);
$('#jump').onclick = () => inspect(slider.value === slider.max ? D.dates.indexOf('2020-05') : +slider.max);
function pointer(event) {
  const {left, right, start, stop} = scale;
  const dx = event.clientX - $('#graph').getBoundingClientRect().left - left;
  inspect(Math.round(start + (stop - start) * dx / (right - left)));
}
$('#graph').onpointerdown = pointer;
$('#graph').onpointermove = event => {
  if (event.pointerType === 'mouse' || event.buttons) pointer(event);
};
$('#base').onchange = $('#run').onchange = industries;
$('#sector').onchange = regions;
$('#lag').onchange = methods;
translate();
new ResizeObserver(plot).observe($('#graph'));
window.addEventListener('beforeprint', plot);
window.addEventListener('afterprint', plot);
