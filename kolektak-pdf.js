// Vytvoření kolekťáku jako PDF ve stejném rozložení, jaké posílá firma.
// Do pravého políčka u každé smlouvy se zapíše, kolik se za zvolený týden vybralo.
// Souřadnice jsou v bodech (pt) na stránce Letter 612 × 792, y = účaří textu měřené shora.
(function (root) {
  const PAGE_W = 612, PAGE_H = 792, TOP_FIRST = 64, TOP_NEXT = 40, BOTTOM = 735;
  const X = { l1: 49, v1: 128, l2: 219, l2b: 215, v2: 280, l3: 344, l3b: 342, box: 523, mark: 529, obm: 496, left: 47, right: 553 };
  const VLINES = [212, 340, 494, 552];
  const SMALL = 7.5;

  const kc = n => n == null ? '' : num(n) + ' Kč';
  const num = n => {
    const neg = n < 0, s = String(Math.round(Math.abs(n)));
    return (neg ? '-' : '') + s.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  };
  const pct = n => n == null ? '' : n.toFixed(2).replace('.', ',') + ' %';

  function vytvor(jsPDF, fonts, opt) {
    // opt: { kolektak, klienti, vybrano(cislo) -> Kč, tydenText }
    const doc = new jsPDF({ unit: 'pt', format: 'letter' });
    doc.addFileToVFS('LS-R.ttf', fonts.regular); doc.addFont('LS-R.ttf', 'LS', 'normal');
    doc.addFileToVFS('LS-B.ttf', fonts.bold); doc.addFont('LS-B.ttf', 'LS', 'bold');
    let page = 1;
    const t = (x, y, s, o = {}) => {
      if (s == null || s === '') return;
      doc.setFont('LS', o.bold ? 'bold' : 'normal'); doc.setFontSize(o.size || SMALL);
      doc.text(String(s), x, y, o.align ? { align: o.align } : undefined);
    };
    const dash = (x1, y1, x2, y2) => { doc.setLineDashPattern([2, 2], 0); doc.setLineWidth(0.5); doc.line(x1, y1, x2, y2); doc.setLineDashPattern([], 0); };
    const solid = (x1, y1, x2, y2, w = 1) => { doc.setLineWidth(w); doc.line(x1, y1, x2, y2); };
    const footer = () => t(PAGE_W / 2, 752, 'Strana ' + page, { align: 'center' });

    // záhlaví první stránky
    const k0 = opt.kolektak || {};
    t(18, 41, 'OZ:', { size: 11 }); t(47, 41, k0.oz || '', { size: 11 });
    t(206, 41, k0.kod || '', { size: 9 });
    if (opt.tydenText) t(262, 41, 'vybráno ' + opt.tydenText, { size: 8 });
    t(444, 41, 'Týden:  ' + (k0.tyden ?? ''), { size: 9 }); t(496, 41, 'Rok:  ' + (k0.rok ?? ''), { size: 9 });

    let y = TOP_FIRST;
    let celkemVybrano = 0, pocetVybranych = 0;

    for (const k of opt.klienti) {
      doc.setFont('LS', 'normal'); doc.setFontSize(SMALL);
      const dohoda = k.dohoda ? doc.splitTextToSize(k.dohoda, 135) : ['-'];
      const adresa = String(k.adresa || '').split(', ');
      const hlavaVyska = Math.max(57, 14 + 9 * Math.max(dohoda.length, adresa.length, (k.telefony || []).length) + 12);
      const vyska = hlavaVyska + 85 * k.smlouvy.length - 16;
      if (y + vyska > BOTTOM && y > TOP_NEXT + 1) { footer(); doc.addPage('letter'); page++; y = TOP_NEXT; }

      // hlavička klienta
      solid(X.left, y - 13, X.right, y - 13, 1);
      t(X.l1, y, k.jmeno + (k.vek != null ? ', ' + String(k.vek).padStart(2, '0') : ''), { bold: true, size: 10.5 });
      t(215, y - 2, 'Adresa:', { bold: true }); t(342, y - 2, 'Telefony:', { bold: true }); t(417, y - 2, 'Dohoda:', { bold: true });
      adresa.forEach((a, i) => t(215 + (i === adresa.length - 1 && i > 0 ? 2 : 0), y + 14 + 9 * i, a));
      (k.telefony || []).forEach((p, i) => t(342, y + 14 + 9 * i, p));
      dohoda.forEach((d, i) => t(417, y + 14 + 9 * i, d));
      t(X.l1, y + 23, 'Důvod stavu: ' + (k.stav || ''));
      t(X.l1, y + 32, 'Klientem od: ' + (k.klientemOd || ''));
      t(X.l1, y + 41, 'Číslo klienta:'); t(99, y + 41, k.cisloKlienta || '');

      let ys = y + hlavaVyska;
      for (const c of k.smlouvy) {
        t(X.l1, ys, 'Smlouva: ' + c.cislo);
        t(217, ys, 'Datum: ' + (c.datum || ''));
        t(X.l3, ys, 'Typ půjčky: ' + (c.typ || '') + (c.oznaceni ? '   ' + c.oznaceni : ''));
        if (c.obm) t(X.obm, ys, c.obm);
        if (c.nabidka) t(X.mark, ys, c.nabidka);
        dash(X.left, ys + 5, X.right, ys + 5);
        const r = i => ys + 17 + 13 * i;
        const hist = c.historie || [];
        const radky = [
          ['Celkem:', kc(c.celkem), 'Nedoplatek:', kc(c.nedoplatek), 'Platební Historie:'],
          ['Zbýva splatit:', kc(c.zbyva), 'Po splatnosti:', c.poSplatnosti ?? '', hist[0] ? hist[0].join(' - ') : ''],
          ['Splátka:', kc(c.splatka), 'Kvalita:', pct(c.kvalita), hist[1] ? hist[1].join(' - ') : ''],
          ['Sleva:', kc(c.sleva), 'Vybrat:', kc(c.vybrat), c.posledniPlatba ? 'Datum poslední platby: ' + c.posledniPlatba : 'Datum poslední platby:'],
          ['Zůstatek po slevě:', kc(c.zustatekPoSleve), 'Uvěrový rámec:', kc(c.uverovyRamec), 'Výplatní den: ' + (c.vyplatniDen ?? '')],
        ];
        radky.forEach((rw, i) => {
          t(X.l1, r(i), rw[0]); t(X.v1, r(i), rw[1]);
          t(i === 4 ? X.l2b : X.l2, r(i), rw[2]); t(X.v2, r(i), rw[3]);
          t(i === 1 || i === 2 || i === 4 ? X.l3b : X.l3, r(i), rw[4]);
        });
        dash(X.left, r(3) + 4, X.right, r(3) + 4);
        dash(X.left, r(4) + 4, X.right, r(4) + 4);
        VLINES.forEach(x => dash(x, ys + 5, x, r(4) + 4));
        // políčko vpravo: kolik se za týden vybralo
        const v = opt.vybrano(c.cislo) || 0;
        if (v > 0) { celkemVybrano += v; pocetVybranych++; }
        t(X.box, r(1) + 1, num(v), { bold: true, size: v > 0 ? 10 : 8, align: 'center' });
        ys += 85;
      }
      y = ys - 85 + 17 + 13 * 4 + 38;
    }

    // souhrn
    const sm = opt.klienti.flatMap(k => k.smlouvy);
    const sum = f => sm.reduce((s, c) => s + (c[f] || 0), 0);
    if (y + 115 > BOTTOM) { footer(); doc.addPage('letter'); page++; y = TOP_NEXT; }
    const sz = k0.sumarizace || {};
    const val = (a, b) => a != null ? a : b;
    const top = y - 20;
    doc.setLineWidth(0.8); doc.rect(45, top, 520, 128);
    solid(45, top + 18, 565, top + 18, 0.8);
    t(PAGE_W / 2 - 1, top + 13, 'Sumarizace', { size: 10, align: 'center' });
    t(48, top + 34, 'Splátka:', { size: 9 }); t(110, top + 34, kc(val(sz.splatka, sum('splatka'))), { size: 9 });
    t(220, top + 34, 'Zbývá splatit:  ' + kc(val(sz.zbyva, sum('zbyva'))), { size: 9 });
    t(430, top + 34, 'Počet smluv: ' + val(sz.pocetSmluv, sm.length), { size: 9 });
    t(48, top + 52, 'Vybrat:', { size: 9 }); t(110, top + 52, sz.vybrat != null ? kc(sz.vybrat) : '', { size: 9 });
    t(220, top + 52, 'Nedoplatek:  ' + kc(val(sz.nedoplatek, sum('nedoplatek'))), { size: 9 });
    if (sz.kategorie) t(430, top + 52, 'Kategorie: ' + sz.kategorie, { size: 9 });
    solid(45, top + 62, 565, top + 62, 0.8);
    [[128, 'Kvalita půjček', sz.kvalita], [306, 'Počet půjček pod kvalitou 70%', sz.podKvalitou], [480, 'Počet půjček pod kvalitou 70% v %', sz.podKvalitouPct]]
      .forEach(([x, l, v]) => { t(x, top + 76, l, { size: 8.5, align: 'center' }); t(x, top + 90, v || '', { size: 8.5, align: 'center' }); });
    [218, 394].forEach(x => solid(x, top + 62, x, top + 98, 0.8));
    solid(45, top + 98, 565, top + 98, 0.8);
    t(48, top + 116, 'Vybráno za týden' + (opt.tydenText ? ' (' + opt.tydenText + ')' : '') + ':', { size: 9, bold: true });
    t(330, top + 116, kc(celkemVybrano), { size: 11, bold: true });
    t(430, top + 116, 'Smluv s výběrem: ' + pocetVybranych, { size: 9 });
    footer();
    return doc.output('arraybuffer');
  }

  root.KolektakPdf = { vytvor };
})(typeof window !== 'undefined' ? window : globalThis);
