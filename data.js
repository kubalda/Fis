// Ukázková (vymyšlená) data se strukturou podle PDF. Platby: datum poslední platby + částky z „Platební historie“.
const SEED = {
  klienti: [
    {
      jmeno: 'Jana Nováková', vek: 70, obec: 'Lhota', adresa: 'Hlavní 1, 500 01 Lhota',
      klientemOd: '7.12.2023', cisloKlienta: '100001', telefony: ['600000001', '700000001'],
      dohoda: 'Ukázková poznámka k dohodě',
      smlouvy: [
        { cislo: '99-002747', datum: '1.9.2026', typ: 'OBN 14-20', celkem: 37240, zbyva: 29180, splatka: 2660,
          sleva: 4200, nedoplatek: 2740, vyplatniDen: 15,
          platby: [{ datum: '22.10.2026', castka: 2700 }, { datum: '19.11.2026', castka: 2660 }] },
      ],
    },
    {
      jmeno: 'Marie Svobodová', vek: 65, obec: 'Dolní Ves', adresa: '2, 500 02 Dolní Ves',
      klientemOd: '11.6.2026', cisloKlienta: '100002', telefony: ['730000002'], dohoda: '',
      smlouvy: [
        { cislo: '99-003312', datum: '8.6.2026', typ: 'ND 14-18', celkem: 33516, zbyva: 19316, splatka: 0,
          sleva: 2892, nedoplatek: 2230, vyplatniDen: 15,
          platby: [{ datum: '29.10.2026', castka: 2000 }, { datum: '26.11.2026', castka: 1700 }] },
        { cislo: '99-002577', datum: '26.10.2026', typ: 'SOU 14-07', celkem: 13034, zbyva: 12034, splatka: 0,
          sleva: 1470, nedoplatek: 69, vyplatniDen: 15,
          platby: [{ datum: '26.11.2026', castka: 1000 }] },
      ],
    },
    {
      jmeno: 'Eva Dvořáková', vek: 60, obec: 'Horní Ves', adresa: '3, 500 03 Horní Ves',
      klientemOd: '20.7.2012', cisloKlienta: '100003', telefony: ['600000003'], dohoda: '',
      smlouvy: [
        { cislo: '99-004419', datum: '26.6.2026', typ: 'REF 14-29', celkem: 53998, zbyva: 33998, splatka: 0,
          sleva: 5058, nedoplatek: 715, vyplatniDen: 15,
          platby: [{ datum: '22.10.2026', castka: 4000 }, { datum: '19.11.2026', castka: 4000 }] },
        { cislo: '99-002582', datum: '2.11.2026', typ: 'REF 14-50', celkem: 93100, zbyva: 86100, splatka: 6650,
          sleva: 10500, nedoplatek: 7000, vyplatniDen: 15,
          platby: [{ datum: '19.11.2026', castka: 7000 }] },
      ],
    },
  ],
};
