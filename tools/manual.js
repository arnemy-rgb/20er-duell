// Von Hand recherchierte Listen. Länder werden über ISO-Codes (cca3) referenziert,
// Namen, Aliase und Länder-Hinweise ergänzt build-lists.js automatisch.
// Format Rangliste: [cca3, Wert]  ·  Format Menge: cca3

module.exports = {
  // ---------- Politik & Bündnisse ----------
  nato: {
    n: 'NATO-Mitgliedstaaten', d: 1, cat: 'Politik & Bündnisse', type: 'set',
    src: 'NATO (nato.int), Mitgliederliste; abgeglichen mit vajiramandravi.com', y: 2026,
    desc: 'Alle 32 Mitgliedstaaten der NATO. Jüngstes Mitglied: Schweden (2024).',
    // Beitrittsjahr als Zusatzhinweis
    items: { BEL: 1949, CAN: 1949, DNK: 1949, FRA: 1949, ISL: 1949, ITA: 1949, LUX: 1949, NLD: 1949, NOR: 1949, PRT: 1949, GBR: 1949, USA: 1949,
      GRC: 1952, TUR: 1952, DEU: 1955, ESP: 1982, CZE: 1999, HUN: 1999, POL: 1999, BGR: 2004, EST: 2004, LVA: 2004, LTU: 2004, ROU: 2004,
      SVK: 2004, SVN: 2004, ALB: 2009, HRV: 2009, MNE: 2017, MKD: 2020, FIN: 2023, SWE: 2024 },
    extra: (y) => [{ t: 'nato', x: y === 1949 ? 'Gründungsmitglied der NATO (1949)' : 'Trat der NATO nach 1949 bei' }],
    jextra: (y) => [{ t: 'natoyear', x: 'Beitritt zur NATO im Jahr ' + y }]
  },
  monarchie: {
    n: 'Staaten mit Monarchie', d: 0, cat: 'Politik & Bündnisse', type: 'set',
    src: 'Wikipedia: List of current monarchies (Stand 2026)', y: 2026,
    desc: '43 souveräne Staaten mit einem Monarchen als Staatsoberhaupt, inkl. der 15 Commonwealth Realms und der Wahlmonarchie Vatikanstadt. Andorra zählt als Kofürstentum.',
    items: ['ATG', 'AUS', 'BHS', 'BLZ', 'CAN', 'GRD', 'JAM', 'NZL', 'PNG', 'KNA', 'LCA', 'VCT', 'SLB', 'TUV', 'GBR', 'AND', 'BEL', 'DNK', 'LUX', 'NLD', 'NOR', 'ESP', 'SWE', 'LIE', 'MCO',
      'BRN', 'OMN', 'SAU', 'ARE', 'QAT', 'BHR', 'JOR', 'KWT', 'MYS', 'MAR', 'BTN', 'KHM', 'JPN', 'THA', 'TON', 'SWZ', 'LSO', 'VAT'],
    realms: ['ATG', 'AUS', 'BHS', 'BLZ', 'CAN', 'GRD', 'JAM', 'NZL', 'PNG', 'KNA', 'LCA', 'VCT', 'SLB', 'TUV', 'GBR']
  },
  linksverkehr: {
    n: 'Staaten mit Linksverkehr', d: 0, cat: 'Natur & Lage', type: 'set',
    src: 'ADAC: Länder mit Linksverkehr; abgeglichen mit Wikipedia: Left- and right-hand traffic (beide 54 Staaten)', y: 2026,
    desc: 'Souveräne Staaten, in denen landesweit links gefahren wird. Abhängige Gebiete (z. B. Hongkong, Macau) zählen nicht, Bolivien (nur Yungas-Straße) ebenfalls nicht.',
    items: ['GBR', 'IRL', 'MLT', 'CYP', 'BWA', 'KEN', 'LSO', 'MWI', 'MUS', 'MOZ', 'NAM', 'ZMB', 'SYC', 'ZWE', 'ZAF', 'SWZ', 'TZA', 'UGA',
      'ATG', 'BHS', 'BRB', 'DMA', 'GRD', 'JAM', 'KNA', 'LCA', 'VCT', 'TTO', 'GUY', 'SUR',
      'BGD', 'BTN', 'BRN', 'IND', 'IDN', 'JPN', 'MYS', 'MDV', 'NPL', 'TLS', 'PAK', 'SGP', 'LKA', 'THA',
      'AUS', 'FJI', 'KIR', 'NRU', 'NZL', 'PNG', 'SLB', 'WSM', 'TON', 'TUV']
  },
  sowjet: {
    n: 'Nachfolgestaaten der Sowjetunion', d: 2, cat: 'Geschichte', type: 'set',
    src: 'Allgemein anerkannt: die 15 Unionsrepubliken der UdSSR', y: 1991,
    desc: 'Die 15 heutigen Staaten, die bis 1991 Unionsrepubliken der UdSSR waren. Bewusst nicht auf 20 erweitert.',
    items: ['RUS', 'UKR', 'BLR', 'MDA', 'EST', 'LVA', 'LTU', 'GEO', 'ARM', 'AZE', 'KAZ', 'UZB', 'TKM', 'KGZ', 'TJK']
  },
  mittelmeer: {
    n: 'Mittelmeer-Anrainerstaaten', d: 1, cat: 'Natur & Lage', type: 'set',
    src: 'Gängige Abgrenzung (Mittelmeer inkl. Adria, Ägäis, Ionisches und Tyrrhenisches Meer)', y: 2026,
    desc: '21 souveräne Staaten mit Küste am Mittelmeer oder seinen Nebenmeeren (Adria, Ägäis usw.). Schwarzes Meer und Marmarameer zählen nicht. Palästina (Gazastreifen) ist nach unserer Staatendefinition nicht enthalten.',
    items: ['ESP', 'FRA', 'MCO', 'ITA', 'MLT', 'SVN', 'HRV', 'BIH', 'MNE', 'ALB', 'GRC', 'TUR', 'CYP', 'SYR', 'LBN', 'ISR', 'EGY', 'LBY', 'TUN', 'DZA', 'MAR']
  },

  // ---------- Sport ----------
  wm2026: {
    n: 'Teilnehmer der Fußball-WM 2026', d: 1, cat: 'Sport', type: 'set',
    src: 'goal.com (1. April 2026) und mappr.co, beide 48 Teams mit identischer Verbandszuordnung', y: 2026,
    desc: 'Alle 48 qualifizierten Nationalmannschaften der WM 2026 in Kanada, Mexiko und den USA. England und Schottland treten separat an.',
    // cca3 bzw. eigener Schlüssel, Konföderation
    items: { CAN: 'CONCACAF', MEX: 'CONCACAF', USA: 'CONCACAF', CUW: 'CONCACAF', HTI: 'CONCACAF', PAN: 'CONCACAF',
      JPN: 'AFC', IRN: 'AFC', UZB: 'AFC', KOR: 'AFC', JOR: 'AFC', AUS: 'AFC', QAT: 'AFC', SAU: 'AFC', IRQ: 'AFC',
      NZL: 'OFC',
      ARG: 'CONMEBOL', BRA: 'CONMEBOL', ECU: 'CONMEBOL', URY: 'CONMEBOL', PRY: 'CONMEBOL', COL: 'CONMEBOL',
      MAR: 'CAF', TUN: 'CAF', EGY: 'CAF', DZA: 'CAF', GHA: 'CAF', CPV: 'CAF', ZAF: 'CAF', SEN: 'CAF', CIV: 'CAF', COD: 'CAF',
      ENG: 'UEFA', SCO: 'UEFA', FRA: 'UEFA', HRV: 'UEFA', PRT: 'UEFA', NOR: 'UEFA', DEU: 'UEFA', NLD: 'UEFA', AUT: 'UEFA', BEL: 'UEFA',
      ESP: 'UEFA', CHE: 'UEFA', SWE: 'UEFA', TUR: 'UEFA', CZE: 'UEFA', BIH: 'UEFA' }
  },

  // ---------- Wirtschaft ----------
  militaer: {
    n: 'Höchste Militärausgaben', d: 1, cat: 'Wirtschaft', type: 'rank', u: 'Mrd. US-$',
    src: 'SIPRI Fact Sheet „Trends in World Military Expenditure, 2025“ (April 2026; Plätze 1–15 direkt aus dem Faktenblatt, 16–20 aus der SIPRI-Datenbank via Wikipedia)', y: 2025,
    desc: 'Staaten nach Militärausgaben 2025 in aktuellen US-Dollar.',
    items: [['USA', 954.0], ['CHN', 336.0], ['RUS', 190.0], ['DEU', 114.0], ['IND', 92.1], ['GBR', 89.0], ['UKR', 84.1], ['SAU', 83.2], ['FRA', 68.0], ['JPN', 62.2],
      ['ISR', 48.3], ['ITA', 48.1], ['KOR', 47.8], ['POL', 46.8], ['ESP', 40.2], ['CAN', 37.5], ['AUS', 35.3], ['TUR', 30.0], ['NLD', 28.9], ['DZA', 25.4]]
  },
  bip: {
    n: 'Größte Volkswirtschaften (BIP nominal)', d: 1, cat: 'Wirtschaft', type: 'rank', u: 'Mrd. US-$',
    src: 'IMF World Economic Outlook, Oktober 2025 (Schätzung für 2026), via Wikipedia; Plätze 1–4 und Indiens Platz durch IMF-Ausblick Oktober 2026 bestätigt', y: 2026,
    desc: 'Staaten nach nominalem Bruttoinlandsprodukt in US-Dollar (nicht Kaufkraftparität), IMF-Schätzung für 2026.',
    items: [['USA', 32384], ['CHN', 20852], ['DEU', 5453], ['JPN', 4379], ['GBR', 4265], ['IND', 4153], ['FRA', 3596], ['ITA', 2738], ['RUS', 2656], ['BRA', 2636],
      ['CAN', 2507], ['AUS', 2124], ['MEX', 2121], ['ESP', 2091], ['KOR', 1931], ['TUR', 1640], ['IDN', 1540], ['NLD', 1450], ['SAU', 1389], ['CHE', 1147]]
  },
  unesco: {
    n: 'Meiste UNESCO-Welterbestätten', d: 1, cat: 'Kultur', type: 'rank', u: 'Welterbestätten',
    src: 'UNESCO-Welterbeliste nach der 48. Sitzung (Juli 2026); via statranker.org, abgeglichen mit businesstoday.in', y: 2026,
    desc: 'Staaten nach Anzahl der Welterbestätten (inkl. grenzüberschreitender Stätten). Gleichstände teilen sich einen Rang.',
    items: [['ITA', 62], ['CHN', 61], ['FRA', 56], ['DEU', 55], ['ESP', 50], ['IND', 45], ['MEX', 36], ['GBR', 35], ['RUS', 33], ['IRN', 30],
      ['JPN', 27], ['USA', 27], ['BRA', 26], ['CAN', 22], ['TUR', 22], ['AUS', 21], ['GRC', 21], ['POL', 18], ['CZE', 17], ['PRT', 17], ['KOR', 17]]
  },

  // ---------- Natur (eigene Einträge, keine Länder) ----------
  achttausender: {
    n: 'Die Achttausender', d: 1, cat: 'Natur & Lage', type: 'rank', u: 'm',
    src: 'Allgemein anerkannte Liste der 14 Achttausender (Höhen nach gängigen Vermessungen, Everest 2020)', y: 2020,
    desc: 'Die 14 Berge über 8.000 m mit ausreichender Eigenständigkeit. Bewusst nicht auf 20 erweitert, weil die Plätze danach je nach Prominenz-Kriterium stark schwanken.',
    items: [
      ['Mount Everest', ['Everest', 'Chomolungma', 'Sagarmatha', 'Qomolangma'], 8849, 'Himalaya', ['NPL', 'CHN']],
      ['K2', ['Chogori', 'Mount Godwin-Austen'], 8611, 'Karakorum', ['PAK', 'CHN']],
      ['Kangchendzönga', ['Kangchenjunga', 'Kanchenjunga', 'Kangchendzonga'], 8586, 'Himalaya', ['NPL', 'IND']],
      ['Lhotse', [], 8516, 'Himalaya', ['NPL', 'CHN']],
      ['Makalu', [], 8485, 'Himalaya', ['NPL', 'CHN']],
      ['Cho Oyu', ['Cho Oyo'], 8188, 'Himalaya', ['NPL', 'CHN']],
      ['Dhaulagiri', ['Dhaulagiri I'], 8167, 'Himalaya', ['NPL']],
      ['Manaslu', [], 8163, 'Himalaya', ['NPL']],
      ['Nanga Parbat', [], 8126, 'Himalaya', ['PAK']],
      ['Annapurna', ['Annapurna I'], 8091, 'Himalaya', ['NPL']],
      ['Gasherbrum I', ['Hidden Peak', 'Gasherbrum 1'], 8080, 'Karakorum', ['PAK', 'CHN']],
      ['Broad Peak', [], 8051, 'Karakorum', ['PAK', 'CHN']],
      ['Gasherbrum II', ['Gasherbrum 2'], 8035, 'Karakorum', ['PAK', 'CHN']],
      ['Shishapangma', ['Xixabangma', 'Shisha Pangma'], 8027, 'Himalaya', ['CHN']]
    ]
  },
  inseln: {
    n: 'Größte Inseln der Welt', d: 0, cat: 'Natur & Lage', type: 'rank', u: 'km²',
    src: 'Wikipedia: List of islands by area (Stand März 2026)', y: 2026,
    desc: 'Die 20 größten Inseln nach Fläche der Hauptinsel. Australien gilt als Kontinent und zählt nicht.',
    items: [
      ['Grönland', ['Greenland', 'Kalaallit Nunaat'], 2130800, 'Nordatlantik / Arktis', ['DNK'], 'gehört politisch zu Dänemark'],
      ['Neuguinea', ['New Guinea', 'Neu-Guinea'], 785753, 'Westpazifik', ['IDN', 'PNG']],
      ['Borneo', ['Kalimantan'], 748168, 'Südostasien', ['IDN', 'MYS', 'BRN'], 'einzige Insel, die sich drei Staaten teilen'],
      ['Madagaskar', ['Madagascar'], 587041, 'Indischer Ozean', ['MDG']],
      ['Baffininsel', ['Baffin Island', 'Baffin'], 507451, 'Kanadisch-arktischer Archipel', ['CAN']],
      ['Sumatra', [], 443065, 'Südostasien', ['IDN']],
      ['Honshu', ['Honshū'], 227938, 'Ostasien', ['JPN'], 'Hauptinsel mit Tokio'],
      ['Victoriainsel', ['Victoria Island', 'Victoria-Insel'], 217291, 'Kanadisch-arktischer Archipel', ['CAN']],
      ['Großbritannien', ['Great Britain', 'Britannien'], 209331, 'Nordwesteuropa', ['GBR']],
      ['Ellesmere-Insel', ['Ellesmere Island', 'Ellesmere'], 196236, 'Kanadisch-arktischer Archipel', ['CAN']],
      ['Sulawesi', ['Celebes'], 180681, 'Südostasien', ['IDN']],
      ['Südinsel', ['South Island', 'Te Waipounamu'], 145836, 'Südpazifik', ['NZL']],
      ['Java', [], 138794, 'Südostasien', ['IDN'], 'bevölkerungsreichste Insel der Welt'],
      ['Nordinsel', ['North Island', 'Te Ika-a-Māui'], 111583, 'Südpazifik', ['NZL']],
      ['Luzon', [], 109965, 'Südostasien', ['PHL'], 'Hauptinsel mit Manila'],
      ['Neufundland', ['Newfoundland'], 108860, 'Nordatlantik', ['CAN']],
      ['Kuba', ['Cuba'], 105806, 'Karibik', ['CUB']],
      ['Island', ['Iceland'], 101826, 'Nordatlantik', ['ISL']],
      ['Mindanao', [], 97530, 'Südostasien', ['PHL']],
      ['Irland', ['Ireland', 'Éire'], 84421, 'Nordwesteuropa', ['IRL', 'GBR'], 'geteilt zwischen zwei Staaten']
    ]
  },
  usstaaten: {
    n: 'Größte US-Bundesstaaten (Fläche)', d: 1, cat: 'Fläche', type: 'rank', u: 'km²',
    src: 'U.S. Census Bureau (Gesamtfläche inkl. Wasser), via Wikipedia: List of U.S. states and territories by area', y: 2010,
    desc: 'Die 40 flächengrößten der 50 US-Bundesstaaten nach Gesamtfläche inkl. Wasserflächen.',
    // Name, Aliase, Fläche, Census-Region
    items: [
      ['Alaska', [], 1723337, 'W'], ['Texas', [], 695662, 'S'], ['Kalifornien', ['California'], 423967, 'W'], ['Montana', [], 380831, 'W'],
      ['New Mexico', ['Neumexiko'], 314917, 'W'], ['Arizona', [], 295234, 'W'], ['Nevada', [], 286380, 'W'], ['Colorado', ['Kolorado'], 269601, 'W'],
      ['Oregon', [], 254799, 'W'], ['Wyoming', [], 253335, 'W'], ['Michigan', [], 250487, 'M'], ['Minnesota', [], 225163, 'M'], ['Utah', [], 219882, 'W'],
      ['Idaho', [], 216443, 'W'], ['Kansas', [], 213100, 'M'], ['Nebraska', [], 200330, 'M'], ['South Dakota', ['Süddakota', 'Süd-Dakota'], 199729, 'M'],
      ['Washington', ['Washington State'], 184661, 'W'], ['North Dakota', ['Norddakota', 'Nord-Dakota'], 183108, 'M'], ['Oklahoma', [], 181037, 'S'],
      ['Missouri', [], 180540, 'M'], ['Florida', [], 170312, 'S'], ['Wisconsin', [], 169635, 'M'], ['Georgia', [], 153910, 'S'], ['Illinois', [], 149995, 'M'],
      ['Iowa', [], 145746, 'M'], ['New York', ['New York State'], 141297, 'N'], ['North Carolina', ['Nord-Carolina', 'Nordkarolina'], 139391, 'S'],
      ['Arkansas', [], 137732, 'S'], ['Alabama', [], 135767, 'S'], ['Louisiana', [], 135659, 'S'], ['Mississippi', [], 125438, 'S'],
      ['Pennsylvania', ['Pennsylvanien'], 119280, 'N'], ['Ohio', [], 116098, 'M'], ['Virginia', ['Virginien'], 110787, 'S'], ['Tennessee', [], 109153, 'S'],
      ['Kentucky', [], 104656, 'S'], ['Indiana', [], 94326, 'M'], ['Maine', [], 91633, 'N'], ['South Carolina', ['Süd-Carolina', 'Südkarolina'], 82933, 'S']
    ]
  }
};
