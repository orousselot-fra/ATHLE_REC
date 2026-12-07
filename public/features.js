/* Piste & Podium – fonctions complémentaires (chargé avant le script principal ; tout est appelé à l'exécution) */
(window.PPV = window.PPV || {}).features = '2026-12-06.1';
let PFc = null, PFm = new Map(), SEAS = null, IMGC = null, IMGN = 'resultats', LASTB = [], LASTGS = [];
const dlgOpen = h => { dlg.innerHTML = h; dlg.showModal(); };
const seasonOf = d => { const y = +d.slice(0, 4), m = +d.slice(5, 7), s = m >= 9 ? y : y - 1; return s + '-' + (s + 1); };
const curSea = () => SEAS || seasonOf(today());
const seasonsList = () => [...new Set([...pf().map(p => seasonOf(p.d)), ...S.comps.map(c => seasonOf(c.date)), seasonOf(today())])].sort().reverse();
const seaSel = () => `<div class=card><label style="margin:0">Saison<select onchange="SEAS=this.value;render()"><option value=all ${curSea() == 'all' ? 'selected' : ''}>Toutes les saisons</option>${seasonsList().map(s => `<option ${s == curSea() ? 'selected' : ''}>${s}</option>`).join('')}</select></label></div>`;
const evIdx = id => { const i = Object.keys(EV).indexOf(id); return i < 0 ? 9999 : i; };
const gKey = a => CATS.indexOf(a.cat) * 2 + (a.sexe == 'F' ? 0 : 1);
const betterP = (e, x, y) => e.t == 't' ? x < y : x > y;
const podOf = rk => rk > 0 && rk < 4 ? rk - 1 : -1;

/* Toutes les performances, avec détection automatique des records (RP / RC) */
function pf() {
  if (PFc) return PFc;
  const L = [];
  S.comps.forEach(c => (c.en || []).forEach(en => { const a = A(en.a), e = ev(en.e), b = best(e, en); if (a && b != null) L.push({ c, a, e, en, b, d: c.date }); }));
  L.sort((x, y) => x.d.localeCompare(y.d));
  const ba = {}, bg = {}, tc = {}; PFm = new Map();
  // Référence : records du club chargés dans l'application (par catégorie, et « toutes catégories »)
  (S.rec || []).forEach(r => { if (!r.e || r.v == null || r.s == 'X' || !EV[r.e] || EV[r.e][1] == 'p') return; const e = ev(r.e); if (r.c == 'TC') { const k = r.s + '|' + r.e; if (!(k in tc) || betterP(e, r.v, tc[k])) tc[k] = r.v; } else { const k = (CATS.indexOf(r.c) * 2 + (r.s == 'F' ? 0 : 1)) + '|' + r.e; if (!(k in bg) || betterP(e, r.v, bg[k])) bg[k] = r.v; } });
  for (let i = 0; i < L.length;) {
    let j = i; while (j < L.length && L[j].d == L[i].d) j++;
    const B = L.slice(i, j);
    B.forEach(p => { const ka = p.a.id + '|' + p.e.id, kg = gKey(p.a) + '|' + p.e.id; p.apr = ka in ba && betterP(p.e, p.b, ba[ka]); const kt = p.a.sexe + '|' + p.e.id; p.acr = (kg in bg && betterP(p.e, p.b, bg[kg])) || (kt in tc && betterP(p.e, p.b, tc[kt])); p.pr = !!(p.en.pr || p.apr); p.cr = !!(p.en.cr || p.acr); PFm.set(p.en, p); });
    B.forEach(p => { const ka = p.a.id + '|' + p.e.id, kg = gKey(p.a) + '|' + p.e.id; if (!(ka in ba) || betterP(p.e, p.b, ba[ka])) ba[ka] = p.b; if (!(kg in bg) || betterP(p.e, p.b, bg[kg])) bg[kg] = p.b; const kt = p.a.sexe + '|' + p.e.id; if (kt in tc && betterP(p.e, p.b, tc[kt])) tc[kt] = p.b; });
    i = j;
  }
  return PFc = L;
}
const autoBadge = en => { pf(); const f = PFm.get(en) || {}; return (f.apr && !en.pr ? '<span class=auto>⭐ RP auto</span>' : '') + (f.acr && !en.cr ? '<span class=auto>🏆 RC auto</span>' : ''); };
const spark = (L, t) => {
  if (L.length < 2) return '';
  const v = L.map(p => p.b), mn = Math.min(...v), mx = Math.max(...v), r = mx - mn || 1;
  const pts = L.map((p, i) => (6 + i * (188 / (L.length - 1))).toFixed(1) + ',' + (t == 't' ? 6 + (v[i] - mn) / r * 28 : 34 - (v[i] - mn) / r * 28).toFixed(1));
  const last = pts[pts.length - 1].split(',');
  return `<svg viewBox="0 0 200 40" class=spark><polyline points="${pts.join(' ')}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/><circle cx="${last[0]}" cy="${last[1]}" r="4" fill="currentColor"/></svg>`;
};

/* ---------- Fiche athlète ---------- */
function vFiche(id) {
  const a = A(id); if (!a) return vAth();
  const sea = curSea(), P = pf().filter(p => p.a.id == id && (sea == 'all' || seasonOf(p.d) == sea)), pod = [0, 0, 0], by = {};
  P.forEach(p => { if (p.c.fmt == 'Individuel') { const i = podOf(p.en.rk); if (i >= 0) pod[i]++; } (by[p.e.id] ??= []).push(p); });
  [...new Set(P.filter(p => p.c.fmt != 'Individuel').map(p => p.c.id))].forEach(cid => { const cc = S.comps.find(x => x.id == cid), i = podOf(cc && cc.tr && cc.tr[id]); if (i >= 0) pod[i]++; });
  const ids = Object.keys(by).sort((x, y) => evIdx(x) - evIdx(y));
  const st = (n, l) => `<div><b>${n}</b><small>${l}</small></div>`;
  return head(esc(nm(a)), `<button onclick="athForm('${id}')">Modifier</button>`, '#/ath', `<small>${GL(a)}${a.club ? ' · ' + esc(a.club) : ''}</small>`) + seaSel() +
    `<div class="card stats">${st(new Set(P.map(p => p.c.id)).size, 'compét.')}${st('🥇 ' + pod[0], 'or')}${st('🥈 ' + pod[1], 'argent')}${st('🥉 ' + pod[2], 'bronze')}${st(P.filter(p => p.pr).length, '⭐ RP')}${st(P.filter(p => p.cr).length, '🏆 RC')}</div>` +
    (ids.length ? foldBar() + ids.map(eid => {
      const L = by[eid], e = L[0].e, bp = L.reduce((x, y) => betterP(e, y.b, x.b) ? y : x), tri = c => c.fmt != 'Individuel';
      return sec('fi|' + eid, e.n, L.length, `<div class=card><div class=eh><span>Meilleure perf.</span><b>${esc(fmt(e, bp.b))}</b></div><small>${dt(bp.d)} · ${esc(bp.c.lieu)}</small>${spark(L, e.t)}<table>${L.slice().sort((x, y) => y.d.localeCompare(x.d)).map(p => `<tr class="${podOf(p.en.rk) >= 0 ? 'm' + p.en.rk : ''}"><td>${dt(p.d)}<small>${esc(p.c.nom || p.c.lieu)}</small></td><td><b>${esc(fmt(e, p.b))}</b>${tri(p.c) ? `<small>${ptsC(p.c, a, e, p.b) ?? ''} pts</small>` : ''}</td><td>${medal(p.en.rk) || (p.en.rk ? p.en.rk + 'e' : '')}</td><td>${p.pr ? '⭐' : ''}${p.cr ? '🏆' : ''}</td></tr>`).join('')}</table></div>`);
    }).join('') : empty('Aucune performance enregistrée pour cette saison.'));
}

/* ---------- Records du club & bilan de saison ---------- */
function recData(sea) {
  const m = {};
  pf().forEach(p => { if (sea != 'all' && seasonOf(p.d) != sea) return; const k = gKey(p.a) + '|' + p.e.id, o = m[k]; if (!o || betterP(p.e, p.b, o.b)) m[k] = p; });
  const g = {}; Object.values(m).forEach(p => (g[gKey(p.a)] ??= []).push(p));
  return Object.keys(g).sort((x, y) => x - y).map(k => [GL(g[k][0].a), g[k].sort((x, y) => evIdx(x.e.id) - evIdx(y.e.id))]);
}
const seaLabel = s => s == 'all' ? 'toutes saisons' : 'saison ' + s;
function bilanData(sea) {
  const ok = d => sea == 'all' || seasonOf(d) == sea, Cs = S.comps.filter(c => ok(c.date)), ath = {};
  const get = a => ath[a.id] ??= { a, c: new Set(), perfs: 0, m: [0, 0, 0], rp: 0, rc: 0 };
  Cs.forEach(c => { const tri = c.fmt != 'Individuel'; c.en.forEach(en => { const a = A(en.a); if (!a) return; const o = get(a); o.c.add(c.id); if (!tri) { const i = podOf(en.rk); if (i >= 0) o.m[i]++; } }); if (tri) Object.entries(c.tr || {}).forEach(([aid, k]) => { const a = A(aid), i = podOf(k); if (a && i >= 0) get(a).m[i]++; }); });
  pf().forEach(p => { if (!ok(p.d)) return; const o = get(p.a); o.perfs++; if (p.pr) o.rp++; if (p.cr) o.rc++; });
  const rows = Object.values(ath).sort((x, y) => (y.m[0] * 9 + y.m[1] * 3 + y.m[2]) - (x.m[0] * 9 + x.m[1] * 3 + x.m[2]) || byName(x.a, y.a));
  const sum = f => rows.reduce((s, r) => s + f(r), 0);
  return { Cs, rows, tot: { c: Cs.length, a: rows.length, p: sum(r => r.perfs), m: [0, 1, 2].map(i => sum(r => r.m[i])), rp: sum(r => r.rp), rc: sum(r => r.rc) } };
}
function vRec(tab) {
  const sea = curSea(), T = [['club', '🏆 Club'], ['rec', '📅 Saison'], ['bilan', '📊 Bilan']];
  const sub = `<div class=tabs>${T.map(([k, t]) => `<a href="#/rec/${k}" class="${k == tab ? 'on' : ''}">${t}</a>`).join('')}</div>`;
  const hd = head('Records & bilan', '', null, sub) + (tab == 'club' ? '' : seaSel());
  if (tab == 'club') return hd + vRecClub();
  if (tab == 'bilan') {
    const D = bilanData(sea), t = D.tot, st = (n, l) => `<div><b>${n}</b><small>${l}</small></div>`;
    if (!D.rows.length) return hd + empty('Aucune donnée pour cette saison.');
    const g = {}; D.rows.forEach(r => (g[gKey(r.a)] ??= []).push(r));
    return hd + `<div class="card stats">${st(t.c, 'compét.')}${st(t.a, 'athlètes')}${st(t.p, 'perf.')}${st('🥇 ' + t.m[0], 'or')}${st('🥈 ' + t.m[1], 'argent')}${st('🥉 ' + t.m[2], 'bronze')}${st(t.rp, '⭐ RP')}${st(t.rc, '🏆 RC')}</div>` +
      `<div class=top><button class=pri onclick="bilanShare()">Partager</button><button onclick="bilanCsv()">CSV</button><button onclick="print()">PDF</button></div>` + foldBar() +
      Object.keys(g).sort((x, y) => x - y).map(k => sec('bil|' + k, GL(g[k][0].a), g[k].length, `<div class=card><table><tr><td></td><td>🥇🥈🥉</td><td>Compét.</td><td>⭐</td><td>🏆</td></tr>${g[k].map(r => `<tr><td><a href="#/fiche/${r.a.id}">${esc(nm(r.a))}</a></td><td>${r.m.join(' · ')}</td><td>${r.c.size}</td><td>${r.rp}</td><td>${r.rc}</td></tr>`).join('')}</table></div>`)).join('');
  }
  const D = recData(sea);
  if (!D.length) return hd + empty('Aucune performance saisie pour cette saison.');
  return hd + `<div class=top><button class=pri onclick="recShare()">Partager</button><button onclick="recCsv()">CSV</button><button onclick="print()">PDF</button></div>` + foldBar() +
    D.map(([g, L]) => sec('rec|' + g, g, L.length, `<div class=card><table>${L.map(p => `<tr><td>${esc(p.e.n)}</td><td><b>${esc(fmt(p.e, p.b))}</b></td><td><a href="#/fiche/${p.a.id}">${esc(nm(p.a))}</a><small>${dt(p.d)} · ${esc(p.c.lieu)}</small></td></tr>`).join('')}</table></div>`)).join('');
}
const shareTxt = text => navigator.share ? navigator.share({ title: 'Piste & Podium', text }).catch(() => { }) : navigator.clipboard.writeText(text).then(() => alert('Copié dans le presse-papiers'));
const recShare = () => shareTxt(`🏆 Records du club – ${seaLabel(curSea())}\n` + recData(curSea()).map(([g, L]) => '\n■ ' + g + '\n' + L.map(p => `▸ ${p.e.n} : ${fmt(p.e, p.b)} – ${nm(p.a)} (${dt(p.d)})`).join('\n')).join('\n'));
const recCsv = () => { const q = s => '"' + String(s).replace(/"/g, '""') + '"'; dl('records-club.csv', '\ufeff' + ['Groupe;Épreuve;Performance;Athlète;Date;Lieu', ...recData(curSea()).flatMap(([g, L]) => L.map(p => [g, p.e.n, fmt(p.e, p.b), nm(p.a), p.d, p.c.lieu].map(q).join(';')))].join('\n'), 'text/csv'); };
const bilanShare = () => { const D = bilanData(curSea()), t = D.tot; shareTxt(`📊 Bilan ${seaLabel(curSea())}\n${t.c} compétitions · ${t.a} athlètes · ${t.p} performances\n🥇 ${t.m[0]} · 🥈 ${t.m[1]} · 🥉 ${t.m[2]} · ⭐ ${t.rp} RP · 🏆 ${t.rc} RC\n\n` + D.rows.filter(r => r.m.some(x => x) || r.rp || r.rc).slice(0, 25).map(r => `${nm(r.a)} (${r.a.cat}) : ${r.m[0]}🥇 ${r.m[1]}🥈 ${r.m[2]}🥉 ${r.rp}⭐ ${r.rc}🏆`).join('\n')); };
const bilanCsv = () => { const q = s => '"' + String(s).replace(/"/g, '""') + '"'; dl('bilan-saison.csv', '\ufeff' + ['Groupe;Athlète;Compétitions;Performances;Or;Argent;Bronze;RP;RC', ...bilanData(curSea()).rows.map(r => [GL(r.a), nm(r.a), r.c.size, r.perfs, r.m[0], r.m[1], r.m[2], r.rp, r.rc].map(q).join(';'))].join('\n'), 'text/csv'); };

/* ---------- Équipes / clubs ---------- */
const teamSel = (c, a) => `<div class=tms><span>Équipe</span><select onchange="setTm('${a.id}',this.value)"><option value="">—</option>${['A', 'B', 'C', 'D', 'E'].map(t => `<option ${(c.tm && c.tm[a.id]) == 'Équipe ' + t ? 'selected' : ''}>Équipe ${t}</option>`).join('')}</select></div>`;
function setTm(a, v) { const c = C(); if (c.lock) return; c.tm = c.tm || {}; v ? c.tm[a] = v : delete c.tm[a]; save(); }
function teamBlock(c) {
  const T = {}; let any = false;
  c.en.forEach(en => {
    const a = A(en.a); if (!a) return; const t = (c.tm && c.tm[a.id]) || a.club; if (!t) return; any = true;
    const e = ev(en.e), p = c.fmt != 'Individuel' ? (ptsC(c, a, e, best(e, en)) || 0) : (en.rk > 0 ? Math.max(0, 11 - en.rk) : 0);
    T[t] = (T[t] || 0) + p;
  });
  if (!any) return null;
  return { g: 'Équipes & clubs', t: 'Classement par équipes / clubs' + (c.fmt == 'Individuel' ? ' (11 − place)' : ' (total des points)'), rows: Object.entries(T).sort((x, y) => y[1] - x[1]).map(([n, s], i) => ({ rk: i + 1, n, v: s + ' pts', d: '', p: null })) };
}

/* ---------- Chrono au doigt ---------- */
let CH = { eid: null, t0: 0, run: false, acc: 0, taps: {}, tgt: 0, iv: 0 };
const chMs = () => CH.acc + (CH.run ? performance.now() - CH.t0 : 0);
const chFmt = ms => fmt({ t: 't' }, Math.round(ms / 10));
function chBtn(c) { return !RO && !c.lock && c.en.some(x => ev(x.e).t == 't') ? `<button class=pri onclick="chOpen()">⏱ Chrono</button>` : ''; }
function chOpen() {
  const c = C(), E = [...new Set(c.en.filter(x => ev(x.e).t == 't').map(x => x.e))];
  if (!E.length) return alert('Aucune épreuve chronométrée dans cette compétition');
  if (!CH.eid || !E.includes(CH.eid)) CH = { eid: E[0], t0: 0, run: false, acc: 0, taps: {}, tgt: 0, iv: 0 };
  modal(`<h3>⏱ Chrono</h3><label>Épreuve<select id=chE onchange="chSet(this.value)">${E.map(i => `<option value="${i}" ${i == CH.eid ? 'selected' : ''}>${esc(ev(i).n)}</option>`).join('')}</select></label><label>Enregistrer dans<select id=chT onchange="CH.tgt=+this.value"><option value=0>Série</option><option value=1 ${CH.tgt ? 'selected' : ''}>Finale</option></select></label><div id=chD class=chd>0.00</div><div class=bar><button onclick="chReset()">Remise à zéro</button><button class=pri id=chB onclick="chToggle()"></button></div><div id=chL></div><div class=bar><button onclick="dlg.close()">Fermer</button><button class=pri onclick="chSave()">Enregistrer</button></div>`);
  chRows(); chLabel(); clearInterval(CH.iv); CH.iv = setInterval(() => { const d = document.getElementById('chD'); if (d) d.textContent = chFmt(chMs()); }, 40);
}
const chLabel = () => { const b = document.getElementById('chB'); if (b) b.textContent = CH.run ? 'Stop' : CH.acc ? 'Reprendre' : 'Départ'; };
function chSet(id) { CH.eid = id; CH.taps = {}; chRows(); }
function chToggle() { if (CH.run) { CH.acc += performance.now() - CH.t0; CH.run = false; } else { CH.t0 = performance.now(); CH.run = true; } chLabel(); }
function chReset() { if ((CH.acc || CH.run) && !confirm('Remettre le chrono et les arrivées à zéro ?')) return; CH.run = false; CH.acc = 0; CH.taps = {}; chLabel(); chRows(); const d = document.getElementById('chD'); if (d) d.textContent = '0.00'; }
function chTap(aid) { if (!CH.run && !CH.acc) return; CH.taps[aid] = Math.round(chMs() / 10); if (navigator.vibrate) navigator.vibrate(30); chRows(); }
function chClr(aid) { delete CH.taps[aid]; chRows(); }
function chRows() {
  const L = C().en.filter(x => x.e == CH.eid).map(x => A(x.a)).filter(Boolean).sort(byName), el = document.getElementById('chL');
  if (el) el.innerHTML = L.map(a => { const t = CH.taps[a.id]; return `<div class=chrow><button class="chr ${t ? 'done' : ''}" onclick="chTap('${a.id}')"><span>${esc(nm(a))}</span><b>${t ? chFmt(t * 10) : 'Arrivée'}</b></button>${t ? `<button onclick="chClr('${a.id}')" aria-label="Annuler">✕</button>` : ''}</div>`; }).join('') || '<p class=empty>Aucun athlète engagé.</p>';
}
function chSave() {
  const c = C(); if (c.lock) return alert('Compétition verrouillée');
  const ids = Object.keys(CH.taps); if (!ids.length) return alert('Aucune arrivée enregistrée');
  ids.forEach(aid => { const en = EN(aid, CH.eid); if (!en) return; while (en.r.length <= CH.tgt) en.r.push({ l: LB[en.r.length] || 'Finale', v: null }); en.r[CH.tgt].v = CH.taps[aid]; });
  CH.taps = {}; CH.acc = 0; CH.run = false; clearInterval(CH.iv); save(); dlg.close(); re();
}
dlg.addEventListener('close', () => clearInterval(CH.iv));

/* ---------- Import des engagements ---------- */
const engBar = c => RO || c.lock ? '' : `<div class=top><button onclick="impEng()">📥 Importer des engagements (CSV)</button></div>`;
const catSex = (c, s) => { c = String(c || '').trim(); s = String(s || '').trim(); const m = nz(c).match(/^(po|be|mi|ca|ju|es|se|ve)([fmgh])$/); if (m) { c = m[1]; s = s || m[2]; } return { cat: catOf(c), sexe: sexOf(s) }; };
function impEng() {
  const c = C(); if (RO) return alert('Accès en lecture seule'); if (c.lock) return alert('Compétition verrouillée');
  modal(`<h3>Importer des engagements</h3><small>CSV avec en-têtes : <b>Nom ; Prénom ; Épreuves</b> (séparées par « | »), et pour créer les athlètes absents : <b>Catégorie ; Sexe</b>. Une épreuve par ligne fonctionne aussi. Le texte « MIF ANDRE Aloise / 50m BEM BEF… » d’une liste d’engagés est reconnu tel quel. Les épreuves absentes de la compétition y sont ajoutées. Pour une épreuve combinée, seuls les athlètes comptent.</small><input type=file accept=".csv,.txt,.tsv" onchange="this.files[0]?.text().then(t=>it.value=t)" style="margin-top:8px"><label>ou collez le contenu ici<textarea id=it rows=7></textarea></label><div class=bar><button onclick="dlg.close()">Annuler</button><button class=pri onclick="doEng()">Importer</button></div>`);
}
function parseEng(t) {
  const lines = t.replace(/^\ufeff/, '').split(/\r?\n/).map(x => x.trim()).filter(Boolean), out = [];
  const hdr = /^(PO|BE|MI|CA|JU|ES|SE|VE)([FMGH])\s+(\S.*)$/;
  if (lines.some(l => hdr.test(l)) && !/[;\t]/.test(lines[0])) {
    let cur = null;
    lines.forEach(l => {
      const m = l.match(hdr);
      if (m) {
        const tk = m[3].split(/\s+/), up = x => /[A-ZÀ-ÖØ-Ý]/.test(x) && x == x.toUpperCase(); let i = 0; while (i < tk.length - 1 && up(tk[i])) i++; if (i == 0) i = tk.length - 1;
        cur = { nom: tk.slice(0, i).join(' '), pre: tk.slice(i).join(' '), ...catSex(m[1] + m[2], ''), evs: [] }; out.push(cur); return;
      }
      if (!cur || /^\d+\s*\//.test(l)) return;
      const tk = l.split(/\s+/); while (tk.length && /^(PO|BE|MI|CA|JU|ES|SE|VE)[FMGH]$/.test(tk[tk.length - 1])) tk.pop();
      const name = tk.filter(x => !/^\d+([.,]\d+)?\s*(kg|g)$/i.test(x)).join(' '); if (name) cur.evs.push(name);
    });
    return out;
  }
  const rows = csvp(t); if (!rows.length) return out;
  const h = rows[0].map(nz), isH = h.some(x => /^(nom|prenom|epreuve)/.test(x)), f = (re, d) => { const i = h.findIndex(x => re.test(x)); return isH ? i : d; };
  const iN = f(/^nom/, 0), iP = f(/^pre/, 1), iE = f(/^epr/, 2), iC = f(/^cat/, 3), iS = f(/^(sexe|genre)/, 4), M = {};
  (isH ? rows.slice(1) : rows).forEach(r => {
    const g = j => j >= 0 ? (r[j] || '').trim() : '', nom = g(iN), pre = g(iP); if (!nom) return;
    const k = nz(nom) + '|' + nz(pre); let o = M[k]; if (!o) { o = M[k] = { nom, pre, ...catSex(g(iC), g(iS)), evs: [] }; out.push(o); }
    g(iE).split(/[|,]/).map(x => x.trim()).filter(Boolean).forEach(x => o.evs.push(x));
  });
  return out;
}
function doEng() {
  const c = C(), L = parseEng(it.value); if (!L.length) return alert('Rien à importer');
  const cb = c.fmt == 'Combinées', bad = []; let na = 0, nc = 0, ne = 0;
  L.forEach(r => {
    let a = S.ath.find(x => nz(x.nom) == nz(r.nom) && nz(x.pre) == nz(r.pre));
    if (!a) { if (!r.cat || !r.sexe) return bad.push(r.nom + ' ' + r.pre); a = { id: uid(), nom: r.nom, pre: r.pre, cat: r.cat, sexe: r.sexe }; S.ath.push(a); nc++; }
    if (!c.ath.includes(a.id)) { c.ath.push(a.id); na++; }
    if (!cb) r.evs.forEach(n => { const id = evId(n); if (!id) return; if (!c.evs.includes(id)) c.evs.push(id); if (!c.en.some(x => x.a == a.id && x.e == id)) { c.en.push({ a: a.id, e: id, r: [{ l: ev(id).t == 't' ? LB[0] : 'Perf.', v: null }], rk: null, pr: 0, cr: 0 }); ne++; } });
  });
  if (cb) fillComb(c);
  save(); dlg.close(); render();
  alert(`${na} athlète(s) engagé(s) dont ${nc} créé(s), ${ne} épreuve(s) ajoutée(s)` + (bad.length ? `.\nIgnorés (catégorie/sexe inconnus) : ${bad.slice(0, 6).join(', ')}${bad.length > 6 ? '…' : ''}` : ''));
}

/* ---------- Images de podium ---------- */
const LG = new Image(); LG.src = 'logo.png';
function leaf(x, X, Y, W, H, r) { x.beginPath(); x.moveTo(X + r, Y); x.lineTo(X + W - 8, Y); x.quadraticCurveTo(X + W, Y, X + W, Y + 8); x.lineTo(X + W, Y + H - r); x.quadraticCurveTo(X + W, Y + H, X + W - r, Y + H); x.lineTo(X + 8, Y + H); x.quadraticCurveTo(X, Y + H, X, Y + H - 8); x.lineTo(X, Y + r); x.quadraticCurveTo(X, Y, X + r, Y); x.closePath(); }
function fit(x, txt, w, px, wt) { let s = px; do { x.font = `${wt} ${s}px "Avenir Next","Trebuchet MS",system-ui,sans-serif`; s -= 2; } while (x.measureText(txt).width > w && s > 16); }
async function podiumPng(B, title, sub) {
  const W = 1080, H0 = 260, RH = 86, cards = B.map(b => ({ b, rows: b.rows.slice(0, 3) })), H = H0 + 40 + cards.reduce((s, k) => s + 140 + k.rows.length * RH, 0) + 90;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'), MED = ['#f6d661', '#cfd5de', '#e3b184'];
  x.fillStyle = '#e8f0e9'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#25562a'; x.beginPath(); x.moveTo(0, 0); x.lineTo(W, 0); x.lineTo(W, H0 - 90); x.quadraticCurveTo(W, H0, W - 90, H0); x.lineTo(0, H0); x.closePath(); x.fill();
  try { await LG.decode(); x.drawImage(LG, 48, 56, 130, 130); } catch (e) { }
  x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; fit(x, title, W - 260, 52, 800); x.fillText(title, 205, 110); fit(x, sub, W - 260, 32, 600); x.fillStyle = '#ffffffcc'; x.fillText(sub, 205, 160);
  let y = H0 + 40;
  cards.forEach(({ b, rows }) => {
    const h = 110 + rows.length * RH; x.fillStyle = '#fff'; leaf(x, 40, y, W - 80, h, 34); x.fill();
    x.fillStyle = '#25562a'; fit(x, b.t, W - 160, 38, 800); x.fillText(b.t, 72, y + 62);
    rows.forEach((r, i) => {
      const cy = y + 110 + i * RH - 20, m = r.rk > 0 && r.rk < 4 ? MED[r.rk - 1] : '#dfe8e0';
      x.fillStyle = m; x.beginPath(); x.arc(112, cy, 30, 0, 7); x.fill();
      x.fillStyle = '#14231a'; x.font = '800 30px system-ui,sans-serif'; x.textAlign = 'center'; x.fillText(r.rk || '–', 112, cy + 11); x.textAlign = 'left';
      const perf = r.v + (r.p != null ? '  ·  ' + r.p + ' p' : ''); fit(x, perf, 320, 34, 800); const pw = x.measureText(perf).width;
      x.fillText(perf, W - 72 - pw, cy + 12);
      const nm_ = r.n + (r.pr ? ' ⭐' : '') + (r.cr ? ' 🏆' : ''); fit(x, nm_, W - 72 - pw - 190, 34, 700); x.fillStyle = '#14231a'; x.fillText(nm_, 168, cy + 12);
    });
    y += h + 30;
  });
  x.fillStyle = '#5b6e60'; x.font = '600 24px system-ui,sans-serif'; x.fillText('Piste & Podium', 48, H - 36);
  return cv;
}
function showImg(cv, name) { IMGC = cv; IMGN = name; dlgOpen(`<h3>Image à partager</h3><img src="${cv.toDataURL('image/png')}" style="width:100%;border-radius:12px"><div class=bar><button onclick="dlg.close()">Fermer</button><button class=pri onclick="shareImg()">Partager / enregistrer</button></div>`); }
function shareImg() { IMGC.toBlob(async b => { const f = new File([b], IMGN + '.png', { type: 'image/png' }); if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], title: IMGN }).catch(() => { }); else dl(IMGN + '.png', b, 'image/png'); }, 'image/png'); }
async function imgB(i) { const c = C(), b = LASTB[i]; if (b) showImg(await podiumPng([b], c.nom || 'Résultats', `${dt(c.date)} · ${c.lieu} · ${b.g}`), 'podium'); }
async function imgG(gi) { const c = C(), g = LASTGS[gi]; if (g) showImg(await podiumPng(g[1], c.nom || 'Résultats', `${dt(c.date)} · ${c.lieu} · ${g[0]}`), 'podiums'); }

/* ---------- Résultats en ligne (lien public + QR code) ---------- */
const pubUrl = c => location.origin + '/pub.html#' + c.pid;
const qrSvg = u => { try { const q = qrcode(0, 'M'); q.addData(u); q.make(); return q.createSvgTag({ cellSize: 5, margin: 2, scalable: true }); } catch (e) { return ''; } };
function pubOpen() {
  const c = C(); if (!CFG) return alert('Créez ou rejoignez un club (onglet Club) pour publier un lien en ligne.');
  const u = c.pid ? pubUrl(c) : '';
  dlgOpen(`<h3>🔗 Résultats en ligne</h3><small>Page en lecture seule, sans compte, pour les parents et les athlètes. Elle montre une copie des résultats au moment de la publication ; « Mettre à jour » la rafraîchit.</small>${u ? `<div class=qr>${qrSvg(u)}</div><input readonly value="${u}" onclick="this.select()"><div class=bar><button onclick="pubShare()">Partager le lien</button></div>` : ''}<div class=bar>${u && !RO ? '<button class=del onclick="pubOff()">Dépublier</button>' : ''}${RO ? '' : `<button class=pri onclick="pubSend()">${u ? 'Mettre à jour' : 'Publier'}</button>`}<button onclick="dlg.close()">Fermer</button></div>`);
}
const pubShare = () => { const u = pubUrl(C()); navigator.share ? navigator.share({ title: 'Résultats', url: u }).catch(() => { }) : navigator.clipboard.writeText(u).then(() => alert('Lien copié')); };
async function pubSend(quiet) {
  const c = C(); if (!CFG || RO) return;
  try { const j = await api('publish', { club: CFG.id, code: CFG.code, pid: c.pid || null, data: { t: c.nom || 'Résultats', d: c.date, l: c.lieu, club: CFG.name, u: Date.now(), b: blocks(c) } }); if (c.pid != j.pid) { c.pid = j.pid; save(); } if (!quiet) pubOpen(); }
  catch (e) { if (!quiet) alert('Publication impossible : ' + e.message); }
}
async function pubOff() { const c = C(); if (!confirm('Dépublier ? Le lien ne fonctionnera plus.')) return; try { await api('unpublish', { club: CFG.id, code: CFG.code, pid: c.pid }); delete c.pid; save(); pubOpen(); } catch (e) { alert('Échec : ' + e.message); } }

/* PDF : on déplie tout avant l'impression */
let FOLD0 = null;
addEventListener('beforeprint', () => { FOLD0 = JSON.stringify(FOLD); document.querySelectorAll('details.sec').forEach(d => d.open = true); });
addEventListener('afterprint', () => { if (FOLD0) { FOLD = JSON.parse(FOLD0); try { localStorage.setItem('ppfold', FOLD0); } catch (e) { } FOLD0 = null; render(); } });
