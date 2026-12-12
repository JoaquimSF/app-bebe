// Diário do bebê: tudo fica salvo no próprio aparelho (localStorage).
const KEY = 'bebe-v1';
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const MIN = 60e3, HOUR = 3600e3, DAY = 864e5;
const num = (n, d = 1) => (+n).toLocaleString('pt-BR', { maximumFractionDigits: d });

// ?demo abre com dados de exemplo só na memória, sem tocar nos dados salvos. Ex.: ?demo#semana, ?demo&live, ?demo&sheet=add
const Q = new URLSearchParams(location.search), DEMO = Q.has('demo');
let S = load();
let tab = 'hoje';

function load() {
  if (DEMO) return { babies: [], cur: null, events: [], timers: {} };
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.babies) return s; } catch {}
  return { babies: [], cur: null, events: [], timers: {} };
}
function save() { if (!DEMO) { localStorage.setItem(KEY, JSON.stringify(S)); clearTimeout(save.t); save.t = setTimeout(sync, 300); } }
const baby = () => S.babies.find((b) => b.id === S.cur);
const evs = () => S.events.filter((e) => e.babyId === S.cur).sort((a, b) => b.start - a.start);
const timers = () => (S.timers[S.cur] ||= {});

// ---------- ícones ----------
const P = {
  heart: '<path fill="currentColor" stroke="none" d="M12 20.5s-7.5-4.6-7.5-10.3A4.2 4.2 0 0 1 12 7.6a4.2 4.2 0 0 1 7.5 2.6c0 5.7-7.5 10.3-7.5 10.3z"/>',
  bottle: '<path d="M9.5 3h5M10.5 3v3L8 9.5V20a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V9.5L13.5 6V3M8 13.5h8"/>',
  moon: '<path fill="currentColor" stroke="none" d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>',
  drop: '<path fill="currentColor" stroke="none" d="M12 3s6.5 6.8 6.5 11.3a6.5 6.5 0 0 1-13 0C5.5 9.8 12 3 12 3z"/>',
  scale: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 10a5 5 0 0 1 7 0M12 10l1.5-2"/>',
  thermo: '<path d="M10 14V5.5a2 2 0 0 1 4 0V14a4 4 0 1 1-4 0z"/>',
  spoon: '<ellipse cx="12" cy="7.5" rx="3.5" ry="4.5"/><path d="M12 12v9"/>',
  pump: '<path d="M7 9h10l-1.5 11h-7zM9 9V6a3 3 0 0 1 6 0v3"/>',
  pill: '<rect x="3" y="9" width="18" height="6" rx="3" transform="rotate(-45 12 12)"/><path d="M9.5 9.5l5 5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  spark: '<path fill="currentColor" stroke="none" d="M12 2.5l2.2 6.6 6.8 2.4-6.8 2.4L12 20.5l-2.2-6.6L3 11.5l6.8-2.4z"/>',
  home: '<path d="M4 11l8-7 8 7v9h-5.5v-6h-5v6H4z"/>',
  chart: '<path d="M5 20v-8M12 20V5M19 20v-5"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>',
  doc: '<path d="M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5"/>',
  cal: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  wave: '<path d="M3 12h2M7 8v8M11 5v14M15 8v8M19 10.5v3"/>',
  user: '<circle cx="12" cy="9" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/>',
};
const ic = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${P[n]}</svg>`;
const tile = (n, c, sm) => `<div class="tile ${sm ? 'sm' : ''} t-${c}">${ic(n)}</div>`;

// ---------- formatação ----------
const pad = (n) => String(n).padStart(2, '0');
function fmtShort(ms) { // "22 min", "1h04"
  const m = Math.max(0, Math.round(ms / MIN));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${pad(m % 60)}`;
}
function fmtClock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600);
  return h ? `${h}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}` : `${Math.floor(s / 60)}:${pad(s % 60)}`;
}
const hhmm = (t) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const toLocalInput = (t) => new Date(t - new Date(t).getTimezoneOffset() * MIN).toISOString().slice(0, 16);
const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return +d; };
function ageMonths(birth) {
  const b = new Date(birth + 'T00:00'), n = new Date();
  let m = (n.getFullYear() - b.getFullYear()) * 12 + n.getMonth() - b.getMonth();
  if (n.getDate() < b.getDate()) m--;
  return Math.max(0, m);
}
// shortcut: janela de vigília por idade vem de uma tabela fixa (médias pediátricas); aprender com o histórico do bebê quando houver semanas de dados.
function wakeWindow(months) {
  return [[1, 50], [3, 75], [5, 105], [8, 150], [11, 180], [15, 210], [99, 300]].find(([m]) => months < m)[1] * MIN;
}
// Mamadas a menos de 30 min uma da outra contam como uma só (ex.: peito E e depois D).
function nextFeed(list, now = Date.now()) {
  const t = list.filter((e) => e.type === 'feed' && e.data.kind !== 'solido' && e.start > now - 2 * DAY).map((e) => e.start).sort((a, b) => a - b);
  const ses = [];
  for (const x of t) if (!ses.length || x - ses.at(-1).last > 30 * MIN) ses.push({ start: x, last: x }); else ses.at(-1).last = x;
  if (ses.length < 3) return null;
  const gaps = ses.slice(1).map((x, i) => x.start - ses[i].start).sort((a, b) => a - b);
  return ses.at(-1).start + gaps[Math.floor(gaps.length / 2)];
}
function ageText(birth) {
  const b = new Date(birth + 'T00:00'), n = new Date();
  let m = (n.getFullYear() - b.getFullYear()) * 12 + n.getMonth() - b.getMonth();
  if (n.getDate() < b.getDate()) m--;
  if (m < 0 || n < b) return 'ainda não nasceu';
  const ref = new Date(b); ref.setMonth(b.getMonth() + m);
  const d = Math.floor((n - ref) / DAY);
  const ms = m ? `${m} ${m === 1 ? 'mês' : 'meses'}` : '';
  const ds = `${d} dia${d === 1 ? '' : 's'}`;
  return ms ? (d ? `${ms} e ${ds}` : ms) : ds;
}

// ---------- registros ----------
function meta(e) {
  const d = e.data || {};
  switch (e.type) {
    case 'feed':
      if (d.kind === 'mamadeira') return { lb: 'Mamadeira', val: `${d.ml} ml`, t: tile('bottle', 'amber', 1) };
      if (d.kind === 'solido') return { lb: `Sólidos · ${esc(d.food)}`, val: d.reaction ? '⚠️ ' + esc(d.reaction) : '', t: tile('spoon', 'green', 1) };
      if (d.side) return { lb: `Peito ${d.side === 'l' ? 'esquerdo' : 'direito'}`, val: fmtShort(d.dur), t: tile('heart', 'pink', 1) };
      return { lb: 'Peito', val: fmtShort((d.l || 0) + (d.r || 0)), t: tile('heart', 'pink', 1) }; // formato antigo
    case 'sleep': return { lb: 'Dormiu', val: fmtShort(e.end - e.start), t: tile('moon', 'purple', 1) };
    case 'diaper': return { lb: 'Fralda · ' + (d.pee && d.poo ? 'xixi e cocô' : d.poo ? 'cocô' : 'xixi'), val: '', t: tile('drop', 'blue', 1) };
    case 'growth': return { lb: d.kg ? 'Peso' : 'Altura', val: [d.kg && num(d.kg, 2) + ' kg', d.cm && num(d.cm) + ' cm'].filter(Boolean).join(' · '), t: tile('scale', 'green', 1) };
    case 'pump': return { lb: 'Extração', val: `${d.ml} ml`, t: tile('pump', 'pink', 1) };
    case 'mom': return { lb: 'Mamãe · ' + esc(d.mood), val: [d.sleep && num(d.sleep) + 'h de sono', d.water && d.water + ' copos'].filter(Boolean).join(' · '), t: tile('heart', 'pink', 1) };
    case 'epds': return { lb: 'Questionário pós-parto', val: d.score + ' pontos', t: tile('doc', 'pink', 1) };
    case 'health': return d.temp ? { lb: 'Temperatura', val: num(d.temp) + ' °C', t: tile('thermo', 'red', 1) } : { lb: esc(d.med), val: esc(d.dose), t: tile('pill', 'red', 1) };
  }
  return { lb: e.type, val: '', t: '' };
}
function addEvent(type, start, data, end, msg, sound = 'save') {
  sfx(sound);
  S.events.push({ id: uid(), babyId: S.cur, type, start, end, data });
  save(); render(); toast(msg || meta(S.events.at(-1)).lb + ' registrado');
}
function toast(msg) {
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
  document.body.append(t); setTimeout(() => t.remove(), 2200);
}

// ---------- totais ----------
function dayTotals(list, from, to) {
  const inDay = list.filter((e) => e.start >= from && e.start < to);
  const feeds = inDay.filter((e) => e.type === 'feed');
  const sl = timers().sleep;
  const sleeps = list.filter((e) => e.type === 'sleep').concat(sl ? [{ start: sl.start, end: Date.now() }] : []);
  return {
    feeds: feeds.length,
    ml: feeds.reduce((s, e) => s + (+e.data.ml || 0), 0),
    sleep: sleeps.reduce((s, e) => s + Math.max(0, Math.min(e.end, to) - Math.max(e.start, from)), 0),
    diapers: inDay.filter((e) => e.type === 'diaper').length,
    poo: inDay.filter((e) => e.type === 'diaper' && e.data.poo).length,
  };
}

// ---------- telas ----------
const TABS = [['hoje', 'home', 'Hoje'], ['semana', 'chart', 'Semana'], ['claude', 'spark', 'Claude'], ['bebe', 'heart', 'Bebê']];
function render() {
  document.documentElement.classList.toggle('night', isNight());
  const has = !!baby();
  $('#dock').hidden = !has;
  if (!has) return renderOnboarding();
  $('#tabs').innerHTML = TABS.map(([k, i, l]) => `<button class="${k === tab ? 'on' : ''}" onclick="go('${k}')">${ic(i)}${l}</button>`).join('');
  $('.fab').innerHTML = ic('plus');
  ({ hoje: renderHoje, semana: renderSemana, claude: renderClaude, bebe: renderBebe })[tab]();
}
function go(t) { if (t !== tab) sfx('tab'); tab = t; render(); scrollTo(0, 0); }

function renderOnboarding() {
  $('#view').innerHTML = `
    <div class="orb" style="margin-top:60px"></div>
    <h1 class="center">Diário do bebê</h1>
    <p class="muted center">Mamadas, sono e fraldas com um toque. Tudo fica salvo no seu celular.</p>
    <form class="card" onsubmit="event.preventDefault(); createBaby(this)">
      <label>Nome do bebê</label><input name="name" required>
      <label>Nascimento</label><input type="date" name="birth" required>
      <div class="actions"><button class="pill grad">Começar</button></div>
    </form>
    <button class="pill" onclick="askJoin()">Recebi um convite</button>
    <button class="pill" onclick="loadDemo()">Ver com dados de exemplo</button>`;
  if (SY.fam) $('#view').innerHTML = `<div class="orb" style="margin-top:60px"></div><h1 class="center">Buscando a família…</h1><p class="muted center">Precisa de internet só agora, pra baixar os registros.</p>`;
}
function createBaby(f) {
  const b = { id: uid(), name: f.name.value.trim(), birth: f.birth.value };
  S.babies.push(b); S.cur = b.id; save(); render();
}

function renderHoje() {
  const b = baby(), T = timers(), list = evs(), now = Date.now(), today = startOfDay(now);
  const lastFeed = list.find((e) => e.type === 'feed');
  const t = dayTotals(list, today, now + 1);

  const live = [];
  if (T.feed) live.push(`<div class="card live">${tile('heart', 'pink')}<div><div class="clock" data-clock="${T.feed.start}">${fmtClock(now - T.feed.start)}</div>
    <div class="muted">mamando no peito ${T.feed.side === 'l' ? 'esquerdo' : 'direito'} · começou ${hhmm(T.feed.start)}</div></div>
    <button class="stop" aria-label="Parar mamada" onclick="feedStop()"><i></i></button></div>`);
  if (T.sleep) live.push(`<div class="card live">${tile('moon', 'purple')}<div><div class="clock" data-clock="${T.sleep.start}">${fmtClock(now - T.sleep.start)}</div>
    <div class="muted">dormindo · começou ${hhmm(T.sleep.start)}</div></div>
    <button class="stop" aria-label="Acordou" onclick="sleepStop()"><i></i></button></div>`);

  const todayList = list.filter((e) => e.start >= today && e.type !== 'epds');
  $('#view').innerHTML = `
    <div class="top"><div><div class="kicker">${esc(b.name)} · ${ageText(b.birth)}</div><h1>Hoje</h1></div>
      <div class="row" style="gap:8px"><button class="circle ${snd().noise ? 'on' : ''}" aria-label="Ruído suave" onclick="toggleNoise()">${ic('wave')}</button><button class="circle" aria-label="Modo madrugada" onclick="toggleNight()">${ic('moon')}</button><button class="circle" aria-label="Bebê" onclick="go('bebe')">${ic('heart')}</button></div></div>
    ${live.join('')}
    <div class="card">
      <div class="row between"><div>
        <div class="muted">Última mamada</div>
        <div class="big" style="margin-top:6px">${lastFeed ? fmtShort(now - (lastFeed.end || lastFeed.start)) + '<small>atrás</small>' : '—'}</div>
        <div class="muted" style="margin-top:6px">${lastFeed ? 'às ' + hhmm(lastFeed.start) + ' · ' : ''}${t.ml} ml de mamadeira hoje</div>
      </div>${tile('heart', 'purple')}</div>
      <div class="stats">
        <div><span class="muted"><i class="dot" style="background:#ec6fa6"></i>Mamadas</span><b>${t.feeds}</b></div>
        <div><span class="muted"><i class="dot" style="background:#8e7cf2"></i>Sono</span><b>${fmtShort(t.sleep)}</b></div>
        <div><span class="muted"><i class="dot" style="background:#4a9fe8"></i>Fraldas</span><b>${t.diapers} <small>· ${t.poo} cocô</small></b></div>
      </div>
      <div class="quick">
        <button class="${T.feed?.side === 'l' ? 'on' : ''}" onclick="${T.feed ? 1 : 0} ? feedTap('l') : breastManual('l')">${tile('heart', 'pink')}Peito E</button>
        <button class="${T.feed?.side === 'r' ? 'on' : ''}" onclick="${T.feed ? 1 : 0} ? feedTap('r') : breastManual('r')">${tile('heart', 'pink')}Peito D</button>
        <button onclick="bottleSheet()">${tile('bottle', 'amber')}Mamadeira</button>
        <button class="${T.sleep ? 'on' : ''}" onclick="${T.sleep ? 'sleepStop()' : 'sleepManual()'}">${tile('moon', 'purple')}${T.sleep ? 'Acordou' : 'Sono'}</button>
        <button onclick="diaperSheet()">${tile('drop', 'blue')}Fralda</button>
      </div>
    </div>
    ${nextCard(list, T, b)}
    <h2>Linha do dia <span class="badge">${todayList.length}</span></h2>
    <div class="card line">${todayList.map(evRow).join('') || '<p class="muted">Nada registrado hoje. Use os botões acima.</p>'}</div>`;
}
const cell = (i, c, k, v, sub) => `<div class="card">${tile(i, c, 1)}<div class="muted" style="margin-top:10px">${k}</div><div class="mid">${v}</div><div class="muted">${sub}</div></div>`;
function nextCard(list, T, b) {
  const now = Date.now(), cells = [];
  const sl = list.find((e) => e.type === 'sleep');
  if (!T.sleep && sl) {
    const at = sl.end + wakeWindow(ageMonths(b.birth));
    cells.push(cell('moon', 'purple', 'Próxima soneca', hhmm(at), at > now ? 'em ' + fmtShort(at - now) : 'já está na hora'));
  }
  const nf = nextFeed(list, now), side = list.find((e) => e.type === 'feed' && e.data.side)?.data.side;
  if (nf && !T.feed) cells.push(cell('heart', 'pink', 'Próxima mamada', '~' + hhmm(nf), (nf > now ? 'em ' + fmtShort(nf - now) : 'já pode ser') + (side ? ` · peito ${side === 'l' ? 'direito' : 'esquerdo'}` : '')));
  return cells.length ? `<div class="duo">${cells.join('')}</div>` : '';
}
function evRow(e) {
  const m = meta(e);
  return `<button class="ev" onclick="evSheet('${e.id}')"><time>${hhmm(e.start)}${e.end ? `<small>até ${hhmm(e.end)}</small>` : ''}</time>${m.t}<span class="lb">${m.lb}</span><span class="val">${m.val}</span></button>`;
}

// ---------- ações rápidas ----------
function feedTap(side) {
  const T = timers();
  if (T.feed?.side === side) return feedStop();
  if (T.feed) feedStop(true);
  T.feed = { side, start: Date.now() };
  sfx('start'); save(); render();
}
function feedStop(silent) {
  const T = timers(), f = T.feed, now = Date.now();
  delete T.feed;
  S.events.push({ id: uid(), babyId: S.cur, type: 'feed', start: f.start, end: now, data: { kind: 'peito', side: f.side, dur: now - f.start } });
  save();
  if (!silent) { sfx('stop'); render(); toast(`Mamada de ${fmtShort(now - f.start)} registrada`); }
}
function sleepStart() { sfx('start'); timers().sleep = { start: Date.now() }; save(); render(); }
function sleepStop() {
  const s = timers().sleep; delete timers().sleep;
  addEvent('sleep', s.start, {}, Date.now(), `Sono de ${fmtShort(Date.now() - s.start)} registrado`, 'stop');
}

// ---------- folhas (bottom sheets) ----------
function sheet(html, onSubmit) {
  const f = $('#sheetForm');
  const d = $('#sheet'), u = $('#under');
  d.style.transform = ''; // caso o evento close não tenha limpado depois de arrastar
  let top = 0;
  if (d.open && f.dataset.day) { // abrindo algo a partir da lista do dia: uma cópia da lista fica parada atrás
    u.innerHTML = `<div inert>${f.innerHTML}</div>`; u.showModal(); u.scrollTop = d.scrollTop;
    d.close(); // reabre logo abaixo, por cima da cópia
  } else if (u.open) { top = u.scrollTop; u.close(); } // voltando para a lista: mesma rolagem
  if (!d.open && !u.open) dayBack = null; // aberta do zero, não a partir da lista do dia
  f.innerHTML = html; f.dataset.day = '';
  f.onsubmit = (ev) => {
    if (onSubmit && ev.submitter?.value === 'ok' && onSubmit(Object.fromEntries(new FormData(f))) === false) return ev.preventDefault();
    sheetClosed();
  };
  if (!d.open) d.showModal();
  d.scrollTop = top;
  d.focus(); // não destaca o primeiro botão ao abrir
}
const closeSheet = () => { $('#sheet').close(); sheetClosed(); };
$('#sheet').addEventListener('cancel', (e) => { e.preventDefault(); closeSheet(); }); // tecla Esc passa pelo mesmo caminho
// fechou (salvar, cancelar, arrastar ou tocar fora) uma tela aberta a partir da lista do dia: a lista volta
let dayBack = null;
const sheetClosed = () => dayBack && !$('#sheetForm').dataset.day ? setTimeout(dayBack) : ((dayBack = null), $('#under').close());
const okCancel = `<div class="actions"><button class="pill" value="cancel" formnovalidate>Cancelar</button><button class="pill grad" value="ok">Salvar</button></div>`;
const whenField = (t = Date.now()) => `<label>Quando</label><input type="datetime-local" name="when" value="${toLocalInput(t)}" required>`;
const when = (fd) => +new Date(fd.when);
const opt = (onclick, t, lb, sub) => `<button type="button" class="opt" onclick="${onclick}">${t}<span class="lb">${lb}${sub ? `<small>${sub}</small>` : ''}</span><span class="chev">›</span></button>`;

function diaperSheet(at = Date.now()) {
  sheet(`<h3>Fralda</h3>
    <label>Horário <small class="muted">(mude se foi antes)</small></label><input type="datetime-local" id="dwhen" value="${toLocalInput(at)}">
    ${opt("diaper(1,0)", tile('drop', 'blue', 1), 'Xixi')}
    ${opt("diaper(0,1)", tile('drop', 'blue', 1), 'Cocô')}
    ${opt("diaper(1,1)", tile('drop', 'blue', 1), 'Xixi e cocô')}`);
}
function diaper(pee, poo) {
  const v = $('#dwhen')?.value, t = v ? +new Date(v) : Date.now();
  if (t > Date.now() + MIN) return alert('O horário não pode ser no futuro.');
  // se o horário ficou no minuto atual, usa o segundo exato de agora
  closeSheet(); addEvent('diaper', Date.now() - t < MIN ? Date.now() : t, { pee: !!pee, poo: !!poo }, undefined, `Fralda às ${hhmm(t)} registrada`);
}

function bottleSheet(at) {
  const last = evs().find((e) => e.type === 'feed' && e.data.kind === 'mamadeira')?.data.ml || 120;
  sheet(`<h3>Mamadeira</h3>
    <div class="chips">${[60, 90, 120, 150, 180].map((v) => `<button type="button" onclick="this.form.ml.value=${v}">${v} ml</button>`).join('')}</div>
    <label>Quantidade (ml)</label><input type="number" name="ml" min="1" inputmode="numeric" value="${last}" required>
    ${whenField(at)}${okCancel}`, (fd) => { addEvent('feed', when(fd), { kind: 'mamadeira', ml: +fd.ml }); });
}

function addSheet() {
  sheet(`<h3>Registrar</h3>
    ${opt('bottleSheet()', tile('bottle', 'amber', 1), 'Mamadeira')}
    ${opt('breastManual()', tile('heart', 'pink', 1), 'Mamada no peito', 'esqueceu o cronômetro? anote aqui')}
    ${opt('sleepManual()', tile('moon', 'purple', 1), 'Sono', 'horário de dormir e acordar')}
    ${opt('growthSheet()', tile('scale', 'green', 1), 'Peso e altura')}
    ${opt('solidSheet()', tile('spoon', 'green', 1), 'Sólidos', 'alimento e reação')}
    ${opt('pumpSheet()', tile('pump', 'pink', 1), 'Extração de leite')}
    ${opt('healthSheet()', tile('thermo', 'red', 1), 'Temperatura ou remédio')}
    ${opt('listen()', tile('mic', 'purple', 1), 'Falar um registro', '"fralda com cocô agora"')}
    ${opt('momSheet()', tile('heart', 'pink', 1), 'Como a mamãe está', 'humor, sono e água')}
    ${opt("closeSheet();go('claude');setTimeout(()=>$('#msg')?.focus(),50)", tile('spark', 'purple', 1), 'Escrever uma mensagem', '"mamou 120 ml às 15h"')}`);
}
// Peito e Sono: começar o cronômetro agora ou anotar o que já passou
const startNow = (onclick, lb) => `<button type="button" class="pill grad" style="width:100%" onclick="closeSheet();${onclick}">${lb}</button><p class="muted center">ou anote o que já passou</p>`;
function breastManual(side, at = Date.now()) {
  const sel = (v) => (side === v ? ' selected' : '');
  sheet(`<h3>Mamada no peito</h3>
    ${side ? startNow(`feedTap('${side}')`, `Começar a cronometrar o peito ${side === 'l' ? 'esquerdo' : 'direito'}`) : ''}
    <label>Lado</label><select name="side"><option value="l"${sel('l')}>Esquerdo</option><option value="r"${sel('r')}>Direito</option></select>
    <label>Duração (min)</label>
    <div class="chips">${[5, 10, 15, 20, 30].map((v) => `<button type="button" onclick="this.form.min.value=${v}">${v} min</button>`).join('')}</div>
    <input type="number" name="min" min="1" max="180" inputmode="numeric" required>
    <label>Terminou às</label><input type="datetime-local" name="when" value="${toLocalInput(at)}" required>${okCancel}`,
  (fd) => { addEvent('feed', when(fd) - fd.min * MIN, { kind: 'peito', side: fd.side, dur: fd.min * MIN }, when(fd)); });
}
function sleepManual(at) {
  sheet(`<h3>Sono</h3>
    ${at ? '' : startNow('sleepStart()', 'Começar a cronometrar agora')}
    <label>Dormiu às</label><input type="datetime-local" name="when" value="${toLocalInput((at || Date.now()) - HOUR)}" required>
    <label>Acordou às</label><input type="datetime-local" name="end" value="${toLocalInput(at || Date.now())}">
    <div class="actions"><button class="pill" value="still" formnovalidate onclick="sleepStill(this.form)">Ainda dormindo</button><button class="pill grad" value="ok">Salvar</button></div>`, (fd) => {
    const s = when(fd), e = +new Date(fd.end);
    if (!fd.end || e <= s) { alert('O horário de acordar precisa ser depois de dormir.'); return false; }
    addEvent('sleep', s, {}, e);
  });
}
// esqueceu de apertar quando dormiu: o cronômetro começa no horário informado
function sleepStill(f) {
  const s = +new Date(f.when.value);
  if (!s || s > Date.now()) return alert('Informe quando ele dormiu.');
  sfx('start'); timers().sleep = { start: s }; save(); render(); toast(`Cronometrando desde ${hhmm(s)}`);
}
function growthSheet() {
  sheet(`<h3>Peso e altura</h3><label>Peso (kg)</label><input type="number" name="kg" step="0.01" min="0" inputmode="decimal">
    <label>Altura (cm)</label><input type="number" name="cm" step="0.1" min="0" inputmode="decimal">${whenField()}${okCancel}`, (fd) => {
    if (!fd.kg && !fd.cm) { alert('Preencha o peso ou a altura.'); return false; }
    addEvent('growth', when(fd), { kg: fd.kg ? +fd.kg : undefined, cm: fd.cm ? +fd.cm : undefined });
  });
}
function solidSheet() {
  sheet(`<h3>Sólidos</h3><label>Alimento</label><input name="food" required placeholder="ex.: banana">
    <label>Reação ou alergia</label><input name="reaction" placeholder="deixe vazio se nenhuma">${whenField()}${okCancel}`,
  (fd) => addEvent('feed', when(fd), { kind: 'solido', food: fd.food, reaction: fd.reaction }));
}
function pumpSheet() {
  sheet(`<h3>Extração de leite</h3><label>Quantidade (ml)</label><input type="number" name="ml" min="1" inputmode="numeric" required>${whenField()}${okCancel}`,
    (fd) => addEvent('pump', when(fd), { ml: +fd.ml }));
}
function healthSheet() {
  sheet(`<h3>Saúde</h3><label>Temperatura (°C)</label><input type="number" name="temp" step="0.1" min="30" max="45" inputmode="decimal">
    <label>ou remédio e dose</label><div class="duo"><input name="med" placeholder="nome"><input name="dose" placeholder="ex.: 5 gotas"></div>${whenField()}${okCancel}`, (fd) => {
    if (!fd.temp && !fd.med) { alert('Informe a temperatura ou o remédio.'); return false; }
    addEvent('health', when(fd), fd.temp ? { temp: +fd.temp } : { med: fd.med, dose: fd.dose });
  });
}
function evSheet(id) {
  const e = S.events.find((x) => x.id === id), m = meta(e), d = e.data || {};
  const peito = e.type === 'feed' && d.side, sel = (a, b) => (a === b ? ' selected' : '');
  let f = '';
  if (e.type === 'sleep') f = `<label>Dormiu às</label><input type="datetime-local" name="when" value="${toLocalInput(e.start)}" required>
    <label>Acordou às</label><input type="datetime-local" name="end" value="${toLocalInput(e.end)}" required>`;
  else {
    f = `<label>${peito ? 'Começou às' : 'Quando'}</label><input type="datetime-local" name="when" value="${toLocalInput(e.start)}" required>`;
    if (peito) f += `<label>Lado</label><select name="side"><option value="l"${sel(d.side, 'l')}>Esquerdo</option><option value="r"${sel(d.side, 'r')}>Direito</option></select>
      <label>Duração (min)</label><input type="number" name="min" min="1" max="180" inputmode="numeric" value="${Math.max(1, Math.round(d.dur / MIN))}" required>`;
    if ((e.type === 'feed' && d.kind === 'mamadeira') || e.type === 'pump') f += `<label>Quantidade (ml)</label><input type="number" name="ml" min="1" inputmode="numeric" value="${d.ml}" required>`;
    if (e.type === 'diaper') f += `<label>Tipo</label><select name="dt"><option value="p"${sel(!d.poo, true)}>Xixi</option><option value="c"${sel(d.poo && !d.pee, true)}>Cocô</option><option value="pc"${sel(d.pee && d.poo, true)}>Xixi e cocô</option></select>`;
  }
  sheet(`<h3>${m.lb}</h3>${f}
    <div class="actions"><button type="button" class="pill" style="color:#ff8a80" onclick="delEvent('${id}')">Apagar</button><button class="pill grad" value="ok">Salvar</button></div>`, (fd) => {
    const s = when(fd), end = e.type === 'sleep' ? +new Date(fd.end) : peito ? s + fd.min * MIN : e.end;
    if (!s || s > Date.now() + MIN) { alert('O horário não pode ser no futuro.'); return false; }
    if (e.type === 'sleep' && !(end > s)) { alert('O horário de acordar precisa ser depois de dormir.'); return false; }
    e.start = s; e.end = end;
    if (peito) Object.assign(d, { side: fd.side, dur: end - s });
    if (fd.ml) d.ml = +fd.ml;
    if (fd.dt) Object.assign(d, { pee: fd.dt !== 'c', poo: fd.dt !== 'p' });
    save(); render(); toast('Registro atualizado');
  });
}
// volta para a lista do dia quando a edição veio de lá
function dayList(d, type) {
  const end = d + DAY, list = evs().filter((e) => e.type === type && (type === 'sleep' ? e.end > d && e.start < end : e.start >= d && e.start < end)).sort((a, b) => a.start - b.start);
  const at = Math.min(Date.now(), d + 12 * HOUR), name = { feed: 'Mamadas', sleep: 'Sonecas', diaper: 'Fraldas' }[type];
  const add = { feed: `${opt(`breastManual(undefined,${at})`, tile('heart', 'pink', 1), 'Acrescentar mamada no peito')}${opt(`bottleSheet(${at})`, tile('bottle', 'amber', 1), 'Acrescentar mamadeira')}`,
    sleep: opt(`sleepManual(${at})`, tile('moon', 'purple', 1), 'Acrescentar soneca'), diaper: opt(`diaperSheet(${at})`, tile('drop', 'blue', 1), 'Acrescentar fralda') }[type];
  sheet(`<h3>${name} · ${new Date(d).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'short' }).replace('.', '')}</h3>
    <p class="muted">Toque em um registro para mudar o horário ou apagar.</p>
    ${list.map(evRow).join('') || '<p class="muted center">Nada registrado neste dia.</p>'}${add}`);
  $('#sheetForm').dataset.day = '1'; dayBack = () => dayList(d, type);
}
function delEvent(id) { if (!confirm('Apagar este registro?')) return; S.events = S.events.filter((e) => e.id !== id); save(); closeSheet(); render(); toast('Registro apagado'); }

// ---------- semana ----------
function weekData(list, now = Date.now()) {
  const today = startOfDay(now), first = list.length ? startOfDay(Math.min(...list.map((e) => e.start))) : today;
  const days = [...Array(7)].map((_, i) => today - (6 - i) * DAY);
  const tot = days.map((d) => ({ d, ...dayTotals(list, d, Math.min(d + DAY, now + 1)) }));
  const n = Math.max(1, days.filter((d) => d >= first).length); // só conta dias desde o primeiro registro
  const avg = (k) => tot.reduce((s, t) => s + t[k], 0) / n;
  const weights = list.filter((e) => e.type === 'growth' && e.data.kg);
  return { tot, n, feeds: avg('feeds'), sleep: avg('sleep'), diapers: avg('diapers'), w: weights[0], wPrev: weights[1] };
}

// Padrões calculados no aparelho a partir dos registros.
function insights(list, now = Date.now()) {
  const W = weekData(list, now), from = startOfDay(now) - 6 * DAY;
  const out = [];
  const week = list.filter((e) => e.start >= from);
  const feeds = week.filter((e) => e.type === 'feed').sort((a, b) => a.start - b.start);

  // maior sono de cada dia e a mamada que veio antes dele
  const byDay = {};
  for (const s of week.filter((e) => e.type === 'sleep')) {
    const k = startOfDay(s.start);
    if (!byDay[k] || s.end - s.start > byDay[k].end - byDay[k].start) byDay[k] = s;
  }
  const longs = Object.values(byDay);
  if (longs.length >= 3) {
    const hours = longs.map((s) => feeds.filter((f) => f.start < s.start && s.start - f.start < 3 * HOUR).at(-1)).filter(Boolean).map((f) => new Date(f.start).getHours());
    const avgLong = longs.reduce((a, s) => a + s.end - s.start, 0) / longs.length;
    const mode = hours.length ? +Object.entries(hours.reduce((m, h) => ((m[h] = (m[h] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1])[0][0] : null;
    out.push({ t: mode !== null ? `Dorme mais depois da mamada das ${mode}h` : 'Maior sono do dia', d: `Em média ${fmtShort(avgLong)} seguidas, o maior sono do dia.` });
  }

  // janela de 4h com mais mamadas
  if (feeds.length >= 10) {
    const h = Array(24).fill(0); feeds.forEach((f) => h[new Date(f.start).getHours()]++);
    let best = 0, bestN = -1;
    for (let a = 0; a < 24; a++) { const c = h[a] + h[(a + 1) % 24] + h[(a + 2) % 24] + h[(a + 3) % 24]; if (c > bestN) { bestN = c; best = a; } }
    const per = best < 6 ? 'de madrugada' : best < 12 ? 'de manhã' : best < 15 ? 'no começo da tarde' : best < 19 ? 'no fim da tarde' : 'à noite';
    out.push({ t: `Mama mais ${per}`, d: `Entre ${best}h e ${(best + 4) % 24}h as mamadas ficam mais perto uma da outra.` });
  }

  // fraldas: compara com a semana anterior
  if (W.diapers) {
    const prev = list.filter((e) => e.type === 'diaper' && e.start >= from - 7 * DAY && e.start < from).length / 7;
    const r = prev ? W.diapers / prev : 1;
    const cmp = !prev ? '' : r > 1.15 ? ', mais que na semana passada' : r < 0.85 ? ', menos que na semana passada' : ', parecida com a semana passada';
    out.push({ t: r < 0.85 ? 'Menos fraldas que na semana passada' : 'Fraldas em dia', d: `Uma média de ${num(W.diapers)} por dia${cmp}.` });
  }

  const g = W.w && W.wPrev ? Math.round((W.w.data.kg - W.wPrev.data.kg) * 1000) : 0;
  const summary = `${W.n >= 7 ? 'Semana' : `Últimos ${W.n} dias`}: ${num(W.feeds)} mamadas e ${num(W.diapers)} fraldas por dia, ${num(W.sleep / HOUR)} h de sono em média${g ? ` e ${Math.abs(g)} g ${g > 0 ? 'a mais' : 'a menos'} na balança` : ''}.`;
  return { summary, items: out };
}

function renderSemana() {
  const list = evs(), W = weekData(list);
  const bars = (key, fmt, type) => {
    const max = Math.max(1, ...W.tot.map((t) => t[key]));
    return `<div class="bars">${W.tot.map((t) => `<button type="button" onclick="dayList(${t.d},'${type}')"><span>${fmt(t[key])}</span><i style="height:${(t[key] / max) * 78}%"></i><span class="d">${new Date(t.d).toLocaleDateString('pt-BR', { weekday: 'short' }).slice(0, 3).replace(/^./, (c) => c.toUpperCase())}</span></button>`).join('')}</div>`;
  };
  const wTxt = W.w ? `${num(W.w.data.kg, 2)} kg` : '—';
  const wSub = W.w && W.wPrev ? `${W.w.data.kg >= W.wPrev.data.kg ? '+' : '−'}${Math.abs(Math.round((W.w.data.kg - W.wPrev.data.kg) * 1000))} g desde ${new Date(W.wPrev.start).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '')}` : W.w ? 'último peso' : 'registre no +';
  const I = S.lastInsight?.[S.cur];
  $('#view').innerHTML = `
    <div class="kicker">Últimos 7 dias</div><h1>Semana</h1>
    <div class="card"><div class="muted">Mamadas por dia</div><div class="mid">${num(W.feeds)} <small class="muted">por dia</small></div>${bars('feeds', (v) => v, 'feed')}</div>
    <div class="card"><div class="muted">Sono por dia</div><div class="mid">${num(W.sleep / HOUR)} <small class="muted">horas</small></div>${bars('sleep', (v) => num(v / HOUR), 'sleep')}</div>
    <div class="card"><div class="muted">Fraldas por dia</div><div class="mid">${num(W.diapers)} <small class="muted">por dia</small></div>${bars('diapers', (v) => v, 'diaper')}</div>
    <div class="card">${tile('scale', 'green', 1)}<div class="mid" style="margin-top:10px">${wTxt}</div><div class="muted">${wSub}</div></div>
    ${I ? `<h2>O que o Claude viu</h2><div class="card"><p style="margin:0 0 4px">${esc(I.summary)}</p>
      ${I.items.map((x) => `<div class="insight"><i class="chk"></i><div><b>${esc(x.t)}</b><span class="muted">${esc(x.d)}</span></div></div>`).join('') || '<p class="muted">Registre mais alguns dias para aparecerem padrões.</p>'}</div>` : ''}
    <button class="pill" style="margin-top:12px" onclick="askSummary()">${ic('spark').replace('<svg', '<svg width="16" height="16"')} Pedir o resumo da semana</button>`;
}
function askSummary() {
  sheet(`<div class="center" style="padding:20px 0 30px"><h3>Claude lendo a semana ${esc(baby().name.match(/^[aeiou]/i) ? 'da ' : 'do ')}${esc(baby().name)}</h3><div class="orb"></div><p class="muted" id="phase">Somando mamadas e fraldas</p></div>`);
  setTimeout(() => $('#phase') && ($('#phase').textContent = 'Procurando padrões no sono'), 900);
  setTimeout(() => {
    (S.lastInsight ||= {})[S.cur] = insights(evs());
    save(); closeSheet(); render();
    $('h2')?.scrollIntoView({ behavior: 'smooth' });
  }, 1900);
}

// ---------- Claude ----------
function renderClaude() {
  $('#view').innerHTML = `
    <div class="kicker">A inteligência do seu app</div><h1>Claude</h1>
    <div class="card center"><div class="orb"></div>
      <h2 style="justify-content:center;margin:0 0 6px">O Claude lê a semana do seu bebê</h2>
      <p class="muted">Ele junta mamadas, sono e fraldas, escreve o resumo e mostra os padrões. Não é médico: dúvida de saúde é com o GP.</p>
      <button class="pill grad" onclick="openClaude()">Abrir o Claude ↗</button></div>
    <h2>Registrar por mensagem</h2>
    <form class="card" onsubmit="event.preventDefault(); logMsg(this.msg)">
      <div class="row" style="gap:8px"><input id="msg" name="msg" placeholder="Ex.: mamou 120 ml às 15h" autocomplete="off"><button type="button" class="circle mic" aria-label="Falar" onclick="listen()">${ic('mic')}</button></div>
      <p class="muted" style="margin:8px 0 0">Também entende "fralda com cocô", "peito direito 15 min", "dormiu 1h20", "peso 6,2 kg", "febre 38,2".</p></form>
    <h2>O que ele faz aqui</h2>
    <div class="card line">
      ${opt("go('semana');askSummary()", tile('doc', 'pink', 1), 'Resumo da semana', 'Em poucas linhas, pra mostrar na consulta.')}
      ${opt("go('semana');askSummary()", tile('moon', 'purple', 1), 'Padrões', '"Dorme mais depois da mamada das 22h"')}
      ${opt("$('#msg').focus()", tile('edit', 'amber', 1), 'Registra por mensagem', '"Mamou 120 ml às 15h" e ele anota.')}
      ${opt('shareReport()', tile('heart', 'red', 1), 'Leve pro GP', 'Os números certinhos pra consulta.')}
    </div>
    <h2>Como funciona</h2>
    <div class="card">
      <div class="step"><span>1</span>Registre com um toque na aba Hoje.</div>
      <div class="step"><span>2</span>Uma vez por semana, peça o resumo ao Claude.</div>
      <div class="step"><span>3</span>Leve os números pra consulta com o GP ou a enfermeira (PHN).</div>
    </div>`;
}

// Entende frases curtas em português. Devolve {type, start, data, end} ou null.
function parseMsg(text, now = Date.now()) {
  const W = { uma: 1, um: 1, duas: 2, dois: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, quinze: 15, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50 };
  const s = ' ' + text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/(\d),(\d)/g, '$1.$2')
    .replace(/meio[\s-]dia/g, '12h').replace(/meia[\s-]noite/g, '0h').replace(/meia hora/g, '30 min')
    .replace(/\b(uma|um|duas|dois|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|quinze|vinte|trinta|quarenta|cinquenta)\b/g, (w) => W[w])
    .replace(/mililitros?/g, 'ml').replace(/quilos?|kilos?/g, 'kg').replace(/minutos?/g, 'min').replace(/(\d)\s*horas?\b/g, '$1h') + ' ';
  const ontem = /\bontem\b/.test(s), periods = s.match(/\b(manha|tarde|noite|madrugada)\b/g) || [];
  // horário falado -> o mais recente que bate com ele, até `ref` (agora, ou o fim do intervalo)
  const clock = (h, mi, per, ref) => {
    per ||= periods.length === 1 ? periods[0] : '';
    const hs = per === 'tarde' || per === 'noite' ? [h < 12 ? h + 12 : h] : per ? [h % 12] : h && h < 12 ? [h, h + 12] : [h];
    const c = [];
    for (const back of ontem ? [1, 2] : [0, 1, 2]) for (const hh of hs) { const d = new Date(now); d.setDate(d.getDate() - back); d.setHours(hh, mi, 0, 0); c.push(+d); }
    const ok = c.filter((t) => t <= ref);
    return ok.length ? Math.max(...ok) : Math.min(...c);
  };
  // "às 10", "das 10h30", "até as 10 e meia", "de 9:15", "às 3 da tarde"; não pega "de 20 ml"
  const times = [], re = /\b(as|a|das|da|de|desde|entre|ate(?:\s+as?)?|e)\s+(\d{1,2})(?:\s*[h:]\s*(?:e\s+)?(\d{1,2}|meia)?|\s+e\s+(\d{1,2}|meia)\b)?(?![\d.]|\s*(?:ml|min|kg|graus|°))(?:\s+(?:da|de)\s+(manha|tarde|noite|madrugada))?|\b(\d{1,2}):(\d{2})\b/g;
  let rest = s;
  for (const m of s.matchAll(re)) {
    const h = +(m[2] ?? m[6]), mm = m[3] ?? m[4] ?? m[7], mi = mm === 'meia' ? 30 : +(mm || 0);
    if (h > 23 || mi > 59) continue;
    times.push({ h, mi, per: m[5], until: /^ate/.test(m[1] || '') });
    rest = rest.replace(m[0], ' ');
  }
  // duração no que sobrou: "20 min", "1h20", "1h e 20"
  const dm = rest.match(/(\d+)\s*h\s*(?:e\s*)?(\d+)?/), mn = rest.match(/(\d+)\s*min/);
  const dur = dm ? (+dm[1] * 60 + +(dm[2] || 0)) * MIN : mn ? +mn[1] * MIN : 0;
  const slack = now + 5 * MIN;
  const range = () => {
    if (times.length >= 2) { const end = clock(times[1].h, times[1].mi, times[1].per, slack); return [clock(times[0].h, times[0].mi, times[0].per, end), end]; }
    if (times.length === 1 && dur) {
      const t = clock(times[0].h, times[0].mi, times[0].per, slack);
      return times[0].until ? [t - dur, t] : [t, t + dur];
    }
    if (dur && !times.length) return [now - dur, now];
    return null;
  };
  const at = times.length ? clock(times[0].h, times[0].mi, times[0].per, slack) : now;
  const side = /direit/.test(s) ? 'r' : /esquerd/.test(s) ? 'l' : undefined;
  let m;
  if ((m = s.match(/(\d+)\s*ml/)) && /extra|bomba|tirei|ordenh/.test(s)) return { type: 'pump', start: at, data: { ml: +m[1] } };
  if ((m = s.match(/(\d+)\s*ml/) || s.match(/mamadeira\s+(?:de\s+)?(\d+)(?!\s*[h:])/))) return { type: 'feed', start: at, data: { kind: 'mamadeira', ml: +m[1] } };
  if (/peito|mamou|mamada|amamentei|mamar/.test(s)) {
    const r = range();
    return r && r[1] > r[0] ? { type: 'feed', start: r[0], end: r[1], data: { kind: 'peito', side: side || 'l', dur: r[1] - r[0] } } : null;
  }
  if (/coco|xixi|fralda|troquei/.test(s)) {
    const poo = /coco|suja/.test(s), pee = /xixi|molhad/.test(s) || !poo;
    return { type: 'diaper', start: at, data: { pee, poo } };
  }
  if (/dorm|soneca|sono|cochil|acordou/.test(s)) {
    const r = range();
    if (r && r[1] > r[0]) return { type: 'sleep', start: r[0], end: r[1], data: {} };
    if (times.length === 1 && !/acordou/.test(s)) return { type: 'sleep', start: at, timer: true, data: {} }; // "dormiu às 13h": ainda dormindo
    return null;
  }
  if ((m = s.match(/(\d+(?:\.\d+)?)\s*kg/))) return { type: 'growth', start: at, data: { kg: +m[1] } };
  if ((m = s.match(/(3\d|4[0-2])(?:\.(\d))?\s*(?:°|graus|c\b)?/)) && /febre|temp|graus|°/.test(s)) return { type: 'health', start: at, data: { temp: +(m[1] + '.' + (m[2] || 0)) } };
  return null;
}
function logMsg(input) { if (logText(input.value)) input.value = ''; }
function logText(text) {
  const e = parseMsg(text);
  if (!e) { toast(`Não entendi "${text}". Tente "mamou 120 ml às 15h".`); return false; }
  if (e.timer) { if (e.start > Date.now()) return false; sfx('start'); timers().sleep = { start: e.start }; save(); render(); toast(`Dormindo desde ${hhmm(e.start)}: cronômetro ligado`); return true; }
  addEvent(e.type, e.start, e.data, e.end, `${meta({ ...e }).lb} às ${hhmm(e.start)}${e.end ? ' até ' + hhmm(e.end) : ''} anotado`);
  return true;
}
// Voz pelo reconhecimento do próprio navegador (Chrome, Safari). Sem suporte, avisa e segue pelo texto.
function listen() {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition, r = R && new R();
  sheet(`<div class="center"><h3 id="lh">${r ? 'Ouvindo…' : 'Escreva o registro'}</h3>${r ? '<div class="orb" id="lorb"></div>' : ''}
    <p class="muted">Ex.: "peito esquerdo das 10 até as 10h30", "mamadeira de 120 ml às 13h", "fralda com cocô e xixi às 12h", "dormiu das 13h às 14h30"</p></div>
    <textarea name="txt" rows="2" placeholder="O que você falar aparece aqui; dá pra corrigir antes de salvar" oninput="this.dataset.typed=1"></textarea>${okCancel}`, (fd) => {
    if (!parseMsg(fd.txt)) { alert(fd.txt.trim() ? `Não entendi "${fd.txt}". Tente algo como "mamou 120 ml às 15h".` : 'Fale ou escreva o registro primeiro.'); return false; }
    r?.abort(); logText(fd.txt);
  });
  if (!r) return;
  const box = $('#sheetForm').txt, done = (msg) => { $('#lh') && ($('#lh').textContent = msg); $('#lorb')?.remove(); };
  r.lang = 'pt-BR'; r.continuous = true; r.interimResults = true;
  $('#sheet').onclose = () => { $('#sheet').onclose = null; r.abort(); };
  r.onresult = (ev) => { if (!box.dataset.typed) box.value = [...ev.results].map((x) => x[0].transcript).join(' ').trim(); };
  r.onerror = (ev) => done(ev.error === 'not-allowed' ? 'Microfone bloqueado: escreva abaixo' : 'Não ouvi bem: escreva ou corrija abaixo');
  r.onend = () => done(box.value ? 'Confira e toque em Salvar' : 'Escreva abaixo');
  box.addEventListener('input', () => r.stop(), { once: true });
  r.start();
}

function reportText() {
  const b = baby(), list = evs(), W = weekData(list), I = insights(list);
  const temps = list.filter((e) => e.type === 'health' && e.start > Date.now() - 7 * DAY).map((e) => `${new Date(e.start).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}: ${meta(e).lb} ${meta(e).val}`);
  return [`${b.name}, ${ageText(b.birth)} (nascimento ${new Date(b.birth + 'T00:00').toLocaleDateString('pt-BR')})`,
    I.summary, ...I.items.map((x) => `- ${x.t}. ${x.d}`),
    W.w ? `Último peso: ${num(W.w.data.kg, 2)} kg em ${new Date(W.w.start).toLocaleDateString('pt-BR')}` : '',
    temps.length ? 'Saúde na semana:\n' + temps.join('\n') : ''].filter(Boolean).join('\n');
}
async function openClaude() {
  const txt = `Estes são os registros da última semana do meu bebê. Faça um resumo curto, aponte padrões e o que vale perguntar ao médico (sem dar diagnóstico):\n\n${reportText()}`;
  try { await navigator.clipboard.writeText(txt); toast('Resumo copiado. Cole no Claude.'); } catch {}
  window.open('https://claude.ai/new', '_blank');
}
function shareReport() {
  const txt = reportText();
  if (navigator.share) return navigator.share({ title: 'Resumo para o médico', text: txt }).catch(() => {});
  navigator.clipboard.writeText(txt).then(() => toast('Resumo copiado'));
}

// ---------- Bebê ----------
const SIGNS = ['<b>Febre (38 °C ou mais).</b> Em bebê com menos de 3 meses, ligue para o GP na hora.', 'Bem menos fraldas molhadas do que o normal no dia.', 'Recusa mamar várias vezes seguidas.', 'Vômitos repetidos ou em jato.', 'Sonolência fora do comum ou difícil de acordar.', 'Respiração difícil, gemendo, ou lábios arroxeados.', 'Pele ou olhos amarelados.', 'Choro que não acalma e é diferente do de sempre.'];
function renderBebe() {
  const b = baby();
  $('#view').innerHTML = `
    <div class="kicker">Seu app, seus dados</div><h1>${esc(b.name)}</h1>
    <div class="card line">
      <label class="field">${tile('user', 'purple', 1)}<span>Nome</span><input value="${esc(b.name)}" onchange="if(this.value.trim()){baby().name=this.value.trim();save();render()}"></label>
      <label class="field">${tile('cal', 'purple', 1)}<span>Nascimento<br><small class="muted">${ageText(b.birth)}</small></span><input type="date" value="${b.birth}" onchange="if(this.value){baby().birth=this.value;save();render()}"></label>
    </div>
    ${momCard()}
    ${soundCard()}
    <h2>Família</h2>
    <div class="card line">
      ${opt('invite()', tile('user', 'pink', 1), SY.fam ? 'Enviar convite de novo' : 'Convidar outro cuidador', SY.fam ? syncStatus() : 'Quem abrir o link vê e registra no mesmo bebê')}
      ${SY.fam ? '' : opt('askJoin()', tile('user', 'blue', 1), 'Recebi um convite')}
    </div>
    <h2>Sinais pra falar com o médico</h2>
    <div class="card"><ul class="signs">${SIGNS.map((x) => `<li>${x}</li>`).join('')}</ul>
      <p class="muted">O app não dá diagnóstico. Na dúvida, ligue para o GP ou para a enfermeira de saúde pública (PHN); à noite e no fim de semana, para o GP de plantão (out-of-hours). Emergência: <b>112 ou 999</b>.</p></div>
    <h2>Seus dados</h2>
    <div class="card line">
      ${opt('exportData()', tile('doc', 'blue', 1), 'Exportar backup', 'Guarde o arquivo ou mande para outro cuidador')}
      ${opt("$('#imp').click()", tile('doc', 'green', 1), 'Importar backup')}
      ${opt('wipe()', tile('plus', 'red', 1), 'Apagar todos os dados')}
    </div>
    <input type="file" id="imp" accept=".json,application/json" hidden onchange="importData(this.files[0])">`;
}
function exportData() {
  const blob = new Blob([JSON.stringify(S)], { type: 'application/json' });
  const file = new File([blob], `bebe-backup-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
}
async function importData(file) {
  if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    if (!Array.isArray(d.babies) || !Array.isArray(d.events)) throw 0;
    if (!confirm('Juntar este backup com os dados atuais?')) return;
    const ids = new Set(S.events.map((e) => e.id));
    for (const b of d.babies) if (!S.babies.some((x) => x.id === b.id)) S.babies.push(b);
    for (const e of d.events) if (!ids.has(e.id)) S.events.push(e);
    S.cur ||= S.babies[0]?.id; save(); render(); toast('Backup importado');
  } catch { alert('Arquivo inválido.'); }
}
function wipe() {
  if (!confirm('Apagar todos os registros deste aparelho? Não dá para desfazer. (O outro celular da família continua com tudo.) Exporte um backup antes se quiser guardar.')) return;
  // sai da família antes, senão o apagar viraria "apagar" no celular do outro também
  localStorage.removeItem(SKEY); SY = freshSync(); localStorage.removeItem(KEY); S = load(); tab = 'hoje'; render();
}

// ---------- modo madrugada ----------
// Liga sozinho das 23h às 8h. Tocar na lua troca na hora e vale até a próxima virada (23h ou 8h).
const nightByClock = (d = new Date()) => d.getHours() >= 23 || d.getHours() < 8;
function nextFlip(now = new Date()) {
  const d = new Date(now), h = d.getHours();
  if (h >= 23) { d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0); } else if (h < 8) d.setHours(8, 0, 0, 0); else d.setHours(23, 0, 0, 0);
  return +d;
}
function isNight() { const o = S.nightOverride; return o && Date.now() < o.until ? o.on : nightByClock(); }
function toggleNight() {
  const on = !isNight(); S.nightOverride = { on, until: nextFlip() }; save(); render();
  toast(on ? 'Modo madrugada ligado' : 'Modo madrugada desligado');
}

// ---------- cuidados da mamãe ----------
const MOODS = [['😄', 'Bem'], ['🙂', 'Ok'], ['😐', 'Cansada'], ['😢', 'Triste'], ['😣', 'Ansiosa']];
function momCard() {
  const list = evs(), today = startOfDay(Date.now());
  const days = [...Array(7)].map((_, i) => today - (6 - i) * DAY);
  const moodOf = (d) => list.find((e) => e.type === 'mom' && e.start >= d && e.start < d + DAY);
  const t = moodOf(today), ep = list.find((e) => e.type === 'epds');
  return `<h2>Cuidados da mamãe</h2>
    <div class="card"><div class="muted">Seu humor nos últimos 7 dias</div>
      <div class="moods">${days.map((d) => `<div><span>${moodOf(d)?.data.mood || '·'}</span><small>${new Date(d).toLocaleDateString('pt-BR', { weekday: 'short' }).slice(0, 3)}</small></div>`).join('')}</div>
      <p class="muted">${t ? `Hoje: ${[t.data.sleep && num(t.data.sleep) + 'h de sono', t.data.water && t.data.water + ' copos de água'].filter(Boolean).join(' · ') || 'humor registrado'}` : 'Você também importa. Como está hoje?'}</p>
      <button type="button" class="pill grad" onclick="momSheet()">Como estou hoje</button></div>
    <div class="card line">${opt('epdsSheet()', tile('doc', 'pink', 1), 'Questionário pós-parto', ep ? `Último: ${ep.data.score} pontos em ${new Date(ep.start).toLocaleDateString('pt-BR')}` : 'Escala de Edimburgo · 10 perguntas, 2 min')}</div>`;
}
function momSheet() {
  sheet(`<h3>Como você está?</h3>
    <div class="seg">${MOODS.map(([e, l], i) => `<label><input type="radio" name="mood" value="${e}" ${i ? '' : 'checked'}><span>${e}<small>${l}</small></span></label>`).join('')}</div>
    <div class="duo"><div><label>Horas que dormiu</label><input type="number" name="sleep" step="0.5" min="0" max="24" inputmode="decimal"></div>
      <div><label>Copos de água</label><input type="number" name="water" min="0" max="30" inputmode="numeric"></div></div>
    <label>Anotação</label><input name="note" placeholder="opcional">${okCancel}`,
  (fd) => addEvent('mom', Date.now(), { mood: fd.mood, sleep: fd.sleep ? +fd.sleep : undefined, water: fd.water ? +fd.water : undefined, note: fd.note }, undefined, 'Anotado. Cuide-se também 💗'));
}
// Escala de Depressão Pós-Parto de Edimburgo (Cox, Holden e Sagovsky, 1987). Pontos de cada resposta na ordem mostrada.
const EPDS = [
  ['Tenho conseguido rir e ver o lado engraçado das coisas', ['Como sempre consegui', 'Não tanto quanto antes', 'Bem menos que antes', 'De jeito nenhum'], [0, 1, 2, 3]],
  ['Tenho pensado no futuro com alegria', ['Como sempre', 'Um pouco menos que antes', 'Bem menos que antes', 'Quase nunca'], [0, 1, 2, 3]],
  ['Tenho me culpado sem necessidade quando as coisas dão errado', ['Sim, na maioria das vezes', 'Sim, algumas vezes', 'Não muitas vezes', 'Não, nunca'], [3, 2, 1, 0]],
  ['Tenho ficado ansiosa ou preocupada sem motivo', ['Não, de jeito nenhum', 'Quase nunca', 'Sim, às vezes', 'Sim, muitas vezes'], [0, 1, 2, 3]],
  ['Tenho sentido medo ou pânico sem um bom motivo', ['Sim, bastante', 'Sim, às vezes', 'Não, pouco', 'Não, de jeito nenhum'], [3, 2, 1, 0]],
  ['As coisas têm sido demais para mim', ['Sim, na maior parte do tempo não consigo lidar', 'Sim, às vezes não consigo lidar como antes', 'Não, na maior parte do tempo lido bem', 'Não, lido tão bem quanto sempre'], [3, 2, 1, 0]],
  ['Tenho me sentido tão infeliz que tenho dificuldade para dormir', ['Sim, na maioria das vezes', 'Sim, algumas vezes', 'Não muitas vezes', 'Não, de jeito nenhum'], [3, 2, 1, 0]],
  ['Tenho me sentido triste ou arrasada', ['Sim, na maioria das vezes', 'Sim, muitas vezes', 'Não muitas vezes', 'Não, de jeito nenhum'], [3, 2, 1, 0]],
  ['Tenho me sentido tão infeliz que tenho chorado', ['Sim, na maior parte do tempo', 'Sim, muitas vezes', 'Só de vez em quando', 'Não, nunca'], [3, 2, 1, 0]],
  ['A ideia de fazer mal a mim mesma passou pela minha cabeça', ['Sim, muitas vezes', 'Às vezes', 'Quase nunca', 'Nunca'], [3, 2, 1, 0]],
];
function epdsScore(answers) { return answers.reduce((s, a, i) => s + EPDS[i][2][a], 0); }
function epdsSheet() {
  sheet(`<h3>Questionário pós-parto</h3><p class="muted">Pense em como você se sentiu nos <b>últimos 7 dias</b>, não só hoje.</p>
    ${EPDS.map(([q, opts], i) => `<label style="color:var(--ink);font-weight:700;margin-top:18px">${i + 1}. ${q}</label>
      <div class="seg col">${opts.map((o, j) => `<label><input type="radio" name="q${i}" value="${j}" required><span>${o}</span></label>`).join('')}</div>`).join('')}
    <p class="muted" style="margin-top:16px">Baseado na Escala de Depressão Pós-Parto de Edimburgo. Não é diagnóstico.</p>${okCancel.replace('Salvar', 'Ver resultado')}`, (fd) => {
    const ans = EPDS.map((_, i) => +fd['q' + i]), score = epdsScore(ans), q10 = EPDS[9][2][ans[9]];
    S.events.push({ id: uid(), babyId: S.cur, type: 'epds', start: Date.now(), data: { score, q10 } }); save();
    setTimeout(() => epdsResult(score, q10), 50);
  });
}
function epdsResult(score, q10) {
  const msg = q10 > 0 ? '<b>Você marcou pensamentos de se machucar.</b> Isso é sério e tem ajuda agora, de graça e 24h: <b>Samaritans 116 123</b>, <b>Pieta 1800 247 247</b> ou mande <b>HELLO por SMS para 50808</b>. Se estiver em perigo agora, ligue <b>112 ou 999</b>. Fale hoje com seu GP e conte para alguém de confiança. Se preferir em português, o CVV atende por chat em cvv.org.br.'
    : score >= 13 ? 'Sua pontuação mostra sinais importantes de depressão pós-parto. Procure seu GP ou a enfermeira de saúde pública (PHN) nos próximos dias. Não é diagnóstico, e tem tratamento.'
    : score >= 10 ? 'Há alguns sinais de alerta. Converse com seu GP ou com a PHN na próxima consulta e refaça o questionário em 2 semanas.'
    : 'Pontuação baixa. Cansaço é normal nessa fase; tristeza que não passa, não. Refaça quando quiser.';
  sheet(`<h3>Resultado: ${score} pontos</h3><div class="card" style="${q10 > 0 || score >= 13 ? 'border-color:#ff8a80' : ''}"><p style="margin:0">${msg}</p></div>
    ${q10 > 0 ? '<a class="pill grad" href="tel:116123" style="text-decoration:none;margin-top:10px">Ligar Samaritans (116 123)</a><a class="pill" href="tel:112" style="text-decoration:none;margin-top:10px">Ligar 112 (emergência)</a>' : ''}
    <div class="actions"><button class="pill" value="cancel">Fechar</button></div>`);
  render();
}

// Dados de exemplo para ver o app cheio.
function loadDemo() {
  const b = { id: uid(), name: 'Theo', birth: new Date(Date.now() - 95 * DAY).toISOString().slice(0, 10) };
  S.babies.push(b); S.cur = b.id;
  const now = Date.now(), t0 = startOfDay(now) - 13 * DAY;
  const push = (type, start, data, end) => start < now && S.events.push({ id: uid(), babyId: b.id, type, start, end, data });
  for (let d = 0; d < 14; d++) {
    const day = t0 + d * DAY, r = (n) => Math.round(Math.random() * n) * MIN;
    [1, 4, 7, 9.5, 12, 15, 16.5, 18, 22].forEach((h, i) => push('feed', day + h * HOUR + r(20), i % 3 === 2 ? { kind: 'mamadeira', ml: 120 } : { kind: 'peito', side: i % 2 ? 'r' : 'l', dur: (12 + Math.random() * 12) * MIN }));
    [[22.6, 4.2], [2, 1.5], [5, 1.7], [10, 1.3], [13.2, 1.5], [19.5, 1]].forEach(([h, len]) => { const s = day + h * HOUR + r(15); push('sleep', s, {}, s + len * HOUR + r(20)); });
    [0.5, 4.5, 8, 10.5, 13, 16, 19, 21.5].forEach((h, i) => push('diaper', day + h * HOUR + r(20), { pee: true, poo: i % 4 === 1 }));
  }
  ['😄', '🙂', '😐', '🙂', '😐', '🙂', '😄'].forEach((mood, i) => push('mom', startOfDay(now) - (6 - i) * DAY + 9 * HOUR, { mood, sleep: 4 + (i % 3), water: 5 + (i % 4) }));
  push('epds', now - 3 * DAY, { score: 6, q10: 0 });
  push('growth', now - 9 * DAY, { kg: 5.98 }); push('growth', now - 2 * HOUR, { kg: 6.14 });
  save(); render();
}

// ---------- sincronização (Supabase) ----------
// Cada celular guarda tudo localmente e troca as mudanças com a nuvem a cada poucos segundos (e ao salvar).
// A "família" é um código aleatório longo: quem tem o link de convite vê e edita o mesmo bebê.
const SB = 'https://xxkqmqrufdvlbaymvdfo.supabase.co/rest/v1/rpc/', SB_KEY = 'sb_publishable_6X6nU-3ieQz6mAfLTfdlHA_aHLuBoX5';
const SKEY = 'bebe-sync', EPOCH = '1970-01-01T00:00:00Z';
const freshSync = (fam = null) => ({ fam, snap: {}, since: EPOCH }); // snap: id -> JSON já enviado/recebido
let SY = (!DEMO && JSON.parse(localStorage.getItem(SKEY) || 'null')) || freshSync();
let syncing = false, syncAgain = false, lastOk = 0;
const saveSY = () => localStorage.setItem(SKEY, JSON.stringify(SY));

const shared = () => [
  ...S.babies.map((b) => ({ id: b.id, kind: 'baby', data: b })),
  ...S.events.map((e) => ({ id: e.id, kind: 'event', data: e })),
  ...Object.entries(S.timers).map(([b, t]) => ({ id: 't:' + b, kind: 'timer', data: t })),
];
function applyRow(r) {
  if (r.id.startsWith('t:')) { if (r.deleted) delete S.timers[r.id.slice(2)]; else S.timers[r.id.slice(2)] = r.data; return; }
  for (const k of ['babies', 'events']) S[k] = S[k].filter((x) => x.id !== r.id);
  if (!r.deleted) S[r.kind === 'baby' ? 'babies' : 'events'].push(r.data);
}
async function rpc(fn, body) {
  const r = await fetch(SB + fn, { method: 'POST', headers: { apikey: SB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`${fn} ${r.status} ${await r.text()}`);
  return r.status === 204 ? null : r.json();
}
async function sync() {
  if (DEMO || !SY.fam) return;
  if (syncing) return void (syncAgain = true);
  syncing = true;
  try {
    // 1) manda o que mudou aqui desde a última troca (inclusive o que foi apagado)
    const local = new Map(shared().map((it) => [it.id, { ...it, j: JSON.stringify(it.data) }])), rows = [];
    for (const it of local.values()) if (SY.snap[it.id] !== it.j) rows.push(it);
    for (const id in SY.snap) if (!local.has(id)) rows.push({ id, kind: 'gone', data: null, deleted: true });
    if (rows.length) {
      await rpc('bebe_push', { fam: SY.fam, rows: rows.map(({ id, kind, data, deleted }) => ({ id, kind, data, deleted: !!deleted })) });
      for (const r of rows) if (r.deleted) delete SY.snap[r.id]; else SY.snap[r.id] = r.j;
    }
    // 2) recebe o que mudou na nuvem (a última gravação vence)
    const got = await rpc('bebe_pull', { fam: SY.fam, since: SY.since });
    let changed = false;
    for (const r of got) {
      const j = r.deleted ? undefined : JSON.stringify(r.data);
      if (j === undefined) delete SY.snap[r.id]; else SY.snap[r.id] = j;
      if (j !== local.get(r.id)?.j) { applyRow(r); changed = true; }
    }
    if (got.length) SY.since = got.at(-1).updated_at;
    saveSY(); lastOk = Date.now();
    if (changed) {
      if (!baby()) S.cur = S.babies[0]?.id ?? null;
      localStorage.setItem(KEY, JSON.stringify(S)); render();
    }
  } catch (e) { console.warn('sync', e); } finally {
    syncing = false;
    if (syncAgain) { syncAgain = false; sync(); }
  }
}
const syncStatus = () => !navigator.onLine ? 'Sem internet: guarda aqui e envia depois' : lastOk ? 'Sincronizado com a família' : 'Conectando…';
function newCode() { return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18)))).replace(/\+/g, '-').replace(/\//g, '_'); }
async function invite() {
  if (!SY.fam) { SY = freshSync(newCode()); saveSY(); await sync(); render(); }
  const url = `${location.origin}${location.pathname}?f=${SY.fam}`;
  if (navigator.share) return navigator.share({ title: 'Diário do bebê', text: `Entre no diário de ${baby().name}:`, url }).catch(() => {});
  await navigator.clipboard?.writeText(url).catch(() => {}); prompt('Copie e mande este link:', url);
}
function join(input) {
  const code = String(input || '').match(/[?&]f=([\w-]+)/)?.[1] || String(input || '').trim();
  if (!/^[\w-]{20,}$/.test(code)) return alert('Esse link de convite não parece certo.');
  if (SY.fam === code) return;
  if (S.babies.length && !confirm('Juntar os registros deste celular com os da família?')) return;
  SY = freshSync(code); saveSY(); render(); sync().then(() => lastOk && toast('Você entrou na família'));
}
function askJoin() { const v = prompt('Cole aqui o link do convite'); if (v) join(v); }
setInterval(() => document.visibilityState === 'visible' && sync(), 5e3);
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && sync());
addEventListener('online', sync);

// ---------- sons ----------
// Tudo gerado no próprio app (sem arquivos). Toques bem baixinhos; de madrugada ficam mudos pra não acordar o bebê.
// O ruído de fundo é um "shhh" grave (ruído marrom), parecido com o som do útero; liga e desliga no ícone da onda.
const snd = () => (S.sound ||= { ui: true, noise: false, vol: 0.4 });
let AC, tapT, noiseEl;
function ac() {
  AC ||= new (window.AudioContext || window.webkitAudioContext)();
  if (AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(freq, at, dur, vol) {
  const a = ac(), o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at;
  o.type = 'sine'; o.frequency.value = freq;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.05);
}
const SFX = {
  tap: () => tone(1320, 0, 0.06, 0.02),
  tab: () => tone(880, 0, 0.1, 0.03),
  start: () => { tone(659, 0, 0.4, 0.045); tone(988, 0.1, 0.5, 0.035); }, // sobe: começou
  stop: () => { tone(988, 0, 0.35, 0.035); tone(659, 0.1, 0.5, 0.045); }, // desce: terminou
  save: () => { tone(784, 0, 0.6, 0.04); tone(1175, 0.07, 0.7, 0.02); }, // sininho
};
function sfx(name) {
  clearTimeout(tapT);
  if (DEMO || !snd().ui || isNight()) return;
  try { SFX[name](); } catch {}
}
// toque genérico em qualquer botão; se a ação tocar um som próprio, ele substitui este
document.addEventListener('click', (e) => {
  if (snd().noise && !noiseEl) noiseOn(true); // o navegador só deixa tocar depois de um toque
  if (e.target.closest('button, a, .opt')) { clearTimeout(tapT); tapT = setTimeout(() => sfx('tap'), 0); }
}, true);

// WAV gerado na hora, em <audio> (no iPhone continua tocando melhor que Web Audio). O volume vai gravado no arquivo,
// porque o iPhone ignora audio.volume.
function noiseWav(vol) {
  const rate = 22050, n = rate * 8, d = new Float32Array(n);
  let last = 0;
  for (let i = 0; i < n; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
  const drift = d[n - 1] - d[0]; // emenda o fim no começo pra não estalar a cada volta
  const buf = new DataView(new ArrayBuffer(44 + n * 2)), str = (o, s) => [...s].forEach((c, i) => buf.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); buf.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); buf.setUint32(16, 16, true); buf.setUint16(20, 1, true); buf.setUint16(22, 1, true);
  buf.setUint32(24, rate, true); buf.setUint32(28, rate * 2, true); buf.setUint16(32, 2, true); buf.setUint16(34, 16, true); str(36, 'data'); buf.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) buf.setInt16(44 + i * 2, Math.max(-1, Math.min(1, (d[i] - drift * i / n) * vol)) * 32767, true);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}
function noiseOn(on) {
  if (noiseEl) { noiseEl.pause(); URL.revokeObjectURL(noiseEl.src); noiseEl = null; }
  if (!on) return;
  noiseEl = new Audio(noiseWav(snd().vol)); noiseEl.loop = true;
  noiseEl.play().catch(() => { noiseEl = null; });
}
function toggleNoise() {
  snd().noise = !snd().noise; save(); noiseOn(snd().noise); render();
  toast(snd().noise ? 'Ruído suave ligado' : 'Ruído desligado');
}
function setNoiseVol(v) { snd().vol = +v; save(); if (noiseEl) noiseOn(true); }
function toggleUiSounds() { snd().ui = !snd().ui; save(); render(); if (snd().ui) sfx('save'); }
function soundCard() {
  const s = snd();
  return `<h2>Sons</h2>
    <div class="card line">
      ${opt('toggleUiSounds()', tile('spark', 'purple', 1), 'Sons dos toques', s.ui ? 'Ligados · ficam mudos das 23h às 8h' : 'Desligados')}
      ${opt('toggleNoise()', tile('wave', 'blue', 1), 'Ruído suave de fundo', s.noise ? 'Tocando · toque pra desligar' : 'Um "shhh" grave e contínuo')}
      <label class="field">${tile('wave', 'blue', 1)}<span>Volume do ruído</span><input type="range" min="0.05" max="1" step="0.05" value="${s.vol}" onchange="setNoiseVol(this.value)"></label>
    </div>`;
}

// ---------- fechar a folha arrastando pra baixo ou tocando fora ----------
{
  const d = $('#sheet'); let y0 = null, dy = 0;
  d.addEventListener('touchstart', (e) => { y0 = d.scrollTop <= 0 ? e.touches[0].clientY : null; dy = 0; d.style.transition = ''; }, { passive: true });
  d.addEventListener('touchmove', (e) => { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); d.style.transform = dy ? `translateY(${dy}px)` : ''; }, { passive: true });
  d.addEventListener('touchend', () => {
    if (y0 === null) return; y0 = null; d.style.transition = 'transform .2s ease-out';
    if (dy > 90) { d.style.transform = 'translateY(100%)'; setTimeout(closeSheet, 180); } else d.style.transform = '';
  });
  d.addEventListener('close', () => { d.style.transform = d.style.transition = ''; });
  d.addEventListener('click', (e) => { // toque no fundo escuro, fora da folha
    const r = d.getBoundingClientRect();
    if (e.target === d && (e.clientY < r.top || e.clientX < r.left || e.clientX > r.right)) closeSheet();
  });
}

// ---------- inicialização ----------
setInterval(() => document.documentElement.classList.toggle('night', isNight()), 30e3);
setInterval(() => document.querySelectorAll('[data-clock]').forEach((el) => (el.textContent = fmtClock(Date.now() - +el.dataset.clock))), 1000);
if (location.protocol.startsWith('http') && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

// autoteste rápido
{
  const n = new Date(2026, 11, 9, 16, 0).getTime(), h = (t) => new Date(t).getHours();
  const a = parseMsg('mamou 120 ml às 15h', n), b = parseMsg('fralda com cocô', n), c = parseMsg('dormiu 1h20', n), d = parseMsg('peso 6,2 kg', n), e = parseMsg('febre 38,2', n), f = parseMsg('peito direito 15 min', n);
  console.assert(a.type === 'feed' && a.data.ml === 120 && h(a.start) === 15, 'msg ml', a);
  console.assert(b.type === 'diaper' && b.data.poo && !b.data.pee, 'msg coco', b);
  console.assert(c.type === 'sleep' && c.end - c.start === 80 * MIN, 'msg sono', c);
  console.assert(d.type === 'growth' && d.data.kg === 6.2, 'msg kg', d);
  console.assert(e.type === 'health' && e.data.temp === 38.2, 'msg febre', e);
  console.assert(f.type === 'feed' && f.data.side === 'r' && f.data.dur === 15 * MIN, 'msg peito', f);
  console.assert(epdsScore(Array(10).fill(0)) === 21 && epdsScore([0, 0, 3, 0, 3, 3, 3, 3, 3, 3]) === 0, 'epds');
  const v = parseMsg('mamou 90 mililitros às 3 da tarde', n);
  console.assert(v.data.ml === 90 && h(v.start) === 15, 'msg voz', v);
  console.assert(wakeWindow(3) === 105 * MIN, 'wake');
  console.assert(nightByClock(new Date(2026, 0, 1, 23, 5)) && nightByClock(new Date(2026, 0, 1, 7, 59)) && !nightByClock(new Date(2026, 0, 1, 8, 0)) && new Date(nextFlip(new Date(2026, 0, 1, 23, 30))).getHours() === 8, 'night');
  console.assert(newCode().length === 24 && /^[\w-]+$/.test(newCode()), 'code');
  const g = parseMsg('dormiu das 13h às 14h30', n), k = parseMsg('dormiu 1 hora e 20 minutos', n);
  console.assert(g.type === 'sleep' && h(g.start) === 13 && g.end - g.start === 90 * MIN, 'msg intervalo', g);
  console.assert(k.type === 'sleep' && k.end - k.start === 80 * MIN && k.end === n, 'msg hora e', k);
  console.assert(c.end === n, 'msg sono termina agora', c);
  const p1 = parseMsg('Mamou no peito esquerdo das 10 até as 10h30 da manhã', n), p2 = parseMsg('troquei a fralda, cocô e xixi, hoje às 12h', n), p3 = parseMsg('tomou uma mamadeira às 13h de 120 ml', n), p4 = parseMsg('dormiu das 11 da noite até as 5 da manhã', n);
  console.assert(p1.data.side === 'l' && h(p1.start) === 10 && p1.end - p1.start === 30 * MIN, 'msg peito até as', p1);
  console.assert(p2.data.pee && p2.data.poo && h(p2.start) === 12, 'msg fralda', p2);
  console.assert(p3.data.ml === 120 && h(p3.start) === 13, 'msg mamadeira', p3);
  console.assert(h(p4.start) === 23 && p4.end - p4.start === 6 * HOUR, 'msg noite', p4);
  console.assert(parseMsg('oi', n) === null && fmtShort(64 * MIN) === '1h04' && fmtClock(3e3) === '0:03', 'fmt');
}

if (DEMO) {
  loadDemo();
  S.lastInsight = { [S.cur]: insights(evs()) };
  tab = location.hash.slice(1) || 'hoje';
  if (Q.has('night')) S.nightOverride = { on: true, until: Date.now() + DAY };
  if (Q.has('live')) { feedTap('l'); timers().feed.start -= 754e3; }
  render();
  if (Q.get('sheet') === 'add') addSheet();
  if (Q.get('sheet') === 'fralda') diaperSheet();
  if (Q.get('sheet') === 'mae') momSheet();
  if (Q.get('sheet') === 'epds') epdsSheet();
  if (Q.get('sheet') === 'resultado') epdsResult(14, 2);
} else {
  if (Q.get('f')) { history.replaceState(null, '', location.pathname); join(Q.get('f')); }
  render(); sync();
}
