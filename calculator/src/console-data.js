  // GM26 console data begin
  // build .145: the console changes the data as Stata does, so the timeline charts' code (and any do-file like it) runs:
  //   preserve and restore keep and bring back the whole dataset (restore, preserve and restore, not too); a variable
  //     changed in place after preserve is copied first, so restore gives back the values as they were;
  //   collapse (stat) varlist [if] [in] [weight], by() cw replaces the data with summary statistics, with Stata's
  //     statistics, weights, labels ("(mean) y") and order of groups;
  //   reshape long and wide, and duplicates examples, list, tag and drop (report was there);
  //   Stata's date functions in generate, replace and if (date(), mdy(), monthly(), mofd(), qofd(), dofm(), year() …),
  //     td(15jan2020)-style dates, and string(x, "%td"); a date format (format x %tm) makes Charts read x as dates;
  //   xtline y, overlay and twoway line / area y t [, by(g)] draw the timeline the page drew.
  // collapse, reshape, duplicates drop and restore put the data they replace on ↶ Undo as well.
  cdRun(s, w0) {
    if (!this._raw) return false;
    if (/^(preserve|preserv|preser|prese|pres)$/.test(w0)) return this.cdGuard(() => this.cdPreserve(s));
    if (/^(restore|restor|resto|rest)$/.test(w0)) return this.cdGuard(() => this.cdRestore(s));
    if (w0 === 'collapse') return this.cdGuard(() => this.cdCollapse(s));
    if (w0 === 'reshape') return this.cdGuard(() => this.cdReshape(s));
    if (w0 === 'xtline') return this.cdGuard(() => this.cdXtline(s));
    if ((w0 === 'twoway' || w0 === 'tw') && this.cdTwMatch(s)) return this.cdGuard(() => this.cdTwLine(s));
    return false;
  }
  cdGuard(f) { try { const m = f(); if (typeof m === 'string') this.setState({ mfCmdErr: m, mfCmdOk: '' }); return true; } catch (e) { this.setState({ mfCmdErr: String(e && e.message || e), mfCmdOk: '' }); return true; } }
  cdOk(s) { this.setState({ mfCmd: '', mfCmdErr: '', mfCmdOk: '✓ ' + s }); }
  cdRq(n) { return /^[A-Za-z.][\w.]*$/.test(n) && !/^\.\d/.test(n) ? n : '`' + n + '`'; }

  // ---------- dates: Stata counts days from 01jan1960 (%td), months from 1960m1 (%tm), quarters, halves, weeks, years
  cdDays(y, m, d) {
    if (![y, m, d].every(Number.isInteger) || y < 100 || y > 9999 || m < 1 || m > 12 || d < 1 || d > 31) return NaN;
    const t = new Date(0); t.setUTCFullYear(y, m - 1, d); t.setUTCHours(0, 0, 0, 0);
    if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return NaN;
    return Math.round((t.getTime() + 315619200000) / 86400000);   // 01jan1960 is -315,619,200,000 ms
  }
  cdYmd(days) { const t = new Date(Math.round(days) * 86400000 - 315619200000); return [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()]; }
  cdMonths() { return ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']; }
  // a date written as text, read by a mask as Stata's date(), monthly(), quarterly() … do: Y M D (and h m s for clock),
  // Q, H, W; "19Y" or "20Y" for two-digit years; any separators; month names; digits run together (20200115)
  cdParse(str, mask, topyear) {
    let s = String(str == null ? '' : str).trim().toLowerCase(); if (!s) return null;
    const M = String(mask || ''), comp = []; let cent = null;
    for (let i = 0; i < M.length; i++) { const ch = M[i];
      if (/\d/.test(ch) && /\d/.test(M[i + 1] || '') && /[Yy]/.test(M[i + 2] || '')) { cent = +(ch + M[i + 1]); i++; continue; }
      if (/[YMDhmsQHW]/.test(ch)) comp.push(ch); else if (ch === '#') comp.push('#'); }
    if (!comp.length) return null;
    const MO = this.cdMonths(), monthOf = t => { const k = MO.indexOf(t.slice(0, 3)); return k >= 0 && (t.length === 3 || 'january february march april may june july august september october november december'.split(' ')[k].startsWith(t)) ? k + 1 : 0; };
    let pm = null; if (/\b(am|pm|a\.m\.|p\.m\.)$/.test(s)) { pm = /^p/.test(s.match(/(am|pm|a\.m\.|p\.m\.)$/)[0]); s = s.replace(/\s*(am|pm|a\.m\.|p\.m\.)$/, ''); }
    let toks = s.match(/\d+(?:\.\d+)?|[a-z]+/g) || [];
    // digits run together: split by the widths the mask implies (YYYY or YY, MM, DD, hh, mm, ss)
    if (toks.length === 1 && /^\d+$/.test(toks[0]) && comp.length > 1) {
      const t = toks[0], W = comp.map(c => c === 'Y' ? (t.length - 2 * (comp.length - 1) === 2 ? 2 : 4) : c === 'Q' || c === 'H' ? 1 : 2);
      if (W.reduce((a, b) => a + b, 0) !== t.length) return null; toks = []; let p = 0; for (const w of W) { toks.push(t.slice(p, p + w)); p += w; }
    }
    const out = {}; let k = 0;
    for (const c of comp) {
      // words that are not month names (the m of 2020m1, the q of 2020q1, Q1) separate parts
      while (k < toks.length && /^[a-z]+$/.test(toks[k]) && !(c === 'M' && monthOf(toks[k]))) k++;
      const t = toks[k++]; if (t == null) return null;
      if (c === '#') continue;
      if (c === 'M') { const mo = /^\d+$/.test(t) ? +t : monthOf(t); if (!mo) return null; out.M = mo; continue; }
      if (!/^\d+(\.\d+)?$/.test(t)) return null;
      if (c === 'Y') { let y = +t; if (t.length <= 2) { if (cent != null) y = cent * 100 + y; else if (Number.isFinite(topyear)) { y = Math.floor(topyear / 100) * 100 + y; if (y > topyear) y -= 100; } else return null; } out.Y = y; continue; }
      out[c] = +t;
    }
    while (k < toks.length && /^[a-z]+$/.test(toks[k])) k++;
    if (k < toks.length) return null;   // more numbers than the mask has parts
    if (pm != null && out.h != null) { if (out.h > 12) return null; out.h = out.h % 12 + (pm ? 12 : 0); }
    return out;
  }
  cdIsDateFmt(f) { return /^%-?(t[cCdwmqhyg]|d)/.test(String(f || '').trim()); }
  // a date number as a Stata date format shows it: %td (15jan2020) and %td codes (%tdCCYY-NN-DD …), %tm (2020m1), %tq,
  // %th, %tw, %ty, %tc (15jan2020 13:45:00)
  cdFmtDate(v, f) {
    if (!Number.isFinite(v)) return '.';
    const g = String(f).trim().replace(/^%-?/, '%'), kind = g[1] === 'd' ? 'd' : g[2], MO = this.cdMonths(), p2 = x => String(x).padStart(2, '0');
    const MON = 'January February March April May June July August September October November December'.split(' '), DAY = 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ');
    if (kind === 'm') return (1960 + Math.floor(v / 12)) + 'm' + ((((Math.round(v) % 12) + 12) % 12) + 1);
    if (kind === 'q') return (1960 + Math.floor(v / 4)) + 'q' + ((((Math.round(v) % 4) + 4) % 4) + 1);
    if (kind === 'h') return (1960 + Math.floor(v / 2)) + 'h' + ((((Math.round(v) % 2) + 2) % 2) + 1);
    if (kind === 'w') return (1960 + Math.floor(v / 52)) + 'w' + ((((Math.round(v) % 52) + 52) % 52) + 1);
    if (kind === 'y') return String(Math.round(v));
    if (kind === 'g') return String(Math.round(v));
    const ms = kind === 'c' || kind === 'C' ? v : null, day = ms != null ? Math.floor(ms / 86400000) : Math.floor(v), [Y, Mo, D] = this.cdYmd(day);
    const codes = (kind === 'd' ? g.replace(/^%t?d/, '') : g.replace(/^%t[cC]/, '')) || (kind === 'd' ? 'DDmonCCYY' : 'DDmonCCYY_HH:MM:SS');
    const hms = ms != null ? ms - day * 86400000 : 0, hh = Math.floor(hms / 3600000), mi = Math.floor(hms / 60000) % 60, ss = Math.floor(hms / 1000) % 60;
    const dow = ((day % 7) + 12) % 7;   // 01jan1960 was a Friday
    let out = '', i = 0;
    const take = (tok, val) => { if (codes.startsWith(tok, i)) { out += val; i += tok.length; return true; } return false; };
    while (i < codes.length) {
      if (codes[i] === '!' && i + 1 < codes.length) { out += codes[i + 1]; i += 2; continue; }
      if (take('CC', String(Math.floor(Y / 100))) || take('cc', String(Math.floor(Y / 100))) || take('YY', p2(Y % 100)) || take('yy', String(Y % 100))) continue;
      if (take('Month', MON[Mo - 1]) || take('month', MON[Mo - 1].toLowerCase()) || take('Mon', MON[Mo - 1].slice(0, 3)) || take('mon', MO[Mo - 1]) || take('NN', p2(Mo)) || take('nn', String(Mo))) continue;
      if (take('Dayname', DAY[dow]) || take('dayname', DAY[dow].toLowerCase()) || take('Day', DAY[dow].slice(0, 3)) || take('day', DAY[dow].slice(0, 3).toLowerCase()) || take('DD', p2(D)) || take('dd', String(D))) continue;
      if (take('HH', p2(hh)) || take('hh', String(hh)) || take('MM', p2(mi)) || take('mm', String(mi)) || take('SS', p2(ss)) || take('ss', String(ss))) continue;
      out += codes[i] === '_' ? ' ' : codes[i]; i++;
    }
    return out;
  }
  // td(15jan2020), tm(2020m1), tq(2020q1), th(), tw(), ty(), tc(15jan2020 13:45:00): the number each stands for
  cdLiterals(src) {
    return String(src).replace(/\bt([dmqhwyc])\(\s*([^()"]*?)\s*\)/gi, (m, k, body) => {
      const kk = k.toLowerCase();
      const p = kk === 'd' ? this.cdParse(body, 'DMY') : kk === 'm' ? this.cdParse(body, 'YM') : kk === 'q' ? this.cdParse(body, 'YQ') : kk === 'h' ? this.cdParse(body, 'YH') : kk === 'w' ? this.cdParse(body, 'YW') : kk === 'y' ? this.cdParse(body, 'Y') : this.cdParse(body, 'DMYhms');
      if (!p) return m;
      const v = kk === 'd' ? this.cdDays(p.Y, p.M, p.D) : kk === 'm' ? (p.Y - 1960) * 12 + p.M - 1 : kk === 'q' ? (p.Y - 1960) * 4 + p.Q - 1 : kk === 'h' ? (p.Y - 1960) * 2 + p.H - 1 : kk === 'w' ? (p.Y - 1960) * 52 + p.W - 1 : kk === 'y' ? p.Y : this.cdDays(p.Y, p.M, p.D) * 86400000 + ((p.h || 0) * 3600 + (p.m || 0) * 60 + (p.s || 0)) * 1000;
      return Number.isFinite(v) ? '(' + v + ')' : m;
    });
  }
  // the date functions, added to the functions generate, replace and if read (stataStrFns): each as F(out, argument
  // types, fewest arguments, value, R code)
  cdDateFns(F) {
    const N = x => (typeof x === 'number' && Number.isFinite(x) ? x : NaN), D = x => { const v = N(x); return Number.isFinite(v) ? this.cdYmd(Math.floor(v)) : null; };
    const days = (y, m, d) => this.cdDays(y, m, d), lub = { YMD: 'ymd', MDY: 'mdy', DMY: 'dmy', YDM: 'ydm', MYD: 'myd', DYM: 'dym' };
    const rDate = R => 'as.Date(' + R + ', origin = "1960-01-01")', rNum = R => '(as.numeric(' + R + ') + 3653)';
    const parse = (A, mask) => this.cdParse(A[0], mask, A.length > 2 ? N(A[2]) : undefined);
    const yofD = d => d ? d[0] : NaN, wk = d => { const doy = days(d[0], d[1], d[2]) - days(d[0], 1, 1) + 1; return Math.min(52, Math.floor((doy - 1) / 7) + 1); };
    const T = {
      mdy: F('n', ['n', 'n', 'n'], 3, A => days(N(A[2]), N(A[0]), N(A[1])), R => rNum('lubridate::make_date(' + R[2] + ', ' + R[0] + ', ' + R[1] + ')')),
      date: F('n', ['s', 's', 'n'], 2, A => { const p = parse(A, A[1]); return p ? days(p.Y, p.M, p.D) : NaN; }, (R, args) => { const m = args[1] && args[1].k === 'str' ? String(args[1].v).replace(/\d\d/g, '').toUpperCase() : ''; return lub[m] ? rNum('lubridate::' + lub[m] + '(' + R[0] + ', quiet = TRUE)') : rNum('as.Date(' + R[0] + ')') + '   # check the mask ' + R[1]; }),
      monthly: F('n', ['s', 's', 'n'], 2, A => { const p = parse(A, A[1]); return p && p.M >= 1 && p.M <= 12 ? (p.Y - 1960) * 12 + p.M - 1 : NaN; }, (R, args) => { const m = args[1] && args[1].k === 'str' ? String(args[1].v).toUpperCase() : ''; const d = 'lubridate::' + (m === 'MY' ? 'my' : 'ym') + '(' + R[0] + ', quiet = TRUE)'; return '((lubridate::year(' + d + ') - 1960) * 12 + lubridate::month(' + d + ') - 1)'; }),
      quarterly: F('n', ['s', 's', 'n'], 2, A => { const p = parse(A, A[1]); return p && p.Q >= 1 && p.Q <= 4 ? (p.Y - 1960) * 4 + p.Q - 1 : NaN; }, R => '{ q <- zoo::as.yearqtr(' + R[0] + '); (floor(as.numeric(q)) - 1960) * 4 + cycle(q) - 1 }'),
      halfyearly: F('n', ['s', 's', 'n'], 2, A => { const p = parse(A, A[1]); return p && p.H >= 1 && p.H <= 2 ? (p.Y - 1960) * 2 + p.H - 1 : NaN; }, R => 'NA   # halfyearly(): no R equivalent written here'),
      weekly: F('n', ['s', 's', 'n'], 2, A => { const p = parse(A, A[1]); return p && p.W >= 1 && p.W <= 52 ? (p.Y - 1960) * 52 + p.W - 1 : NaN; }, R => 'NA   # weekly(): no R equivalent written here'),
      yearly: F('n', ['s', 's', 'n'], 2, A => { const p = parse(A, A[1]); return p && p.Y ? p.Y : NaN; }, R => 'suppressWarnings(as.numeric(' + R[0] + '))'),
      clock: F('n', ['s', 's', 'n'], 2, A => { const p = parse(A, A[1]); if (!p) return NaN; const d = days(p.Y, p.M || 1, p.D || 1); return Number.isFinite(d) ? d * 86400000 + ((p.h || 0) * 3600 + (p.m || 0) * 60 + (p.s || 0)) * 1000 : NaN; }, R => '(as.numeric(lubridate::parse_date_time(' + R[0] + ', "ymd HMS", quiet = TRUE)) + 315619200) * 1000'),
      dofc: F('n', ['n'], 1, A => Math.floor(N(A[0]) / 86400000), R => 'floor(' + R[0] + ' / 86400000)'),
      cofd: F('n', ['n'], 1, A => N(A[0]) * 86400000, R => '(' + R[0] + ' * 86400000)'),
      year: F('n', ['n'], 1, A => yofD(D(A[0])), R => 'lubridate::year(' + rDate(R[0]) + ')'),
      month: F('n', ['n'], 1, A => { const d = D(A[0]); return d ? d[1] : NaN; }, R => 'lubridate::month(' + rDate(R[0]) + ')'),
      day: F('n', ['n'], 1, A => { const d = D(A[0]); return d ? d[2] : NaN; }, R => 'lubridate::mday(' + rDate(R[0]) + ')'),
      dow: F('n', ['n'], 1, A => { const v = N(A[0]); return Number.isFinite(v) ? ((Math.floor(v) % 7) + 12) % 7 : NaN; }, R => '(as.POSIXlt(' + rDate(R[0]) + ')$wday)'),
      doy: F('n', ['n'], 1, A => { const d = D(A[0]); return d ? days(d[0], d[1], d[2]) - days(d[0], 1, 1) + 1 : NaN; }, R => 'lubridate::yday(' + rDate(R[0]) + ')'),
      week: F('n', ['n'], 1, A => { const d = D(A[0]); return d ? wk(d) : NaN; }, R => 'pmin(52, (lubridate::yday(' + rDate(R[0]) + ') - 1) %/% 7 + 1)'),
      quarter: F('n', ['n'], 1, A => { const d = D(A[0]); return d ? Math.floor((d[1] - 1) / 3) + 1 : NaN; }, R => 'lubridate::quarter(' + rDate(R[0]) + ')'),
      halfyear: F('n', ['n'], 1, A => { const d = D(A[0]); return d ? (d[1] <= 6 ? 1 : 2) : NaN; }, R => 'lubridate::semester(' + rDate(R[0]) + ')'),
      mofd: F('n', ['n'], 1, A => { const d = D(A[0]); return d ? (d[0] - 1960) * 12 + d[1] - 1 : NaN; }, R => '((lubridate::year(' + rDate(R[0]) + ') - 1960) * 12 + lubridate::month(' + rDate(R[0]) + ') - 1)'),
      qofd: F('n', ['n'], 1, A => { const d = D(A[0]); return d ? (d[0] - 1960) * 4 + Math.floor((d[1] - 1) / 3) : NaN; }, R => '((lubridate::year(' + rDate(R[0]) + ') - 1960) * 4 + lubridate::quarter(' + rDate(R[0]) + ') - 1)'),
      hofd: F('n', ['n'], 1, A => { const d = D(A[0]); return d ? (d[0] - 1960) * 2 + (d[1] <= 6 ? 0 : 1) : NaN; }, R => '((lubridate::year(' + rDate(R[0]) + ') - 1960) * 2 + lubridate::semester(' + rDate(R[0]) + ') - 1)'),
      wofd: F('n', ['n'], 1, A => { const d = D(A[0]); return d ? (d[0] - 1960) * 52 + wk(d) - 1 : NaN; }, R => '((lubridate::year(' + rDate(R[0]) + ') - 1960) * 52 + pmin(52, (lubridate::yday(' + rDate(R[0]) + ') - 1) %/% 7 + 1) - 1)'),
      yofd: F('n', ['n'], 1, A => yofD(D(A[0])), R => 'lubridate::year(' + rDate(R[0]) + ')'),
      dofm: F('n', ['n'], 1, A => { const v = N(A[0]); return Number.isFinite(v) ? days(1960 + Math.floor(Math.round(v) / 12), (((Math.round(v) % 12) + 12) % 12) + 1, 1) : NaN; }, R => rNum('lubridate::make_date(1960 + ' + R[0] + ' %/% 12, ' + R[0] + ' %% 12 + 1, 1)')),
      dofq: F('n', ['n'], 1, A => { const v = N(A[0]); return Number.isFinite(v) ? days(1960 + Math.floor(Math.round(v) / 4), ((((Math.round(v) % 4) + 4) % 4) * 3) + 1, 1) : NaN; }, R => rNum('lubridate::make_date(1960 + ' + R[0] + ' %/% 4, (' + R[0] + ' %% 4) * 3 + 1, 1)')),
      dofh: F('n', ['n'], 1, A => { const v = N(A[0]); return Number.isFinite(v) ? days(1960 + Math.floor(Math.round(v) / 2), ((((Math.round(v) % 2) + 2) % 2) * 6) + 1, 1) : NaN; }, R => rNum('lubridate::make_date(1960 + ' + R[0] + ' %/% 2, (' + R[0] + ' %% 2) * 6 + 1, 1)')),
      dofw: F('n', ['n'], 1, A => { const v = N(A[0]); if (!Number.isFinite(v)) return NaN; const w = Math.round(v); return days(1960 + Math.floor(w / 52), 1, 1) + 7 * (((w % 52) + 52) % 52); }, R => rNum('lubridate::make_date(1960 + ' + R[0] + ' %/% 52, 1, 1)') + ' + 7 * (' + R[0] + ' %% 52)'),
      dofy: F('n', ['n'], 1, A => days(N(A[0]), 1, 1), R => rNum('lubridate::make_date(' + R[0] + ', 1, 1)')),
      ym: F('n', ['n', 'n'], 2, A => (N(A[0]) - 1960) * 12 + N(A[1]) - 1, R => '((' + R[0] + ' - 1960) * 12 + ' + R[1] + ' - 1)'),
      yq: F('n', ['n', 'n'], 2, A => (N(A[0]) - 1960) * 4 + N(A[1]) - 1, R => '((' + R[0] + ' - 1960) * 4 + ' + R[1] + ' - 1)'),
      yh: F('n', ['n', 'n'], 2, A => (N(A[0]) - 1960) * 2 + N(A[1]) - 1, R => '((' + R[0] + ' - 1960) * 2 + ' + R[1] + ' - 1)'),
      yw: F('n', ['n', 'n'], 2, A => (N(A[0]) - 1960) * 52 + N(A[1]) - 1, R => '((' + R[0] + ' - 1960) * 52 + ' + R[1] + ' - 1)'),
      hh: F('n', ['n'], 1, A => { const v = N(A[0]); return Number.isFinite(v) ? Math.floor((((v % 86400000) + 86400000) % 86400000) / 3600000) : NaN; }, R => '((' + R[0] + ' %% 86400000) %/% 3600000)'),
      mm: F('n', ['n'], 1, A => { const v = N(A[0]); return Number.isFinite(v) ? Math.floor((((v % 3600000) + 3600000) % 3600000) / 60000) : NaN; }, R => '((' + R[0] + ' %% 3600000) %/% 60000)'),
      ss: F('n', ['n'], 1, A => { const v = N(A[0]); return Number.isFinite(v) ? (((v % 60000) + 60000) % 60000) / 1000 : NaN; }, R => '((' + R[0] + ' %% 60000) / 1000)'),
      isleapyear: F('n', ['n'], 1, A => { const y = N(A[0]); return Number.isInteger(y) ? (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0) ? 1 : 0) : NaN; }, R => 'as.numeric(lubridate::leap_year(' + R[0] + '))'),
      daysinmonth: F('n', ['n'], 1, A => { const d = D(A[0]); return d ? days(d[1] === 12 ? d[0] + 1 : d[0], d[1] === 12 ? 1 : d[1] + 1, 1) - days(d[0], d[1], 1) : NaN; }, R => 'lubridate::days_in_month(' + rDate(R[0]) + ')'),
      firstdayofmonth: F('n', ['n'], 1, A => { const d = D(A[0]); return d ? days(d[0], d[1], 1) : NaN; }, R => rNum('lubridate::floor_date(' + rDate(R[0]) + ', "month")')),
      lastdayofmonth: F('n', ['n'], 1, A => { const d = D(A[0]); return d ? days(d[1] === 12 ? d[0] + 1 : d[0], d[1] === 12 ? 1 : d[1] + 1, 1) - 1 : NaN; }, R => rNum('lubridate::ceiling_date(' + rDate(R[0]) + ', "month") - 1')),
    };
    T.daily = T.date;
    return T;
  }

  // ---------- preserve / restore: the whole dataset, and what the page shows of it
  cdState() { const S = this.state, st = {}; ['cols', 'treat', 'hiddenVars', 'genTags', 'weightVar', 'exploreVar', 'xVar', 'yVar', 'depVar', 'predictors', 'nvCur', 'flt', 'regCl', 'svyStrata', 'svyPsu', 'subg', 'tsT', 'tsU', 'tsDelta', 'tsFmt', 'tsFmtVar'].forEach(k => { st[k] = S[k]; }); return st; }
  cdCopyRaw() {
    const raw = this._raw, vl = {}; if (raw.vlabs) for (const k of Object.keys(raw.vlabs)) { const m = raw.vlabs[k]; vl[k] = m instanceof Map ? new Map(m) : m; }
    return { n: raw.n, names: raw.names.slice(), labels: raw.labels.slice(), vlabs: vl, stype: Object.assign({}, raw.stype || {}), fmts: Object.assign({}, raw.fmts || {}), vfmts: Object.assign({}, raw.vfmts || {}), cols: raw.cols.map(c => Object.assign({}, c)), st: this.cdState() };
  }
  // a variable about to be changed in place (snap names it) is copied first for preserve, so restore gives back the
  // values it had
  cdPresCow(deep) {
    const P = this._cdPres, raw = this._raw; if (!P || !raw || !deep) return;
    for (const i of deep) { const c = raw.cols[i]; if (!c) continue;
      for (const pc of P.cols) { if (pc.a === c.a && c.a && c.a.slice) pc.a = c.a.slice(); if (pc.x && pc.x === c.x && c.x.slice) pc.x = c.x.slice(); if (pc.um && pc.um === c.um && c.um.slice) pc.um = c.um.slice(); } }
  }
  cdPreserve(s) {
    if (this._cdPres) return 'already preserved (r(621)) — restore first, or restore, not to forget the preserved data';
    this._cdPres = this.cdCopyRaw();
    this.pushLog({ t: 'stata', stata: s, r: 'df_preserved <- df', tbl: '', res: '' }); this.cdOk(s);
  }
  cdRestore(s) {
    const ci = this.cxTopComma(s), O = this.cxOpts(ci >= 0 ? s.slice(ci + 1) : ''), P = this._cdPres;
    const bad = Object.keys(O).find(k => !/^(not|preserve|pres|p)$/.test(k)); if (bad) return 'option ' + bad + ' not allowed';
    if (!P) return 'no preserve: there is nothing to restore (r(622))';
    if (O.not) { this._cdPres = null; this.pushLog({ t: 'stata', stata: s, r: 'rm(df_preserved)', tbl: '', res: '' }); this.cdOk(s); return; }
    if (this.plotFlush) this.plotFlush();   // a chart drawn from the data about to go is kept first
    const raw = this._raw; this._snapT = 0; this.snap('restore');
    raw.n = P.n; raw.names = P.names.slice(); raw.labels = P.labels.slice(); raw.vlabs = {}; for (const k of Object.keys(P.vlabs)) { const m = P.vlabs[k]; raw.vlabs[k] = m instanceof Map ? new Map(m) : m; }
    raw.stype = Object.assign({}, P.stype); raw.fmts = Object.assign({}, P.fmts); raw.vfmts = Object.assign({}, P.vfmts); raw.cols = P.cols.map(c => Object.assign({}, c));
    if (!(O.preserve || O.pres || O.p)) this._cdPres = null;
    this._dataRev = (this._dataRev || 0) + 1; this.clearMemo();
    this.pushLog({ t: 'stata', stata: s, r: 'df <- df_preserved', tbl: '', res: '' });
    this.setState(Object.assign({}, P.st, { nRows: raw.n, dver: (this.state.dver || 0) + 1, mfCmd: '', mfCmdErr: '', mfCmdOk: '✓ ' + s }));
  }
  // the data in memory replaced (collapse, reshape, duplicates drop): the old data go to ↶ Undo; what the page shows is
  // kept where its variables are still there
  cdReplace(nd, label) {
    if (this.plotFlush) this.plotFlush();
    const raw = this._raw, S = this.state, E = this._E; this._snapT = 0; this.snap(label);
    raw.n = nd.n; raw.names = nd.names; raw.labels = nd.labels; raw.cols = nd.cols; raw.vlabs = nd.vlabs || {}; raw.stype = nd.stype || {}; raw.fmts = nd.fmts || {}; raw.vfmts = nd.vfmts || {};
    this._dataRev = (this._dataRev || 0) + 1; this.clearMemo();
    const has = new Set(raw.names), arr = a => (a || []).filter(v => has.has(v)), one = v => (v && has.has(v) ? v : ''), obj = o => { const r = {}; for (const k of Object.keys(o || {})) if (has.has(k)) r[k] = o[k]; return r; };
    const cols = raw.names.map((n, i) => Object.assign(E.profileCol(raw, i, S.autoScreen), { idx: i }));
    this.setState({ cols, treat: obj(S.treat), genTags: obj(S.genTags), hiddenVars: arr(S.hiddenVars), weightVar: one(S.weightVar), exploreVar: one(S.exploreVar), xVar: one(S.xVar), yVar: one(S.yVar), depVar: one(S.depVar), predictors: arr(S.predictors), regCl: one(S.regCl), svyStrata: one(S.svyStrata), svyPsu: one(S.svyPsu), tsT: one(S.tsT), tsU: one(S.tsU), flt: null, subg: { all: [] }, nRows: raw.n, dver: (S.dver || 0) + 1 });
  }
  // rows a command uses: the page's filters, if and in
  cdRows(ifs, inr) {
    const raw = this._raw; let mk = this.mask() ? Uint8Array.from(this.mask()) : null;
    if (ifs) { const r = this.stataCond(ifs); if (r.error) throw new Error(r.error); if (!mk) mk = r.mask; else for (let i = 0; i < raw.n; i++) mk[i] &= r.mask[i]; }
    if (inr) { const m = inr.match(/^\s*(-?\d+|f|first)\s*(?:\/\s*(-?\d+|l|last))?\s*$/i); if (!m) throw new Error('in: use  in 1/100');
      const num = x => /^f/i.test(x) ? 1 : /^l/i.test(x) ? raw.n : +x < 0 ? raw.n + 1 + +x : +x, lo = num(m[1]), hi = m[2] ? num(m[2]) : lo;
      if (!(lo >= 1 && hi <= raw.n && lo <= hi)) throw new Error('Obs. nos. out of range'); if (!mk) mk = new Uint8Array(raw.n).fill(1); for (let i = 0; i < raw.n; i++) if (i < lo - 1 || i > hi - 1) mk[i] = 0; }
    return mk;
  }
  // a command's parts: body, if, in, weight and options
  cdSplit(s) {
    let body = s, opt = ''; const ci = this.cxTopComma(body); if (ci >= 0) { opt = body.slice(ci + 1); body = body.slice(0, ci); }
    let wt = '', wv = ''; const wm = body.match(/\[\s*(pw|aw|fw|iw|pweight|aweight|fweight|iweight|w|weight)\s*=\s*([^\]]+)\]/i);
    if (wm) { wt = /^w(eight)?$/i.test(wm[1]) ? 'aw' : wm[1].slice(0, 1).toLowerCase() + 'w'; wv = wm[2].trim(); body = body.replace(wm[0], ' '); }
    let inr = ''; const inm = body.match(/\s+in\s+(\S+(?:\s*\/\s*\S+)?)\s*$/i) || body.match(/\s+in\s+(\S+(?:\s*\/\s*\S+)?)(?=\s+if\s)/i); if (inm) { inr = inm[1]; body = body.replace(inm[0], ' '); }
    const im = body.match(/\s+if\s+(.+)$/); const ifs = im ? im[1].trim() : ''; if (im) body = body.slice(0, im.index);
    return { body: body.trim(), ifs, inr, wt, wv, O: this.cxOpts(opt), opt };
  }
  // Stata's percentiles (summarize, detail and collapse): the first value past p% of the (weighted) total, or the
  // mean of two values when p% falls exactly between them
  cdPctl(xs, ws, p) {
    const n = xs.length; if (!n) return NaN; const ord = xs.map((x, i) => i).sort((a, b) => xs[a] - xs[b]);
    const W = ws ? ws.reduce((a, b) => a + b, 0) : n, P = p / 100 * W; let cum = 0;
    for (let r = 0; r < n; r++) { const i = ord[r]; cum += ws ? ws[i] : 1;
      if (Math.abs(cum - P) < 1e-9 * Math.max(1, W)) return r + 1 < n ? (xs[i] + xs[ord[r + 1]]) / 2 : xs[i];
      if (cum > P) return xs[i]; }
    return xs[ord[n - 1]];
  }

  // ---------- collapse
  cdCollapse(s) {
    const raw = this._raw, E = this._E, P = this.cdSplit(s), O = P.O;
    const badO = Object.keys(O).find(k => !/^(by|cw|fast)$/.test(k)); if (badO) return 'option ' + badO + ' not allowed';
    const by = O.by && O.by !== true ? this.cxVarlist(O.by) : { vars: [], bad: [] }; if (by.bad.length) return 'variable ' + by.bad[0] + ' not found';
    const STATS = /^(mean|median|p([1-9]|[1-9]\d)|sd|semean|sebinomial|sepoisson|sum|rawsum|count|percent|max|min|iqr|first|last|firstnm|lastnm)$/;
    const items = []; let stat = 'mean';
    const toks = P.body.replace(/^collapse\s*/i, '').match(/\(\s*\w+\s*\)|[A-Za-z_]\w*\s*=\s*[A-Za-z_]\w*|[^\s()]+/g) || [];
    for (const t of toks) {
      let m;
      if ((m = t.match(/^\(\s*(\w+)\s*\)$/))) { stat = m[1].toLowerCase(); if (!STATS.test(stat)) return '(' + m[1] + ') is not a collapse statistic — use mean, median, p1–p99, sd, semean, sebinomial, sepoisson, sum, rawsum, count, percent, max, min, iqr, first, last, firstnm or lastnm'; continue; }
      if ((m = t.match(/^([A-Za-z_]\w*)\s*=\s*([A-Za-z_]\w*)$/))) { const src = this.cxVarFind(m[2]); if (!src) return 'variable ' + m[2] + ' not found'; items.push({ tg: m[1], src, stat }); continue; }
      const L = this.cxVarlist(t); if (L.bad.length) return 'variable ' + L.bad[0] + ' not found'; for (const v of L.vars) items.push({ tg: v, src: v, stat });
    }
    if (!items.length) return 'varlist required — e.g.  collapse (mean) y, by(group)';
    const tgs = new Set(); for (const it of items) { if (tgs.has(it.tg)) return 'target variable ' + it.tg + ' occurs more than once — rename one: (stat) newname=' + it.src; if (by.vars.includes(it.tg)) return 'variable ' + it.tg + ' is in by() and in the list — the by() variables are kept as they are'; if (!/^[A-Za-z_]\w{0,31}$/.test(it.tg)) return it.tg + ' invalid name'; tgs.add(it.tg); }
    const col = v => raw.cols[raw.names.indexOf(v)], isStr = v => col(v).k !== 'n';
    for (const it of items) if (isStr(it.src) && !/^(first|last|firstnm|lastnm|count)$/.test(it.stat)) return 'type mismatch: ' + it.src + ' is text, and (' + it.stat + ') needs numbers';
    const wt = P.wt, wv = wt ? this.cxVarFind(P.wv) : null; if (wt && !wv) return 'variable ' + P.wv + ' not found';
    if (wt === 'pw' && items.some(it => /^(sd|semean|sebinomial|sepoisson)$/.test(it.stat))) return 'pweights may not be used with sd, semean, sebinomial, or sepoisson';
    if (wt === 'iw' && items.some(it => /^(semean|sebinomial|sepoisson)$/.test(it.stat))) return 'iweights may not be used with semean, sebinomial, or sepoisson';
    if (wt === 'aw' && items.some(it => /^(sebinomial|sepoisson)$/.test(it.stat))) return 'aweights may not be used with sebinomial or sepoisson';
    let mk = this.cdRows(P.ifs, P.inr); const n = raw.n, use = new Uint8Array(n); for (let i = 0; i < n; i++) use[i] = !mk || mk[i] ? 1 : 0;
    const w = wv ? col(wv).a : null;
    if (w) for (let i = 0; i < n; i++) { if (!use[i]) continue; const x = w[i]; if (!Number.isFinite(x) || x === 0) { use[i] = 0; continue; } if (x < 0) return 'negative weights encountered'; if (wt === 'fw' && !Number.isInteger(x)) return 'may not use noninteger frequency weights'; }
    const val = (v, i) => { const c = col(v), x = c.a[i]; return c.k === 'n' ? (Number.isFinite(x) ? x : NaN) : (x == null ? '' : String(x)); };
    const miss = (v, i) => { const x = val(v, i); return typeof x === 'number' ? Number.isNaN(x) : x === ''; };
    if (O.cw) for (let i = 0; i < n; i++) if (use[i] && items.some(it => miss(it.src, i))) use[i] = 0;
    // the groups, in Stata's sort order (missing numbers last, text in byte order)
    const keyOf = i => by.vars.map(v => val(v, i)), gmap = new Map(), groups = [];
    for (let i = 0; i < n; i++) { if (!use[i]) continue; const kv = keyOf(i), key = JSON.stringify(kv.map(x => typeof x === 'number' && Number.isNaN(x) ? null : x)); let g = gmap.get(key); if (!g) { g = { kv, rows: [] }; gmap.set(key, g); groups.push(g); } g.rows.push(i); }
    const cmp1 = (a, b) => { if (typeof a === 'number') { const A = Number.isNaN(a) ? Infinity : a, B = Number.isNaN(b) ? Infinity : b; return A < B ? -1 : A > B ? 1 : 0; } return a < b ? -1 : a > b ? 1 : 0; };
    groups.sort((g, h) => { for (let j = 0; j < g.kv.length; j++) { const c = cmp1(g.kv[j], h.kv[j]); if (c) return c; } return g.rows[0] - h.rows[0]; });
    if (!by.vars.length && !groups.length) groups.push({ kv: [], rows: [] });
    const G = groups.length;
    // each statistic, Stata's way: aweights normalized to sum to the group's count for sum, count, sd; fweights,
    // iweights and pweights count as their sum
    const statOf = (it, rows) => {
      const st = it.stat, str = isStr(it.src);
      if (st === 'first' || st === 'last') { if (!rows.length) return str ? '' : NaN; return val(it.src, rows[st === 'first' ? 0 : rows.length - 1]); }
      const ok = rows.filter(i => !miss(it.src, i));
      if (st === 'firstnm' || st === 'lastnm') return ok.length ? val(it.src, ok[st === 'firstnm' ? 0 : ok.length - 1]) : (str ? '' : NaN);
      const xs = ok.map(i => val(it.src, i)), ws = w ? ok.map(i => w[i]) : null, Ni = ok.length, Sw = ws ? ws.reduce((a, b) => a + b, 0) : Ni;
      const cnt = !w || wt === 'aw' ? Ni : Sw;
      if (st === 'count' || st === 'percent') return cnt;
      if (st === 'rawsum') return xs.reduce((a, b) => a + b, 0);
      if (!Ni) return st === 'sum' ? 0 : NaN;
      const vw = ws ? (wt === 'aw' ? ws.map(x => x * Ni / Sw) : ws) : null, mean = vw ? xs.reduce((a, x, j) => a + vw[j] * x, 0) / vw.reduce((a, b) => a + b, 0) : xs.reduce((a, b) => a + b, 0) / Ni;
      if (st === 'mean') return mean;
      if (st === 'sum') return vw ? xs.reduce((a, x, j) => a + vw[j] * x, 0) : xs.reduce((a, b) => a + b, 0);
      if (st === 'max') return Math.max(...xs); if (st === 'min') return Math.min(...xs);
      if (st === 'median') return this.cdPctl(xs, ws, 50); if (st === 'iqr') return this.cdPctl(xs, ws, 75) - this.cdPctl(xs, ws, 25);
      if (st[0] === 'p') return this.cdPctl(xs, ws, +st.slice(1));
      const sd = cnt > 1 ? Math.sqrt(xs.reduce((a, x, j) => a + (vw ? vw[j] : 1) * (x - mean) ** 2, 0) / (cnt - 1)) : NaN;
      if (st === 'sd') return sd; if (st === 'semean') return sd / Math.sqrt(cnt);
      if (st === 'sebinomial') return mean >= 0 && mean <= 1 ? Math.sqrt(mean * (1 - mean) / cnt) : NaN;
      if (st === 'sepoisson') return mean >= 0 ? Math.sqrt(mean / cnt) : NaN;
      return NaN;
    };
    const names = [], labels = [], cols = [], stype = {}, vfmts = {}, fmts = {}, vlabs = {}, oldT = raw.stype || {};
    const typeOf = v => (this.cqStorage ? this.cqStorage(v)[0] : (oldT[v] || 'float')), fmtOf = v => (raw.vfmts && raw.vfmts[v]) || (raw.fmts && raw.fmts[v]) || '';
    for (const v of by.vars) { const c = col(v), j = raw.names.indexOf(v); names.push(v); labels.push(raw.labels[j] || ''); stype[v] = typeOf(v); if (fmtOf(v)) vfmts[v] = fmtOf(v); if (raw.vlabs && raw.vlabs[v]) vlabs[v] = raw.vlabs[v];
      if (c.k === 'n') { const a = new Float64Array(G); groups.forEach((g, r) => { a[r] = g.kv[by.vars.indexOf(v)]; }); cols.push({ k: 'n', a }); } else cols.push({ k: 's', a: groups.map(g => g.kv[by.vars.indexOf(v)]) }); }
    const LAB = { mean: 'mean', median: 'p 50', sd: 'sd', semean: 'semean', sebinomial: 'sebinomial', sepoisson: 'sepoisson', sum: 'sum', rawsum: 'rawsum', count: 'count', percent: 'percent', max: 'max', min: 'min', iqr: 'iqr', first: 'first', last: 'last', firstnm: 'firstnm', lastnm: 'lastnm' };
    for (const it of items) {
      const str = isStr(it.src) && it.stat !== 'count', vals = groups.map(g => statOf(it, g.rows));
      if (it.stat === 'percent') { const tot = vals.reduce((a, b) => a + b, 0); for (let r = 0; r < G; r++) vals[r] = tot ? 100 * vals[r] / tot : NaN; }
      const t0 = typeOf(it.src), keepT = /^(min|max|first|last|firstnm|lastnm)$/.test(it.stat), tt = str ? t0 : it.stat === 'count' ? (wt === 'pw' || wt === 'iw' ? 'double' : 'long') : /^(sum|rawsum)$/.test(it.stat) ? 'double' : keepT ? t0 : t0 === 'double' ? 'double' : 'float';
      names.push(it.tg); labels.push('(' + (LAB[it.stat] || ('p ' + it.stat.slice(1))) + ') ' + it.src); stype[it.tg] = tt;
      if (str) cols.push({ k: 's', a: vals.map(x => x == null ? '' : String(x)) });
      else { const a = tt === 'float' ? new Float32Array(G) : new Float64Array(G); for (let r = 0; r < G; r++) a[r] = vals[r]; cols.push({ k: 'n', a }); }
      if (fmtOf(it.src) && !/^(count|percent)$/.test(it.stat)) vfmts[it.tg] = fmtOf(it.src);
      if (keepT && raw.vlabs && raw.vlabs[it.src]) vlabs[it.tg] = raw.vlabs[it.src];
    }
    // R: dplyr's group_by and summarise, with the same rows
    const rq = v => this.cdRq(v), wr = wv ? rq(wv) : null, RS = it => { const x = rq(it.src), st = it.stat, q = p => 'quantile(' + x + ', ' + p + ', type = 2, na.rm = TRUE)';
      if (st === 'mean') return wr ? 'weighted.mean(' + x + ', ' + wr + ', na.rm = TRUE)' : 'mean(' + x + ', na.rm = TRUE)';
      if (st === 'sum') return wr ? 'sum(' + (wt === 'aw' ? wr + ' / sum(' + wr + '[!is.na(' + x + ')]) * sum(!is.na(' + x + '))' : wr) + ' * ' + x + ', na.rm = TRUE)' : 'sum(' + x + ', na.rm = TRUE)';
      if (st === 'rawsum') return 'sum(' + x + ', na.rm = TRUE)'; if (st === 'count') return wr && wt !== 'aw' ? 'sum(' + wr + '[!is.na(' + x + ')])' : 'sum(!is.na(' + x + '))';
      if (st === 'max') return 'max(' + x + ', na.rm = TRUE)'; if (st === 'min') return 'min(' + x + ', na.rm = TRUE)';
      if (st === 'median') return wr ? 'Hmisc::wtd.quantile(' + x + ', ' + wr + ', 0.5)   # weighted' : 'median(' + x + ', na.rm = TRUE)';
      if (st === 'iqr') return 'IQR(' + x + ', na.rm = TRUE, type = 2)'; if (st[0] === 'p') return q(+st.slice(1) / 100);
      if (st === 'sd') return 'sd(' + x + ', na.rm = TRUE)'; if (st === 'semean') return 'sd(' + x + ', na.rm = TRUE) / sqrt(sum(!is.na(' + x + ')))';
      if (st === 'first') return 'dplyr::first(' + x + ')'; if (st === 'last') return 'dplyr::last(' + x + ')';
      if (st === 'firstnm') return 'dplyr::first(na.omit(' + x + '))'; if (st === 'lastnm') return 'dplyr::last(na.omit(' + x + '))';
      if (st === 'percent') return 'sum(!is.na(' + x + '))   # then 100 * n / sum(n)';
      return 'NA   # (' + st + '): no R line written here'; };
    const rIf = P.ifs ? (this.stataCond(P.ifs, { rOnly: true }).r || '') : '', rl = ['library(dplyr)', 'df <- df' + (rIf ? ' |>\n  filter(' + rIf + ')' : '') + (by.vars.length ? ' |>\n  group_by(' + by.vars.map(rq).join(', ') + ')' : '') + ' |>\n  summarise(' + items.map(it => rq(it.tg) + ' = ' + RS(it)).join(',\n            ') + (by.vars.length ? ', .groups = "drop"' : '') + ')'];
    this.cdReplace({ n: G, names, labels, cols, stype, vfmts, fmts, vlabs }, 'collapse');
    this.pushLog({ t: 'stata', stata: s, r: rl.join('\n'), tbl: '', res: this.fmtN(G) + ' observation' + (G === 1 ? '' : 's') + ', ' + names.length + ' variable' + (names.length === 1 ? '' : 's') });
    this.cdOk(s);
  }

  // ---------- reshape long / wide
  cdReshape(s) {
    const raw = this._raw, P = this.cdSplit(s), O = P.O, m = P.body.match(/^reshape\s+(long|wide)\b\s*(.*)$/i);
    if (!m) return 'reshape: use  reshape long stub, i(id) j(year)   or   reshape wide stub, i(id) j(year)';
    const dir = m[1].toLowerCase(), stubs = m[2].trim().split(/\s+/).filter(Boolean), strJ = !!O.string;
    const badO = Object.keys(O).find(k => !/^(i|j|string|favor)$/.test(k)); if (badO) return 'option ' + badO + ' not allowed';
    if (!stubs.length) return 'reshape ' + dir + ' needs the stubs: reshape ' + dir + ' stub, i(id) j(year)';
    if (!O.i || O.i === true) return 'option i() required';
    const I = this.cxVarlist(O.i); if (I.bad.length) return 'variable ' + I.bad[0] + ' not found';
    const jSpec = O.j && O.j !== true ? String(O.j).trim().split(/\s+/) : []; const jName = jSpec[0] || (dir === 'long' ? '_j' : '');
    if (dir === 'wide' && !jName) return 'option j() required';
    const col = v => raw.cols[raw.names.indexOf(v)], ix = v => raw.names.indexOf(v), val = (v, i) => { const c = col(v), x = c.a[i]; return c.k === 'n' ? (Number.isFinite(x) ? x : NaN) : (x == null ? '' : String(x)); };
    const keyStr = (vars, i) => JSON.stringify(vars.map(v => { const x = val(v, i); return typeof x === 'number' && Number.isNaN(x) ? null : x; }));
    const cmpV = (a, b) => { if (typeof a === 'number' && typeof b === 'number') { const A = Number.isNaN(a) ? Infinity : a, B = Number.isNaN(b) ? Infinity : b; return A - B; } return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0; };
    const typeOf = v => (this.cqStorage ? this.cqStorage(v)[0] : 'float'), fmtOf = v => (raw.vfmts && raw.vfmts[v]) || (raw.fmts && raw.fmts[v]) || '';
    const nd = { names: [], labels: [], cols: [], stype: {}, vfmts: {}, fmts: {}, vlabs: {} }, addCol = (name, label, c, from) => { nd.names.push(name); nd.labels.push(label || ''); nd.cols.push(c); if (from) { nd.stype[name] = typeOf(from); if (fmtOf(from)) nd.vfmts[name] = fmtOf(from); if (raw.vlabs && raw.vlabs[from]) nd.vlabs[name] = raw.vlabs[from]; } };
    const order = rows => rows.slice().sort((a, b) => { for (const v of I.vars) { const c = cmpV(val(v, a), val(v, b)); if (c) return c; } return a - b; });
    const pat = st => { const at = st.indexOf('@'), pre = at >= 0 ? st.slice(0, at) : st, suf = at >= 0 ? st.slice(at + 1) : ''; return { pre, suf, re: new RegExp('^' + pre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(.+?)' + suf.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$'), name: J => pre + J + suf }; };
    const all = [...Array(raw.n).keys()];
    if (dir === 'long') {
      if (raw.names.some(n => n.toLowerCase() === jName.toLowerCase())) return 'variable ' + jName + ' already defined — j() names a new variable in reshape long';
      const seen = new Set(); for (const i of all) { const k = keyStr(I.vars, i); if (seen.has(k)) return 'variable ' + I.vars.join(' ') + ' does not uniquely identify the observations — reshape long needs one row per ' + I.vars.join(' '); seen.add(k); }
      const P2 = stubs.map(pat), xij = new Map(), jvals = new Set();
      P2.forEach((p, k) => { const hits = raw.names.filter(n => !I.vars.includes(n) && p.re.test(n)).map(n => ({ n, J: n.match(p.re)[1] })).filter(h => strJ || /^-?\d+$/.test(h.J)); if (!hits.length) throw new Error('variable ' + stubs[k] + ' not found — no variable names start with ' + p.pre + (p.suf ? ' and end with ' + p.suf : '')); for (const h of hits) { xij.set(k + '|' + h.J, h.n); jvals.add(h.J); } });
      let J = [...jvals]; J = strJ ? J.sort() : J.map(Number).sort((a, b) => a - b).map(String);
      if (jSpec.length > 1) { const want = new Set(); for (const t of jSpec.slice(1)) { const r = t.match(/^(-?\d+)-(-?\d+)$/); if (r && !strJ) for (let q = +r[1]; q <= +r[2]; q++) want.add(String(q)); else want.add(t.replace(/^"|"$/g, '')); } J = J.filter(x => want.has(x)); }
      const used = new Set(xij.values()), xi = raw.names.filter(n => !I.vars.includes(n) && !used.has(n)), rows = order(all), N = rows.length * J.length;
      for (const v of I.vars) { const c = col(v); addCol(v, raw.labels[ix(v)], c.k === 'n' ? { k: 'n', a: Float64Array.from({ length: N }, (_, r) => c.a[rows[Math.floor(r / J.length)]]) } : { k: 's', a: Array.from({ length: N }, (_, r) => c.a[rows[Math.floor(r / J.length)]]) }, v); }
      if (strJ) { addCol(jName, '', { k: 's', a: Array.from({ length: N }, (_, r) => J[r % J.length]) }); nd.stype[jName] = 'str' + Math.max(1, ...J.map(x => x.length)); }
      else { addCol(jName, '', { k: 'n', a: Float64Array.from({ length: N }, (_, r) => +J[r % J.length]) }); const mx = Math.max(...J.map(x => Math.abs(+x))); nd.stype[jName] = mx <= 100 ? 'byte' : mx <= 32740 ? 'int' : 'long'; }
      P2.forEach((p, k) => { const first = J.map(x => xij.get(k + '|' + x)).find(Boolean), isS = J.some(x => { const v = xij.get(k + '|' + x); return v && col(v).k !== 'n'; });
        const a = isS ? new Array(N).fill('') : new Float64Array(N).fill(NaN);
        rows.forEach((i, r) => J.forEach((x, q) => { const v = xij.get(k + '|' + x); if (v) { const c = col(v), y = c.a[i]; a[r * J.length + q] = isS ? (y == null ? '' : String(c.k === 'n' ? (Number.isFinite(y) ? y : '') : y)) : (c.k === 'n' && Number.isFinite(y) ? y : NaN); } }));
        addCol(p.pre + p.suf, '', isS ? { k: 's', a } : { k: 'n', a }, first); });
      for (const v of xi) { const c = col(v); addCol(v, raw.labels[ix(v)], c.k === 'n' ? { k: 'n', a: Float64Array.from({ length: N }, (_, r) => c.a[rows[Math.floor(r / J.length)]]) } : { k: 's', a: Array.from({ length: N }, (_, r) => c.a[rows[Math.floor(r / J.length)]]) }, v); }
      nd.n = N;
      const tbl = this.cdReshapeTable('long', J, raw.n, N, raw.names.length, nd.names.length, jName, P2.map((p, k) => [J.map(x => xij.get(k + '|' + x)).filter(Boolean).join(' '), p.pre + p.suf]));
      const rcode = 'df <- reshape(df, direction = "long", idvar = ' + (I.vars.length > 1 ? 'c(' + I.vars.map(v => JSON.stringify(v)).join(', ') + ')' : JSON.stringify(I.vars[0])) + ', timevar = ' + JSON.stringify(jName) + ', varying = list(' + P2.map((p, k) => 'c(' + J.map(x => JSON.stringify(xij.get(k + '|' + x) || '')).join(', ') + ')').join(', ') + '), v.names = c(' + P2.map(p => JSON.stringify(p.pre + p.suf)).join(', ') + '), times = c(' + J.map(x => strJ ? JSON.stringify(x) : x).join(', ') + '))';
      this.cdReplace(nd, 'reshape long'); this._cdReshape = { dir: 'long', stubs, I: I.vars, j: jName, strJ };
      this.pushLog({ t: 'stata', stata: s, r: rcode + '\ndf <- df[order(' + I.vars.map(v => 'df$' + this.cdRq(v)).join(', ') + ', df$' + this.cdRq(jName) + '), ]; rownames(df) <- NULL', tbl, res: '' }); this.cdOk(s); return;
    }
    // wide
    const jv = this.cxVarFind(jName); if (!jv) return 'variable ' + jName + ' not found';
    if (col(jv).k !== 'n' && !strJ) return 'variable ' + jv + ' is string; specify the string option';
    const X = stubs.map(st => { const p = pat(st), v = this.cxVarFind(p.pre + p.suf); if (!v) throw new Error('variable ' + p.pre + p.suf + ' not found'); return { v, p }; });
    const seen = new Set(); for (const i of all) { const k = keyStr([...I.vars, jv], i); if (seen.has(k)) return 'values of variable ' + jv + ' not unique within ' + I.vars.join(' ') + ' — reshape wide needs one row per ' + I.vars.join(' ') + ' and ' + jv; seen.add(k); }
    const jOf = i => { const x = val(jv, i); return typeof x === 'number' ? (Number.isNaN(x) ? null : String(x)) : x; };
    let J = [...new Set(all.map(jOf).filter(x => x != null && x !== ''))]; J = strJ ? J.sort() : J.map(Number).sort((a, b) => a - b).map(String);
    if (J.some(x => !/^[\w-]+$/.test(x.replace(/-/g, '_')))) return 'the values of ' + jv + ' cannot be parts of variable names';
    const used = new Set([...I.vars, jv, ...X.map(x => x.v)]), xi = raw.names.filter(n => !used.has(n));
    const groups = new Map(); for (const i of order(all)) { const k = keyStr(I.vars, i); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); }
    for (const v of xi) for (const rows of groups.values()) { const a0 = val(v, rows[0]); if (rows.some(i => cmpV(val(v, i), a0) !== 0 && !(typeof a0 === 'number' && Number.isNaN(a0) && Number.isNaN(val(v, i))))) return 'variable ' + v + ' not constant within ' + I.vars.join(' ') + ' — add it to the stubs, or drop it first'; }
    const G = [...groups.values()], N = G.length;
    for (const v of I.vars) { const c = col(v); addCol(v, raw.labels[ix(v)], c.k === 'n' ? { k: 'n', a: Float64Array.from(G, rows => c.a[rows[0]]) } : { k: 's', a: G.map(rows => c.a[rows[0]]) }, v); }
    for (const x of J) for (const { v, p } of X) { const c = col(v), nm = p.name(strJ ? x : x.replace('-', '_')); if (nd.names.includes(nm) || xi.includes(nm)) return 'variable ' + nm + ' already defined';
      const a = c.k === 'n' ? new Float64Array(N).fill(NaN) : new Array(N).fill(''); G.forEach((rows, r) => { const hit = rows.find(i => jOf(i) === x); if (hit != null) a[r] = c.a[hit]; });
      addCol(nm, x + ' ' + (raw.labels[ix(v)] || v), { k: c.k === 'n' ? 'n' : 's', a }, v); }
    for (const v of xi) { const c = col(v); addCol(v, raw.labels[ix(v)], c.k === 'n' ? { k: 'n', a: Float64Array.from(G, rows => c.a[rows[0]]) } : { k: 's', a: G.map(rows => c.a[rows[0]]) }, v); }
    nd.n = N;
    const tbl = this.cdReshapeTable('wide', J, raw.n, N, raw.names.length, nd.names.length, jv, X.map(({ v, p }) => [v, J.map(x => p.name(strJ ? x : x.replace('-', '_'))).join(' ')]));
    const rcode = 'df <- reshape(df, direction = "wide", idvar = ' + (I.vars.length > 1 ? 'c(' + I.vars.map(v => JSON.stringify(v)).join(', ') + ')' : JSON.stringify(I.vars[0])) + ', timevar = ' + JSON.stringify(jv) + ', v.names = c(' + X.map(x => JSON.stringify(x.v)).join(', ') + '), sep = "")';
    this.cdReplace(nd, 'reshape wide'); this._cdReshape = { dir: 'wide', stubs, I: I.vars, j: jv, strJ };
    this.pushLog({ t: 'stata', stata: s, r: rcode, tbl, res: '' }); this.cdOk(s);
  }
  cdReshapeTable(dir, J, n0, n1, k0, k1, jv, xij) {
    const L = [], f = x => this.fmtN(x), W = 'Wide', Lg = 'Long', pad = (a, b) => (a + b.padStart(Math.max(0, 47 - a.length))), arrow = (a, b) => a + '   ->   ' + b;
    L.push('(j = ' + (J.length > 12 ? J.slice(0, 12).join(' ') + ' …' : J.join(' ')) + ')', '');
    L.push(dir === 'long' ? 'Data'.padEnd(45) + W.padStart(4) + '   ->   ' + Lg : 'Data'.padEnd(44) + Lg.padStart(4) + '    ->   ' + W, '-'.repeat(77));
    L.push(pad('Number of observations', f(n0)) + '   ->   ' + f(n1), pad('Number of variables', String(k0)) + '   ->   ' + k1);
    L.push(dir === 'long' ? 'j variable (' + J.length + ' values)'.padEnd(47) + '   ->   ' + jv : pad('j variable (' + J.length + ' values)', jv) + '   ->   (dropped)');
    L.push('xij variables:'); for (const [a, b] of xij) L.push(arrow(a.padStart(47), b));
    L.push('-'.repeat(77));
    return L.join('\n');
  }

  // ---------- duplicates examples / list / tag / drop (report was there)
  cdDup(s) {
    const raw = this._raw, P = this.cdSplit(s), O = P.O, m = P.body.match(/^duplicates\s+(\w+)\s*(.*)$/i); if (!m) return 'duplicates: use  duplicates report | examples | list | tag | drop [varlist]';
    const sub = m[1].toLowerCase(), vl = m[2].trim(), L = vl ? this.cxVarlist(vl) : { vars: raw.names.slice(), bad: [] }; if (L.bad.length) return 'variable ' + L.bad[0] + ' not found';
    const vars = L.vars, mk = this.cdRows(P.ifs, P.inr), idx = vars.map(v => raw.names.indexOf(v)), terms = 'Duplicates in terms of ' + (vl ? vars.join(' ') : 'all variables');
    const key = i => idx.map(j => { const x = raw.cols[j].a[i]; return x == null || (typeof x === 'number' && !Number.isFinite(x)) ? '.' : String(x); }).join('\u0001');
    const grp = new Map(), order = []; for (let i = 0; i < raw.n; i++) { if (mk && !mk[i]) continue; const k = key(i); if (!grp.has(k)) { grp.set(k, []); order.push(k); } grp.get(k).push(i); }
    const cols = 'df[c(' + vars.map(v => JSON.stringify(v)).join(', ') + ')]';
    if (sub === 'tag') {
      const g = O.generate || O.gen || O.g; if (!g || g === true) return 'option generate() required';
      const nm = String(g).trim(); if (!/^[A-Za-z_]\w{0,31}$/.test(nm)) return nm + ' invalid name'; if (raw.names.some(x => x.toLowerCase() === nm.toLowerCase())) return 'variable ' + nm + ' already defined';
      const a = new Float64Array(raw.n).fill(NaN); let mx = 0; for (const rows of grp.values()) for (const i of rows) { a[i] = rows.length - 1; if (rows.length - 1 > mx) mx = rows.length - 1; }
      this.snap('duplicates tag'); raw.names.push(nm); raw.labels.push(''); raw.cols.push({ k: 'n', a }); raw.stype = raw.stype || {}; raw.stype[nm] = mx <= 100 ? 'byte' : mx <= 32740 ? 'int' : 'long';
      const j = raw.names.length - 1, cl = this.state.cols.concat([Object.assign(this._E.profileCol(raw, j, this.state.autoScreen), { idx: j })]);
      this._dataRev = (this._dataRev || 0) + 1; this.clearMemo(); this.setState({ cols: cl, nRows: raw.n, dver: (this.state.dver || 0) + 1 });
      this.pushLog({ t: 'stata', stata: s, r: 'df$' + this.cdRq(nm) + ' <- ave(seq_len(nrow(df)), ' + cols + ', FUN = length) - 1', tbl: terms, res: '' }); this.cdOk(s); return;
    }
    if (sub === 'drop') {
      if (vl && !O.force) return 'force option required with duplicates drop varlist — the rows dropped may differ on other variables';
      const drop = new Uint8Array(raw.n); let k = 0; for (const rows of grp.values()) for (const i of rows.slice(1)) { drop[i] = 1; k++; }
      if (k) { const keep = []; for (let i = 0; i < raw.n; i++) if (!drop[i]) keep.push(i);
        this.cdReplace({ n: keep.length, names: raw.names.slice(), labels: raw.labels.slice(), cols: raw.cols.map(c => Object.assign({}, c, { a: c.k === 'n' ? Float64Array.from(keep, i => c.a[i]) : keep.map(i => c.a[i]) }, c.x ? { x: keep.map(i => c.x[i]) } : {}, c.um ? { um: Float64Array.from(keep, i => c.um[i]) } : {})), stype: Object.assign({}, raw.stype || {}), fmts: Object.assign({}, raw.fmts || {}), vfmts: Object.assign({}, raw.vfmts || {}), vlabs: raw.vlabs }, 'duplicates drop'); }
      this.pushLog({ t: 'stata', stata: s, r: 'df <- df[!duplicated(' + cols + '), ]', tbl: terms + '\n\n(' + this.fmtN(k) + ' observation' + (k === 1 ? '' : 's') + ' deleted)', res: '' }); this.cdOk(s); return;
    }
    if (sub === 'list' || sub === 'examples' || sub === 'example' || sub === 'exa' || sub === 'l' || sub === 'li' || sub === 'lis') {
      const ex = /^ex/.test(sub), dup = order.map(k => grp.get(k)).filter(rows => rows.length > 1); let gno = 0; const R = [];
      for (const rows of dup) { gno++; for (const i of (ex ? rows.slice(0, 1) : rows)) R.push({ g: gno, i, c: rows.length }); }
      const head = ex ? ['group:', '#', 'e.g. obs'] : ['Group', 'Obs'], show = (j, i) => { const c = raw.cols[j], x = c.a[i]; if (c.k !== 'n') return x == null ? '' : String(x); if (!Number.isFinite(x)) return '.'; const vlab = raw.vlabs && raw.vlabs[raw.names[j]]; const lab = vlab && vlab.get ? vlab.get(x) : null; return lab != null ? String(lab) : this.stataG(x); };
      const rows = R.map(r => (ex ? [String(r.g), String(r.c), String(r.i + 1)] : [String(r.g), String(r.i + 1)]).concat(idx.map(j => show(j, r.i))));
      const H = head.concat(vars.map(v => this.abbr ? this.abbr(v, 8) : v)), wd = H.map((h, c) => Math.max(h.length, ...rows.map(r => r[c].length)));
      const line = '  +' + '-'.repeat(wd.reduce((a, b) => a + b + 2, 1)) + '+', fmt = r => '  | ' + r.map((x, c) => x.padStart(wd[c])).join('  ') + ' |';
      const tbl = [terms, ''].concat(rows.length ? [line, fmt(H), '  |' + '-'.repeat(wd.reduce((a, b) => a + b + 2, 1)) + '|'].concat(rows.map(fmt), [line]) : ['(0 observations are duplicates)']).join('\n');
      this.pushLog({ t: 'stata', stata: s, r: ex ? 'k <- ' + cols + '\ndf[!duplicated(k) & duplicated(k, fromLast = TRUE), ]   # the first row of each group of copies' : 'df[duplicated(' + cols + ') | duplicated(' + cols + ', fromLast = TRUE), ]', tbl, res: '' }); this.cdOk(s); return;
    }
    return 'duplicates ' + sub + ' is not a subcommand — use report, examples, list, tag or drop';
  }

  // ---------- the timelines: xtline y [, overlay] and twoway line / area y t [, by(g)]
  cdXtline(s) {
    const S = this.state, P = this.cdSplit(s), O = P.O, ys = this.cxVarlist(P.body.replace(/^xtline\s*/i, '')); if (ys.bad.length) return 'variable ' + ys.bad[0] + ' not found'; if (!ys.vars.length) return 'xtline: use  xtline y, overlay  (after xtset panel time)';
    const t = O.t || O.tvar ? this.cxVarFind(O.t || O.tvar) : S.tsT, g = O.i || O.ivar ? this.cxVarFind(O.i || O.ivar) : S.tsU;
    if (!t || !g) return 'xtline needs the panel and the time: xtset panel time first, or xtline y, i(panel) t(time)';
    const y = ys.vars[0], note = ys.vars.length > 1 ? 'note: one variable is drawn here (' + y + '); ' + ys.vars.slice(1).join(' ') + (ys.vars.length > 2 ? ' are' : ' is') + ' left out' : '';
    return this.cdLineChart(s, O.overlay ? 'line' : 'panel', t, y, g, P.ifs, note);
  }
  // one line or area over time (twoway line y t, twoway (area y t), … by(g)); other twoway shapes go on to the
  // console's own twoway reading
  cdTwMatch(s) { return /^\w+\s+\(?\s*(line|area)\s+[A-Za-z_]\w*\s+[A-Za-z_]\w*\s*\)?\s*$/i.test(this.cdSplit(s).body); }
  cdTwLine(s) {
    const P = this.cdSplit(s), O = P.O, m = P.body.match(/^\w+\s+\(?\s*(line|area)\s+([A-Za-z_]\w*)\s+([A-Za-z_]\w*)\s*\)?\s*$/i);
    if (!m) return 'twoway: use  twoway line y t';
    const y = this.cxVarFind(m[2]), t = this.cxVarFind(m[3]); if (!y) return 'variable ' + m[2] + ' not found'; if (!t) return 'variable ' + m[3] + ' not found';
    const byv = O.by && O.by !== true ? this.cxVarFind(String(O.by).split(/[\s,]/)[0]) : null; if (O.by && !byv) return 'variable ' + O.by + ' not found';
    return this.cdLineChart(s, byv ? 'panel' : m[1].toLowerCase() === 'area' ? 'area' : 'line', t, y, byv, P.ifs, '');
  }
  cdLineChart(s, kind, t, y, g, ifs, note) {
    const raw = this._raw, ty = raw.cols[raw.names.indexOf(y)]; if (!ty || ty.k !== 'n') return y + ' is not numeric';
    if (ifs) { const r = this.stataCond(ifs); if (r.error) return r.error; }
    // a date variable is drawn in its own unit, as Stata draws it (months for %tm, days for %td …)
    const cfg = { x: t, y }, fk = this.cbDateFmt ? this.cbDateFmt(t) : ''; if (g) cfg.group = g; if (fk) cfg.tstep = { d: 'day', c: 'day', w: 'week', m: 'month', q: 'quarter', y: 'year' }[fk];
    this.cpArm && this.cpArm('typed');
    this.setState(st => ({ tab: 'plots', plotKind: kind, pX: t, pY: y, mfMobile: 'analysis', csPages: { ...(st.csPages || {}), [kind]: { ...((st.csPages || {})[kind] || {}), ...cfg } }, mfCmd: '', mfCmdErr: '', mfCmdOk: '✓ ' + s }));
    if (note) this.pushLog({ t: 'stata', stata: s, r: '# see the chart', tbl: note, res: '' });
  }
  // GM26 console data end
