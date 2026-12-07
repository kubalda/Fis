// Čtení „kolekťáku“ (PDF z Microsoft Reporting Services) – převod na klienty a smlouvy.
// parseKolektakItems pracuje s textovými položkami z pdf.js: {str, x, y, page}.
(function (root) {
  const num = s => {
    if (s == null) return null;
    const t = String(s).replace(/Kč|%/g, '').replace(/\s| /g, '').replace(',', '.');
    if (t === '' || t === '-') return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  };

  // Popisky polí smlouvy -> název vlastnosti a typ
  const FIELDS = {
    'Celkem:': ['celkem', 'kc'],
    'Zbýva splatit:': ['zbyva', 'kc'],
    'Zbývá splatit:': ['zbyva', 'kc'],
    'Splátka:': ['splatka', 'kc'],
    'Sleva:': ['sleva', 'kc'],
    'Zůstatek po slevě:': ['zustatekPoSleve', 'kc'],
    'Nedoplatek:': ['nedoplatek', 'kc'],
    'Po splatnosti:': ['poSplatnosti', 'n'],
    'Kvalita:': ['kvalita', 'n'],
    'Vybrat:': ['vybrat', 'kc'],
    'Uvěrový rámec:': ['uverovyRamec', 'kc'],
    'Úvěrový rámec:': ['uverovyRamec', 'kc'],
  };
  const INLINE = [ // popisek a hodnota v jedné položce
    [/^Datum poslední platby:\s*(.*)$/, 'posledniPlatba'],
    [/^Datum:\s*(.*)$/, 'datum'],
    [/^Typ půjčky:\s*(.*)$/, 'typ'],
    [/^Výplatní den:\s*(.*)$/, 'vyplatniDen'],
  ];
  const isLabel = s => s in FIELDS || /^(Platební Historie:|Datum|Typ půjčky:|Výplatní den:|Smlouva:)/.test(s);

  function parseKolektakItems(items) {
    const out = { oz: '', kod: '', tyden: null, rok: null, klienti: [] };
    items = items.map(i => ({ ...i, str: i.str.replace(/\s+/g, ' ').trim() })).filter(i => i.str);
    // Jméno rozdělené do dvou položek („Tomáš“ + „Krkoška, 76“) spojíme
    for (let i = 0; i + 2 < items.length; i++) {
      const a = items[i], b = items[i + 1];
      if (items[i + 2].str === 'Adresa:' && /,\s*\d{1,3}$/.test(b.str) && !/,\s*\d{1,3}$/.test(a.str)
          && a.page === b.page && Math.abs(a.y - b.y) < 3 && a.x < b.x) {
        b.str = a.str + ' ' + b.str; b.x = a.x; items.splice(i, 1);
      }
    }
    // Souhrnná část na konci (Sumarizace, Doplacené smlouvy, …) se zpracuje zvlášť
    const sumIdx = items.findIndex(i => i.str === 'Sumarizace');
    let tail = [];
    if (sumIdx >= 0) {
      const sp = items[sumIdx].page, sy = items[sumIdx].y;
      const isTail = i => i.page > sp || (i.page === sp && i.y <= sy + 1);
      tail = items.filter(isTail);
      items = items.filter(i => !isTail(i));
    }
    let k = null, c = null, x0 = 0, inHeader = false;
    const dohoda = [], adresa = [];

    const finishHeader = () => {
      if (!k) return;
      const lines = [];
      for (const a of adresa.splice(0)) {
        const l = lines.find(l => l.page === a.page && Math.abs(l.y - a.y) < 3);
        if (l) l.t += ' ' + a.str; else lines.push({ page: a.page, y: a.y, t: a.str });
      }
      k.adresa = lines.map(l => l.t).join(', ');
      const d = dohoda.splice(0).join(' ').trim();
      k.dohoda = d === '-' ? '' : d;
      inHeader = false;
    };

    for (let i = 0; i < items.length; i++) {
      const it = items[i], s = it.str, next = items[i + 1];
      // Záhlaví stránky
      if (s === 'OZ:') { if (next) out.oz = next.str; i++; continue; }
      if (!k && !out.kod && /^(?=.*\d)(?=.*[A-Z])[0-9A-Z]{4,8}$/.test(s)) { out.kod = s; continue; } // kód OZ, např. 13A89
      let m;
      if ((m = s.match(/^Týden:\s*(\d+)/))) { out.tyden = +m[1]; continue; }
      if ((m = s.match(/^Rok:\s*(\d+)/))) { out.rok = +m[1]; continue; }
      if (/^Strana \d+$/.test(s)) continue;

      // Nový klient: „Jméno Příjmení, 64“ a hned za tím „Adresa:“
      if ((m = s.match(/^(.+?),\s*(\d{1,3})$/)) && next && next.str === 'Adresa:') {
        if (inHeader) finishHeader();
        k = { jmeno: m[1].trim(), vek: +m[2], adresa: '', obec: '', telefony: [], dohoda: '',
              stav: '', klientemOd: '', cisloKlienta: '', smlouvy: [] };
        out.klienti.push(k);
        x0 = next.x; inHeader = true; c = null;
        continue;
      }
      if (!k) continue;

      if ((m = s.match(/^Smlouva:\s*(\S+)/))) {
        if (inHeader) finishHeader();
        c = { cislo: m[1], historie: [], _sx: it.x, _sy: it.y, _sp: it.page };
        k.smlouvy.push(c);
        continue;
      }

      if (inHeader) {
        if (['Adresa:', 'Telefony:', 'Dohoda:'].includes(s)) continue;
        if ((m = s.match(/^Důvod stavu:\s*(.*)$/))) { k.stav = m[1]; continue; }
        if ((m = s.match(/^Klientem od:\s*(.*)$/))) { k.klientemOd = m[1]; continue; }
        if ((m = s.match(/^Číslo klienta:\s*(.*)$/))) {
          k.cisloKlienta = m[1] || (next && /^\d+$/.test(next.str) ? (i++, next.str) : '');
          continue;
        }
        const dx = it.x - x0; // vůči popisku „Adresa:“
        if (dx < -10) continue;
        if (dx < 120) { adresa.push(it); continue; }
        if (dx < 195) { if (/^[\d +]{6,}$/.test(s)) k.telefony.push(s.replace(/\s/g, '')); else dohoda.push(s); continue; }
        dohoda.push(s);
        continue;
      }

      if (!c) continue;
      if (s in FIELDS) {
        const [key, type] = FIELDS[s];
        if (next && Math.abs(next.y - it.y) < 3 && next.page === it.page && !isLabel(next.str)) {
          c[key] = type === 'kc' || type === 'n' ? num(next.str) : next.str;
          i++;
        } else c[key] = null;
        continue;
      }
      let hit = false;
      for (const [re, key] of INLINE) {
        if ((m = s.match(re))) { c[key] = m[1].trim(); hit = true; break; }
      }
      if (hit) continue;
      if (s === 'Platební Historie:') { c._hx = it.x; c._h = {}; continue; }
      if (c._h && /^[\d\s-]+$/.test(s) && it.x >= c._hx - 6 && it.x < c._hx + 150) {
        const key = it.page + ':' + Math.round(it.y);
        c._h[key] = ((c._h[key] || '') + ' ' + s).trim();
        continue;
      }
      // Značky na řádku smlouvy: vpravo nabídka (REF = refík, SOU = souběh), OBM30/50, uprostřed II./III./UD
      if (it.page === c._sp && Math.abs(it.y - c._sy) < 3) {
        const dx = it.x - c._sx;
        if (dx >= 465) { c.nabidka = s; continue; }
        if (dx >= 430) { c.obm = s; continue; }
        if (dx >= 360) { c.oznaceni = s; continue; }
      }
      // ostatní (např. „0“ vpravo u historie) ukládáme jako poznámku
      c.znacky = ((c.znacky || '') + ' ' + s).trim();
    }
    if (inHeader) finishHeader();

    // Souhrn a seznamy na konci kolekťáku
    const t = tail.map(i => i.str).join(' ');
    const sekce = (od, doo) => {
      const a = t.indexOf(od); if (a < 0) return [];
      const b = doo ? t.indexOf(doo, a + od.length) : -1;
      const part = t.slice(a + od.length, b > a ? b : undefined);
      const rows = [];
      const re = /([^\d,]+?),\s*([^\d]+?)\s+(\d{2}-\d{6})\s+(\d{2}\.\d{2}\.\d{4})\s+(\d{2}\.\d{2}\.\d{4})/g;
      let r;
      while ((r = re.exec(part))) rows.push({ jmeno: (r[2].trim() + ' ' + r[1].trim().split(' ').pop()).trim(), cislo: r[3], datum: r[4], posledniPlatba: r[5] });
      return rows;
    };
    // Sumarizace (souhrn firmy) – převezmeme hodnoty tak, jak jsou
    const sumText = t.split('Doplacené smlouvy')[0];
    const g = re => { const m = sumText.match(re); return m ? m[1].trim() : null; };
    if (sumText.includes('Sumarizace')) out.sumarizace = {
      splatka: num(g(/Splátka:\s*(-?[\d\s]+)\s*Kč/)), zbyva: num(g(/Zbývá splatit:\s*(-?[\d\s]+)\s*Kč/)),
      pocetSmluv: num(g(/Počet smluv:\s*(\d+)/)), vybrat: num(g(/Vybrat:\s*(-?[\d\s]+)\s*Kč/)),
      nedoplatek: num(g(/Nedoplatek:\s*(-?[\d\s]+)\s*Kč/)), kategorie: g(/Kategorie:\s*(\S+)/),
      kvalita: g(/v %\s*([\d,]+\s*%)/), podKvalitou: g(/v %\s*[\d,]+\s*%\s*(\d+)/), podKvalitouPct: g(/v %\s*[\d,]+\s*%\s*\d+\s*([\d,]+\s*%)/),
    };
    out.doplacene = sekce('Doplacené smlouvy', 'Smlouvy 3 měsíce bez platby');
    out.bezPlatby3m = sekce('Smlouvy 3 měsíce bez platby');

    for (const kl of out.klienti) {
      // obec = poslední řádek adresy (část obce), PSČ + město předtím
      const parts = kl.adresa.split(', ');
      const psc = parts.find(p => /^\d{5}\s/.test(p));
      kl.obec = parts[parts.length - 1] || (psc ? psc.replace(/^\d{5}\s/, '') : '');
      for (const s of kl.smlouvy) {
        s.vyplatniDen = num(s.vyplatniDen);
        if (s.posledniPlatba === '') s.posledniPlatba = null;
        s.historie = s._h ? Object.values(s._h).map(v => (v.match(/\d+/g) || []).map(Number)) : [];
        delete s._h; delete s._hx; s.pos = { page: s._sp, x: Math.round(s._sx * 10) / 10, y: Math.round(s._sy * 10) / 10 }; delete s._sx; delete s._sy; delete s._sp;
      }
    }
    return out;
  }

  async function readKolektakPdf(pdfjs, data) {
    const doc = await pdfjs.getDocument({ data }).promise;
    const items = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      for (const it of tc.items) items.push({ str: it.str, x: it.transform[4], y: it.transform[5], page: p });
    }
    const meta = await doc.getMetadata().catch(() => null);
    const res = parseKolektakItems(items);
    res.vytvoreno = meta && meta.info && meta.info.CreationDate || null;
    res.stran = doc.numPages;
    return res;
  }

  root.Kolektak = { parseKolektakItems, readKolektakPdf, num };
  if (typeof module !== 'undefined') module.exports = root.Kolektak;
})(typeof window !== 'undefined' ? window : globalThis);
