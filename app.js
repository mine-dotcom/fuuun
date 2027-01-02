const app = document.getElementById('app');
const KINDS = [
  { key: 'familiar', name: '馴染み' },
  { key: 'near', name: '隣接' },
  { key: 'far', name: '飛躍' },
];

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat().filter((c) => c != null && c !== false));
  return el;
}

// 3本とまとめ、あわせて4ページのどこか
const steps = (n) => h('div', { class: 'steps', role: 'img', 'aria-label': n > 3 ? 'まとめ' : `3本中${n}本目` }, [1, 2, 3, 4].map((i) => h('i', { class: i <= n ? 'on' : null })));

// ---- 端末に残す設定 ----
// choices: [{ from: 使いはじめる日, field: 分野 }] を日付順に。
// 変更は翌日の分として足すので、今日と過去の3本は変わらない
const KEY = 'fuun';
let state = { choices: [] };
try { state = { ...state, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* 初回か、保存できない環境 */ }
// 分野を入れ替える前に選んだ人は、いちばん近い新しい分野へ引き継ぐ
const MOVED = { nature: 'bio', math: 'science', philosophy: 'mind', language: 'wonder', life: 'wonder' };
state.choices = state.choices.map((c) => ({ ...c, field: MOVED[c.field] ?? c.field }));
// iPhone では、ホーム画面に追加するたびに記録が空の別アプリになる。
// 選んだ分野を、追加に使われる manifest とアドレス（?f=分野）の両方に持たせて引きつぐ。
// ふつうのブラウザで ?f= つきの共有リンクを開いた人には、自分で選んでもらう
const installed = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
function inherit() {
  const field = new URLSearchParams(location.search).get('f');
  if (!installed || state.choices.length || !field || !Object.hasOwn(index.fields, field)) return;
  state.choices = [{ from: today(), field }];
  save();
}
function handOver() {
  if (installed || !state.choices.length) return;
  const field = baseFor(today());
  try { localStorage.setItem('fuun-field', field); } catch { /* 保存できない環境 */ } // index.html が manifest を選ぶのに使う
  const link = document.querySelector('link[rel=manifest]');
  const href = `manifest-${field}.webmanifest`;
  if (link.getAttribute('href') !== href) link.setAttribute('href', href);
  const url = new URL(location.href);
  if (url.searchParams.get('f') !== field) { url.searchParams.set('f', field); history.replaceState(null, '', url); }
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* 表示は続けられる */ } remember(); };
// 通知を出す sw.js は localStorage を読めないので、選んだ分野だけ別の場所にも置いておく
const remember = () => globalThis.caches?.open('fuun').then((c) => c.put('choices', new Response(JSON.stringify(state.choices)))).catch(() => {});

// ---- 日付と記事 ----
let index;
const editions = new Map();
const getJson = async (url) => {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
};
async function edition(date) {
  if (!editions.has(date)) editions.set(date, await getJson(`data/${date}.json`));
  return editions.get(date);
}
function today() {
  const asked = index?.preview && new URLSearchParams(location.search).get('today');
  return asked || new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(new Date());
}
const released = () => index.dates.filter((d) => d <= today());
const label = (date) => new Intl.DateTimeFormat('ja-JP', { timeZone: 'UTC', month: 'long', day: 'numeric', weekday: 'short' }).format(new Date(date + 'T00:00:00Z'));

const shift = (date, days) => new Date(Date.parse(date + 'T00:00:00Z') + days * 864e5).toISOString().slice(0, 10);
const tomorrow = () => shift(today(), 1);
const yesterday = () => shift(today(), -1);
const choiceFor = (date) => state.choices.findLast((c) => c.from <= date) ?? state.choices[0];
const baseFor = (date) => choiceFor(date).field;
const pending = () => state.choices.find((c) => c.from > today());
// 読めるのは今日と昨日の3本だけ。昨日の分は、使いはじめた日より前なら出さない
// （配信が止まっているときは、最新の日を今日の代わりにする）
const readable = () => released().filter((d) => d === released().at(-1) || (d === yesterday() && d >= state.choices[0].from));

// ---- 画面 ----
// 表紙や昨日のページへ閉じる×
const close = (href, name) => h('a', { class: 'close', href, 'aria-label': `閉じて${name}へ` });
const header = () => h('header', {}, close('#/', '表紙'));

// 表紙の右上に並べるマーク
const icon = (shapes) => {
  const box = document.createElement('div');
  box.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${shapes}</svg>`;
  return box.firstChild;
};
// 分野を選ぶ9つのパネルと同じ並び。1つだけ選ばれている
const PANELS = [2.8, 10.1, 17.4].flatMap((y) => [2.8, 10.1, 17.4].map((x) => `<rect x="${x}" y="${y}" width="3.8" height="3.8" rx=".4" stroke-width="1.3"${x === 10.1 && y === 10.1 ? ' fill="currentColor"' : ''}/>`)).join('');
// ベルは Tabler Icons
const BELL = '<path d="M10 5a2 2 0 1 1 4 0a7 7 0 0 1 4 6v3a4 4 0 0 0 2 3h-16a4 4 0 0 0 2 -3v-3a7 7 0 0 1 4 -6"/><path d="M9 17v1a3 3 0 0 0 6 0v-1"/>';
const CLOCK = '<circle cx="12" cy="12" r="9"/><path d="M12 6.8V12l3.4 2.2"/>';

// ホーム：本の表紙。どこをタップしても1本目が開く
async function homeView(date) {
  const ed = await edition(date);
  const a = ed.articles[baseFor(date)];
  const late = date !== today();
  const view = h('main', { class: 'home' },
    h('h1', {}, 'Today\'s Fuuun'),
    h('a', { class: 'cover', href: `#/a/${a.id}` },
      late && h('span', { class: 'late' }, '今日の分は準備中です'),
      h('span', { class: 'date' }, label(date)),
      h('span', { class: 'name' }, index.fields[a.field].name),
      h('h2', {}, a.title)),
    h('span', { class: 'press', 'aria-hidden': 'true' }, 'tap'),
    a.icon && h('div', { class: 'mark' }, icon(a.icon)), // 絵は Tabler Icons（icons-license.txt）
    h('nav', {}, // よく使う順に上から
      h('a', { href: '#/past', 'aria-label': '昨日の3つ' }, icon(CLOCK)),
      index.push && h('a', { href: '#/notice', 'aria-label': '通知' }, icon(BELL)),
      h('a', { href: '#/settings', 'aria-label': '分野を変える' }, icon(PANELS))),
    !installed && h('a', { class: 'add', href: '#/add' }, 'ホーム画面に追加'));
  // iPhone では、指が少しずれたり長めに押したりすると、リンクが押されたことにならない。
  // 指をはなした時点で、大きく動いていなければ開く
  let at;
  view.addEventListener('touchstart', (e) => {
    at = e.touches.length === 1 && !e.target.closest('nav, .add') ? e.touches[0] : null;
  }, { passive: true });
  view.addEventListener('touchend', (e) => {
    const t = e.changedTouches[0];
    if (!at || visualViewport?.scale > 1.01 || Math.hypot(t.clientX - at.clientX, t.clientY - at.clientY) > 30) return;
    e.preventDefault(); // 続けて届くクリックが、開いた記事のほうを押さないように
    location.hash = `#/a/${a.id}`;
  }, { passive: false });
  view.addEventListener('touchcancel', () => { at = null; }, { passive: true });
  return view;
}

// ホーム画面への追加のしかた。使っている端末に合わせて出す
const SHARE = '<path d="M12 14.5V3M8 6.8 12 3l4 3.8M8.5 10H6v11h12V10h-2.5"/>';
const PLUS = '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>';
const DOTS = '<path d="M12 5.5v.01M12 12v.01M12 18.5v.01" stroke-width="3.2"/>';
const DONE = '<path d="m5 12.5 4.5 4.5L19 7.5"/>';
let installer; // Android の Chrome は、ボタンひとつで追加できる
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installer = e; });
function addView() {
  const ua = navigator.userAgent;
  const apple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const android = /Android/.test(ua);
  const inside = /\bLine\/|Instagram|FBAN|FBAV|Twitter/.test(ua); // ほかのアプリの中の画面からは追加できない
  const step = (mark, text, small) => h('li', {}, icon(mark), h('div', {}, h('b', {}, text), h('small', {}, small)));
  const steps = android ? [
    step(DOTS, 'メニューを押す', '画面の右上にある、点が3つのボタンです。'),
    step(PLUS, '「ホーム画面に追加」を選ぶ', '「アプリをインストール」と出ることもあります。'),
    step(DONE, '「追加」か「インストール」を押す', 'ホーム画面にアイコンができます。'),
  ] : [
    step(SHARE, '共有ボタンを押す', '見あたらないときは、「…」などのメニューの中にあります。'),
    step(PLUS, '「ホーム画面に追加」を選ぶ', '一覧を下へ送ると出てきます。'),
    step(DONE, '「追加」を押す', '「Webアプリとして開く」が出たら、オンのままにします。'),
  ];
  return h('main', { class: 'page' }, header(), h('h1', {}, 'ホーム画面に追加'),
    h('p', { class: 'note' }, `アイコンから、アプリのようにすぐ開けます。${apple || android ? (inside ? '' : '選んだ分野もそのままです。') : ''}`),
    inside && h('p', { class: 'change first' }, h('b', {}, `先に、${android ? 'Chrome' : 'Safari'} で開き直してください。`), 'いまの画面からは追加できません。メニューの「ブラウザで開く」などから開けます。'),
    !apple && !android && h('p', { class: 'change first' }, h('b', {}, 'スマホで、このページを開いてください。'), 'iPhone では、次の順に進みます。'),
    installer ? h('button', { type: 'button', onclick: async () => {
      const ask = installer;
      installer = undefined; // 一度しか使えない
      await ask.prompt();
      location.hash = '#/';
    } }, '追加する') : h('ol', { class: 'how' }, steps));
}

// 昨日の3本を並べる
async function pastView() {
  const date = yesterday();
  if (!readable().slice(0, -1).includes(date)) {
    return h('main', { class: 'page' }, header(), h('h1', {}, '昨日の3つ'), h('p', { class: 'note' }, '昨日の記事はありません。今日の3つは、明日ここに並びます。'));
  }
  const ed = await edition(date);
  const trio = ed.trios[baseFor(date)];
  return h('main', { class: 'day' }, header(),
    h('h1', {}, '昨日の3つ'),
    h('p', { class: 'date' }, label(date), h('b', {}, `3つは「${trio.theme}」でつながる`)),
    h('div', { class: 'bands' }, KINDS.map(({ key, name }) => {
      const a = ed.articles[trio[key]];
      return h('a', { class: 'band', href: `#/a/${a.id}` },
        h('span', { class: 'kind' }, h('b', {}, name), index.fields[a.field].name),
        h('h2', {}, a.title));
    })));
}

// まとめまで読んだ日の数。連続かどうかは見ないので、休んでも減らない
const daysRead = () => (state.days?.n ?? 0) + (state.days?.last === today() ? 0 : 1);
const countDay = () => { if (state.days?.last !== today()) { state.days = { n: daysRead(), last: today() }; save(); } };

// 記事：その日の3本とまとめを横に並べ、スライドでめくる
async function articleView(id) {
  const date = id.slice(0, 10);
  if (!readable().includes(date)) return missing();
  const ed = await edition(date);
  const trio = ed.trios[baseFor(date)];
  const list = KINDS.map((k) => ed.articles[trio[k.key]]);
  const ids = [...list.map((a) => a.id), `${date}-tie`];
  let drag; // 指で動かしているあいだの記録
  let now = ids.indexOf(id);
  if (now < 0) return missing(); // その日の自分の3本ではない
  const home = date === released().at(-1);

  const out = home ? '#/' : '#/past'; // 閉じたときの行き先

  // ページの列をまるごと滑らせる。位置だけを変えるので、動きのあいだに文字の組み直しが起きない
  const slide = (x, smooth) => {
    track.style.transition = smooth ? 'transform .3s cubic-bezier(.2, .8, .3, 1)' : 'none';
    track.style.transform = `translate3d(${x}, 0, 0)`;
  };
  let tidy;
  const go = (i) => {
    if (!ids[i]) return;
    const moved = i !== now;
    now = i;
    slide(`${-100 * i}%`, !matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (!moved) return;
    clearTimeout(tidy);
    tidy = setTimeout(() => { // 書きかえは、動き終わってから
      if (!view.isConnected || !location.hash.startsWith('#/a/')) return;
      show();
      history.replaceState(null, '', `#/a/${ids[now]}`); // 戻るボタンは、めくった数によらず表紙へ
    }, 320);
  };
  const linkTo = (i, props, ...children) => h('a', { ...props, href: `#/a/${ids[i]}`, onclick: (e) => { e.preventDefault(); go(i); } }, ...children);

  // スクロールなしで読みきれるよう、1画面の高さに合わせて組む
  const pages = list.map((a, i) => h('section', { class: 'article' },
    h('h1', {}, h('span', {}, a.title), a.icon && icon(a.icon)),
    h('article', {}, i > 0 && h('p', { class: 'bridge' }, a.bridge), a.body.map((p, n) => h('p', { class: ['ask', null, null, 'after'][n] }, p.replaceAll('なぜ', 'な\u2060ぜ'))), // 問い・答え・具体例・余韻。「なぜ」は途中で改行させない
      h('p', { class: 'field' }, h('span', {}, '分野'), index.fields[a.field].name),
      h('ul', { class: 'sources' }, a.sources.map((s, n) => h('li', {}, a.ai && !n && 'AI作成・誤りの可能性あり｜', '出典：', h('a', { href: s.url, target: '_blank', rel: 'noopener noreferrer' }, s.title))))),
    linkTo(i + 1, { class: 'next' },
      h('span', { class: 'kind' }, list[i + 1] ? `「${trio.theme}」を、${index.fields[list[i + 1].field].name}で見ると` : 'まとめ'),
      h('h2', {}, list[i + 1]?.title ?? '3つをつなぐ考え'))));
  const days = h('p', { class: 'days' }, `${daysRead()}日目`);
  pages.push(h('section', { class: 'tie' },
    h('div', { class: 'theme' }, h('p', {}, '3つをつなぐ考え'), h('h1', {}, trio.theme)),
    h('div', { class: 'rest' },
      h('p', { class: 'idea' }, trio.idea),
      h('h2', {}, '覚えておきたい言葉'),
      h('p', { class: 'term' }, h('b', {}, trio.term), trio.termNote),
      h('h2', {}, '今日の3本'),
      h('ul', {}, list.map((a, i) => h('li', {}, linkTo(i, {}, h('span', {}, index.fields[a.field].name), a.title)))),
      days)));

  const bar = h('div', { class: 'bar' });
  const track = h('div', { class: 'track' }, pages);
  const view = h('main', { class: 'reader' }, bar, h('div', { class: 'pane' }, track));
  const show = () => {
    bar.replaceChildren(h('div', { class: 'head' }, steps(now + 1), close(out, home ? '表紙' : '昨日の3つ')), h('div', { class: 'turns' },
      now > 0 && linkTo(now - 1, { class: 'back' }, '前の記事'),
      ids[now + 1] && linkTo(now + 1, { class: 'forth' }, list[now + 1] ? '次の記事' : 'まとめ')));
    read(ids[now]);
    if (now === list.length) { countDay(); days.textContent = `${daysRead()}日目`; }
    pages.forEach((p, i) => { p.inert = i !== now; }); // 見えていない記事は、読み上げやTabの対象から外す
  };
  show();
  // トラックパッドの横スクロールでもめくる
  let rest = 0;
  view.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaX) < 12 || Math.abs(e.deltaX) < Math.abs(e.deltaY) || e.timeStamp < rest) return;
    rest = e.timeStamp + 700;
    go(now + Math.sign(e.deltaX));
  }, { passive: true });
  // 画面の右1/4をタップしたら次のページ、左1/4なら前のページ
  track.addEventListener('click', (e) => {
    if (e.target.closest('a') || String(getSelection())) return;
    if (e.clientX > innerWidth * 0.75) go(now + 1);
    else if (e.clientX < innerWidth * 0.25) go(now - 1);
  });
  // 開いた直後と、画面の向きが変わったときに、いまの記事へ位置を合わせる
  view.settle = () => {
    if (!drag) slide(`${-100 * now}%`);
    // 1画面に収まるまで、文字と行間を少しずつ詰める。3本とも同じ大きさにそろえる
    const fits = [1, 0.97, 0.94, 0.91, 0.88].some((s) => {
      view.style.setProperty('--fit', s);
      return view.offsetHeight <= document.documentElement.clientHeight;
    });
    if (!fits) view.style.setProperty('--fit', 1);
    // 収まっているときだけ、縦の動きを「閉じる」に使う（収まらない画面では縦に読み進められる）
    view.classList.toggle('fits', fits);
  };
  new ResizeObserver(view.settle).observe(track);
  // 指の動き。左右でめくり、上から下で閉じる。
  // iPhone では左右をブラウザに任せると効かないことがあるので、どちらも自分で判定する
  const release = () => {
    if (drag?.axis === 'y') { view.style.transition = 'translate .2s ease-out'; view.style.translate = ''; }
    drag = null;
  };
  const back = () => { const x = drag?.axis === 'x'; release(); if (x) go(now); };
  view.addEventListener('touchstart', (e) => {
    if (e.touches.length > 1 || visualViewport?.scale > 1.01) return back(); // 拡大しているときは、画面の移動に使う
    const { clientX: x, clientY: y } = e.touches[0];
    drag = { x, y, d: 0, trail: [] };
  }, { passive: true });
  view.addEventListener('touchmove', (e) => {
    if (!drag) return;
    const dx = e.touches[0].clientX - drag.x;
    const dy = e.touches[0].clientY - drag.y;
    if (!drag.axis) {
      if (Math.hypot(dx, dy) < 10) return; // 押したときの小さなずれは、タップのままにする
      drag.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      drag.x += dx; drag.y += dy; // 動きだしで飛ばないよう、ここを起点にする
      drag.from = new DOMMatrix(getComputedStyle(track).transform).m41; // めくれる途中でもつかめる
      view.style.transition = 'none';
      if (drag.axis === 'y' && !view.matches('.fits')) drag = null; // 収まらない画面では、ふつうに縦へ読み進める
      return;
    }
    drag.d = drag.axis === 'x' ? e.touches[0].clientX - drag.x : e.touches[0].clientY - drag.y;
    drag.trail = [...drag.trail.filter((p) => e.timeStamp - p.at < 100), { at: e.timeStamp, d: drag.d }];
    if (drag.axis === 'x') {
      if (e.cancelable) e.preventDefault();
      const x = drag.from + drag.d;
      const end = -track.clientWidth * (ids.length - 1);
      slide(`${x > 0 ? x * 0.3 : x < end ? end + (x - end) * 0.3 : x}px`); // 端では重くする
    } else view.style.translate = `0 ${Math.max(0, drag.d) / 2}px`;
  }, { passive: false });
  view.addEventListener('touchend', (e) => {
    if (!drag) return;
    const { axis, d, trail } = drag;
    release();
    if (axis === 'x') {
      const p = trail[0]; // はなす直前の速さ
      const speed = p ? (d - p.d) / Math.max(16, e.timeStamp - p.at) : 0;
      const turn = Math.abs(speed) > 0.2 && Math.abs(d) > 12 ? speed * d > 0 : Math.abs(d) > track.clientWidth * 0.18;
      const next = now - (turn ? Math.sign(d) : 0);
      go(ids[next] ? next : now);
    } else if (axis === 'y' && d > 74) location.hash = out;
  }, { passive: true });
  view.addEventListener('touchcancel', back, { passive: true });
  view.turn = (d) => go(now + d);
  return view;
}

// ---- 回数を数える ----
// 送るのは「開いた」「この記事を読んだ」という印だけ。端末を見分ける番号は送らない。
// 同じ端末を1日に何度も数えないための記録は、端末の中にだけ残す
const hit = (names) => { if (index?.push && names.length) fetch(index.push.url + '/hit', { method: 'POST', body: names.join(' '), keepalive: true }).catch(() => {}); };
const HOUR = 36e5;
const notifiedAt = async () => Number(await (await (await caches.open('fuun')).match('notified'))?.text());
async function visit(tapped) {
  if (!index?.push || !state.choices.length || document.hidden) return;
  const day = today();
  const names = tapped ? ['tap'] : [];
  if (Date.now() - (state.active ?? 0) > HOUR / 2) names.push('visit'); // 30分以上あいたら、新しい1回とみなす
  state.active = Date.now();
  if (state.count?.day !== day) {
    names.push('people');
    if (state.choices[0].from < day) names.push('back'); // きのうまでに使いはじめた人
    state.count = { day, read: [] };
  }
  save();
  const at = await notifiedAt().catch(() => 0);
  if (at && Date.now() - at < HOUR && state.notified !== at) { state.notified = at; names.push('after'); }
  save();
  hit(names);
}
async function read(id) {
  if (!index?.push) return;
  if (state.count?.day !== today()) await visit();
  if (!state.count || state.count.read.includes(id)) return;
  state.count.read.push(id);
  save();
  hit([id]);
}

// ---- 朝の通知 ----
const canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const tell = async (path, endpoint) => {
  const res = await fetch(index.push.url + path, { method: 'POST', body: endpoint });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
};
const subscription = async () => (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
async function pushOn() {
  // iPhone では、押した直後でないと許可を聞けない。ほかの処理より先に聞く
  if (await Notification.requestPermission() !== 'granted') return false;
  await remember();
  await navigator.serviceWorker.register('sw.js');
  const reg = await navigator.serviceWorker.ready;
  const key = Uint8Array.from(atob(index.push.key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  try { await tell('/on', sub.endpoint); } catch (err) { await sub.unsubscribe(); throw err; }
  return true;
}
async function pushOff() {
  const sub = await subscription();
  if (!sub) return;
  await sub.unsubscribe(); // 先に端末側を止める。宛先を消せなくても、次に送ったときに消える
  await tell('/off', sub.endpoint).catch(() => {});
}
// 宛先は端末の都合で変わることがあるので、1日1回だけ知らせ直す
async function keepPush() {
  remember();
  if (!index?.push || !canPush || state.told === today()) return;
  const sub = await subscription();
  if (!sub) return;
  await tell('/on', sub.endpoint);
  state.told = today();
  save();
}
if (canPush) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data === 'cover') { location.hash = '#/'; visit(true).catch(() => {}); } });

// はじめて表紙を開いたときに、一度だけ聞く。答えたあとは、ベルのマークから変える
function askPush() {
  if (!index.push || !canPush || state.asked || Notification.permission !== 'default' || document.getElementById('ask-push')) return;
  const note = h('p', { class: 'note', role: 'status' }, '毎朝、今日の記事が出たらお知らせします。あとからベルのマークで変えられます。');
  const end = () => { state.asked = true; save(); dialog.close(); };
  const no = h('button', { type: 'button', class: 'quiet', onclick: end }, '受け取らない');
  const yes = h('button', { type: 'button', onclick: async () => {
    yes.disabled = true;
    try { await pushOn(); end(); } catch (err) {
      console.error(err);
      note.textContent = 'うまくいきませんでした。少し待って、もう一度お試しください。ベルのマークからもオンにできます。';
      yes.disabled = false;
    }
  } }, '受け取る');
  const dialog = h('dialog', { id: 'ask-push', 'aria-labelledby': 'ask-title', oncancel: end, onclose: () => dialog.remove() },
    h('div', {}, h('p', { id: 'ask-title', class: 'asking' }, '記事の通知を受け取りますか？'), note, h('div', { class: 'choice' }, no, yes)));
  document.body.append(dialog); // 表紙の中に置くと、押したときに記事が開いてしまう
  dialog.showModal();
}

// 通知の設定（ベルのマーク）
const noticeView = () => h('main', { class: 'page' }, header(), h('h1', {}, '通知'), pushRow());

function pushRow() {
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const note = h('small', { role: 'status' }, '毎朝、今日の記事が出たらお知らせします。');
  const row = (end) => h('div', { class: 'push' }, h('div', {}, h('b', { id: 'push' }, '記事の通知'), note), end);
  // iPhone の Safari では、ホーム画面に追加するまで通知が使えない
  if (!installed && apple) { note.replaceChildren('ホーム画面に追加すると使えます。'); return row(h('a', { href: '#/add' }, '追加のしかた')); }
  if (!canPush) { note.textContent = 'この端末やブラウザでは使えません。'; return row(); }
  const blocked = () => { note.textContent = '通知が許可されていません。端末の設定で、Fuuunの通知を許可してください。'; };
  const toggle = h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-labelledby': 'push', 'aria-checked': 'false', onclick: async () => {
    const on = toggle.getAttribute('aria-checked') !== 'true';
    toggle.disabled = true;
    try {
      if (!on) await pushOff();
      else if (!await pushOn()) { if (Notification.permission === 'denied') blocked(); return; }
      toggle.setAttribute('aria-checked', on);
      note.textContent = on ? 'オンにしました。次の記事から届きます。' : 'オフにしました。';
    } catch (err) {
      console.error(err);
      note.textContent = 'うまくいきませんでした。少し待って、もう一度お試しください。';
    } finally { toggle.disabled = false; }
  } });
  if (Notification.permission === 'denied') blocked();
  else subscription().then((sub) => toggle.setAttribute('aria-checked', Boolean(sub) && Notification.permission === 'granted')).catch(() => {});
  return row(toggle);
}

function settingsView() {
  const first = !state.choices.length;
  const saved = first ? null : (pending() ?? choiceFor(today())).field;
  let chosen = saved;
  const button = h('button', { type: 'submit', disabled: true }, first ? 'これではじめる' : '明日から変える');
  const choose = (e) => {
    chosen = e.target.value;
    button.disabled = chosen === saved;
  };
  const apply = () => {
    if (first) state.choices = [{ from: today(), field: chosen }];
    else {
      state.choices = state.choices.filter((c) => c.from <= today());
      if (chosen !== baseFor(today())) state.choices.push({ from: tomorrow(), field: chosen });
    }
    save();
    if (first && installed) visit().catch(() => {}); // ブラウザでは、このあとの開き直しで数える
    // manifest はページを開いたときのものが使われるので、選んだら開き直す
    if (first && !installed) { handOver(); history.replaceState(null, '', location.pathname + location.search); return location.reload(); }
    if (/^(#\/?)?$/.test(location.hash)) render();
    else location.hash = '#/'; // 決めたら表紙へ
  };
  // 変更のときだけ、もう一度たしかめる
  const ask = h('p', { id: 'ask' });
  const dialog = h('dialog', { 'aria-labelledby': 'ask', onclick: (e) => { if (e.target === dialog) dialog.close(); } },
    h('div', {}, ask, h('p', { class: 'note' }, '今日の3つはそのままです。'),
      h('div', { class: 'choice' },
        h('button', { type: 'button', class: 'quiet', onclick: () => dialog.close() }, 'やめる'),
        h('button', { type: 'button', onclick: () => { dialog.close(); apply(); } }, '決定'))));
  const submit = (e) => {
    e.preventDefault();
    if (first) return apply();
    const name = index.fields[chosen].name;
    ask.textContent = chosen === baseFor(today()) ? `明日からも「${name}」のままにしますか？` : `明日から「${name}」に変えますか？`;
    dialog.showModal();
  };
  const change = !first && pending();
  return h('main', { class: 'page' },
    first ? h('p', { class: 'logo' }, 'Today\'s Fuuun') : header(),
    h('h1', {}, first ? 'ひとつ選ぶなら、どれ？' : '興味のある分野'),
    change ? h('p', { class: 'change', role: 'status' }, h('b', {}, `明日から「${index.fields[change.field].name}」になります。`), '今日の3つはそのままです。') : h('p', { class: 'note' }, first
      ? 'ここを入口に、同じ考えがほかの分野にもあらわれる話を、毎日3つだけ届けます。'
      : '変更は、明日の3つから反映されます。今日の3つはそのままです。'),
    h('form', { onsubmit: submit },
      h('fieldset', {}, h('legend', { class: 'hidden' }, '興味のある分野'),
        Object.entries(index.fields).map(([key, f]) => h('label', {},
          h('input', { type: 'radio', name: 'interest', id: `f-${key}`, value: key, checked: chosen === key, onchange: choose }),
          h('span', {}, h('b', {}, f.name.replace('・', '\n')), h('small', {}, f.hint))))),
      button),
    !first && dialog);
}

const missing = () => h('main', { class: 'page' }, header(), h('h1', {}, '記事が見つかりません'), h('p', { class: 'note' }, '読めるのは、今日と昨日の3つだけです。'));

let turn = 0;
let shownDay;
async function render() {
  const mine = ++turn;
  let view;
  try {
    index ??= await getJson('data/index.json');
    state.choices = state.choices.filter((c) => index.fields[c.field]);
    inherit();
    handOver();
    shownDay = today();
    const [, page, arg] = location.hash.split('/');
    if (!state.choices.length || page === 'settings') view = settingsView();
    else if (page === 'a') view = await articleView(arg ?? '');
    else if (page === 'add' && !installed) view = addView();
    else if (page === 'notice' && index.push) view = noticeView();
    else if (page === 'past') view = await pastView();
    else if (released().length) view = await homeView(released().at(-1));
    else view = h('main', { class: 'page' }, h('p', { class: 'logo' }, 'Today\'s Fuuun'), h('p', { class: 'note' }, '最初の記事を準備しています。'));
  } catch (err) {
    console.error(err);
    view = h('main', { class: 'page' }, h('p', { class: 'logo' }, 'Today\'s Fuuun'), h('h1', {}, '記事を読み込めませんでした'),
      h('p', { class: 'note' }, '通信できる場所で、もう一度お試しください。'), h('button', { type: 'button', onclick: render }, '読み込み直す'));
  }
  if (mine !== turn) return; // 読み込み中に別の画面へ移った
  if (app.querySelector('.home') && view.matches('.reader')) view.classList.add('open'); // 表紙から本を開く
  app.replaceChildren(view);
  if (refresh()) return;
  view.settle?.();
  scrollTo(0, 0);
  if (view.matches('.home')) askPush();
}

addEventListener('hashchange', render);

addEventListener('keydown', (e) => {
  const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (d && app.firstChild?.turn) { e.preventDefault(); app.firstChild.turn(d); }
});
// ---- 自動更新 ----
// 開き直したときと、開いている間ときどき、新しい記事やアプリの直しがないか見る。
// 読みかけの記事や設定の途中では画面を替えず、表紙へ戻ったときに切り替える
let outdated = false;
function refresh() {
  if (!outdated || app.querySelector('.reader')) return false;
  outdated = false;
  location.reload();
  return true;
}
let syncing = false;
async function sync() {
  if (document.hidden || !index || syncing) return;
  syncing = true;
  try {
    const fresh = await getJson('data/index.json');
    if (fresh.version !== index.version) { outdated = true; if (refresh()) return; }
    if (fresh.stamp !== index.stamp || today() !== shownDay) {
      index = { ...fresh, version: index.version };
      editions.clear();
      if (!app.querySelector('.reader, form, .push')) render();
    }
  } catch { /* つながらないときは、いまの画面のまま */ } finally { syncing = false; }
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) visit().catch(() => {});
  else if (state.active) { state.active = Date.now(); save(); }
  sync();
});
render().then(() => {
  const url = new URL(location.href);
  const tapped = url.searchParams.get('from') === 'push';
  if (tapped) { url.searchParams.delete('from'); history.replaceState(null, '', url); }
  visit(tapped).catch(() => {});
  keepPush().catch(() => {}); setInterval(sync, index?.preview ? 3000 : 10 * 60e3); }); // 作っている間は、直した内容をすぐ映す
