/* Piste & Podium – Records du club
   Référence des anciens records : chargement d'un fichier (JSON du club, export de l'application, CSV),
   correction à la main, et utilisation comme référence pour la détection automatique des records. */

/* Épreuves combinées garanties même si epreuves.js est d'une version plus ancienne (fichiers déployés à des moments différents) */
(function () {
  [['triathlon', 'Triathlon'], ['tetrathlon', 'Tétrathlon'], ['quadrathlon', 'Quadrathlon'], ['pentathlon', 'Pentathlon'], ['hexathlon', 'Hexathlon'], ['heptathlon', 'Heptathlon'], ['octathlon', 'Octathlon'], ['enneathlon', 'Ennéathlon'], ['decathlon', 'Décathlon']]
    .forEach(([id, n]) => { if (!EV[id]) EV[id] = [n, 'p', 'Combinées']; });
  if (!window.COMB_EID) window.COMB_EID = { pen_f: 'pentathlon', pen_h: 'pentathlon', pen_hp: 'pentathlon', hep_f: 'heptathlon', hep_h: 'heptathlon', dec_h: 'decathlon', dec_f: 'decathlon' };
  (window.PPV = window.PPV || {}).records = '2026-12-06.1';
})();

/* ---------- Vocabulaire ---------- */
const RC_ORD = ['TC', 'PO', 'BE', 'MI', 'CA', 'JU', 'ES', 'SE', 'VE'];
const rGK = r => RC_ORD.indexOf(r.c) * 3 + ({ F: 0, G: 1, X: 2 }[r.s] ?? 1);
const rGL = (c, s) => (c == 'TC' ? 'Toutes catégories' : (CATN[c] || c)) + ' · ' + (s == 'X' ? 'Mixte' : c == 'TC' ? (s == 'F' ? 'Femmes' : 'Hommes') : (s == 'F' ? 'Filles' : 'Garçons'));
function catFromLabel(l) {
  const s = nz(l);
  const c = /toutes/.test(s) ? 'TC' : /poussin/.test(s) ? 'PO' : /benjamin/.test(s) ? 'BE' : /minime/.test(s) ? 'MI' : /cadet/.test(s) ? 'CA' : /junior/.test(s) ? 'JU' : /espoir/.test(s) ? 'ES' : /senior/.test(s) ? 'SE' : /master|veteran/.test(s) ? 'VE' : null;
  const x = /mixte/.test(s) ? 'X' : /(fille|femme|ines|ettes)s?\b/.test(s) ? 'F' : 'G';
  return c ? { c, s: x } : null;
}

/* ---------- Libellés d'épreuves ---------- */
const R_EVRE = [/^\d+ ?m( haies| marche| steeple)?$/, /^\d+(?:[.,]\d+)? ?km (route|marche)$/, /^\d+'? (route|marche)$/,
  /^(semi-marathon|marathon|ekiden|longueur|hauteur|perche|triple (saut|bond)|poids|disque|javelot|marteau|vortex|ballonde|balle( \d+ ?g)?|heure (piste|marche)|[a-z]*athlon)$/,
  /^\d ?x ?\d+( ?m| ?tour)?$/, /^\d+ - \d+( -)?$/];
const rLab = s => nz(s).replace(/(?<=\d)\s+(?=\d)/g, '').replace(/^([a-z]) (?=[a-z]{3,})/, '$1').replace(/\s+/g, ' ');
const rIsEv = s => R_EVRE.some(r => r.test(rLab(s)));
const rGrp = l => { const s = rLab(l); return /^\d ?x|^\d+ - \d+|ekiden/.test(s) ? 6 : /marche/.test(s) ? 5 : /athlon/.test(s) ? 4 : /poids|disque|javelot|marteau|vortex|balle|ballonde/.test(s) ? 3 : /longueur|hauteur|perche|triple/.test(s) ? 2 : /haies|steeple/.test(s) ? 1 : 0; };
function refEv(label) {
  const s = rLab(label); let m;
  const ok = id => (EV[id] ? id : null);
  if ((m = s.match(/^(\d+) ?m$/))) return ok(m[1] + 'm');
  if ((m = s.match(/^(\d+) ?m haies$/))) return ok(m[1] + 'mh');
  if ((m = s.match(/^(\d+) ?m steeple$/))) return ok(m[1] + 's');
  if ((m = s.match(/^(\d+) ?m marche$/))) return ok(m[1] + 'mm');
  if ((m = s.match(/^(\d+) ?km marche$/))) return ok('mr' + m[1]);
  if ((m = s.match(/^(\d+(?:[.,]\d+)?) ?km route$/))) return ok('r' + m[1].replace(/[.,]/, '_'));
  if ((m = s.match(/^4 ?x ?(\d+)( ?m)?$/))) return ok('4x' + m[1]);
  const T = { triathlon: 'triathlon', tetrathlon: 'tetrathlon', quadrathlon: 'quadrathlon', pentathlon: 'pentathlon', hexathlon: 'hexathlon', heptathlon: 'heptathlon', octathlon: 'octathlon', enneathlon: 'enneathlon', decathlon: 'decathlon', 'semi-marathon': 'rsm', marathon: 'rmar', longueur: 'longueur', hauteur: 'hauteur', perche: 'perche', 'triple saut': 'triple', 'triple bond': 'triple', poids: 'poids', disque: 'disque', javelot: 'javelot', marteau: 'marteau', 'heure piste': '1h', 'balle 200 g': 'balle', balle: 'balle' };
  return T[s] ? ok(T[s]) : null;
}
const rClean = s => String(s ?? '').replace(/\s+/g, ' ').replace(/^([A-Z]) (?=[a-z]{3,})/, '$1').trim();
const rCap = s => { s = rClean(s).replace(/(?<=\d)\s+(?=\d)/g, ''); return s.charAt(0).toUpperCase() + s.slice(1); };

/* ---------- Performances au format du club : 7"07 · 2'14"64 · 1h31'18 · 5 m 55 · 14 km 413 · 90 pts ---------- */
const rCs = (sec, frac) => Math.round(sec * 100) + (frac ? Math.round(parseFloat('0.' + frac) * 100) : 0);
function parsePerf(raw) {
  const s = String(raw ?? '').trim().replace(/[’`´]/g, "'").replace(/[”“″]/g, '"').replace(/''/g, '"');
  if (!s || s == '--') return null; let m;
  if ((m = s.match(/^(\d+)\s*pts?$/i))) return { t: 'p', v: +m[1] };
  if ((m = s.match(/^(\d+)\s*h\s*(\d{1,2})'\s*(\d{2})(?:"(\d+)?)?$/))) return { t: 't', v: rCs(+m[1] * 3600 + +m[2] * 60 + +m[3], m[4]) };
  if ((m = s.match(/^(\d+)'\s*(\d{1,2})"(\d+)?$/))) return { t: 't', v: rCs(+m[1] * 60 + +m[2], m[3]) };
  if ((m = s.match(/^(\d+)'\s*(\d{2})$/))) return { t: 't', v: (+m[1] * 60 + +m[2]) * 100 };
  if ((m = s.match(/^(\d+)"(\d+)?$/))) return { t: 't', v: rCs(+m[1], m[2]) };
  if ((m = s.match(/^(\d+)\s*km\s*(\d{1,3})$/i))) return { t: 'f', v: Math.round((+m[1] * 1000 + +m[2].padEnd(3, '0')) * 100) };
  if ((m = s.match(/^(\d[\d\s]*)\s*m\s*(\d{1,2})$/))) return { t: 'f', v: +m[1].replace(/\s/g, '') * 100 + +m[2].padEnd(2, '0') };
  if ((m = s.match(/^(\d[\d\s]*)\s*m$/))) return { t: 'f', v: +m[1].replace(/\s/g, '') * 100 };
  return null;
}
const R_DIST = id => { let m; if ((m = id.match(/^(\d+)(m|mh|mm)$/))) return +m[1]; if (id == 'rsm') return 21097; if (id == 'rmar') return 42195; if ((m = id.match(/^r(\d+)(?:_(\d))?$/))) return (+m[1] + (m[2] ? m[2] / 10 : 0)) * 1000; if ((m = id.match(/^(\d+)s$/))) return +m[1]; return 0; };
function rFmt(r) {
  if (r.v == null) return r.p || '';
  if (r.t == 'p') return r.v + ' pts';
  const e = r.e ? ev(r.e) : { t: r.t }; let s = fmt(e, r.v);
  return e.t == 't' && r.v >= 360000 ? s.replace(/\.00$/, '') : s;
}
const rDate = r => !r.d ? '' : /^00\/00\/\d{4}$/.test(r.d) ? r.d.slice(6) : r.d;

/* ---------- Lecture des lignes brutes de l'extraction PDF ---------- */
const R_NAME = /((?:\p{Lu}[\p{L}'’.-]*)(?:\s+(?:de|du|le|la|van|von|\p{Lu}[\p{L}'’.-]*))*\s+\p{Lu}{2,}[\p{Lu}'’-]*(?:\s+\p{Lu}{2,}[\p{Lu}'’-]*)*)/u;
const R_DATE = /\b(\d{2}\/\d{2}\/\d{4})\b/;
function rSplit(cell) {
  const tk = cell.split(/\s+/); const k = tk.findIndex(x => /\d/.test(x)); if (k < 1) return null;
  const perf = tk.slice(k).join(' '); return parsePerf(perf) ? { name: tk.slice(0, k).join(' '), perf } : null;
}
function rParseCells(cells) {
  let date = '', cl = cells.map(c => String(c ?? '').trim());
  cl = cl.map(c => { const m = c.match(R_DATE); if (m) { if (!date) date = m[1]; return c.replace(m[0], '').trim(); } return c; });
  const items = cl.filter(c => c && c != '--'), rest = []; let perf = '';
  for (const it of items) { if (!perf && parsePerf(it)) { perf = it; continue; } rest.push(it); }
  if (!perf) for (let i = 0; i < rest.length; i++) { const m = rSplit(rest[i]); if (m) { perf = m.perf; rest[i] = m.name; break; } }
  return { ath: rest[0] ?? '', perf, date, lieuCell: rest.length > 1 ? rest[rest.length - 1] : '', lieuDash: String(cells[cells.length - 1] ?? '').trim() == '--' };
}
/* Épreuves combinées consécutives : les lignes de détail sont réparties d'après le nombre d'épreuves de chacune
   (triathlon 3, quadrathlon 4, pentathlon 5…), car le PDF les place tantôt au-dessus, tantôt au-dessous de la ligne. */
const R_NC = { triathlon: 3, tetrathlon: 4, quadrathlon: 4, pentathlon: 5, hexathlon: 6, heptathlon: 7, octathlon: 8, enneathlon: 9, decathlon: 10 };
const rNItems = l => (l.match(/:/g) || []).length, rIsC = r => /athlon/.test(rLab(r.label)), rIsExa = d => /^ex æquo/.test(d);
function rRedistribute(L) {
  let i = 0;
  while (i < L.length) {
    if (!rIsC(L[i])) { i++; continue; }
    let j = i; while (j < L.length && rIsC(L[j])) j++;
    const run = L.slice(i, j);
    if (run.length > 1) {
      const pool = run.flatMap(r => r.det.filter(d => d.includes(':') && !rIsExa(d))), asg = []; let k = 0;
      for (const r of run) {
        const need = R_NC[rLab(r.label)] || 0; let sum = 0, kk = k; const take = [];
        while (kk < pool.length && sum < need) { sum += rNItems(pool[kk]); take.push(pool[kk]); kk++; }
        if (need && sum == need) { asg.push(take); k = kk; } else asg.push([]);
      }
      if (k == pool.length && asg.some(t => t.length)) run.forEach((r, n) => { r.det = [...asg[n], ...r.det.filter(d => !d.includes(':') || rIsExa(d))]; });
    }
    i = j;
  }
}
function rBuild(rows) {
  const L = []; let last = null;
  for (const cells of rows) {
    const c = cells.map(x => String(x ?? '').trim()), first = c[0], ne = c.map((x, i) => x ? i : -1).filter(i => i >= 0);
    if (!ne.length) continue;
    const medley2 = first && last && /^\d+ - \d+$/.test(rLab(first)) && /-$/.test(last.label.trim());
    if (first && rIsEv(first) && !medley2) { last = { label: first.trim(), ...rParseCells(c.slice(1)), frags: [], parts: [], det: [], raw: [c.join(' ¦ ')] }; L.push(last); continue; }
    if (!last) continue;
    last.raw.push(c.join(' ¦ '));
    const text = ne.map(i => c[i]);
    if (medley2) { last.label += ' ' + first.trim(); const n = c.slice(1).filter(Boolean).join(' '); if (n) last.parts.push(n); continue; }
    if (first && ne.length == 1) { last.frags.push(first); continue; }
    if (c.some(x => x.includes(':'))) { last.det.push(text.join(' ')); continue; }
    if (c.some(x => R_DATE.test(x))) { last.det.push('ex æquo : ' + text.join(' · ')); continue; }
    if (ne.length == 1 && ne[0] == c.length - 1 && c.length >= 3 && !/\d/.test(c[ne[0]])) { last.frags.push(c[ne[0]]); continue; }
    if (ne.length >= 2 && ne.includes(c.length - 1) && c.length >= 3 && !/\d/.test(c[c.length - 1])) { // noms + fragment de lieu sur la même ligne
      const nmz = c.slice(1, c.length - 1).filter(Boolean).join(' '); if (nmz) last.parts.push(nmz); last.frags.push(c[c.length - 1]); continue;
    }
    last.parts.push(text.join(' '));
  }
  for (let i = 1; i < L.length; i++) {
    if (/athlon/.test(rLab(L[i].label)) && !/athlon/.test(rLab(L[i - 1].label))) {
      const mv = L[i - 1].det.filter(d => d.includes(':')); L[i - 1].det = L[i - 1].det.filter(d => !d.includes(':')); L[i].det.unshift(...mv);
    }
  }
  rRedistribute(L);
  return L;
}
const rIncomplete = l => /(-|\bsous|\bsur|\bsainte?|\ben|\bde|\bla|\ble|\bles|\bd'|\bl')$/i.test(l.trim());
const rJoin = (a, b) => /-$/.test(a) ? a + b : a + ' ' + b;
function rResolveLieux(L) {
  let pend = [];
  for (const r of L) {
    const hasData = !!r.ath; let lieu = '', rebuilt = false; const fr = r.frags.slice();
    if (hasData) {
      if (r.lieuCell) { lieu = r.lieuCell; pend = []; }
      else if (r.lieuDash) pend = [];
      else if (pend.length) { lieu = pend.reduce((a, b) => a ? rJoin(a, b) : b, ''); rebuilt = true; pend = []; }
      while (lieu && fr.length && (rIncomplete(lieu) || /^[a-zà-ÿ]/.test(fr[0]))) lieu = rJoin(lieu, fr.shift());
    }
    pend.push(...fr); r.lieu = rClean(lieu); r.lieuRebuilt = rebuilt;
  }
}
function rSections(L) {
  const out = []; let cur = [], seen = new Set(), pg = -1;
  for (const r of L) {
    const g = rGrp(r.label), key = rLab(r.label);
    if (cur.length && (g < pg || seen.has(key))) { out.push(cur); cur = []; seen = new Set(); pg = -1; }
    cur.push(r); seen.add(key); pg = Math.max(pg, g);
  }
  if (cur.length) out.push(cur);
  return out;
}

/* ---------- Construction d'un enregistrement de record ---------- */
function rMake(o) {
  const lab = o.label, e = refEv(lab), pp = parsePerf(o.perf), rel = /^\d ?x|^\d+ - \d+|ekiden/.test(rLab(lab)), comb = /athlon/.test(rLab(lab));
  let t = e ? EV[e][1] : (pp ? pp.t : null), v = null, chk = !!o.chk;
  if (pp && (pp.t == t || (comb && pp.t == 'p'))) v = pp.v; else if (pp && !e && pp.t) { t = pp.t; v = pp.v; } else if (o.perf) chk = true;
  if (comb && pp && pp.t == 'p') t = 'p';
  if (rel) chk = true;
  let ath = rClean(o.ath).replace(/\s*-\s*$/, ''), x = o.x || '';
  if (comb) { // épreuve combinée : le nom est isolé de la composition (ex. « 50 m H : 8"35 - Longueur : … »)
    const m = ath.match(R_NAME);
    if (m) { x = (ath.replace(m[1], ' ').replace(/\s+/g, ' ').trim() + ' ' + x).trim(); ath = m[1].trim(); } else if (/\d/.test(ath)) { x = (ath + ' ' + x).trim(); ath = ''; }
  }
  if (/^\d+ - \d+$/.test(rLab(lab)) && !o.perf) return null; // seconde ligne orpheline d'un relais « medley »
  if (!ath || ath == '--') { if (!o.perf && !(comb && x)) return null; chk = true; }
  if (!o.perf && !comb) chk = true;
  if (comb && (!pp || !ath || !x)) chk = true;
  if (e && t == 't' && v != null) { const d = R_DIST(e); if (d) { const sp = d / (v / 100); if (sp < 1.2 || sp > 12.5) chk = true; } }
  if (o.lieuRebuilt) chk = true;
  const d = o.date && o.date != '--' ? o.date : '';
  return { c: o.c, s: o.s, e, n: e ? EV[e][0] : rCap(lab), t, v, p: rClean(o.perf), a: ath, d, l: o.lieu || '', chk: chk ? 1 : 0, x, raw: chk ? (o.raw || '') : '' };
}

/* ---------- Fichier de records du club (extraction du site) ---------- */
function parseClubJson(obj) {
  const recs = [], info = { sections: 0, notes: [], structured: 0 };
  if (obj && obj.type == 'records-club' && Array.isArray(obj.records)) return { recs: obj.records.map(r => ({ ...r })), info: { ...info, notes: ['Fichier d’export Piste & Podium'] } };
  if (Array.isArray(obj)) obj = { records: obj };
  const cats = obj.categories || [];
  let n = 0;
  // 1) Catégories déjà structurées (champs séparés)
  cats.forEach(cat => (cat.records || []).forEach(r => {
    const cs = catFromLabel(r.categorie || cat.categorie); if (!cs) return;
    const rec = rMake({ ...cs, label: r.epreuve, ath: r.athlete, perf: r.performance, date: r.date, lieu: rClean(r.lieu) });
    if (rec) { rec.o = n++; recs.push(rec); info.structured++; }
  }));
  // 2) Catégories en cellules brutes : lignes reconstituées dans l'ordre du site
  const rawLabels = cats.filter(c => (c.lignes_source || []).length).map(c => c.categorie);
  const tabs = (obj.tables_extraites || []).filter(t => !/^toutes/.test(nz(t.categorie_probable)));
  const rowsOf = ts => ts.flatMap(t => (t.lignes || []).map(l => l.cellules || []));
  const secsOf = rows => { const L = rBuild(rows); rResolveLieux(L); return rSections(L); };
  if (tabs.length) {
    let secs = secsOf(rowsOf(tabs));
    // Dernière catégorie isolée sur sa propre table (ex. « Masters ») : elle forme une section à part
    if (secs.length == rawLabels.length - 1 && tabs.length > 1 && nz(tabs[tabs.length - 1].categorie_probable) == nz(rawLabels[rawLabels.length - 1]))
      secs = [...secsOf(rowsOf(tabs.slice(0, -1))), ...secsOf(rowsOf(tabs.slice(-1)))];
    info.sections = secs.length;
    if (secs.length == rawLabels.length) {
      secs.forEach((sec, i) => {
        const cs = catFromLabel(rawLabels[i]); if (!cs) return; let k = 0;
        sec.forEach(r => {
          const rec = rMake({ ...cs, label: r.label, ath: [r.ath, ...r.parts].filter(Boolean).join(' '), perf: r.perf, date: r.date, lieu: r.lieu, lieuRebuilt: r.lieuRebuilt, x: r.det.join(' | '), raw: r.raw.join('  //  ') });
          if (rec) { rec.o = n + k++; recs.push(rec); }
        });
        n += 1000;
      });
    } else info.notes.push(`Découpage impossible : ${secs.length} sections reconnues pour ${rawLabels.length} catégories attendues. Les catégories autres que « Toutes catégories » n’ont pas été importées.`);
  }
  return { recs, info };
}

/* ---------- CSV : Catégorie ; Sexe ; Épreuve ; Performance ; Athlète ; Date ; Lieu ---------- */
function parseRecCsv(text) {
  const rows = csvp(text); if (!rows.length) return { recs: [], info: { notes: [] } };
  const h = rows[0].map(nz), isH = h.some(x => /^(cat|epreuve|perf)/.test(x)), f = (re, d) => { const i = h.findIndex(x => re.test(x)); return isH ? i : d; };
  const [iC, iS, iE, iP, iA, iD, iL, iK, iX] = [f(/^cat/, 0), f(/^sexe|^genre/, 1), f(/^epr/, 2), f(/^perf/, 3), f(/^ath/, 4), f(/^date/, 5), f(/^lieu/, 6), f(/verif/, 7), f(/^note/, 8)];
  const recs = [];
  (isH ? rows.slice(1) : rows).forEach((r, i) => {
    const g = j => j >= 0 ? (r[j] || '').trim() : '';
    let cs = catFromLabel(g(iC)); if (!cs) { const c0 = nz(g(iC)).toUpperCase(); if (RC_ORD.includes(c0)) cs = { c: c0, s: 'G' }; }
    if (!cs || !g(iE)) return;
    const sx = nz(g(iS)); if (sx) cs = { ...cs, s: /^f/.test(sx) ? 'F' : /^(x|m(i|ix))/.test(sx) ? 'X' : 'G' };
    const rec = rMake({ ...cs, label: g(iE), ath: g(iA), perf: g(iP), date: g(iD), lieu: g(iL), x: g(iX) });
    if (rec) { rec.o = i; if (/^(1|oui|x|true)$/i.test(g(iK))) rec.chk = 1; if (g(iX)) rec.x = g(iX); recs.push(rec); }
  });
  return { recs, info: { notes: [] } };
}
function parseRecFile(text) {
  const t = String(text).replace(/^\ufeff/, '').trim();
  if (t[0] == '{' || t[0] == '[') { try { return parseClubJson(JSON.parse(t)); } catch (e) { throw new Error('Fichier JSON illisible'); } }
  return parseRecCsv(t);
}


/* ================== Page « Records du club » ================== */
let RCF = 'all', LASTSG = [];
const rcRecs = () => S.rec || (S.rec = []);
const recSorted = () => {
  const g = {}; rcRecs().forEach(r => (g[rGK(r)] ??= []).push(r));
  return Object.keys(g).sort((a, b) => a - b).map(k => [g[k][0].c, g[k][0].s, g[k].sort((x, y) => (x.o ?? 1e6 + evIdx(x.e || '')) - (y.o ?? 1e6 + evIdx(y.e || '')))]);
};
const rEid = r => (r.e && EV[r.e]) ? r.e : refEv(r.n);
function rParts(x) { // « 50 m H : 8"43 - Hauteur : 1 m 54 » → [{l:'50 m haies', p:'8"43'}, …]
  const items = [], notes = [];
  String(x || '').split(/\s+\|\s+/).forEach(chunk => {
    if (/^ex æquo/.test(chunk)) { notes.push(chunk); return; }
    chunk.split(/\s+-\s+/).forEach(seg => { const m = seg.match(/^\s*(.+?)\s*:\s*(.+?)\s*-?\s*$/); if (m) items.push({ l: rClean(m[1]).replace(/\s+H$/, ' haies'), p: rClean(m[2]).replace(/''/g, '"') }); else if (seg.replace(/-/g, '').trim()) notes.push(seg.trim()); });
  });
  return { items, notes };
}
const rFmtIn = r => rFmt(r).replace(/ m$/, '').replace(/ pts$/, '');
const rDateNorm = d => { d = String(d || '').trim(); let m; if ((m = d.match(/^(\d{4})-(\d{2})-(\d{2})$/))) return m[3] + '/' + m[2] + '/' + m[1]; if ((m = d.match(/^(\d{4})$/))) return '00/00/' + m[1]; return d == '--' ? '' : d; };

/* Nouveaux records : performances de l'application meilleures que la référence du club */
function recSugg() {
  const best = {}, out = [];
  pf().forEach(p => { const a = p.a; [[a.cat, a.sexe], ['TC', a.sexe]].forEach(([c, s]) => { const k = c + '|' + s + '|' + p.e.id, o = best[k]; if (!o || betterP(p.e, p.b, o.p.b)) best[k] = { c, s, p }; }); });
  Object.values(best).forEach(b => {
    const R = rcRecs(), old = R.find(r => r.c == b.c && r.s == b.s && rEid(r) == b.p.e.id);
    if (old) { if (old.v == null || betterP(b.p.e, b.p.b, old.v)) out.push({ ...b, old }); }
    else if (R.some(r => r.c == b.c && r.s == b.s)) out.push({ ...b, old: null });
  });
  return [...out, ...recSuggComb()].sort((x, y) => rGK({ c: x.c, s: x.s }) - rGK({ c: y.c, s: y.s }) || evIdx(x.comb ? x.id : x.p.e.id) - evIdx(y.comb ? y.id : y.p.e.id));
}
/* Totaux de points des triathlons et épreuves combinées saisis dans l'application */
function recSuggComb() {
  const best = {}, out = [];
  S.comps.forEach(c => {
    if (c.fmt != 'Combinées' && c.fmt != 'Triathlon') return;
    c.ath.forEach(aid => {
      const a = A(aid); if (!a) return; let id, evl;
      if (c.fmt == 'Combinées') { const k = (c.ac && c.ac[aid]) || dflt(c, a); if (!k || !COMB[k]) return; id = COMB_EID[k]; evl = COMB[k].evs; }
      else { evl = c.en.filter(x => x.a == aid).map(x => x.e); if (evl.length != 3) return; id = 'triathlon'; }
      const L = evl.map(eid => { const e = ev(eid), en = c.en.find(x => x.a == aid && x.e == eid); return en ? { e, b: best_(e, en) } : null; });
      if (L.some(x => !x || x.b == null)) return;
      const tot = L.reduce((s, x) => s + (ptsC(c, a, x.e, x.b) || 0), 0); if (!tot) return;
      const x = L.map(y => y.e.n + ' : ' + fmt(y.e, y.b)).join(' - ');
      [[a.cat, a.sexe], ['TC', a.sexe]].forEach(([cc, ss]) => { const k = cc + '|' + ss + '|' + id, o = best[k]; if (!o || tot > o.tot) best[k] = { c: cc, s: ss, id, tot, x, a, cmp: c }; });
    });
  });
  Object.values(best).forEach(b => {
    const R = rcRecs(), old = R.find(r => r.c == b.c && r.s == b.s && rEid(r) == b.id);
    if (old) { if (old.v == null || b.tot > old.v) out.push({ ...b, old, comb: 1 }); }
    else if (R.some(r => r.c == b.c && r.s == b.s)) out.push({ ...b, old: null, comb: 1 });
  });
  return out;
}
const best_ = (e, en) => best(e, en);
function applySugg(i) {
  if (RO) return;
  (i < 0 ? LASTSG : [LASTSG[i]]).forEach(s => {
    if (!s) return;
    if (s.comb) { const rec = { c: s.c, s: s.s, e: s.id, n: EV[s.id][0], t: 'p', v: s.tot, p: s.tot + ' pts', a: s.a.pre + ' ' + s.a.nom.toUpperCase(), d: s.cmp.date.split('-').reverse().join('/'), l: s.cmp.lieu || '', chk: 0, x: s.x }; if (s.old) Object.assign(s.old, rec); else { rec.id = uid(); rec.o = Math.max(0, ...rcRecs().filter(r => r.c == s.c && r.s == s.s).map(r => r.o ?? 0)) + 1; rcRecs().push(rec); } return; }
    const p = s.p;
    const rec = { c: s.c, s: s.s, e: p.e.id, n: p.e.n, t: p.e.t, v: p.b, p: fmt(p.e, p.b), a: p.a.pre + ' ' + p.a.nom.toUpperCase(), d: p.d.split('-').reverse().join('/'), l: p.c.lieu || '', chk: 0, x: '' };
    if (s.old) Object.assign(s.old, rec); else { rec.id = uid(); rec.o = Math.max(0, ...rcRecs().filter(r => r.c == s.c && r.s == s.s).map(r => r.o ?? 0)) + 1; rcRecs().push(rec); }
  });
  save(); re();
}
const suggHtml = SG => SG.length ? `<div class=card><h3>🆕 Nouveaux records détectés (${SG.length})</h3><small>Performances saisies dans l’application qui battent la référence du club.</small><table>${SG.map((s, i) => s.comb
  ? `<tr><td>${esc(rGL(s.c, s.s))}<small>${esc(EV[s.id][0])}</small></td><td><b>${s.tot} pts</b>${s.old ? `<small>avant : ${esc(rFmt(s.old))}</small>` : ''}</td><td>${esc(nm(s.a))}<small>${dt(s.cmp.date)} · ${esc(s.cmp.lieu)}</small><small>${esc(rParts(s.x).items.map(k => k.l + ' ' + k.p).join(' · '))}</small></td><td class=imp><button onclick="applySugg(${i})">Valider</button></td></tr>`
  : `<tr><td>${esc(rGL(s.c, s.s))}<small>${esc(s.p.e.n)}</small></td><td><b>${esc(fmt(s.p.e, s.p.b))}</b>${s.old ? `<small>avant : ${esc(rFmt(s.old))}</small>` : ''}</td><td>${esc(nm(s.p.a))}<small>${dt(s.p.d)} · ${esc(s.p.c.lieu)}</small></td><td class=imp><button onclick="applySugg(${i})">Valider</button></td></tr>`).join('')}</table><div class="top imp"><button class=pri onclick="applySugg(-1)">Tout valider</button></div></div>` : '';

function vRecClub() {
  const R = rcRecs(), nchk = R.filter(r => r.chk).length, SG = recSugg(); LASTSG = SG;
  const bar = `<div class=top><button class="pri imp" onclick="recImpForm()">📥 Charger un fichier</button><button class=imp onclick="qForm()">＋ Ajouter un record</button></div>`;
  if (!R.length) return `<div class=card><h3>Records du club</h3><small>Chargez ici vos <b>anciens records avant d’utiliser l’application</b> : ils servent de référence. Une performance qui les bat est signalée 🏆 (record du club) puis proposée comme nouveau record. Fichiers acceptés : JSON du club, export Piste & Podium, CSV. Chaque ligne reste modifiable à la main.</small></div>` + bar;
  const keep = RCF == 'chk' ? (r => r.chk) : (() => true);
  return bar + `<div class=top><button class="${RCF == 'all' ? 'pri' : ''}" onclick="RCF='all';render()">Tous (${R.length})</button><button class="${RCF == 'chk' ? 'pri' : ''}" onclick="RCF='chk';render()">⚠ À vérifier (${nchk})</button></div>` + suggHtml(SG) + foldBar() +
    recSorted().map(([c, s, L]) => {
      const Lf = L.filter(keep); if (!Lf.length) return '';
      return sec('rc|' + c + s, rGL(c, s), Lf.length, `<div class="top imp"><button onclick="qGroup('${c}','${s}')">Changer de catégorie</button><button class=del onclick="qGroupDel('${c}','${s}')">Supprimer le groupe</button></div><div class=card><table>${Lf.map(r => { const P = rParts(r.x), d = P.items.map(k => esc(k.l + ' ' + k.p)).join(' · ') + (P.notes.length ? (P.items.length ? ' — ' : '') + esc(P.notes.join(' · ')) : '');
        return `<tr class="${r.chk ? 'chk' : ''} ${d ? 'hasd' : ''}" onclick="qForm('${r.id}')"><td>${esc(r.n)}</td><td><b>${esc(rFmt(r))}</b></td><td>${r.chk ? '⚠ ' : ''}${esc(r.a)}<small>${esc(rDate(r))}${r.l ? ' · ' + esc(r.l) : ''}</small></td></tr>` + (d ? `<tr class=cmpd onclick="qForm('${r.id}')"><td colspan=3><small>${d}</small></td></tr>` : ''); }).join('')}</table></div>`);
    }).join('') + `<div class=top><button onclick="recCsvOut()">⬇ CSV</button><button onclick="recJsonOut()">⬇ JSON</button><button onclick="print()">PDF</button></div>`;
}

/* Correction à la main */
function qForm(id) {
  const r = rcRecs().find(x => x.id == id) || { c: 'TC', s: 'F', e: '', n: '', p: '', a: '', d: '', l: '', chk: 0, x: '' };
  const g = {}; evs().forEach(e => (g[e.g || 'Autres'] ??= []).push(e));
  const eo = '<option value="">— autre épreuve (texte libre) —</option>' + [...EG, 'Combinées', 'Autres'].filter(k => g[k]).map(k => `<optgroup label="${k}">${g[k].map(e => `<option value="${e.id}" ${e.id == rEid(r) ? 'selected' : ''}>${esc(e.n)}</option>`).join('')}</optgroup>`).join('');
  modal(`<h3>${id ? 'Modifier le record' : 'Nouveau record'}</h3><label>Catégorie<select id=qc>${['TC', ...CATS].map(c => `<option value=${c} ${c == r.c ? 'selected' : ''}>${c == 'TC' ? 'Toutes catégories' : CATN[c]}</option>`).join('')}</select></label><label>Sexe<select id=qs>${[['F', 'Filles / Femmes'], ['G', 'Garçons / Hommes'], ['X', 'Mixte']].map(([v, l]) => `<option value=${v} ${v == r.s ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label>Épreuve<select id=qe>${eo}</select></label><label>Intitulé (si texte libre)<input id=qn value="${esc(rEid(r) ? '' : r.n)}"></label><label>Performance<input id=qp value="${esc(r.v != null ? rFmtIn(r) : r.p)}" placeholder="7.55 · 2'14.64 · 5.55 · 1h31'18"></label><label>Athlète(s)<input id=qa value="${esc(r.a)}"></label><label>Date<input id=qd value="${esc(r.d)}" placeholder="jj/mm/aaaa (00/00/1988 si le jour est inconnu)"></label><label>Lieu<input id=ql value="${esc(r.l)}"></label><label class=ck><input type=checkbox id=qk ${r.chk ? 'checked' : ''}><span>À vérifier</span></label><label>Détail des épreuves (combinées : « 100 m haies : 13\"20 - Hauteur : 1 m 70 ») / note<textarea id=qx rows=3>${esc(r.x)}</textarea></label>${r.raw ? `<small>Texte d’origine : ${esc(r.raw)}</small>` : ''}` + btns(id && `delQ('${id}')`, `saveQ('${id || ''}')`));
}
function saveQ(id) {
  const e = qe.value || null, ee = e ? ev(e) : null, txt = qp.value.trim(); let t = ee ? ee.t : null, v = null; const pp = parsePerf(txt);
  if (pp && (!ee || pp.t == ee.t)) { v = pp.v; t = pp.t; } else if (ee && txt) { const x = parse(ee, txt); if (x != null && !Number.isNaN(x)) v = x; }
  const n = ee ? ee.n : qn.value.trim(); if (!n) return alert('Choisissez une épreuve ou saisissez un intitulé.');
  if (txt && v == null) alert('Performance non reconnue : elle est enregistrée telle quelle, sans comparaison automatique.');
  const rec = { c: qc.value, s: qs.value, e, n, t, v, p: txt, a: qa.value.trim(), d: rDateNorm(qd.value), l: ql.value.trim(), chk: qk.checked ? 1 : 0, x: qx.value.trim() };
  const old = id && rcRecs().find(x => x.id == id);
  if (old) Object.assign(old, rec); else { rec.id = uid(); rec.o = 1e5 + rcRecs().length; rcRecs().push(rec); }
  save(); dlg.close(); render();
}
function delQ(id) { if (!confirm('Supprimer ce record ?')) return; S.rec = rcRecs().filter(x => x.id != id); save(); dlg.close(); render(); }
function qGroup(c, s) {
  modal(`<h3>Changer de catégorie</h3><small>Déplace tous les records de « ${esc(rGL(c, s))} » vers la catégorie choisie (utile si les libellés du fichier d’origine sont décalés).</small><label>Catégorie<select id=qc>${['TC', ...CATS].map(k => `<option value=${k} ${k == c ? 'selected' : ''}>${k == 'TC' ? 'Toutes catégories' : CATN[k]}</option>`).join('')}</select></label><label>Sexe<select id=qs>${[['F', 'Filles / Femmes'], ['G', 'Garçons / Hommes'], ['X', 'Mixte']].map(([v, l]) => `<option value=${v} ${v == s ? 'selected' : ''}>${l}</option>`).join('')}</select></label>` + btns('', `qGroupApply('${c}','${s}')`));
}
function qGroupApply(c, s) { rcRecs().forEach(r => { if (r.c == c && r.s == s) { r.c = qc.value; r.s = qs.value; } }); save(); dlg.close(); render(); }
function qGroupDel(c, s) { const n = rcRecs().filter(r => r.c == c && r.s == s).length; if (!confirm(`Supprimer les ${n} records de « ${rGL(c, s)} » ?`)) return; S.rec = rcRecs().filter(r => !(r.c == c && r.s == s)); save(); render(); }

/* Chargement d'un fichier */
function recImpForm() {
  modal(`<h3>Charger des records</h3><small>Fichier JSON du club (extraction du site), export Piste & Podium, ou CSV (Catégorie ; Sexe ; Épreuve ; Performance ; Athlète ; Date ; Lieu). Les lignes douteuses sont marquées « à vérifier » et restent modifiables.</small><input type=file accept=".json,.csv,.txt" onchange="this.files[0]?.text().then(t=>it.value=t)" style="margin-top:8px"><label>ou collez le contenu ici<textarea id=it rows=6></textarea></label><label>Mode<select id=im><option value=add>Ajouter (ignorer les records déjà présents)</option><option value=rep>Remplacer tous les records</option></select></label><div class=bar><button onclick="dlg.close()">Annuler</button><button class=pri onclick="doRecImp()">Charger</button></div>`);
}
function doRecImp() {
  let r; try { r = parseRecFile(it.value); } catch (e) { return alert(e.message); }
  if (!r.recs.length) return alert('Aucun record reconnu.' + (r.info.notes.length ? '\n' + r.info.notes.join('\n') : ''));
  const rep = im.value == 'rep', cur = rcRecs();
  if (rep && cur.length && !confirm(`Remplacer les ${cur.length} records actuels ?`)) return;
  const key = x => x.c + '|' + x.s + '|' + (x.e || nz(x.n)) + '|' + (x.e ? '' : nz(x.a));
  const base = rep ? [] : cur.slice(), have = new Set(base.map(key)); let add = 0, dup = 0; // doublon = déjà présent AVANT le chargement
  r.recs.forEach(x => { if (have.has(key(x))) { dup++; return; } base.push({ ...x, id: uid() }); add++; });
  S.rec = base; save(); dlg.close(); render();
  const chk = r.recs.filter(x => x.chk).length, groups = new Set(r.recs.map(x => x.c + x.s)).size;
  alert(`${add} record(s) chargé(s) dans ${groups} catégorie(s)` + (dup ? `, ${dup} déjà présent(s)` : '') + `.\n${chk} ligne(s) à vérifier (relais, épreuves combinées, lieux ou performances incertains), signalées par ⚠.` + (r.info.notes.length ? '\n' + r.info.notes.join('\n') : ''));
}
const recCsvOut = () => { const q = s => '"' + String(s ?? '').replace(/"/g, '""') + '"'; dl('records-club.csv', '\ufeff' + ['Catégorie;Sexe;Épreuve;Performance;Athlète;Date;Lieu;À vérifier;Note', ...recSorted().flatMap(([c, s, L]) => L.map(r => [c == 'TC' ? 'Toutes catégories' : CATN[c], r.s, r.n, rFmt(r), r.a, r.d, r.l, r.chk ? 'oui' : '', r.x].map(q).join(';')))].join('\n'), 'text/csv'); };
const recJsonOut = () => dl('records-club.json', JSON.stringify({ type: 'records-club', version: 1, date: today(), records: rcRecs().map(({ id, ...r }) => r) }, null, 1), 'application/json');
