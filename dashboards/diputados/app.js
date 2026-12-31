/* ============================================================
   Congress dashboard: voting alignment in Mexico's Chamber of Deputies and Senate
   Every chart, map, table and number card is a picture in img/. This file only chooses which picture to show.
   It holds no figures of any party, state or member. Works from GitHub Pages or from disk, with no libraries.
   ============================================================ */
(function () {
  'use strict';
  const D = window.Dash, $ = (s) => document.querySelector(s), V = '?v=20261231-v8';
  // colours of the parties, for the legend of the map
  const COL = { PAN: '#3A7BD5', PRI: '#2DA06A', PRD: '#E6B83A', MORENA: '#B2385C', PVEM: '#8FD05A', PT: '#D9533A', MC: '#F08A3C', Other: '#8A847B' };
  const PARTIES = ['PAN', 'PRI', 'PRD', 'MORENA', 'PVEM', 'PT', 'MC'];
  const TERMS = [[58, 'LVIII', '2000–2003', 'PAN'], [59, 'LIX', '2003–2006', 'PAN'], [60, 'LX', '2006–2009', 'PAN'], [61, 'LXI', '2009–2012', 'PAN'], [62, 'LXII', '2012–2015', 'PRI'], [63, 'LXIII', '2015–2018', 'PRI'], [64, 'LXIV', '2018–2021', 'MORENA'], [65, 'LXV', '2021–2024', 'MORENA'], [66, 'LXVI', '2024–2027', 'MORENA']]
    .map(([n, roman, years, gov]) => ({ n, roman, years, gov }));
  // size of the pictures that hold the number cards, and of the panels of the cohesion chart (same numbers as build/layout.json)
  const STATE_CARD = { w: 288, h: 168, cols: 4, rows: 8 }, PARTY_CARD = { w: 236, h: 136 };
  const PANELS = { wide: { left: 44, top: 34, pw: 150, gap: 13, ph: 210, cols: 7, rowGap: 0, pad: 7, bottom: 30 }, narrow: { left: 42, top: 34, pw: 160, gap: 14, ph: 120, cols: 2, rowGap: 62, pad: 8, bottom: 30 } };

  D.strings({
    en: {
      navPubs: 'Publications', navTeach: 'Teaching', navData: 'Data', navDocs: 'Recommendations', navCalc: 'Calculator', navDash: 'Dashboards',
      title: 'Voting alignment in Mexico’s Congress', eyebrow: 'Mexico · Chamber of Deputies and Senate · 2000–2026',
      lede: 'Where each deputy and senator sits on the main voting dimension of every legislature since 2000, estimated from roll-call votes. The dimension shows voting with or against the governing majority, not ideology. Positions compare only inside one chamber and one legislature.',
      chHouse: 'Chamber of Deputies', chSenate: 'Senate', house: 'deputies', senate: 'senators', house1: 'deputy', senate1: 'senator', houseN: 'Chamber of Deputies', senateN: 'Senate',
      tabTerm: 'One legislature', tabCoh: 'Cohesion by party', tabStates: 'States', tabCov: 'Coverage & method',
      legislature: 'Legislature', who: 'Members', whoTit: 'Titulares', whoAll: 'Including suplentes', parties: 'Parties in this legislature', about: 'About this legislature', party: 'Party', state: 'State',
      termTitle: '{r} Legislature · {y}', termSub: 'Opposition to the left, the president’s party ({g}) to the right', termSub62: 'PT and PRD to the left, PAN past the governing PRI to the right',
      dotsNote: 'Each dot is one {m}, the line is the party’s median and the band its middle half. Hollow dots voted the same way, always yes or always no, on every vote used, or sit at the very end of the scale. Groups with fewer than five {ms} with an estimate are left out of the picture, so the total can be a little lower than the count of estimates.',
      ptableNote: 'Scored / roster: {ms} with an estimate, out of those on the roster. The median and the middle half are not shown for groups under five.', ptableStar: ' * Beyond its titulares, this group has fewer than five {ms} with an estimate. They are counted here, but left out of the picture, the median and the middle half.',
      ptableOther: ' Other brings together the smaller parties and the members without a party. Convergencia is there until 2011, when it became Movimiento Ciudadano (MC).',
      legBand: 'middle half of the party', legOne: 'same vote every time, or at the end of the scale', legFew: 'fewer than 10 members with an estimate',
      nSe: 'The standard errors are large in this legislature. Read the order of the parties, not the distances between them.',
      nLive: 'This legislature is still in session. Votes run to December 10, 2026, and the estimates will move as more votes are added.',
      nS59: 'The Senate published votes by name only from February 10, 2005, so these positions rest on 61 roll calls from the end of the legislature.',
      nS62: 'In this legislature the PAN sits past the governing PRI, because the two often voted together against the PRD. The right end is not the president’s side here.',
      measure: 'Measure', mIqr: 'Width of the middle half', mSd: 'Standard deviation', mMed: 'Median position',
      cohIqr: 'How tightly each party votes', cohSd: 'Spread of each party', cohMed: 'Where each party sits',
      subIqr: 'Width of the middle half of the party’s {ms}. 0 means that they all vote alike.', subSd: 'Standard deviation of the positions of the party’s {ms}. 0 means that they all vote alike.', subMed: 'Median position of the party’s {ms}, with the president’s side at the top.',
      subScale: ' The scale is estimated again in every legislature, so compare the parties of one legislature with each other. A change from one legislature to the next can also come from the scale.',
      subMed62: ' In the LXII the PAN sits past the governing PRI.',
      cohNote: 'Point at a party and a legislature, tap it, or choose both above to see the numbers. A legislature with no point has fewer than five members with an estimate.',
      colour: 'Colour the map by', modeParty: 'Largest party', modePos: 'Mean position', pickState: 'Choose a state',
      mapTitle: 'State delegations · {r} Legislature', mapPartyHouse: 'Each state has the colour of the party with most titular deputies with an estimate, paler when that party has less than half.', mapPartySenate: 'Each state has the colour of the party that holds more than half of its seats in the Senate.',
      mapPos: 'Mean position of the state’s titular deputies, from the opposition to the president’s side.',
      stHouse: 'Point at a state, tap it, or choose it from the list. The map counts titular deputies with an estimate, from districts and from party lists. A mean position needs five or more of them.',
      stSenate: 'Point at a state, tap it, or choose it from the list. The map counts one senator per seat of the state: the titular, or the alternate where the titular has no record in that legislature. It leaves out the senators of the national list. Mean positions are not shown, because a state has only three seats.',
      stS65: ' Nayarit and Tamaulipas have four in the LXV because of special elections.',
      tie: 'tie for largest party', opp: 'opposition', gov: 'president’s side', few5: 'fewer than five deputies', Other: 'Other',
      perTerm: 'By legislature', kRows: '{m} records, {l} legislatures', kScored: 'with an estimate ({p}%)', kSupl: 'suplentes among them', kVotes: 'roll calls behind the estimates',
      covNote: 'Same vote: {ms} who voted the same way on every vote used. Median SE: median standard error. ** Still in session, votes to December 10, 2026.', covS: ' The Senate’s LVIII is not here, because it published only totals.',
      altDots: 'Dot plot of the {c}, {r} Legislature, one dot per member in rows by party', altTable: 'Table of the parties of the {c}, {r} Legislature: members with an estimate, median and middle half', altFacts: 'Table with the main facts of the {r} Legislature, {c}', altCoh: '{t}, {c}, one small chart per party', altMap: 'Map of Mexico, {c}, {r} Legislature', altCov: 'Coverage table, {c}', altCard: 'Card with the numbers of {a}, {r} Legislature',
      error: 'A picture could not be loaded. Keep the folder together, or reload the page.',
      method: '<p><strong>What the numbers are.</strong> For each chamber and each legislature separately, the recorded votes are scaled with W-NOMINATE (the wnominate package for R, one dimension). It uses the roll calls with more than 2.5 percent of the votes on the losing side, and the members with 20 votes or more on them. The dimension separates the president’s side from the opposition. It measures voting with or against the governing majority, and it is not a measure of ideology.</p><p><strong>Orientation.</strong> The sign of the dimension is arbitrary, so every legislature is turned to have the president’s party on the right and the opposition on the left. Nothing else is changed. The Senate’s LXII is an exception to how the right end reads: the PAN sits there past the governing PRI.</p><p><strong>Across legislatures and chambers.</strong> The scale is estimated again every time, so a position of 0.4 in one legislature or chamber is not the same as 0.4 in another. The width of a party is measured on that same scale, so it compares best with the other parties of the same legislature.</p><p><strong>Precision.</strong> Nearly every estimate has a standard error, from 51 simulated sets of votes. For almost half of the members it is larger than the spread of scores inside their own party, so small differences between members of one party mean little. The standard errors are largest in the LXIII for deputies, and in the LXIII and the LXV for senators.</p><p><strong>Who is left out.</strong> Members with fewer than 20 votes that can be used, and a few with no votes found. Suplentes, the alternates who took a seat, have votes only from that day on, so fewer of them have an estimate, and they are off by default. The Senate published votes by name only from February 10, 2005, so its estimates start in the LIX. The LXVI is still in session, with votes to December 10, 2026.</p><p><strong>Small groups.</strong> No figure is shown for a group with fewer than five members with an estimate, and their dots are not drawn. When a party has fewer than five members beyond its titulares, the view with suplentes counts them but leaves them out of the picture.</p><p><strong>What is published.</strong> This page has only text and pictures, with no names of members. The data file stays with the author. Data: version 8, December 31, 2026.</p>',
    },
    es: {
      navPubs: 'Publicaciones', navTeach: 'Docencia', navData: 'Datos', navDocs: 'Recomendaciones', navCalc: 'Calculadora', navDash: 'Tableros',
      title: 'Alineamiento de voto en el Congreso de México', eyebrow: 'México · Cámara de Diputados y Senado · 2000–2026',
      lede: 'Dónde se ubica cada diputado y cada senador en la dimensión principal de votación de cada legislatura desde 2000, estimada con las votaciones nominales. La dimensión muestra el voto a favor o en contra de la mayoría en el gobierno, no la ideología. Las posiciones solo se comparan dentro de una misma cámara y una misma legislatura.',
      chHouse: 'Cámara de Diputados', chSenate: 'Senado', house: 'diputados', senate: 'senadores', house1: 'diputado', senate1: 'senador', houseN: 'Cámara de Diputados', senateN: 'Senado',
      tabTerm: 'Una legislatura', tabCoh: 'Cohesión por partido', tabStates: 'Estados', tabCov: 'Cobertura y método',
      legislature: 'Legislatura', who: 'Integrantes', whoTit: 'Titulares', whoAll: 'Con suplentes', parties: 'Partidos en esta legislatura', about: 'Sobre esta legislatura', party: 'Partido', state: 'Estado',
      termTitle: 'Legislatura {r} · {y}', termSub: 'Oposición a la izquierda, partido en la presidencia ({g}) a la derecha', termSub62: 'PT y PRD a la izquierda, PAN más allá del PRI, que gobernaba, a la derecha',
      dotsNote: 'Cada punto es un {m}, la línea es la mediana del partido y la banda su mitad central. Los puntos huecos votaron siempre igual, siempre a favor o siempre en contra, en todas las votaciones usadas, o están en el extremo de la escala. Los grupos con menos de cinco {ms} con estimación no aparecen en la imagen, así que el total puede ser un poco menor que el número de estimaciones.',
      ptableNote: 'Estimados / nómina: {ms} con estimación, entre quienes están en la nómina. La mediana y la mitad central no se muestran para grupos de menos de cinco.', ptableStar: ' * Además de sus titulares, este grupo tiene menos de cinco {ms} con estimación. Se cuentan aquí, pero no entran en la imagen, la mediana ni la mitad central.',
      ptableOther: ' Otros reúne a los partidos más pequeños y a quienes no tienen partido. Convergencia está ahí hasta 2011, cuando pasó a ser Movimiento Ciudadano (MC).',
      legBand: 'mitad central del partido', legOne: 'siempre el mismo voto, o en el extremo de la escala', legFew: 'menos de 10 integrantes con estimación',
      nSe: 'Los errores estándar son grandes en esta legislatura. Lea el orden de los partidos, no las distancias entre ellos.',
      nLive: 'Esta legislatura sigue en curso. Las votaciones llegan al 10 de diciembre de 2026 y las estimaciones cambiarán cuando se sumen más.',
      nS59: 'El Senado publicó votaciones con nombres solo desde el 10 de febrero de 2005, así que estas posiciones se basan en 61 votaciones del final de la legislatura.',
      nS62: 'En esta legislatura el PAN está más allá del PRI, que gobernaba, porque los dos votaron juntos muchas veces contra el PRD. Aquí el extremo derecho no es el lado de la presidencia.',
      measure: 'Medida', mIqr: 'Ancho de la mitad central', mSd: 'Desviación estándar', mMed: 'Posición mediana',
      cohIqr: 'Qué tan unido vota cada partido', cohSd: 'Dispersión de cada partido', cohMed: 'Dónde se ubica cada partido',
      subIqr: 'Ancho de la mitad central de los {ms} del partido. 0 significa que todos votan igual.', subSd: 'Desviación estándar de las posiciones de los {ms} del partido. 0 significa que todos votan igual.', subMed: 'Posición mediana de los {ms} del partido, con el lado de la presidencia arriba.',
      subScale: ' La escala se estima de nuevo en cada legislatura, así que compare entre sí a los partidos de una misma legislatura. Un cambio de una legislatura a la siguiente también puede venir de la escala.',
      subMed62: ' En la LXII el PAN está más allá del PRI, que gobernaba.',
      cohNote: 'Pase el cursor por un partido y una legislatura, tóquelos o elija ambos arriba para ver las cifras. Una legislatura sin punto tiene menos de cinco integrantes con estimación.',
      colour: 'Colorear el mapa por', modeParty: 'Partido mayoritario', modePos: 'Posición media', pickState: 'Elija un estado',
      mapTitle: 'Delegaciones estatales · Legislatura {r}', mapPartyHouse: 'Cada estado tiene el color del partido con más diputados titulares con estimación, más pálido cuando ese partido tiene menos de la mitad.', mapPartySenate: 'Cada estado tiene el color del partido que tiene más de la mitad de sus escaños en el Senado.',
      mapPos: 'Posición media de los diputados titulares del estado, de la oposición al lado de la presidencia.',
      stHouse: 'Pase el cursor por un estado, tóquelo o elíjalo en la lista. El mapa cuenta a los diputados titulares con estimación, de distrito y de lista. La posición media necesita cinco o más.',
      stSenate: 'Pase el cursor por un estado, tóquelo o elíjalo en la lista. El mapa cuenta un senador por escaño del estado: el titular, o el suplente cuando el titular no tiene registro en esa legislatura. No incluye a los senadores de la lista nacional. No se muestran posiciones medias, porque cada estado tiene solo tres escaños.',
      stS65: ' Nayarit y Tamaulipas tienen cuatro en la LXV por elecciones extraordinarias.',
      tie: 'empate en el partido mayoritario', opp: 'oposición', gov: 'lado de la presidencia', few5: 'menos de cinco diputados', Other: 'Otros',
      perTerm: 'Por legislatura', kRows: 'registros de {ms}, {l} legislaturas', kScored: 'con estimación ({p}%)', kSupl: 'suplentes entre ellos', kVotes: 'votaciones detrás de las estimaciones',
      covNote: 'Mismo voto: {ms} que votaron igual en todas las votaciones usadas. Mediana EE: mediana del error estándar. ** En curso, con votaciones hasta el 10 de diciembre de 2026.', covS: ' La LVIII del Senado no está aquí, porque solo publicó totales.',
      altDots: 'Gráfica de puntos, {c}, Legislatura {r}: un punto por integrante, en filas por partido', altTable: 'Tabla de los partidos, {c}, Legislatura {r}: integrantes con estimación, mediana y mitad central', altFacts: 'Tabla con los datos principales de la Legislatura {r}, {c}', altCoh: '{t}, {c}, una gráfica pequeña por partido', altMap: 'Mapa de México, {c}, Legislatura {r}', altCov: 'Tabla de cobertura, {c}', altCard: 'Tarjeta con las cifras de {a}, Legislatura {r}',
      error: 'No se pudo cargar una imagen. Mantenga la carpeta completa o recargue la página.',
      method: '<p><strong>Qué son las cifras.</strong> Para cada cámara y cada legislatura por separado, las votaciones registradas se escalan con W-NOMINATE (el paquete wnominate de R, una dimensión). Usa las votaciones con más de 2.5 por ciento de los votos en el lado perdedor y a los integrantes con 20 votos o más en ellas. La dimensión separa el lado de la presidencia de la oposición. Mide el voto a favor o en contra de la mayoría en el gobierno y no es una medida de ideología.</p><p><strong>Orientación.</strong> El signo de la dimensión es arbitrario, así que cada legislatura se voltea para que el partido en la presidencia quede a la derecha y la oposición a la izquierda. Nada más cambia. La LXII del Senado es una excepción en cómo se lee el extremo derecho: ahí el PAN está más allá del PRI, que gobernaba.</p><p><strong>Entre legislaturas y cámaras.</strong> La escala se estima de nuevo cada vez, de modo que una posición de 0.4 en una legislatura o cámara no es lo mismo que 0.4 en otra. El ancho de un partido se mide en esa misma escala, así que se compara mejor con los otros partidos de la misma legislatura.</p><p><strong>Precisión.</strong> Casi todas las estimaciones tienen un error estándar, a partir de 51 conjuntos simulados de votos. Para casi la mitad de los integrantes es mayor que la dispersión de las posiciones dentro de su propio partido, así que las diferencias pequeñas entre integrantes de un mismo partido significan poco. Los errores estándar son mayores en la LXIII para los diputados, y en la LXIII y la LXV para los senadores.</p><p><strong>Quién queda fuera.</strong> Quienes tienen menos de 20 votos utilizables y unos pocos sin votos encontrados. Los suplentes que ocuparon un escaño solo tienen votos desde ese día, así que menos de ellos tienen estimación, y están apagados por defecto. El Senado publicó votaciones con nombres solo desde el 10 de febrero de 2005, así que sus estimaciones empiezan en la LIX. La LXVI sigue en curso, con votaciones hasta el 10 de diciembre de 2026.</p><p><strong>Grupos pequeños.</strong> No se muestra ninguna cifra de un grupo con menos de cinco integrantes con estimación, y sus puntos no se dibujan. Cuando un partido tiene menos de cinco integrantes además de sus titulares, la vista con suplentes los cuenta pero no los incluye en la imagen.</p><p><strong>Qué se publica.</strong> Esta página solo tiene texto e imágenes, sin nombres de legisladores. El archivo de datos queda con el autor. Datos: versión 8, 31 de diciembre de 2026.</p>',
    }
  });

  // headline counts, as text
  const HEAD = { house: ['5,612', '4,956', 88, '535', '1,776', 9], senate: ['1,365', '1,152', 84, '245', '1,413', 8] };
  const NOTES = { house: { 63: 'nSe', 66: 'nLive' }, senate: { 59: 'nS59', 62: 'nS62', 63: 'nSe', 65: 'nSe', 66: 'nLive' } };
  if (!window.MX_STATES) { fail(); return; }
  const STATES = window.MX_STATES.states.slice().sort((a, b) => a.cve.localeCompare(b.cve));
  const S = { ch: 'house', view: 'term', leg: 64, who: 'tit', measure: 'iqr', mode: 'party', state: '', party: 'PAN', cohLeg: 66 };
  const legs = () => (S.ch === 'house' ? TERMS : TERMS.slice(1)), term = (n) => TERMS.find((t) => t.n === n);
  const t = (key, more) => D.t(key, Object.assign({ m: D.t(S.ch + '1'), ms: D.t(S.ch), c: D.t(S.ch + 'N') }, more));
  const src = (name) => 'img/' + S.ch + '/' + name + '.png' + V;
  const text = (sel, s) => { $(sel).textContent = s; };
  function fail() { const e = $('#error'); e.hidden = false; e.textContent = D.t('error'); }
  function pic(sel, name, alt, narrow) { const i = $(sel); i.onerror = fail; if (narrow) $(sel + '-m').srcset = src(name + '-m'); i.src = src(name); i.alt = alt; }
  function seg(sel, key, attr) { D.$$(sel + ' button').forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset[attr] === S[key])); b.onclick = () => { S[key] = b.dataset[attr]; render(); }; }); }
  function legButtons(sel) {
    const box = $(sel); box.textContent = '';
    legs().forEach((l) => box.append(D.el('button', { type: 'button', 'data-leg': l.n, 'aria-pressed': String(l.n === S.leg), onclick: () => { S.leg = l.n; render(); const b = $(sel + ' [data-leg="' + l.n + '"]'); if (b) b.focus(); } }, [l.roman, D.el('span', { class: 'yrs', text: l.years })])));
  }
  function options(sel, list, value, pick) {
    const e = $(sel); e.textContent = ''; list.forEach(([v, s]) => e.append(D.el('option', { value: v, text: s }))); e.value = value; e.onchange = () => pick(e.value);
  }

  /* ---------- number cards: one part of a picture ---------- */
  function card(e, file, c, cols, rows, k, label) {
    e.style.width = c.w + 'px'; e.style.height = c.h + 'px'; e.style.backgroundImage = 'url("' + src(file) + '")'; e.style.backgroundSize = cols * c.w + 'px ' + rows * c.h + 'px';
    e.style.backgroundPosition = -(k % cols) * c.w + 'px ' + -Math.floor(k / cols) * c.h + 'px'; if (label) e.setAttribute('aria-label', label);
  }
  const tip = D.el('div', { class: 'numcard ctip', 'aria-hidden': 'true' }); document.body.append(tip);
  function showTip(ev, draw) {
    if (ev.pointerType && ev.pointerType !== 'mouse') return; draw(tip); tip.style.display = 'block';
    const r = tip.getBoundingClientRect(); let x = ev.clientX + 16, y = ev.clientY + 16;
    if (x + r.width > innerWidth - 8) x = ev.clientX - r.width - 16; if (y + r.height > innerHeight - 8) y = ev.clientY - r.height - 16;
    tip.style.left = Math.max(8, x) + 'px'; tip.style.top = Math.max(8, y) + 'px';
  }
  const hideTip = () => { tip.style.display = 'none'; }; addEventListener('scroll', hideTip, { passive: true });

  /* ---------- one legislature ---------- */
  function renderTerm() {
    legButtons('#legbtns'); seg('#who', 'who', 'who'); const l = term(S.leg), v = { r: l.roman, y: l.years, g: l.gov }, note = NOTES[S.ch][S.leg], odd = S.ch === 'senate' && S.leg === 62;
    text('#term-title', t('termTitle', v)); text('#term-sub', t(odd ? 'termSub62' : 'termSub', v)); $('#term-note').hidden = !note; text('#term-note', note ? t(note) : '');
    const end = '-' + S.leg + '-' + S.who + '-' + D.lang;
    pic('#dots', 'dots' + end, t('altDots', v), true); pic('#ptable', 'parties' + end, t('altTable', v)); pic('#facts', 'facts-' + S.leg + '-' + D.lang, t('altFacts', v));
    text('#dots-note', t('dotsNote')); text('#ptable-note', t('ptableNote') + t('ptableOther') + (S.who === 'all' ? t('ptableStar') : ''));
  }

  /* ---------- cohesion ---------- */
  const small = matchMedia('(max-width: 820px)');
  const drawParty = (p, n) => (e, label) => { const L = legs(); card(e, 'cards-parties-' + S.who + '-' + D.lang, PARTY_CARD, L.length, PARTIES.length, PARTIES.indexOf(p) * L.length + L.findIndex((l) => l.n === n), label); };
  function renderCoh() {
    seg('#measure', 'measure', 'm'); seg('#who2', 'who', 'who'); const m = { iqr: 'Iqr', sd: 'Sd', med: 'Med' }[S.measure], L = legs();
    text('#coh-title', t('coh' + m)); text('#coh-sub', t('sub' + m) + t('subScale') + (S.ch === 'senate' && S.measure === 'med' ? t('subMed62') : '')); $('#coh-band').hidden = S.measure !== 'med';
    pic('#coh', 'cohesion-' + S.measure + '-' + S.who + '-' + D.lang, t('altCoh', { t: t('coh' + m) }), true);
    // invisible areas over the picture, one per party and legislature, all the same size
    const o = small.matches ? PANELS.narrow : PANELS.wide, rows = Math.ceil(PARTIES.length / o.cols), svg = $('#coh-over'); svg.textContent = '';
    svg.setAttribute('viewBox', '0 0 ' + (o.left + o.cols * o.pw + (o.cols - 1) * o.gap + 6) + ' ' + (o.top + rows * o.ph + (rows - 1) * o.rowGap + o.bottom));
    PARTIES.forEach((p, i) => L.forEach((l, k) => {
      const step = (o.pw - 2 * o.pad) / (L.length - 1), x = o.left + (i % o.cols) * (o.pw + o.gap) + o.pad + k * step, y = o.top + Math.floor(i / o.cols) * (o.ph + o.rowGap), g = D.svg('g', { class: S.party === p && S.cohLeg === l.n ? 'sel' : '' });
      const r = D.svg('rect', { x: x - step / 2, y: y - 6, width: step, height: o.ph + 28, 'data-k': p + l.n });
      g.append(D.svg('line', { x1: x, x2: x, y1: y, y2: y + o.ph }), r); r.addEventListener('pointermove', (ev) => showTip(ev, drawParty(p, l.n))); r.addEventListener('pointerleave', hideTip);
      r.addEventListener('click', () => { S.party = p; S.cohLeg = l.n; renderCoh(); }); svg.append(g);
    }));
    options('#coh-party', PARTIES.map((p) => [p, p]), S.party, (v) => { S.party = v; renderCoh(); $('#coh-party').focus(); });
    options('#coh-leg', L.map((l) => [l.n, l.roman + ' · ' + l.years]), S.cohLeg, (v) => { S.cohLeg = +v; renderCoh(); $('#coh-leg').focus(); });
    drawParty(S.party, S.cohLeg)($('#coh-card'), t('altCard', { a: S.party, r: term(S.cohLeg).roman }));
  }

  /* ---------- states ---------- */
  const drawState = (cve) => (e, label) => card(e, 'cards-states-' + S.leg + '-' + D.lang, STATE_CARD, STATE_CARD.cols, STATE_CARD.rows, STATES.findIndex((s) => s.cve === cve), label);
  const PATHS = {};
  function buildMap() {
    STATES.forEach((s) => {
      const p = D.svg('path', { d: s.d, 'data-k': s.cve }); PATHS[s.cve] = p; p.addEventListener('pointermove', (ev) => showTip(ev, drawState(s.cve))); p.addEventListener('pointerleave', hideTip);
      p.addEventListener('click', () => { S.state = s.cve; renderStates(); }); $('#map-over').append(p);
    });
  }
  function renderStates() {
    legButtons('#legbtns2'); seg('#mapmode', 'mode', 'mode'); const l = term(S.leg), senate = S.ch === 'senate', mode = senate ? 'party' : S.mode; $('#mode-box').hidden = senate;
    text('#map-title', t('mapTitle', { r: l.roman })); text('#map-sub', t(mode === 'position' ? 'mapPos' : senate ? 'mapPartySenate' : 'mapPartyHouse')); pic('#map', 'map-' + S.leg + '-' + mode, t('altMap', { r: l.roman }));
    const lg = $('#map-leg'); lg.textContent = ''; const item = (style, s, cls) => lg.append(D.el('span', null, [D.el('i', { style: style, class: cls }), s]));
    if (mode === 'party') { PARTIES.concat('Other').forEach((p) => item('background:' + COL[p], p === 'Other' ? t('Other') : p)); item('background:#B8AA96', t('tie')); }
    else { lg.append(D.el('span', { class: 'scale' }, [t('opp'), D.el('span', { class: 'ramp' }), t('gov')])); item(null, t('few5'), 'hatch'); }
    options('#state', [['', t('pickState')]].concat(STATES.map((s) => [s.cve, s.name])), S.state, (v) => { S.state = v; renderStates(); $('#state').focus(); });
    STATES.forEach((s) => PATHS[s.cve].classList.toggle('sel', s.cve === S.state)); const box = $('#state-card'), st = STATES.find((s) => s.cve === S.state); box.hidden = !st;
    if (st) { drawState(st.cve)(box, t('altCard', { a: st.name, r: l.roman })); $('#map-over').append(PATHS[st.cve]); } else new Image().src = src('cards-states-' + S.leg + '-' + D.lang);
    text('#st-note', t(senate ? 'stSenate' : 'stHouse') + (senate && S.leg === 65 ? t('stS65') : ''));
  }

  /* ---------- coverage ---------- */
  function renderCov() {
    const [rows, scored, p, supl, votes, l] = HEAD[S.ch], k = $('#kpis'); k.textContent = '';
    [[rows, t('kRows', { l })], [scored, t('kScored', { p })], [supl, t('kSupl')], [votes, t('kVotes')]].forEach(([v, s]) => k.append(D.el('div', { class: 'kpi' }, [D.el('div', { class: 'big', text: v }), D.el('div', { class: 'l', text: s })])));
    pic('#cov', 'coverage-' + D.lang, t('altCov'), true); text('#cov-note', t('covNote') + (S.ch === 'senate' ? t('covS') : '')); $('#method').innerHTML = t('method');
  }

  function render() {
    hideTip(); if (S.ch === 'senate') { if (S.leg === 58) S.leg = 59; if (S.cohLeg === 58) S.cohLeg = 59; }
    seg('#chamber', 'ch', 'ch'); D.$$('#tabs button').forEach((b) => { b.setAttribute('aria-selected', String(b.dataset.view === S.view)); b.onclick = () => { S.view = b.dataset.view; render(); }; });
    ['term', 'coh', 'states', 'cov'].forEach((v) => { $('#view-' + v).hidden = v !== S.view; });
    ({ term: renderTerm, coh: renderCoh, states: renderStates, cov: renderCov })[S.view]();
  }
  buildMap(); render(); D.onLang(render); small.addEventListener('change', () => { if (S.view === 'coh') renderCoh(); });
})();
