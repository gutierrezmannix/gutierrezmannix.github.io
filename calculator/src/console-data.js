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
    if (w0 === 'mvdecode') return this.cdMvdecode(s);   // build .148: false for _all, which keeps the every-variable setting
    if (w0 === 'assert') return this.cdGuard(() => this.cdAssert(s));
    if (w0 === 'alpha') return this.cdGuard(() => this.exAlpha(s));
    if (w0 === 'isid') return this.cdGuard(() => this.cdIsid(s));
    if (w0 === 'expand') return this.cdGuard(() => this.cdExpand(s));   // build .160
    if (w0 === 'clonevar') return this.cdGuard(() => this.cdClonevar(s));
    if (w0 === 'fvset') return this.cdGuard(() => this.cdFvset(s));
    return this.cdGraphRun(s, w0);   // build .146: qnorm, pnorm, ac, pac, lowess, kdensity, graph dot, twoway lowess / kdensity / pcspike / rspike
  }
  cdGuard(f) { try { const m = f(); if (typeof m === 'string') this.setState({ mfCmdErr: m, mfCmdOk: '' }); return true; } catch (e) { this.setState({ mfCmdErr: String(e && e.message || e), mfCmdOk: '' }); return true; } }
  cdOk(s) { this.setState({ mfCmd: '', mfCmdErr: '', mfCmdOk: '✓ ' + s }); }
  cdRq(n) { return /^[A-Za-z.][\w.]*$/.test(n) && !/^\.\d/.test(n) && !/^(if|else|repeat|while|function|for|in|next|break|TRUE|FALSE|NULL|Inf|NaN|NA)$/.test(n) ? n : '`' + n + '`'; }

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
    // build .154: a dot separates the parts (13.02.2007 08:00) but for the seconds' decimals (08:00:12.5)
    let toks = (s.replace(/(:\d{1,2}:\d{1,2})\.(\d+)/, '$1\u0001$2').match(/\d+(?:\u0001\d+)?|[a-z]+/g) || []).map(t => t.replace('\u0001', '.'));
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
  cdFmtDate(v, f, pad) {
    const g = String(f).trim(), left = g[1] === '-', kd = g.replace(/^%-?/, '%'), kind = kd[1] === 'd' ? 'd' : kd[2], w = pad ? this.cdDateCodes(kind, kd, null).length : 0;
    // build .155: a number that is no date in this unit (milliseconds under %td) stays a number; it was a JavaScript error
    const far = Math.abs(v) > { d: 2.94e6, c: 2.54e14, C: 2.54e14, w: 420000, m: 97000, q: 32300, h: 16200, y: 1e9 }[kind];
    const t = !Number.isFinite(v) ? '.' : far ? this.stataG(v) : this.cdDateCodes(kind, kd, v); return pad ? (left ? t.padEnd(w) : t.padStart(w)) : t;
  }
  // build .154: every code of [D] Datetime display formats, for %tw %tm %tq %th %ty too (%tmMon_CCYY, %tqCCYY!Qq). v null
  // gives the widest text the format can print, to which display pads (Wednesday 15 January 2020 in 27 columns)
  cdDateCodes(kind, g, v) {
    const p2 = x => String(x).padStart(2, '0'), wide = v === null, MO = this.cdMonths(), MON = 'January February March April May June July August September October November December'.split(' '), DAY = 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ');
    if (kind === 'g' || (kind === 'y' && !wide && (v < 100 || v > 9999) && !g.slice(3))) return wide ? '' : String(Math.round(v));   // build .154: tsset t, yearly on 1 to 8 prints 1 to 8
    const codes = (kind === 'd' ? g.replace(/^%t?d/, '') : g.slice(3)) || { d: 'DDmonCCYY', c: 'DDmonCCYY_HH:MM:SS', C: 'DDmonCCYY_HH:MM:SS', w: 'CCYY!www', m: 'CCYY!mnn', q: 'CCYY!qq', h: 'CCYY!hh', y: 'CCYY' }[kind];
    const fl = (k, n) => { const r = Math.floor(v), y = Math.floor(r / n); return [1960 + y, r - y * n + 1]; }, tm = kind === 'c' || kind === 'C'; let Y = 2020, Mo = 9, D = 28, wk = 52, day = 0, ms = 0;
    if (!wide) { if (kind === 'd' || tm) { day = tm ? Math.floor(v / 86400000) : Math.floor(v); [Y, Mo, D] = this.cdYmd(day); ms = tm ? v - day * 86400000 : 0; } else if (kind === 'm') [Y, Mo] = fl('m', 12); else if (kind === 'q') { [Y, Mo] = fl('q', 4); Mo = Mo * 3 - 2; } else if (kind === 'h') { [Y, Mo] = fl('h', 2); Mo = Mo * 6 - 5; } else if (kind === 'w') { [Y, wk] = fl('w', 52); } else Y = Math.round(v);
      if (kind === 'y' || kind === 'm' || kind === 'q' || kind === 'h') { D = 1; if (kind === 'y') Mo = 1; day = this.cdDays(Y, Mo, 1); } if (kind === 'w') { day = this.cdDays(Y, 1, 1) + (wk - 1) * 7; [, Mo, D] = this.cdYmd(day); } else wk = Math.min(52, Math.floor((day - this.cdDays(Y, 1, 1)) / 7) + 1); }
    const hh = Math.floor(ms / 3600000), mi = Math.floor(ms / 60000) % 60, ss = Math.floor(ms / 1000) % 60, fr = Math.floor(ms) % 1000, h12 = hh % 12 || 12, dow = wide ? 3 : ((day % 7) + 12) % 7 || 0, jj = wide ? 366 : day - this.cdDays(Y, 1, 1) + 1, mon = wide ? 'September' : MON[Mo - 1], n2 = x => (wide ? '99' : String(x)), ap = hh < 12 ? 'a' : 'p';   // 01jan1960 was a Friday
    const T = [['CC', p2(Math.floor(Y / 100))], ['cc', n2(Math.floor(Y / 100))], ['YY', p2(((Y % 100) + 100) % 100)], ['yy', n2(Y % 100)], ['JJJ', String(jj).padStart(3, '0')], ['jjj', String(jj)], ['Month', mon], ['month', mon.toLowerCase()], ['Mon', mon.slice(0, 3)], ['mon', mon.slice(0, 3).toLowerCase()], ['NN', p2(Mo)], ['nn', n2(Mo)], ['DAYNAME', DAY[dow].padEnd(9)], ['Dayname', DAY[dow]], ['dayname', DAY[dow].toLowerCase()], ['Day', DAY[dow].slice(0, 3)], ['day', DAY[dow].slice(0, 3).toLowerCase()], ['Da', DAY[dow].slice(0, 2)], ['da', DAY[dow].slice(0, 2).toLowerCase()], ['DD', p2(D)], ['dd', n2(D)],
      ['WW', p2(wk)], ['ww', n2(wk)], ...(tm ? [['HH', p2(hh)], ['Hh', p2(h12)], ['hH', n2(hh)], ['hh', n2(h12)], ['MM', p2(mi)], ['mm', n2(mi)], ['SS', p2(ss)], ['ss', n2(ss)], ['.sss', '.' + String(fr).padStart(3, '0')], ['.ss', '.' + p2(Math.floor(fr / 10))], ['.s', '.' + Math.floor(fr / 100)], ['a.m.', ap + '.m.'], ['A.M.', ap.toUpperCase() + '.M.'], ['p.m.', ap + '.m.'], ['P.M.', ap.toUpperCase() + '.M.'], ['am', ap + 'm'], ['pm', ap + 'm'], ['AM', ap.toUpperCase() + 'M'], ['PM', ap.toUpperCase() + 'M']] : []), ['q', String(Math.ceil(Mo / 3))], ['h', Mo > 6 ? '2' : '1'], ['+', ''], ['_', ' '],
      // build .154: the one-letter codes Stata still reads after %td (%tdCYND is 20261222, %tdCY-N-D 2026-12-22, %tdD_m_Y 22 Dec 26); the two-letter codes above are tried first
      ...(kind === 'd' ? [['C', p2(Math.floor(Y / 100))], ['c', n2(Math.floor(Y / 100))], ['Y', p2(((Y % 100) + 100) % 100)], ['y', n2(Y % 100)], ['M', mon], ['m', mon.slice(0, 3)], ['L', mon.toLowerCase()], ['l', mon.slice(0, 3).toLowerCase()], ['N', p2(Mo)], ['n', n2(Mo)], ['D', p2(D)], ['d', n2(D)], ['J', String(jj).padStart(3, '0')], ['j', String(jj)], ['W', p2(wk)], ['w', n2(wk)]] : [])];
    let out = '', i = 0; while (i < codes.length) { if (codes[i] === '!' && i + 1 < codes.length) { out += codes[i + 1]; i += 2; continue; } const h = T.find(q => codes.startsWith(q[0], i)); if (h) { out += h[1]; i += h[0].length; } else out += codes[i++]; } return out;
  }
  // td(15jan2020), tm(2020m1), tq(2020q1), th(), tw(), ty(), tc(15jan2020 13:45:00): the number each stands for
  cdLiterals(src) {
    // build .154: tin(1980, 1990), tin(2020q1, ) and twithin() read the tsset time variable and its format ([FN] Selecting time-span functions)
    const lit = (k, body) => { const p = this.cdParse(body, { d: 'DMY', m: 'YM', q: 'YQ', h: 'YH', w: 'YW', c: 'DMYhms' }[k]); return !p ? NaN : k === 'd' ? this.cdDays(p.Y, p.M, p.D) : k === 'm' ? (p.Y - 1960) * 12 + p.M - 1 : k === 'q' ? (p.Y - 1960) * 4 + p.Q - 1 : k === 'h' ? (p.Y - 1960) * 2 + p.H - 1 : k === 'w' ? (p.Y - 1960) * 52 + p.W - 1 : this.cdDays(p.Y, p.M, p.D) * 86400000 + ((p.h || 0) * 3600 + (p.m || 0) * 60 + (p.s || 0)) * 1000; };
    if (/\b(tin|twithin)\s*\(/i.test(src)) src = String(src).split(/("[^"]*")/).map((q, i) => i % 2 ? q : q.replace(/\b(tin|twithin)\(\s*([^(),"]*?)\s*(?:,\s*([^(),"]*?)\s*)?\)/gi, (m, f, a, b) => {
      const ts = this.ctNeed(), k = (/^%-?t([dmqhwcC])/.exec(this.cqStorage(ts.t)[1]) || [])[1], eq = /^tin$/i.test(f) ? '=' : '', V = x => { const v = k && !/^-?\d+(\.\d+)?$/.test(x) ? lit(k.toLowerCase(), x) : k && /^\d{4}$/.test(x) && k !== 'c' ? NaN : Number(x); if (!Number.isFinite(v)) throw new Error('invalid syntax\n(' + f + '(): ' + x + ' is not a date for the format of ' + ts.t + ')'); return v; };
      return '(' + (a ? ts.t + ' >' + eq + ' ' + V(a) + ' & ' : '') + ts.t + (b ? ' <' + eq + ' ' + V(b) : ' < .') + ')'; })).join('');
    return String(src).split(/("[^"]*")/).map((q, i) => i % 2 ? q : q.replace(/\bt([dmqhwyc])\(\s*([^()"]*?)\s*\)/gi, (m, k, body) => {
      const kk = k.toLowerCase();
      const p = kk === 'd' ? this.cdParse(body, 'DMY') : kk === 'm' ? this.cdParse(body, 'YM') : kk === 'q' ? this.cdParse(body, 'YQ') : kk === 'h' ? this.cdParse(body, 'YH') : kk === 'w' ? this.cdParse(body, 'YW') : kk === 'y' ? this.cdParse(body, 'Y') : this.cdParse(body, 'DMYhms');
      if (!p) return m;
      const v = kk === 'd' ? this.cdDays(p.Y, p.M, p.D) : kk === 'm' ? (p.Y - 1960) * 12 + p.M - 1 : kk === 'q' ? (p.Y - 1960) * 4 + p.Q - 1 : kk === 'h' ? (p.Y - 1960) * 2 + p.H - 1 : kk === 'w' ? (p.Y - 1960) * 52 + p.W - 1 : kk === 'y' ? p.Y : this.cdDays(p.Y, p.M, p.D) * 86400000 + ((p.h || 0) * 3600 + (p.m || 0) * 60 + (p.s || 0)) * 1000;
      return Number.isFinite(v) ? '(' + v + ')' : m;
    })).join('');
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
  cdState() { const S = this.state, st = {}; ['cols', 'treat', 'hiddenVars', 'genTags', 'weightVar', 'exploreVar', 'xVar', 'yVar', 'depVar', 'predictors', 'nvCur', 'flt', 'regCl', 'svyStrata', 'svyPsu', 'subg', 'tsT', 'tsU', 'tsDelta', 'tsFmt', 'tsFmtVar', 'tsFreq', 'tsInputMode', 'tsTarget', 'tsAggregate'].forEach(k => { st[k] = S[k]; }); return st; }   // build .149: and the tab's reading of the dates, which tsset sets
  cdCopyRaw() {
    const raw = this._raw, vl = {}; if (raw.vlabs) for (const k of Object.keys(raw.vlabs)) { const m = raw.vlabs[k]; vl[k] = m instanceof Map ? new Map(m) : m; }
    return { n: raw.n, ord: this.exOrder() ? raw.ord.slice() : null, sortBy: raw.sortBy ? raw.sortBy.slice() : null, sortN: raw.sortN, noFile: raw.noFile, vlabNames: Object.assign({}, raw.vlabNames || {}), lblDefs: Object.assign({}, raw.lblDefs || {}), names: raw.names.slice(), labels: raw.labels.slice(), vlabs: vl, stype: Object.assign({}, raw.stype || {}), fmts: Object.assign({}, raw.fmts || {}), vfmts: Object.assign({}, raw.vfmts || {}), notes: raw.notes, cols: raw.cols.map(c => Object.assign({}, c)), st: this.cdState() };
  }
  // a variable about to be changed in place (snap names it) is copied first for preserve, so restore gives back the
  // values it had
  cdPresCow(deep) {
    const P = this._cdPres, raw = this._raw; if (!P || !raw || !deep) return;
    for (const i of deep) { const c = raw.cols[i]; if (!c) continue;
      for (const pc of P.cols) { if (pc.a === c.a && c.a && c.a.slice) pc.a = c.a.slice(); if (pc.x && pc.x === c.x && c.x.slice) pc.x = c.x.slice(); if (pc.um && pc.um === c.um && c.um.slice) pc.um = c.um.slice(); } }
  }
  cdPreserve(s) {
    if (this._cdPres) return 'already preserved\n(restore first, or type  restore, not  to forget the preserved data)';
    this._cdPres = this.cdCopyRaw();
    this.pushLog({ t: 'stata', stata: s, r: 'df_preserved <- df', tbl: '', res: '' }); this.cdOk(s);
  }
  cdRestore(s) {
    const ci = this.cxTopComma(s), O = this.cxOpts(ci >= 0 ? s.slice(ci + 1) : ''), P = this._cdPres;
    const bad = Object.keys(O).find(k => !/^(not|preserve|pres|p)$/.test(k)); if (bad) return 'option ' + bad + ' not allowed';
    if (!P) return 'nothing to restore';
    if (O.not) { this._cdPres = null; this.pushLog({ t: 'stata', stata: s, r: 'rm(df_preserved)', tbl: '', res: '' }); this.cdOk(s); return; }
    if (this.plotFlush) this.plotFlush();   // a chart drawn from the data about to go is kept first
    const raw = this._raw; this._snapT = 0; this.snap('restore');
    raw.n = P.n; raw.names = P.names.slice(); raw.labels = P.labels.slice(); raw.vlabs = {}; for (const k of Object.keys(P.vlabs)) { const m = P.vlabs[k]; raw.vlabs[k] = m instanceof Map ? new Map(m) : m; }
    raw.stype = Object.assign({}, P.stype); raw.fmts = Object.assign({}, P.fmts); raw.vfmts = Object.assign({}, P.vfmts); raw.cols = P.cols.map(c => Object.assign({}, c)); raw.ord = P.ord ? P.ord.slice() : null; raw.sortBy = P.sortBy ? P.sortBy.slice() : null; raw.sortN = P.sortN; raw.noFile = P.noFile; raw.notes = P.notes; raw.vlabNames = Object.assign({}, P.vlabNames); raw.lblDefs = Object.assign({}, P.lblDefs); this._ordId = (this._ordId || 0) + 1;
    if (!(O.preserve || O.pres || O.p)) this._cdPres = null;
    this._dataRev = (this._dataRev || 0) + 1; this.clearMemo();
    this.pushLog({ t: 'stata', stata: s, r: 'df <- df_preserved', tbl: '', res: '' });
    this.setState(Object.assign({}, P.st, { nRows: raw.n, dver: (this.state.dver || 0) + 1, mfCmd: '', mfCmdErr: '', mfCmdOk: '✓ ' + s }));
  }
  // build .153: a do-file that ends (or stops at an error) with the data still preserved gives them back, as in Stata; the
  // log has the restore line, so the saved do-file runs the same way
  cdAutoRestore() { const typed = this._cpRunText, id = this._cpRunId; this._cpRunId = (this._cpRunId || 0) + 1; this._cpRunText = 'restore'; this.cdRestore('restore'); this.cpNote('', '(the do-file ended: the preserved data were restored)', 'note'); this._cpRunText = typed; this._cpRunId = id; }
  // the data in memory replaced (collapse, reshape, duplicates drop): the old data go to ↶ Undo; what the page shows is
  // kept where its variables are still there
  cdReplace(nd, label) {
    if (this.plotFlush) this.plotFlush();
    const raw = this._raw, S = this.state, E = this._E; this._snapT = 0; this.snap(label);
    raw.n = nd.n; raw.names = nd.names; raw.labels = nd.labels; raw.cols = nd.cols; raw.vlabs = nd.vlabs || {}; raw.stype = nd.stype || {}; raw.fmts = nd.fmts || {}; raw.vfmts = nd.vfmts || {}; raw.ord = null; raw.sortBy = nd.sortBy || null; raw.sortN = raw.n; if (/^(collapse|reshape)/.test(label)) raw.noFile = true; if (raw.sortBy) raw.ord = Int32Array.from({ length: raw.n }, (_, i) => i); this._ordId = (this._ordId || 0) + 1;
    this._dataRev = (this._dataRev || 0) + 1; this.clearMemo();
    const has = new Set(raw.names), arr = a => (a || []).filter(v => has.has(v)), one = v => (v && has.has(v) ? v : ''), obj = o => { const r = {}; for (const k of Object.keys(o || {})) if (has.has(k)) r[k] = o[k]; return r; };
    const cols = raw.names.map((n, i) => Object.assign(E.profileCol(raw, i, S.autoScreen), { idx: i }));
    this.setState({ cols, treat: obj(S.treat), genTags: obj(S.genTags), hiddenVars: arr(S.hiddenVars), weightVar: one(S.weightVar), exploreVar: one(S.exploreVar), xVar: one(S.xVar), yVar: one(S.yVar), depVar: one(S.depVar), predictors: arr(S.predictors), regCl: one(S.regCl), svyStrata: one(S.svyStrata), svyPsu: one(S.svyPsu), tsT: one(S.tsT), tsU: one(S.tsU), flt: null, subg: { all: [] }, nRows: raw.n, dver: (S.dver || 0) + 1 });
  }
  // rows a command uses: the page's filters, if and in
  cdRows(ifs, inr, allRows) {
    const raw = this._raw; let mk = !allRows && this.mask() ? Uint8Array.from(this.mask()) : null;
    if (ifs) { const r = this.stataCond(ifs); if (r.error) throw new Error(r.error); if (!mk) mk = r.mask; else for (let i = 0; i < raw.n; i++) mk[i] &= r.mask[i]; }
    if (inr) { const rows = this.exRows(), [lo, hi] = this.exIn(inr, rows.length), z = new Uint8Array(raw.n); for (let k = lo - 1; k < hi; k++) if (!mk || mk[rows[k]]) z[rows[k]] = 1; mk = z; }   // build .153: the rows in use, in the order sort left them
    return mk;
  }
  // build .148: mvdecode varlist, mv(numlist | numlist = .a \ numlist = .b …) [if] [in] turns the codes into missing values
  // in those variables, as Stata does, and says so as Stata does ("       rep78: 5 missing values", "make: string variable
  // ignored"; nothing for a variable with no such code). ↶ Undo and restore bring the codes back. build .153: .a … .z are
  // kept apart from . , and mvdecode _all works the same way, variable by variable
  cdMvdecode(s) {
    return this.cdGuard(() => {
      const P = this.exParts(s), body = P.body.replace(/^\S+\s*/, '').trim(), O = this.cxOpts(P.opt), bad = Object.keys(O).find(k => k !== 'mv'); if (bad) return 'option ' + bad + ' not allowed'; if (!body) return 'varlist required';
      if (!O.mv || O.mv === true) return 'option mv() required\n(e.g.  mvdecode ' + body + ', mv(999))'; const to = new Map(), rc = [];
      for (const part of String(O.mv).split('\\').map(x => x.trim()).filter(Boolean)) { const m = part.match(/^([\s\S]*?)(?:=\s*(\.[a-z]?))?$/), k = m[2] && m[2].length > 1 ? m[2].charCodeAt(1) - 96 : 0; let L; try { L = this.cqNumlist(m[1].trim()).map(Number); } catch (e) { L = []; } if (!L.length || L.some(x => !Number.isFinite(x))) return m[1].trim() + ' is not a valid numlist\n(mv() takes numbers, e.g. mv(98 99) or mv(999=.a))'; for (const x of L) if (!to.has(x)) to.set(x, k); rc.push([L, m[2] || '.']); }
      const L = this.cxVarlist(body); if (L.bad.length) return this.cxMissing(L.bad[0]); if (!L.vars.length) return 'varlist required';
      const raw = this._raw, mk = P.ifs || P.inr ? this.cdRows(P.ifs, P.inr, true) : null, F = this.asFltMask(), lines = [], num = L.vars.filter(v => this.cdNum(v)), idxs = num.map(v => raw.names.indexOf(v));
      if (idxs.length) this.snap('mvdecode ' + body, idxs);
      const changed = [];
      for (const v of L.vars) {
        const pad = this.abbr(v, 12).padStart(12) + ': ';
        if (!this.cdNum(v)) { lines.push(pad + 'string variable ignored'); continue; }
        const j = raw.names.indexOf(v), c = raw.cols[j], a = c.a; let n = 0;
        for (let i = 0; i < raw.n; i++) { if ((mk && !mk[i]) || (F && !F[i])) continue; const k = to.get(a[i]); if (k === undefined) continue; a[i] = NaN; n++; if (k && !c.x) c.x = new Uint8Array(raw.n); if (c.x) c.x[i] = k; }
        if (n) { lines.push(pad + this.fmtN(n) + ' missing value' + (n === 1 ? '' : 's') + ' generated'); changed.push(j); }
      }
      if (changed.length) this.reprofile(changed);
      const ri = P.ifs && this.rIf ? ' & with(df, ' + this.rIf(P.ifs) + ')' : '';
      this.pushLog({ t: 'stata', stata: s, r: num.map(v => rc.map(q => 'df$' + this.cdRq(v) + '[df$' + this.cdRq(v) + ' %in% c(' + q[0].join(', ') + ')' + ri + '] <- ' + (q[1].length > 1 ? 'haven::tagged_na("' + q[1][1] + '")' : 'NA')).join('\n')).join('\n') || '# string variables are ignored', tbl: lines.join('\n'), res: '' });
      this.cdOk(s);
    });
  }
  // build .148: isid varlist [, sort missok] — silent when the variables identify the rows in use, else Stata's
  // "variable(s) … do(es) not uniquely identify the observations" (r(459)); missing values need missok
  cdIsid(s) {
    const P = this.cdSplit(s), body = P.body.replace(/^\S+\s*/, '').trim();
    if (/(^|\s)using(\s|$)/i.test(body)) return 'isid … using is not available here: open that file and run isid on it';
    const bad = Object.keys(P.O).find(k => !['sort', 'missok'].includes(k)); if (bad) return 'option ' + bad + ' not allowed';
    const L = this.cxVarlist(body); if (L.bad.length) return 'variable ' + L.bad[0] + ' not found'; if (!L.vars.length) return 'varlist required';
    const raw = this._raw, mk = this.cdRows('', ''), cols = L.vars.map(v => raw.cols[raw.names.indexOf(v)]);
    const miss = (c, i) => c.k === 'n' ? !Number.isFinite(c.a[i]) : c.a[i] == null || String(c.a[i]) === '';
    const nm = L.vars.length === 1 ? 'variable ' + L.vars[0] : 'variables ' + L.vars.slice(0, -1).join(' ') + ' and ' + L.vars[L.vars.length - 1];
    if (!P.O.missok) for (let i = 0; i < raw.n; i++) if ((!mk || mk[i]) && cols.some(c => miss(c, i))) return nm + ' should never be missing';
    const seen = new Set();
    for (let i = 0; i < raw.n; i++) {
      if (mk && !mk[i]) continue;
      const k = cols.map(c => c.k === 'n' ? (Number.isFinite(c.a[i]) ? String(c.a[i]) : '.' + (c.x && c.x[i] || '')) : String(c.a[i] == null ? '' : c.a[i])).join('\u0001');
      if (seen.has(k)) return nm + (L.vars.length === 1 ? ' does not' : ' do not') + ' uniquely identify the observations';
      seen.add(k);
    }
    const srt = P.O.sort && !this.exIsSorted(L.vars); if (srt) this.exSort(L.vars.map(v => ({ v })));
    this.pushLog({ t: 'stata', stata: s, r: 'stopifnot(!anyDuplicated(df[c(' + L.vars.map(v => JSON.stringify(v)).join(', ') + ')]))', tbl: srt ? '(data now sorted by ' + L.vars.join(' ') + ')' : '', res: '' });
    this.cdOk(s);
  }
  // a command's parts: body, if, in, weight and options
  cdSplit(s) {
    let body = s, opt = ''; const ci = this.cxTopComma(body); if (ci >= 0) { opt = body.slice(ci + 1); body = body.slice(0, ci); }
    let wt = '', wv = ''; const wm = body.match(/\[\s*(pw|aw|fw|iw|pweight|aweight|fweight|iweight|w|weight)\s*=\s*([^\]]+)\]/i);
    if (wm) { wt = /^w(eight)?$/i.test(wm[1]) ? 'aw' : wm[1].slice(0, 1).toLowerCase() + 'w'; wv = wm[2].trim(); body = body.replace(wm[0], ' '); }
    const inr = '';
    const X = this.exParts(body); return { body: X.body, ifs: X.ifs, inr: inr || X.inr, wt, wv, O: this.cxOpts(opt), opt };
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
    { const n = new Map(); for (const it of items) n.set(it.tg, (n.get(it.tg) || 0) + 1); const dup = items.filter(it => n.get(it.tg) > 1); if (dup.length) return 'error:\n' + dup.map(it => '       ' + it.tg + ' = (' + it.stat + ') ' + it.src).join('\n') + '\nname conflict\n(give each its own name:  (sd) sd_' + dup[0].src + '=' + dup[0].src + ')'; }
    const tgs = new Set(); for (const it of items) { if (by.vars.includes(it.tg)) return 'variable ' + it.tg + ' is in by() and in the list — the by() variables are kept as they are'; if (!/^[\p{L}_][\p{L}\p{M}\p{N}_]{0,31}$/u.test(it.tg)) return it.tg + ' invalid name'; tgs.add(it.tg); }
    const col = v => raw.cols[raw.names.indexOf(v)], isStr = v => col(v).k !== 'n';
    for (const it of items) if (isStr(it.src) && !/^(first|last|firstnm|lastnm|count)$/.test(it.stat)) return 'string variable ' + it.src + ' not allowed with statistic ' + it.stat;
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
    for (const i of this.exRows()) { if (!use[i]) continue; const kv = keyOf(i), key = JSON.stringify(kv.map(x => typeof x === 'number' && Number.isNaN(x) ? null : x)); let g = gmap.get(key); if (!g) { g = { kv, rows: [] }; gmap.set(key, g); groups.push(g); } g.rows.push(i); }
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
    // build .154: the by() variables stand in the order of the data, not of by(); every result keeps the display format of
    // its variable, the %8.0g that nobody set too (the mean of a byte shows as .363636)
    for (const v of raw.names.filter(x => by.vars.includes(x))) { const c = col(v), j = raw.names.indexOf(v); names.push(v); labels.push(raw.labels[j] || ''); stype[v] = typeOf(v); if (fmtOf(v)) vfmts[v] = fmtOf(v); if (raw.vlabs && raw.vlabs[v]) vlabs[v] = raw.vlabs[v];
      if (c.k === 'n') { const a = new Float64Array(G); groups.forEach((g, r) => { a[r] = g.kv[by.vars.indexOf(v)]; }); cols.push({ k: 'n', a }); } else cols.push({ k: 's', a: groups.map(g => g.kv[by.vars.indexOf(v)]) }); }
    const LAB = { mean: 'mean', median: 'p 50', sd: 'sd', semean: 'semean', sebinomial: 'sebinomial', sepoisson: 'sepoisson', sum: 'sum', rawsum: 'rawsum', count: 'count', percent: 'percent', max: 'max', min: 'min', iqr: 'iqr', first: 'first', last: 'last', firstnm: 'firstnm', lastnm: 'lastnm' };
    for (const it of items) {
      const str = isStr(it.src) && it.stat !== 'count', vals = groups.map(g => statOf(it, g.rows));
      if (it.stat === 'percent') { const tot = vals.reduce((a, b) => a + b, 0); for (let r = 0; r < G; r++) vals[r] = tot ? 100 * vals[r] / tot : NaN; }
      const t0 = typeOf(it.src), keepT = /^(min|max|first|last|firstnm|lastnm)$/.test(it.stat), tt = str ? t0 : it.stat === 'count' ? (wt === 'pw' || wt === 'iw' ? 'double' : 'long') : /^(sum|rawsum)$/.test(it.stat) ? 'double' : keepT ? t0 : t0 === 'double' ? 'double' : 'float';
      names.push(it.tg); labels.push('(' + (LAB[it.stat] || ('p ' + it.stat.slice(1))) + ') ' + it.src); stype[it.tg] = tt;
      if (str) cols.push({ k: 's', a: vals.map(x => x == null ? '' : String(x)) });
      else { const a = tt === 'float' ? new Float32Array(G) : new Float64Array(G); for (let r = 0; r < G; r++) a[r] = vals[r]; cols.push({ k: 'n', a }); }
      { const f = it.stat === 'percent' || (it.stat === 'count' && isStr(it.src)) ? '%8.0g' : this.cqStorage(it.src)[1]; if (f) vfmts[it.tg] = f; }
      if (keepT && raw.vlabs && raw.vlabs[it.src]) vlabs[it.tg] = raw.vlabs[it.src];
    }
    // R: dplyr's group_by and summarise, with the same rows
    // build .158: weighted sd, semean and percentiles; percent; a group without a value; rows without a weight
    const rq = v => this.cdRq(v), wr = wv ? rq(wv) : null, help = new Set(), RS = it => { const x = rq(it.src), st = it.stat, q = p => wr ? (help.add('wq'), 'wq(' + x + ', ' + wr + ', ' + p + ')') : 'quantile(' + x + ', ' + p + ', type = 2, na.rm = TRUE)', n = wr && wt !== 'aw' ? 'sum(' + wr + '[!is.na(' + x + ')])' : 'sum(!is.na(' + x + '))', M = wr ? 'weighted.mean(' + x + ', ' + wr + ', na.rm = TRUE)' : 'mean(' + x + ', na.rm = TRUE)', sd = wr ? 'wsd(' + x + ', ' + wr + ')' : 'sd(' + x + ', na.rm = TRUE)', emp = !isStr(it.src) && groups.some(g => g.rows.length && !g.rows.some(i => !miss(it.src, i))) ? 'if (all(is.na(' + x + '))) NA else ' : ''; if (wr && /^(sd|semean)$/.test(st)) help.add('wsd');
      if (st === 'mean') return M;
      if (st === 'sum') return wr ? 'sum(' + (wt === 'aw' ? wr + ' / sum(' + wr + '[!is.na(' + x + ')]) * sum(!is.na(' + x + '))' : wr) + ' * ' + x + ', na.rm = TRUE)' : 'sum(' + x + ', na.rm = TRUE)';
      if (st === 'rawsum') return 'sum(' + x + ', na.rm = TRUE)'; if (st === 'count' || st === 'percent') return n;
      if (st === 'max') return emp + 'max(' + x + ', na.rm = TRUE)'; if (st === 'min') return emp + 'min(' + x + ', na.rm = TRUE)';
      if (st === 'median') return wr ? q(0.5) : 'median(' + x + ', na.rm = TRUE)';
      if (st === 'iqr') return wr ? q(0.75) + ' - ' + q(0.25) : 'IQR(' + x + ', na.rm = TRUE, type = 2)'; if (/^p\d/.test(st)) return q(+st.slice(1) / 100);
      if (st === 'sd') return sd; if (st === 'semean') return sd + ' / sqrt(' + n + ')'; if (st === 'sebinomial') return 'sqrt(' + M + ' * (1 - ' + M + ') / ' + n + ')'; if (st === 'sepoisson') return 'sqrt(' + M + ' / ' + n + ')';
      if (st === 'first') return 'dplyr::first(' + x + ')'; if (st === 'last') return 'dplyr::last(' + x + ')';
      if (st === 'firstnm') return 'dplyr::first(na.omit(' + x + '))'; if (st === 'lastnm') return 'dplyr::last(na.omit(' + x + '))';
      return 'NA'; };
    // build .154: summarise() sees the new price once price = mean(price) is made, so a variable replaced by its own statistic comes last
    const last = it => items.some(z => z !== it && z.src === it.tg), late = [...items.filter(it => !last(it)), ...items.filter(last)];
    const rIf = P.ifs ? (this.stataCond(P.ifs, { rOnly: true }).r || '') : '', pct = late.filter(it => it.stat === 'percent'), w0 = wr && Array.from(col(wv).a).some(v => !(v > 0)), body = late.map(it => rq(it.tg) + ' = ' + RS(it)).join(',\n            '),
      rl = ['library(dplyr)', ...(help.has('wsd') ? ['wsd <- function(x, w) { k <- !is.na(x); x <- x[k]; w <- w[k]; n <- ' + (wt === 'aw' ? 'length(x)' : 'sum(w)') + '; sqrt(sum(w * (x - weighted.mean(x, w))^2) / sum(w) * n / (n - 1)) }   # the weighted sd'] : []), ...(help.has('wq') ? ['wq <- function(x, w, p) { i <- order(x, na.last = NA); x <- x[i]; s <- cumsum(w[i]); T <- s[length(s)]; i <- which(s >= p * T - 1e-9 * T)[1]; if (abs(s[i] - p * T) < 1e-9 * T && i < length(x)) mean(x[i + 0:1]) else x[i] }   # the weighted percentile'] : []), 'df <- df' + (rIf ? ' |>\n  filter(' + rIf + ')' : '') + (w0 ? ' |>\n  filter(' + wr + ' > 0)' : '') + (by.vars.length ? ' |>\n  group_by(' + by.vars.map(rq).join(', ') + ')' : '') + ' |>\n  summarise(' + body + (by.vars.length ? ', .groups = "drop"' : '') + ')' + (pct.length ? ' |>\n  mutate(' + pct.map(it => rq(it.tg) + ' = 100 * ' + rq(it.tg) + ' / sum(' + rq(it.tg) + ')').join(', ') + ')' : '') + ' |>\n  as.data.frame()'];
    this.cdReplace({ n: G, names, labels, cols, stype, vfmts, fmts, vlabs, sortBy: by.vars.length ? by.vars.slice() : null }, 'collapse');
    this.pushLog({ t: 'stata', stata: s, r: rl.join('\n'), tbl: wt === 'aw' && items.some(it => it.stat === 'count') ? '(note: aweights not used to compute counts)' : '', res: '' });
    this.cdOk(s);
  }

  // ---------- reshape long / wide
  // build .154: text set as Stata sets its long messages: a margin of 4, at most 78 characters in a line
  exPara(t) { const out = []; let l = '    '; for (const w of String(t).split(' ')) { if (l.trim() && l.length + w.length + 1 > 78) { out.push(l); l = '    '; } l += (l.trim() ? ' ' : '') + w; } out.push(l); return out.join('\n'); }
  // rows of a column, with its .a … .z and the codes behind user-missing values
  exTake(c, rows) { const z = { k: c.k, a: c.k === 'n' ? Float64Array.from(rows, i => (i >= 0 ? c.a[i] : NaN)) : Array.from(rows, i => (i >= 0 && c.a[i] != null ? c.a[i] : '')) }; if (c.k === 'n' && c.x) z.x = Uint8Array.from(rows, i => (i >= 0 ? c.x[i] : 0)); if (c.k === 'n' && c.um) z.um = Float64Array.from(rows, i => (i >= 0 ? c.um[i] : NaN)); return z; }
  cdReshapeErr(kind, I, j, X) {
    const w = '    ', iN = (I || []).join(' '), pic = ['     long                                wide', '    +---------------+                   +------------------+', '    | i   j   a   b |                   | i   a1 a2  b1 b2 |', '    |---------------| <--- reshape ---> |------------------|', '    | 1   1   1   2 |                   | 1   1   3   2  4 |', '    | 1   2   3   4 |                   | 2   5   7   6  8 |', '    | 2   1   5   6 |                   +------------------+', '    | 2   2   7   8 |', '    +---------------+'].map(l => w + l).join('\n');
    const vI = ((I || []).length > 1 ? 'variables ' : 'variable ') + iN, two = '\n\n' + w + '    long to wide: reshape wide a b, i(i) j(j)    (j existing variable)\n' + w + '    wide to long: reshape long a b, i(i) j(j)    (j new variable)';
    if (kind === 'opt') return 'option ' + j + '() required\n\n' + pic + two;
    if (kind === 'none') return 'no xij variables found\n' + this.exPara('You typed something like reshape wide a b, i(i) j(j).') + '\n' + this.exPara('reshape looked for existing variables named a# and b# but could not find any. Remember this picture:') + '\n\n' + pic + two;
    if (kind === 'i') return 'variable id does not uniquely identify the observations\n' + this.exPara('Your data are currently wide. You are performing a reshape long. You specified i(' + iN + ') and j(' + j + '). In the current wide form, ' + vI + ' should uniquely identify the observations. Remember this picture:') + '\n\n' + pic + '\n    Type reshape error for a list of the problem observations.';
    if (kind === 'j') return 'values of variable ' + j + ' not unique within ' + iN + '\n' + this.exPara('Your data are currently long. You are performing a reshape wide. You specified i(' + iN + ') and j(' + j + '). There are observations within i(' + iN + ') with the same value of j(' + j + '). In the long data, variables i() and j() together must uniquely identify the observations.') + '\n\n' + pic + '\n    Type reshape error for a list of the problem variables.';
    return X.map(v => 'variable ' + v + ' not constant within ' + iN).join('\n') + '\n' + this.exPara('Your data are currently long. You are performing a reshape wide. You typed something like') + '\n\n        . reshape wide a b, i(' + iN + ') j(' + j + ')\n\n' + this.exPara('There are variables other than a, b, ' + I.join(', ') + ', ' + j + ' in your data. They must be constant within ' + iN + ' because that is the only way they can fit into wide data without loss of information.') + '\n\n' + this.exPara('The variable or variables listed above are not constant within ' + iN + '. Perhaps the values are in error. Type reshape error for a list of the problem observations.') + '\n\n' + this.exPara('Either that, or the values vary because they should vary, in which case you must either add the variables to the list of xij variables to be reshaped, or drop them.');
  }
  // build .154: reshape error lists the rows behind the last refused reshape, and sorts the data by i and j
  cdReshapeError(s) {
    const E0 = this._cdRsErr, raw = this._raw; if (!E0 || !E0.vars.every(v => raw.names.includes(v))) return 'no reshape error to show\n(reshape error lists the rows behind a reshape that was refused)';
    const { kind, I, j, X } = E0, iN = I.join(' '), K = kind === 'j' ? [...I, j] : I, S = kind === 'i' ? I : [...I, j], cell = (v, i) => { const c = raw.cols[raw.names.indexOf(v)], x = c.a[i]; return c.k === 'n' ? (Number.isFinite(x) ? this.stataG(x) : '.' + (c.x && c.x[i] ? String.fromCharCode(96 + c.x[i]) : '')) : String(x == null ? '' : x); };
    this.exSort(S.map(v => ({ v }))); const all = this.exRows(), key = (V, i) => V.map(v => cell(v, i)).join('\u0001'), cnt = new Map(), v0 = new Map(), badI = new Set();
    for (const i of all) { const k = key(K, i); cnt.set(k, (cnt.get(k) || 0) + 1); if (kind === 'x') { const q = key(X, i); if (!v0.has(k)) v0.set(k, q); else if (v0.get(k) !== q) badI.add(k); } }
    const sh = []; all.forEach((i, k) => { if (kind === 'x' ? badI.has(key(K, i)) : cnt.get(key(K, i)) > 1) sh.push([k + 1, i]); });
    const L = ['i (' + iN + ') indicates the top-level grouping such as subject id.'], nb = this.fmtN(sh.length) + ' of ' + this.fmtN(all.length) + ' observations have ';
    if (kind === 'i') L.push('The data are in the wide form; there should be a single observation per i.', '', 'The following ' + nb + 'duplicate i values:', '');
    else if (kind === 'j') L.push('j (' + j + ') indicates the subgrouping such as time.', 'The data are in the long form; j should be unique within i.', '', 'There are multiple observations on the same ' + j + ' within ' + iN + '.', '', 'The following ' + nb + 'repeated ' + j + ' values:', '');
    else L.push('j (' + j + ') indicates the subgrouping such as time.', 'The data are in the long form; ' + X.join(' ') + ' should be constant within i.', '', X.join(' ') + ' not constant within i (' + iN + ') for ' + badI.size + ' value' + (badI.size === 1 ? '' : 's') + ' of i:', '');
    const V = kind === 'x' ? [...S, ...X] : K, wd = V.map(v => Math.max(v.length, ...sh.map(([, i]) => cell(v, i).length))), ln = '-'.repeat(wd.reduce((a, b) => a + b + 3, -1)), row = x => '| ' + x.map((q, c) => q.padStart(wd[c])).join('   ') + ' |';
    L.push('     +' + ln + '+', '     ' + row(V), '     |' + ln + '|', ...sh.map(([n, i]) => (n + '.').padStart(4) + ' ' + row(V.map(v => cell(v, i)))), '     +' + ln + '+', '', '(data now sorted by ' + S.join(' ') + ')');
    const rk = 'df[c(' + K.map(v => JSON.stringify(v)).join(', ') + ')]'; this.pushLog({ t: 'stata', stata: s, r: 'df[duplicated(' + rk + ') | duplicated(' + rk + ', fromLast = TRUE), ]   # rows with the same values', tbl: L.join('\n'), res: '' }); this.cdOk(s);
  }
  cdReshape(s, again) {
    if (/^reshape\s+error\s*$/i.test(s.trim())) return this.cdReshapeError(s);
    const raw = this._raw, P = this.cdSplit(again || s), O = P.O, m = P.body.match(/^reshape\s+(long|wide)\b\s*(.*)$/i), LS = raw.rsLast;
    // build .154: reshape long and reshape wide alone undo or repeat the last reshape
    if (m && !m[2].trim() && !String(P.opt).trim()) { const d = m[1].toLowerCase(); if (!LS) return 'data have not been reshaped yet'; if (LS.dir === d) { this.pushLog({ t: 'stata', stata: s, r: '# the data are already ' + d, tbl: '(already ' + d + ')', res: '' }); this.cdOk(s); return; } return this.cdReshape(s, 'reshape ' + d + ' ' + LS.stubs.join(' ') + ', i(' + LS.I.join(' ') + ') j(' + LS.j + ')' + (LS.strJ ? ' string' : '')); }
    if (!m) return 'reshape: use  reshape long stub, i(id) j(year)   or   reshape wide stub, i(id) j(year)';
    const dir = m[1].toLowerCase(), stubs = m[2].trim().split(/\s+/).filter(Boolean), strJ = !!O.string;
    const badO = Object.keys(O).find(k => !/^(i|j|string|favor)$/.test(k)); if (badO) return 'option ' + badO + ' not allowed';
    if (!stubs.length) return 'reshape ' + dir + ' needs the stubs: reshape ' + dir + ' stub, i(id) j(year)';
    if (!O.i || O.i === true) return this.cdReshapeErr('opt', null, 'i');
    const I = this.cxVarlist(O.i); if (I.bad.length) return 'variable ' + I.bad[0] + ' not found';
    const jSpec = O.j && O.j !== true ? String(O.j).trim().split(/\s+/) : []; const jName = jSpec[0] || (dir === 'long' ? '_j' : '');
    if (dir === 'wide' && !jName) return this.cdReshapeErr('opt', null, 'j');
    const col = v => raw.cols[raw.names.indexOf(v)], ix = v => raw.names.indexOf(v), val = (v, i) => { const c = col(v), x = c.a[i]; return c.k === 'n' ? (Number.isFinite(x) ? x : NaN) : (x == null ? '' : String(x)); };
    const keyStr = (vars, i) => JSON.stringify(vars.map(v => { const x = val(v, i); return typeof x === 'number' && Number.isNaN(x) ? null : x; }));
    const cmpV = (a, b) => { if (typeof a === 'number' && typeof b === 'number') { const A = Number.isNaN(a) ? Infinity : a, B = Number.isNaN(b) ? Infinity : b; return A - B; } return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0; };
    const typeOf = v => (this.cqStorage ? this.cqStorage(v)[0] : 'float'), fmtOf = v => (raw.vfmts && raw.vfmts[v]) || (raw.fmts && raw.fmts[v]) || '';
    const nd = { names: [], labels: [], cols: [], stype: {}, vfmts: {}, fmts: {}, vlabs: {} }, addCol = (name, label, c, from) => { nd.names.push(name); nd.labels.push(label || ''); nd.cols.push(c); if (from) { nd.stype[name] = typeOf(from); if (fmtOf(from)) nd.vfmts[name] = fmtOf(from); if (raw.vlabs && raw.vlabs[from]) nd.vlabs[name] = raw.vlabs[from]; if (raw.vlabNames && raw.vlabNames[from]) vN[name] = raw.vlabNames[from]; } }, vN = {};
    const refuse = (kind, j, X, vars) => { this._cdRsErr = { kind, I: I.vars, j, X, vars: vars || I.vars }; return this.cdReshapeErr(kind, I.vars, j, X); };
    const order = rows => rows.slice().sort((a, b) => { for (const v of I.vars) { const c = cmpV(val(v, a), val(v, b)); if (c) return c; } return a - b; });
    const pat = st => { const at = st.indexOf('@'), pre = at >= 0 ? st.slice(0, at) : st, suf = at >= 0 ? st.slice(at + 1) : ''; return { pre, suf, re: new RegExp('^' + pre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(.+?)' + suf.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$'), name: J => pre + J + suf }; };
    const all = this.exRows(), xl = a => a.length > 3 ? a[0] + ' ' + a[1] + ' ... ' + a[a.length - 1] : a.join(' ');
    if (dir === 'long') {
      if (raw.names.includes(jName)) return 'variable ' + jName + ' already defined\n(j() names a new variable in reshape long)';
      const seen = new Set(); if (stubs.every(st => { const p = pat(st); return !raw.names.some(n => !I.vars.includes(n) && p.re.test(n) && (strJ || /^-?\d+$/.test(n.match(p.re)[1]))); })) return this.cdReshapeErr('none');
      for (const i of all) { const k = keyStr(I.vars, i); if (seen.has(k)) return refuse('i', jName); seen.add(k); }
      const P2 = stubs.map(pat), xij = new Map(), jvals = new Set();
      P2.forEach((p, k) => { const hits = raw.names.filter(n => !I.vars.includes(n) && p.re.test(n)).map(n => ({ n, J: n.match(p.re)[1] })).filter(h => strJ || /^-?\d+$/.test(h.J)); for (const h of hits) { xij.set(k + '|' + h.J, h.n); jvals.add(h.J); } });
      let J = [...jvals]; J = strJ ? J.sort() : J.map(Number).sort((a, b) => a - b).map(String);
      if (jSpec.length > 1) { const want = new Set(); for (const t of jSpec.slice(1)) { const r = t.match(/^(-?\d+)-(-?\d+)$/); if (r && !strJ) for (let q = +r[1]; q <= +r[2]; q++) want.add(String(q)); else want.add(t.replace(/^"|"$/g, '')); } J = J.filter(x => want.has(x)); }
      const gone = []; P2.forEach((p, k) => J.forEach(x => { if (!xij.has(k + '|' + x)) gone.push(p.name(x)); }));   // build .154: a missing one becomes missing values, and is named
      const used = new Set(xij.values()), xi = raw.names.filter(n => !I.vars.includes(n) && !used.has(n)), rows = order(all), N = rows.length * J.length;
      for (const v of I.vars) { const c = col(v); addCol(v, raw.labels[ix(v)], this.exTake(c, Array.from({ length: N }, (_, r) => rows[Math.floor(r / J.length)])), v); }
      if (strJ) { addCol(jName, '', { k: 's', a: Array.from({ length: N }, (_, r) => J[r % J.length]) }); nd.stype[jName] = 'str' + Math.max(1, ...J.map(x => x.length)); }
      else { addCol(jName, '', { k: 'n', a: Float64Array.from({ length: N }, (_, r) => +J[r % J.length]) }); const mx = Math.max(...J.map(x => Math.abs(+x))); nd.stype[jName] = mx <= 100 ? 'byte' : mx <= 32740 ? 'int' : 'long'; }
      P2.forEach((p, k) => { const first = J.map(x => xij.get(k + '|' + x)).find(Boolean), isS = J.some(x => { const v = xij.get(k + '|' + x); return v && col(v).k !== 'n'; });
        const a = isS ? new Array(N).fill('') : new Float64Array(N).fill(NaN), mx = !isS && J.some(x => { const v = xij.get(k + '|' + x); return v && col(v).x; }) ? new Uint8Array(N) : null;
        rows.forEach((i, r) => J.forEach((x, q) => { const v = xij.get(k + '|' + x); if (v) { const c = col(v), y = c.a[i]; a[r * J.length + q] = isS ? (y == null ? '' : String(c.k === 'n' ? (Number.isFinite(y) ? y : '') : y)) : (c.k === 'n' && Number.isFinite(y) ? y : NaN); if (mx && c.x) mx[r * J.length + q] = c.x[i]; } }));
        const nm = p.pre + p.suf; addCol(nm, (raw.rsLabs || {})[nm] || '', isS ? { k: 's', a } : mx ? { k: 'n', a, x: mx } : { k: 'n', a }, first); });
      for (const v of xi) { const c = col(v); addCol(v, raw.labels[ix(v)], this.exTake(c, Array.from({ length: N }, (_, r) => rows[Math.floor(r / J.length)])), v); }
      nd.n = N;
      const tbl = this.cdReshapeTable('long', J, all.length, N, raw.names.length, nd.names.length, jName, P2.map((p, k) => [xl(J.map(x => p.name(x))), p.pre + p.suf]), gone);
      const rcode = (() => { const no = P2.flatMap((p, k) => J.filter(x => !xij.get(k + '|' + x)).map(x => p.name(x))); return no.map(v => 'df$' + this.cdRq(v) + ' <- NA; ').join('') + (no.length ? '  # not in the data\n' : ''); })() + 'df <- reshape(df, direction = "long", idvar = ' + (I.vars.length > 1 ? 'c(' + I.vars.map(v => JSON.stringify(v)).join(', ') + ')' : JSON.stringify(I.vars[0])) + ', timevar = ' + JSON.stringify(jName) + ', varying = list(' + P2.map((p, k) => 'c(' + J.map(x => JSON.stringify(xij.get(k + '|' + x) || p.name(x))).join(', ') + ')').join(', ') + '), v.names = c(' + P2.map(p => JSON.stringify(p.pre + p.suf)).join(', ') + '), times = c(' + J.map(x => strJ ? JSON.stringify(x) : x).join(', ') + '))';
      this.cdReplace(nd, 'reshape long'); raw.vlabNames = vN; raw.sortBy = [...I.vars, jName]; raw.ord = Int32Array.from({ length: raw.n }, (_, i) => i); raw.rsLast = { dir: 'long', stubs, I: I.vars, j: jName, strJ };
      this.pushLog({ t: 'stata', stata: s, r: rcode + '\ndf <- df[order(' + I.vars.map(v => 'df$' + this.cdRq(v)).join(', ') + ', df$' + this.cdRq(jName) + '), ]; rownames(df) <- NULL', tbl, res: '' }); this.cdOk(s); return;
    }
    // wide
    const jv = this.cxVarFind(jName); if (!jv) return 'variable ' + jName + ' not found';
    if (col(jv).k !== 'n' && !strJ) return 'variable ' + jv + ' is string; specify string option';
    const X = stubs.map(st => { const p = pat(st), v = this.cxVarFind(p.pre + p.suf); if (!v) throw new Error('variable ' + p.pre + p.suf + ' not found'); return { v, p }; });
    const seen = new Set(); for (const i of all) { const k = keyStr([...I.vars, jv], i); if (seen.has(k)) return refuse('j', jv, null, [...I.vars, jv]); seen.add(k); }
    if (all.some(i => { const x = val(jv, i); return typeof x === 'number' ? Number.isNaN(x) : x === ''; })) return 'variable ' + jv + ' contains missing values';
    const jOf = i => { const x = val(jv, i); return typeof x === 'number' ? (Number.isNaN(x) ? null : String(x)) : x; };
    let J = [...new Set(all.map(jOf).filter(x => x != null && x !== ''))]; J = strJ ? J.sort() : J.map(Number).sort((a, b) => a - b).map(String);
    if (J.some(x => !/^[\w-]+$/.test(x.replace(/-/g, '_')))) return 'the values of ' + jv + ' cannot be parts of variable names';
    const used = new Set([...I.vars, jv, ...X.map(x => x.v)]), xi = raw.names.filter(n => !used.has(n));
    const groups = new Map(); for (const i of order(all)) { const k = keyStr(I.vars, i); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); }
    const vary = xi.filter(v => [...groups.values()].some(rows => { const a0 = val(v, rows[0]); return rows.some(i => cmpV(val(v, i), a0) !== 0 && !(typeof a0 === 'number' && Number.isNaN(a0) && Number.isNaN(val(v, i)))); })); if (vary.length) return refuse('x', jv, vary, [...I.vars, jv, ...vary]);
    const G = [...groups.values()], N = G.length;
    for (const v of I.vars) { const c = col(v); addCol(v, raw.labels[ix(v)], this.exTake(c, G.map(rows => rows[0])), v); }
    for (const x of J) for (const { v, p } of X) { const c = col(v), nm = p.name(strJ ? x : x.replace('-', '_')); if (nd.names.includes(nm) || xi.includes(nm)) return 'variable ' + nm + ' already defined';
      addCol(nm, x + ' ' + v, this.exTake(c, G.map(rows => { const hit = rows.find(i => jOf(i) === x); return hit == null ? -1 : hit; })), v); }
    raw.rsLabs = raw.rsLabs || {}; for (const { v } of X) raw.rsLabs[v] = raw.labels[ix(v)] || '';   // build .154: the variable's own label comes back with reshape long
    for (const v of xi) { const c = col(v); addCol(v, raw.labels[ix(v)], this.exTake(c, G.map(rows => rows[0])), v); }
    nd.n = N;
    const tbl = this.cdReshapeTable('wide', J, all.length, N, raw.names.length, nd.names.length, jv, X.map(({ v, p }) => [v, xl(J.map(x => p.name(strJ ? x : x.replace('-', '_'))))]));
    const rcode = 'df <- reshape(df, direction = "wide", idvar = ' + (I.vars.length > 1 ? 'c(' + I.vars.map(v => JSON.stringify(v)).join(', ') + ')' : JSON.stringify(I.vars[0])) + ', timevar = ' + JSON.stringify(jv) + ', v.names = c(' + X.map(x => JSON.stringify(x.v)).join(', ') + '), sep = "")';
    this.cdReplace(nd, 'reshape wide'); raw.vlabNames = vN; raw.sortBy = I.vars.slice(); raw.ord = Int32Array.from({ length: raw.n }, (_, i) => i); raw.rsLast = { dir: 'wide', stubs, I: I.vars, j: jv, strJ };
    this.pushLog({ t: 'stata', stata: s, r: rcode, tbl, res: '' }); this.cdOk(s);
  }
  cdReshapeTable(dir, J, n0, n1, k0, k1, jv, xij, gone) {
    const f = x => this.fmtN(x), row = (a, b, c) => a + String(b).padStart(Math.max(0, 39 - a.length)) + '   ->   ' + c, long = dir === 'long', jl = 'j variable (' + J.length + ' value' + (J.length === 1 ? '' : 's') + ')';
    const jt = '(j = ' + J.join(' ') + ')', jw = []; let l = ''; for (const w of jt.split(' ')) { if (l && l.length + w.length + 1 > 78) { jw.push(l); l = '     '; } l += (l.trim() ? ' ' : '') + w; } jw.push(l);
    return [...jw, ...(gone && gone.length ? ['(variable' + (gone.length > 1 ? 's' : '') + ' ' + gone.join(' ') + ' not found)'] : []), '', row('Data', long ? 'Wide' : 'Long', long ? 'Long' : 'Wide'), '-'.repeat(77), row('Number of observations', f(n0), f(n1).padEnd(12)), row('Number of variables', f(k0), f(k1).padEnd(12)), long ? row(jl, '', jv) : row(jl, jv, '(dropped)'), 'xij variables:', ...xij.map(([a, b]) => row('', a, b)), '-'.repeat(77)].join('\n');
  }

  // ---------- fvset base / design / clear / report ([R] fvset), build .154
  // the setting stays with the variable (on its column: rename, preserve and ↶ Undo carry it). A model reads i.x as ib#.x,
  // ib(last).x, ib(freq).x or ibn.x of a variable that has one; ib#. typed in the command wins over it
  cdFvset(s) {
    const raw = this._raw, ci = this.cxTopComma(s), body = (ci >= 0 ? s.slice(0, ci) : s).trim(), O = this.cxOpts(ci >= 0 ? s.slice(ci + 1) : ''), T = body.split(/\s+/).slice(1), sub = (T.shift() || 'report').toLowerCase(), col = v => raw.cols[raw.names.indexOf(v)];
    const vars = t => { const L = this.cxVarlist(t.join(' ')); if (L.bad.length) throw new Error('variable ' + L.bad[0] + ' not found'); return L.vars; }, bspec = t => { const q = String(t).toLowerCase(); if (/^\d+$/.test(q)) return String(+q); const k = ['default', 'first', 'last', 'frequent', 'none'].find(x => x === q || q.length >= 4 && x.startsWith(q)); if (!k) throw new Error('invalid base specification;\n' + t + ' not allowed (use a level such as 3, or first, last, frequent, none, default)'); return k; };
    const badO = Object.keys(O).find(k => !(sub === 'report' && /^(base|design)$/.test(k))); if (badO) return 'option ' + badO + ' not allowed'; const done = (r, tbl) => { this.pushLog({ t: 'stata', stata: s, r, tbl: tbl || '', res: '' }); this.cdOk(s); };
    if (sub === 'base' || sub === 'design') {
      if (!T.length) return sub + ' specification required'; let q = T.shift(); if (!T.length) return 'varlist required'; const vs = vars(T);
      if (sub === 'design') { const k = ['default', 'asobserved', 'asbalanced'].find(x => x.startsWith(q.toLowerCase()) && q.length >= 3); if (!k) return 'invalid design specification;\n' + q + ' not allowed'; if (k === 'asbalanced') return 'fvset design asbalanced is not available here: type  margins, asbalanced  after the model. Nothing was run.'; vs.forEach(v => { const f = Object.assign({}, col(v).fv); f.design = k; col(v).fv = f; }); return done('# margins(…) weighs the levels as observed (avg_predictions does so by default)'); }
      q = bspec(q); const bad = vs.find(v => !this.cdNum(v)); if (bad) return 'string variables not allowed in varlist;\n' + bad + ' is a string variable'; vs.forEach(v => { col(v).fv = Object.assign({}, col(v).fv, { base: q }); });
      return done(vs.map(v => { const x = 'df$' + this.cdRq(v), lv = 'as.character(' + (q === 'last' ? 'max(' + x + ', na.rm = TRUE)' : q === 'frequent' ? 'names(which.max(table(' + x + ')))' : q === 'first' || q === 'default' ? 'min(' + x + ', na.rm = TRUE)' : q) + ')'; return q === 'none' ? '# ' + v + ': every level in the model:  0 + factor(' + v + ')' : x + ' <- relevel(factor(' + x + '), ref = ' + lv + ')'; }).join('\n'));
    }
    if (sub === 'clear') { if (!T.length) return 'varlist required'; const vs = T.length === 1 && /^_?all$/i.test(T[0]) ? raw.names : vars(T); vs.forEach(v => { delete col(v).fv; }); return done('# the lowest level is the base again'); }
    if (sub === 'report') {
      const f = v => col(v).fv || {}, b = v => f(v).base && f(v).base !== 'default' ? f(v).base : '', d = v => f(v).design && f(v).design !== 'default' ? f(v).design : '', bO = O.base && O.base !== true ? bspec(O.base) : '', dO = O.design && O.design !== true ? String(O.design).toLowerCase() : '';
      const vs = (T.length ? vars(T) : raw.names).filter(v => (b(v) || d(v)) && (!bO || b(v) === bO) && (!dO || d(v) === dO)), w = Math.max(12, ...vs.map(v => v.length)); this._cpR = { varlist: vs.join(' '), baselist: vs.map(v => b(v) || 'default').join(' '), designlist: vs.map(v => d(v) || 'default').join(' ') };
      return done('# contrasts(df$x) shows the levels of a factor; the first one is the base', vs.length ? [' Variable'.padEnd(w + 2) + '   Base       Design', '-'.repeat(w + 24), ...vs.map(v => (' ' + v).padEnd(w + 2) + '   ' + b(v).padEnd(11) + d(v))].map(l => l.replace(/\s+$/, '')).join('\n') : '');
    }
    return 'subcommand fvset ' + sub + ' is unrecognized (use base, design, clear or report)';
  }
  // the command of a model with the declared bases written out
  cdFvText(s) {
    const raw = this._raw, on = raw && raw.cols.some(c => c.fv && c.fv.base && !/^(default|first)$/.test(c.fv.base)); if (!on) return s;
    if (!/(?:^|:\s*)(reg(r|re|res|ress)?|logi(t|s|st|sti|stic)?|prob(i|it)?|olog(i|it)?|oprob(i|it)?|mlog(i|it)?|poisson|nbreg|zip|zinb|tpoisson|tnbreg|glm|areg|xtreg|xtlogit|xtprobit|xtpoisson|xtgee|xtpcse|xtgls|clogit|mixed|xtmixed|melogit|mepoisson|menbreg|qreg|stcox|streg|newey|prais|lasso|elasticnet|tobit|ivregress|truncreg|cloglog|ivprobit|ivtobit)\s/i.test(s)) return s;
    const pre = v => { const r = this.cxVarFind(v), c = r && raw.cols[raw.names.indexOf(r)], b = c && c.fv && c.fv.base; return !b || /^(default|first)$/.test(b) ? '' : b === 'last' ? 'ib(last).' : b === 'frequent' ? 'ib(freq).' : b === 'none' ? 'ibn.' : 'ib' + b + '.'; };
    return s.split(/("[^"]*")/).map((t, k) => k % 2 ? t : t.replace(/(^|[\s(|,])i\.\(([^()]*)\)/g, (m, a, L) => L.trim().split(/\s+/).some(pre) ? a + L.trim().split(/\s+/).map(v => 'i.' + v).join(' ') : m)
      .replace(/(^|[\s(|,])([A-Za-z_][\w.]*(?:##?[A-Za-z_\d][\w.]*)+)/g, (m, a, x) => a + x.split(/(##?)/).map(q => /^#/.test(q) ? q : /^i\./i.test(q) ? (pre(q.slice(2)) || 'i.') + q.slice(2) : /\./.test(q) ? q : pre(q) + q).join(''))
      .replace(/(^|[\s(|,])i\.([A-Za-z_]\w*)(?![\w.#])/g, (m, a, v) => a + (pre(v) || 'i.') + v)).join('');
  }

  // ---------- build .160: expand [=]exp [if] [in] [, generate(newvar)]
  // each row becomes n rows, n rounded to a whole number; a count below 1 or missing leaves the row as it is. The copies
  // go to the end of the data, those of the first row first, as in Stata; ↶ Undo brings the old data back
  cdExpand(s) {
    const raw = this._raw, P = this.cdSplit(s), O = P.O, ex = P.body.replace(/^\S+\s*/, '').replace(/^=\s*/, '').trim(), g = Object.keys(O).find(k => 'generate'.startsWith(k)); if (!ex) return '= exp required\n(expand 3 makes three rows of each; expand n takes the counts from the variable n)';
    if (P.wt) return 'weights not allowed'; const bad = Object.keys(O).find(k => k !== g); if (bad) return 'option ' + bad + ' not allowed';
    const gen = g ? String(O[g] === true ? '' : O[g]).trim() : ''; if (g) { if (!gen) return 'option generate() incorrectly specified'; const e = this.exBadName(gen) || (raw.names.includes(gen) ? 'variable ' + gen + ' already defined' : ''); if (e) return e; }
    const v = this.stataCond(ex, { values: true }); if (v.error) return v.error; if (v.str || !v.vals) return 'type mismatch\n(' + ex + ' is text; expand needs a number of rows)';
    const mk = P.ifs || P.inr ? this.cdRows(P.ifs, P.inr) : this.cdRows('', ''), rows = this.exRows(), n0 = rows.length, extra = []; let miss = 0, dec = 0, neg = 0, zero = 0, tot = n0;
    for (const i of rows) { if (mk && !mk[i]) continue; const x = v.vals[i]; if (!Number.isFinite(x)) { miss++; continue; } const k = Math.floor(x + 0.5); if (k !== x) dec++; if (k < 0) neg++; else if (k === 0) zero++; else tot += k - 1; }
    if (tot > 2e7 || tot * raw.cols.length > 2e8) return 'no room to add more observations\n(the data would have ' + this.fmtN(tot) + ' rows; that is too many for the browser)';
    for (const i of rows) { if (mk && !mk[i]) continue; const x = v.vals[i], k = Number.isFinite(x) ? Math.floor(x + 0.5) : 1; for (let j = 1; j < k; j++) extra.push(i); }
    const all = new Int32Array(n0 + extra.length); rows.forEach((i, k) => { all[k] = i; }); extra.forEach((i, k) => { all[n0 + k] = i; });
    const pick = a => Array.isArray(a) ? Array.from(all, i => a[i]) : a.constructor.from(all, i => a[i]), stype = Object.assign({}, raw.stype || {}), names = raw.names.slice(), labels = raw.labels.slice(), cols = raw.cols.map(c => Object.assign({}, c, { a: pick(c.a) }, c.x ? { x: pick(c.x) } : {}, c.um ? { um: pick(c.um) } : {})), sort = extra.length ? null : raw.sortBy;
    if (gen) { names.push(gen); labels.push('Expanded observation type'); cols.push({ k: 'n', a: Float64Array.from(all, (_, k) => (k >= n0 ? 1 : 0)) }); stype[gen] = 'byte'; }
    if (extra.length || gen) { const keep = { chars: raw.chars, vlabNames: raw.vlabNames, lblDefs: raw.lblDefs, notes: raw.notes }; this.cdReplace({ n: all.length, names, labels, cols, stype, fmts: Object.assign({}, raw.fmts || {}), vfmts: Object.assign({}, raw.vfmts || {}, gen ? { [gen]: '%8.0g' } : {}), vlabs: gen ? Object.assign({}, raw.vlabs || {}, { [gen]: new Map([[0, 'Original observation'], [1, 'Duplicated observation']]) }) : raw.vlabs, sortBy: sort }, 'expand'); Object.assign(raw, keep); }   // build .161: the labels Stata gives the new variable
    const say = (k, w) => k ? ['(' + this.fmtN(k) + ' ' + w + ' count' + (k === 1 ? ' ignored; observation' : 's ignored; observations') + ' not deleted)'] : [], q = this.cdRq(gen), cond = [P.ifs ? 'with(df, ' + (this.stataCond(P.ifs, { rOnly: true }).r || P.ifs) + ')' : '', P.inr ? 'seq_len(nrow(df)) %in% ' + this.exIn(P.inr, n0).join(':') : ''].filter(Boolean);
    const R = 'n <- ' + (/^\d+$/.test(ex) ? 'rep(' + ex + ', nrow(df))' : 'floor(with(df, ' + (v.r || ex) + ') + 0.5)') + (/^[1-9]\d*$/.test(ex) ? '' : '; n[is.na(n) | n < 1] <- 1') + (cond.length ? '; n[!((' + cond.join(' & ') + ') %in% TRUE)] <- 1' : '') + '   # the number of rows each one becomes\n' + (gen ? 'N <- nrow(df); ' : '') + 'df <- df[c(seq_len(nrow(df)), rep(seq_len(nrow(df)), n - 1)), ]; rownames(df) <- NULL   # the copies go to the end' + (gen ? '\ndf$' + q + ' <- as.integer(seq_len(nrow(df)) > N)   # 0 original observation, 1 duplicated observation' : '');
    this.pushLog({ t: 'stata', stata: s, r: R, tbl: [...say(miss, 'missing'), ...(dec ? ['(' + this.fmtN(dec) + ' noninteger count' + (dec === 1 ? '' : 's') + ' rounded to integer)'] : []), ...say(neg, 'negative'), ...say(zero, 'zero'), '(' + this.fmtN(extra.length) + ' observation' + (extra.length === 1 ? '' : 's') + ' created)'].join('\n'), res: '' }); this.cdOk(s);
  }
  // ---------- build .160: clonevar newvar = varname [if] [in]: a copy with the storage type, format, label and value labels
  cdClonevar(s) {
    const raw = this._raw, P = this.cdSplit(s), m = P.body.match(/^\S+\s+(\S+?)\s*=\s*(\S+)\s*$/); if (!m) return 'invalid syntax\n(clonevar newvar = varname)'; if (P.wt) return 'weights not allowed'; if (P.opt.trim()) return 'options not allowed';
    const nm = m[1], e = this.exBadName(nm) || (raw.names.includes(nm) ? 'variable ' + nm + ' already defined' : ''); if (e) return e; const v = this.cxVarFind(m[2]); if (!v) return this.cxMissing(m[2]);
    const j = raw.names.indexOf(v), c = raw.cols[j], mk = P.ifs || P.inr ? this.cdRows(P.ifs, P.inr) : null, [ty, fmt] = this.cqStorage(v), num = c.k === 'n', on = i => !mk || mk[i], z = Object.assign({}, c); delete z.fv;
    z.a = num ? (ArrayBuffer.isView(c.a) ? c.a.constructor : Float64Array).from(c.a, (x, i) => (on(i) ? x : NaN)) : Array.from(c.a, (x, i) => (on(i) ? x : '')); if (c.x) z.x = Uint8Array.from(c.x, (x, i) => (on(i) ? x : 0)); if (c.um) z.um = Float64Array.from(c.um, (x, i) => (on(i) ? x : NaN));
    let miss = 0; for (const i of this.exRows()) if (num ? !Number.isFinite(z.a[i]) : z.a[i] == null || z.a[i] === '') miss++;
    this.addDerivedCol(nm, z, raw.labels[j] || '', 'gen'); raw.stype = raw.stype || {}; if (num || raw.stype[v]) raw.stype[nm] = num ? ty : raw.stype[v];
    const L = raw.vlabs && raw.vlabs[v], set = (raw.vlabNames || {})[v] || (L && L.size ? v : ''); if (set) this.exAttach([nm], set); if (raw.fmts && raw.fmts[v]) raw.fmts[nm] = raw.fmts[v]; if (num || (raw.vfmts || {})[v]) (raw.vfmts = raw.vfmts || {})[nm] = fmt;
    if (raw.chars && raw.chars[v]) raw.chars[nm] = Object.assign({}, raw.chars[v]); if (raw.notes && raw.notes[v]) raw.notes[nm] = raw.notes[v].slice(); this.clearMemo();
    const q = this.cdRq(nm), cond = [P.ifs ? 'with(df, ' + (this.stataCond(P.ifs, { rOnly: true }).r || P.ifs) + ')' : '', P.inr ? 'seq_len(nrow(df)) %in% ' + this.exIn(P.inr, this.exRows().length).join(':') : ''].filter(Boolean);
    this.pushLog({ t: 'stata', stata: s, r: 'df$' + q + ' <- df$' + this.cdRq(v) + (cond.length ? '; df$' + q + '[!((' + cond.join(' & ') + ') %in% TRUE)] <- ' + (num ? 'NA' : '""') : '') + '   # with its label and value labels', tbl: miss ? '(' + this.fmtN(miss) + ' missing value' + (miss === 1 ? '' : 's') + ' generated)' : '', res: '' }); this.cdOk(s);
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
      const nm = String(g).trim(); if (!/^[\p{L}_][\p{L}\p{M}\p{N}_]{0,31}$/u.test(nm)) return nm + ' invalid name'; if (raw.names.includes(nm)) return 'variable ' + nm + ' already defined';
      const a = new Float64Array(raw.n).fill(NaN); let mx = 0; for (const rows of grp.values()) for (const i of rows) { a[i] = rows.length - 1; if (rows.length - 1 > mx) mx = rows.length - 1; }
      this.snap('duplicates tag'); raw.names.push(nm); raw.labels.push(''); raw.cols.push({ k: 'n', a }); raw.stype = raw.stype || {}; raw.stype[nm] = mx <= 100 ? 'byte' : mx <= 32740 ? 'int' : 'long';
      const j = raw.names.length - 1, cl = this.state.cols.concat([Object.assign(this._E.profileCol(raw, j, this.state.autoScreen), { idx: j })]);
      this._dataRev = (this._dataRev || 0) + 1; this.clearMemo(); this.setState({ cols: cl, nRows: raw.n, dver: (this.state.dver || 0) + 1 });
      this.pushLog({ t: 'stata', stata: s, r: 'df$' + this.cdRq(nm) + ' <- ave(seq_len(nrow(df)), ' + cols + ', FUN = length) - 1', tbl: terms, res: '' }); { let tot = 0; for (const r of grp.values()) tot += r.length; this._cpR = { N: tot }; } this.cdOk(s); return;
    }
    if (sub === 'drop') {
      if (vl && !O.force) return 'force option required with duplicates drop varlist\n(the rows dropped may differ on other variables)';
      const drop = new Uint8Array(raw.n); let k = 0; for (const rows of grp.values()) for (const i of rows.slice(1)) { drop[i] = 1; k++; }
      if (k) { const keep = []; for (let i = 0; i < raw.n; i++) if (!drop[i]) keep.push(i);
        this.cdReplace({ n: keep.length, names: raw.names.slice(), labels: raw.labels.slice(), cols: raw.cols.map(c => Object.assign({}, c, { a: c.k === 'n' ? Float64Array.from(keep, i => c.a[i]) : keep.map(i => c.a[i]) }, c.x ? { x: keep.map(i => c.x[i]) } : {}, c.um ? { um: Float64Array.from(keep, i => c.um[i]) } : {})), stype: Object.assign({}, raw.stype || {}), fmts: Object.assign({}, raw.fmts || {}), vfmts: Object.assign({}, raw.vfmts || {}), vlabs: raw.vlabs }, 'duplicates drop'); }
      this.pushLog({ t: 'stata', stata: s, r: 'df <- df[!duplicated(' + cols + '), ]', tbl: terms + '\n\n(' + (k ? this.fmtN(k) + ' observation' + (k === 1 ? '' : 's') + ' deleted)' : '0 observations are duplicates)'), res: '' }); let tot = 0; for (const r of grp.values()) tot += r.length; this._cpR = { N_drop: k, N: tot }; this.cdOk(s); return;
    }
    if (sub === 'list' || sub === 'examples' || sub === 'example' || sub === 'exa' || sub === 'l' || sub === 'li' || sub === 'lis') {
      // build .154: the groups in Stata's sort order (missing last), printed by list itself, so its options work as well
      const ex = /^ex/.test(sub), cmp = (i, k) => { for (const j of idx) { const c = raw.cols[j], a = c.a[i], b = c.a[k]; if (c.k !== 'n') { const x = a == null ? '' : String(a), y = b == null ? '' : String(b); if (x !== y) return x < y ? -1 : 1; continue; } const A = Number.isFinite(a) ? a : Infinity, B = Number.isFinite(b) ? b : Infinity; if (A !== B) return A < B ? -1 : 1; } return i - k; };
      const dup = [...grp.values()].filter(rows => rows.length > 1).sort((p, q) => cmp(p[0], q[0])), G = new Float64Array(raw.n), ob = new Float64Array(raw.n), cn = new Float64Array(raw.n), rows = []; let tot = 0; for (const r of grp.values()) tot += r.length;
      const at = this.exRows ? this.exRows() : null; if (at) at.forEach((i, k) => { ob[i] = k + 1; }); else for (let i = 0; i < raw.n; i++) ob[i] = i + 1;
      dup.forEach((r, g) => { const z = r.slice().sort((x, y) => ob[x] - ob[y]); for (const i of (ex ? z.slice(0, 1) : z)) { G[i] = g + 1; cn[i] = r.length; rows.push([i, ob[i]]); } });
      const rc = ex ? 'k <- ' + cols + '\ndf[!duplicated(k) & duplicated(k, fromLast = TRUE), ]   # the first row of each group of copies' : 'df[duplicated(' + cols + ') | duplicated(' + cols + ', fromLast = TRUE), ]', ci = this.cxTopComma(s);
      if (!rows.length) { this.pushLog({ t: 'stata', stata: s, r: rc, tbl: terms + '\n\n(0 observations are duplicates)', res: '' }); this._cpR = { N: tot }; this.cdOk(s); return; }
      this.tqList(s, { vars, opt: ci >= 0 ? s.slice(ci + 1) : '', rows, pre: ex ? [['Group', G], ['#', cn], ['e.g. obs', ob]] : [['Group', G], ['Obs', ob]], top: terms + '\n\n', rc, r: { N: tot } }); return;
    }
    return 'duplicates ' + sub + ' is not a subcommand — use report, examples, list, tag or drop';
  }

  // ---------- the timelines: xtline y [, overlay] and twoway line / area y t [, by(g)]
  // build .155: xtline varlist [if] [in] [, i() t() overlay titles byopts()] ([XT] xtline): every panel in the panel variable's order
  // (overlay drew the 10 with the most rows), the setting of a .dta file that was saved xtset, in ranges, several variables, titles;
  // what the chart does not show is named
  cdXtline(s) {
    const P = this.cdSplit(s), O = P.O; if (P.wv) return 'weights not allowed'; const T = P.body.replace(/^xtline\s*/i, '').trim(); if (!T) return 'varlist required\n(after  xtset panel time :  xtline y  or  xtline y, overlay)';
    if (/^(?:[LFDS]\d*)+[.(]|\s(?:[LFDS]\d*)+[.(]/i.test(T)) return 'time-series operators are not drawn here — generate a new variable first, e.g.  generate d_y = D.y  then  xtline d_y'; const ys = this.cxVarlist(T); if (ys.bad.length) return 'variable ' + ys.bad[0] + ' not found';
    const io = O.i !== undefined ? O.i : O.ivar, to = O.t !== undefined ? O.t : O.tvar, has = f => Object.keys(O).some(k => f.startsWith(k) && k.length >= 4), ov = has('overlay'); let g, t;
    if (io !== undefined || to !== undefined) { if (io === undefined || to === undefined) return 'options i() and t() must be specified together'; g = this.cxVarFind(String(io).trim()); t = this.cxVarFind(String(to).trim()); if (!g || !t) return 'variable ' + String(g ? to : io).trim() + ' not found'; } else { const x = this.xtPanel(true); g = x.id; t = x.t; }
    if (ov && ys.vars.length > 1) return 'too many variables specified\n(overlay draws one variable, a line for each panel)'; const bad = ys.vars.find(v => !this.cdNum(v)); if (bad) return bad + ' is not numeric'; const vs = ys.vars.slice(0, 4), notes = ys.vars.length > 4 ? ['note: the first 4 variables are drawn here'] : [];
    const ifs = this.cdIfIn(P), mk = ifs ? this.ceIfMask(ifs, null) : this.cxMaskFor([]), G = this.ceFac(g), ta = this.ctDateNum(t) || this.ceNumA(t), Y = vs.map(v => this.ceNumA(v)), codes = new Set(); for (let r = 0; r < ta.length; r++) if ((!mk || mk[r]) && this.ceOk(G.a[r]) && Number.isFinite(ta[r]) && Y.some(a => Number.isFinite(a[r]))) codes.add(G.a[r]);
    if (!codes.size) return 'no observations'; const L = [...codes].sort((a, b) => G.num ? a - b : String(a) < String(b) ? -1 : 1).map(c => this.ceLevLab(g, c)), max = ov ? 40 : 24; if (L.length > max) notes.push('note: the first ' + max + ' of the ' + this.fmtN(L.length) + ' panels are drawn here; choose others with an if, for example  if ' + g + ' > ' + (G.num ? this.cqNum([...codes].sort((a, b) => a - b)[max - 1]) : '…') + ', or on the Charts page');
    const c = { ys: vs.slice(1), sel: L.slice(0, max), grp: { [g]: 'each' }, legend: 'auto' }, lab = v => { const q = this._raw.labels[this._raw.names.indexOf(v)]; return q ? String(q) : v; }, tl = lab(vs[0]) + (vs.length > 1 ? ' and others' : ''), auto = { title: tl + ', by ' + lab(g), ylabel: vs.length > 1 ? 'Value' : lab(vs[0]) };
    return this.cdLineChart(s, ov ? 'line' : 'panel', t, vs[0], g, ifs, notes.join('\n'), O, c, auto, [['overlay', 4], ['i', 1], ['t', 1], ['ivar', 4], ['tvar', 4], ['byopts', 5]]);
  }
  // an if and an in as one condition; in counts the rows in use, as sort left them
  cdIfIn(P) { if (!P.inr) return P.ifs; const [lo, hi] = this.exIn(P.inr, this.exRows().length), n = 'inrange(_n, ' + lo + ', ' + hi + ')'; return P.ifs ? '(' + P.ifs + ') & ' + n : n; }
  // one line or area over time (twoway line y t, twoway (area y t), … by(g)); other twoway shapes go on to the
  // console's own twoway reading
  cdTwMatch(s) { const b = this.cdSplit(s).body; return /^\w+\s+\(?\s*(line|area)\s+[A-Za-z_]\w*\s+[A-Za-z_]\w*\s*\)?\s*$/i.test(b) || !!this.cdTwMany(b); }
  // build .154: twoway line y1 y2 t and twoway line _a* t (a varlist, with * and ranges): one line per variable
  cdTwMany(b) { const m = String(b).match(/^\w+\s+\(?\s*line\s+([\w\s*?~-]+?)\s*\)?\s*$/i); if (!m) return null; const L = this.cxVarlist(m[1]); return !L.bad.length && L.vars.length > 2 ? L.vars : null; }
  cdTwLine(s, shown) {
    const P = this.cdSplit(s), O = P.O, m = P.body.match(/^\w+\s+\(?\s*(line|area)\s+([A-Za-z_]\w*)\s+([A-Za-z_]\w*)\s*\)?\s*$/i);
    if (!m) { const vs = this.cdTwMany(P.body); if (!vs) return 'twoway: use  twoway line y t'; if (vs.length > 5) return 'a timeline takes up to 4 variables plus the time variable here'; if (O.by || P.ifs) return 'twoway line with several variables takes no if or by() here'; const t = vs[vs.length - 1], ys = vs.slice(0, -1), bad = vs.find(v => !this.cdNum(v)); if (bad) return bad + ' is not numeric';
      this.pushLog({ t: 'stata', stata: shown || s, r: 'matplot(df$' + t + ', df[, c(' + ys.map(v => JSON.stringify(v)).join(', ') + ')], type = "l")', tbl: '', res: '' }); this.setState({ mfCmd: '', mfCmdErr: '', mfCmdOk: '✓ ' + s, tab: 'plots', plotKind: 'line', pX: t, pY: ys[0], pYs: ys.slice(1), pG: '', pGSel: [], pT0: '', pT1: '', mfMobile: 'analysis', csPages: { ...(this.state.csPages || {}), line: { ...((this.state.csPages || {}).line || {}), x: t, y: ys[0], ys: ys.slice(1), group: '' } } }); return; }   // build .154: the page draws the other variables too (its More outcomes)
    const y = this.cxVarFind(m[2]), t = this.cxVarFind(m[3]); if (!y) return 'variable ' + m[2] + ' not found'; if (!t) return 'variable ' + m[3] + ' not found';
    const byv = O.by && O.by !== true ? this.cxVarFind(String(O.by).split(/[\s,]/)[0]) : null; if (O.by && !byv) return 'variable ' + O.by + ' not found';
    return this.cdLineChart(s, byv ? 'panel' : m[1].toLowerCase() === 'area' ? 'area' : 'line', t, y, byv, this.cdIfIn(P), '', O, null, null, [['by', 2], ['sort', 4]]);
  }
  // O: the options typed; more: settings of the page; auto: its titles when none is typed; known: the options read elsewhere
  cdLineChart(s, kind, t, y, g, ifs, note, O, more, auto, known) {
    const raw = this._raw, ty = raw.cols[raw.names.indexOf(y)]; if (!ty || ty.k !== 'n') return y + ' is not numeric';
    // build .146: the typed if applies to the chart, for this command only (it was checked, then left out)
    const patch = {}; if (ifs) { const e = this.cdScope({ ifs }, patch); if (e) return e; }
    // a date variable is drawn in its own unit, as Stata draws it (months for %tm, days for %td …)
    // build .155: titles come from this command (title(), ytitle() …), not from the one before; the other options are named
    const cfg = Object.assign({ x: t, y, ys: [], group: g || '', sel: [], title: '', subtitle: '', xlabel: '', ylabel: '', source2: '' }, more || {}), fk = this.cbDateFmt ? this.cbDateFmt(t) : ''; if (fk) cfg.tstep = { d: 'day', c: 'day', w: 'week', m: 'month', q: 'quarter', y: 'year' }[fk];
    if (O) { const o = Object.assign({}, O), lk = Object.keys(o).find(k => /^leg(e(nd?)?)?$/.test(k)); if (lk && /^off$/i.test(String(o[lk]).trim())) { cfg.legend = 'none'; delete o[lk]; } else cfg.legend = 'auto'; const bk = Object.keys(o).find(k => 'byopts'.startsWith(k) && k.length >= 5), lost = this.cdLook(o, cfg, known); if (bk && o[bk] !== true) { const l2 = this.cdLook(this.cxOpts(String(o[bk])), cfg, []); if (l2) note = note ? note + '\n' + l2 : l2; } if (lost) note = note ? note + '\n' + lost : lost; }
    if (auto) for (const k of Object.keys(auto)) if (!cfg[k]) cfg[k] = auto[k];
    this.cpArm && this.cpArm('typed');
    this.setState(st => ({ ...patch, tab: 'plots', plotKind: kind, pX: t, pY: y, pYs: cfg.ys, mfMobile: 'analysis', csPages: { ...(st.csPages || {}), [kind]: { ...((st.csPages || {})[kind] || {}), ...cfg } }, mfCmd: '', mfCmdErr: '', mfCmdOk: '✓ ' + s }));
    if (note) this.pushLog({ t: 'stata', stata: s, r: '# see the chart', tbl: note, res: '' });
  }
  // ---------- build .146: graphs that open a Charts page, drawn as Stata draws them (src/chart-builder.js)
  cdGraphRun(s, w0) {
    // build .161: frequency weights of a histogram or density are whole numbers
    if (/^(hist(o(g(r(a(m)?)?)?)?)?|kdens(i(t(y)?)?)?)$/.test(w0)) { const P = this.cdSplit(s); if (P.wt === 'fw' && P.wv && this.cxVarFind(P.wv)) { const a = this.ceNumA(this.cxVarFind(P.wv)); let bad = false; for (let i = 0; i < a.length; i++) if (Number.isFinite(a[i]) && a[i] !== Math.round(a[i])) { bad = true; break; } if (bad) { this.setState({ mfCmdErr: (/^k/.test(w0) && this._cpWN ? this._cpWN + '\n' : '') + 'may not use noninteger frequency weights', mfCmdOk: '' }); return true; } } }
    if (w0 === 'twoway__histogram_gen') return this.cdGuard(() => this.cdHistGen(s));
    if (/^(histogram|histogra|histogr|histog|histo|hist)$/.test(w0)) { this._cdHNote = ''; try { const e = this.cdHistNote(s); if (e) { this.setState({ mfCmdErr: e, mfCmdOk: '' }); return true; } } catch (er) { this.setState({ mfCmdErr: String(er && er.message || er), mfCmdOk: '' }); return true; } return false; }
    if (w0 === 'qnorm' || w0 === 'pnorm') return this.cdGuard(() => this.cdQnorm(s, w0));
    if (w0 === 'ac' || w0 === 'pac') return this.cdGuard(() => this.cdAcPlot(s, w0));
    if (w0 === 'lowess') return this.cdGuard(() => this.cdLowess(s));
    if (/^(kdensity|kdensit|kdensi|kdens)$/.test(w0)) return this.cdGuard(() => this.cdKdens(s, null));
    if ((w0 === 'graph' || w0 === 'gr') && /^\w+\s+dot\b/i.test(s)) return this.cdGuard(() => this.cdGraphDot(s));
    // build .154: line y1 y2 t and twoway (line y1 t) (line y2 t): a line for each variable (only the first was drawn, without a word)
    if (w0 === 'line') { const P = this.cdSplit(s), W = P.body.trim().split(/\s+/); if (W.length > 3 && !P.wt && this.cdTwMany('twoway ' + P.body)) return this.cdGuard(() => this.cdTwLine('twoway ' + s, s)); }
    if (w0 === 'twoway' || w0 === 'tw') { const T0 = this.cdTwPlots(s); if (T0 && T0.plots.length > 1 && T0.plots.length < 5 && !T0.gifs && !T0.gO.by && T0.plots.every(p => /^(line|connected)$/.test(p.type) && !p.P.ifs && !p.P.inr && !p.P.wt)) { const W = T0.plots.map(p => p.P.body.trim().split(/\s+/)); if (W.every(w => w.length === 3 && w[2] === W[0][2]) && new Set(W.map(w => w[1])).size === W.length) return this.cdGuard(() => this.cdTwLine('twoway line ' + W.map(w => w[1]).join(' ') + ' ' + W[0][2], s)); }
      const T = this.cdTwPlots(s), kind = T && this.cdTwKind(T); if (kind) return this.cdGuard(() => this.cdTwDraw(s, T, kind));
      // build .154: twoway (scatter y x if g) (lfit y x if g): the same if on every plot is one if after them; different ones are refused by name
      if (T && T.plots.some(p => p.P.ifs || p.P.inr)) { const c0 = [...new Set(T.plots.map(p => p.P.ifs || ''))]; if (c0.length > 1 || T.gifs || T.plots.some(p => p.P.inr)) return this.cdGuard(() => 'twoway with a different if on each plot is not drawn here — put one if after the plots, or draw one graph for each group. Nothing was drawn.');
        const g = s.replace(/^\s*(twoway|tw)\s+/i, ''), gi = this.cxTopComma(g), bits = T.plots.map(p => '(' + p.P.body.trim() + (p.P.wt ? ' [' + p.P.wt + '=' + p.P.wv + ']' : '') + (p.P.opt.trim() ? ', ' + p.P.opt.trim() : '') + ')'); this.runCmdLine('twoway ' + bits.join(' ') + ' if ' + c0[0] + (g.startsWith('(') && gi >= 0 ? ', ' + g.slice(gi + 1).trim() : '')); return true; } }
    return false;
  }
  // an option typed as Stata allows it: the full name or an abbreviation of at least min letters
  cdHas(O, full, min) { return Object.keys(O).find(k => full.startsWith(k) && k.length >= (min || full.length)) || ''; }
  // the one value a numeric variable takes in every row that has one (NaN if it varies or has none)
  cdConst(v) { const raw = this._raw, c = raw.cols[raw.names.indexOf(v)]; if (!c || c.k !== 'n') return NaN; let k = NaN; for (let i = 0; i < raw.n; i++) { const x = c.a[i]; if (!Number.isFinite(x)) continue; if (Number.isNaN(k)) k = x; else if (x !== k) return NaN; } return k; }
  cdNum(v) { const raw = this._raw, i = raw.names.indexOf(v); return i >= 0 && raw.cols[i].k === 'n'; }
  cdVar(t) { const v = this.cxVarFind(t); if (!v) throw new Error('variable ' + t + ' not found'); if (!this.cdNum(v)) throw new Error('string variables not allowed in varlist; ' + v + ' is a string variable'); return v; }
  cdUnq(v) { return String(v == null || v === true ? '' : v).trim().replace(/^"(.*)"$/, '$1').replace(/^`"(.*)"'$/, '$1'); }
  // an if (and a weight) typed on a graph applies to that command only, as the main reading does it: a scoped subgroup
  // (and weight), put back by the next command
  cdScope(P, patch) {
    const S = this.state, E = this._E;
    if (P.ifs) {
      const r = this.stataConds(P.ifs); if (r.err) return r.err;
      let all = [...((S.subg && S.subg.all) || [])];
      for (const c of r.conds) { const isNum = !c.cat, val = c.val, numV = /^-?\d+(\.\d+)?$/.test(String(val).trim());
        all = [...all, c.t === 'expr' || c.t === 'in' || c.t === 'rng' ? c : c.op === '==' && c.val !== '.' ? { v: c.v, t: 'in', vals: [numV ? (isNum ? E.numLab(parseFloat(val)) : this.vkey(c.v, parseFloat(val))) : val] } : { v: c.v, t: 'op', op: c.op, val, cat: c.cat }]; }
      patch.subg = Object.assign({}, S.subg, { all }); this._cxIf = { prev: S.subg, sig: JSON.stringify(all) };
    }
    if (P.wv) { const wv = this.cxVarFind(P.wv); if (!wv) return 'variable ' + P.wv + ' not found'; if (!this.cdNum(wv)) return 'weight ' + wv + ' is not numeric'; if (wv !== S.weightVar) this._cxW = { prev: S.weightVar, prevAuto: S.weightAuto, val: wv }; patch.weightVar = wv; patch.weightAuto = false; }
    if (patch.subg || patch.weightVar) this.clearMemo();
    return '';
  }
  // title(), subtitle(), xtitle(), ytitle() and note() go to the page's titles; other look options are named as not drawn
  cdLook(O, cfg, known) {
    const map = [['title', 'ti', 'title'], ['subtitle', 'sub', 'subtitle'], ['xtitle', 'xti', 'xlabel'], ['ytitle', 'yti', 'ylabel'], ['note', 'note', 'source2']], rest = [];
    for (const k of Object.keys(O)) {
      const m = map.find(([full, min]) => full.startsWith(k) && k.length >= min.length);
      if (m) { cfg[m[2]] = this.cdUnq(O[k]); continue; }
      if (!(known || []).some(([full, min]) => full.startsWith(k) && k.length >= min)) rest.push(k + (O[k] === true ? '' : '()'));
    }
    return rest.length ? 'note: ' + rest.join(' ') + (rest.length > 1 ? ' are' : ' is') + ' not drawn here — the chart\'s look is set on the Charts page' : '';
  }
  cdOpen(s, kind, cfg, P, note, pX, pY, rg) {
    const patch = {}, e = this.cdScope(P, patch); if (e) return e;
    this.cpArm && this.cpArm('typed');
    this.setState(st => ({ ...patch, tab: 'plots', plotKind: kind, pX: pX || cfg.x || '', pY: pY || cfg.y || '', mfMobile: 'analysis', csPages: { ...(st.csPages || {}), [kind]: { ...((st.csPages || {})[kind] || {}), ...cfg } }, mfCmd: '', mfCmdErr: '', mfCmdOk: '✓ ' + s }));
    if (note || rg) this.pushLog({ t: 'stata', stata: s, r: rg || '# see the chart', tbl: note || '', res: '' });   // build .158: rg, the R code of the variables made with generate()
  }
  cdOneVar(P, cmd) { const toks = P.body.split(/\s+/).slice(1); if (toks.length !== 1) throw new Error(toks.length ? 'too many variables specified' : 'varlist required'); if (/[.]/.test(toks[0])) throw new Error('time-series operators (' + toks[0] + ') are not drawn here — generate a new variable first, e.g.  generate d_y = D.y'); return this.cdVar(toks[0]); }
  // qnorm / pnorm varname [if] [in] [, grid …]
  cdQnorm(s, kind) {
    const P = this.cdSplit(s); if (P.wv) return 'weights not allowed'; const v = this.cdOneVar(P, kind), cfg = { x: v };
    return this.cdOpen(s, kind, cfg, P, this.cdLook(P.O, cfg, [['grid', 4], ['rlopts', 3], ['addplot', 7]]));
  }
  // ac / pac varname [if] [in] [, lags(#) level(#) yw fft]
  cdAcPlot(s, kind) {
    const P = this.cdSplit(s); if (P.wv) return 'weights not allowed';
    if (this.ctSet && !this.ctSet()) return 'time variable not set, use tsset varname ...';
    const v = this.cdOneVar(P, kind), O = P.O, lk = this.cdHas(O, 'lags', 1), lv = this.cdHas(O, 'level', 3), cfg = { x: v, lags: '', level: '', yw: false }; let rg = '';
    if (lk) { const k = Number(O[lk]); if (!(Number.isInteger(k) && k >= 1)) return 'lags() must be a positive integer'; cfg.lags = String(k); }
    if (lv) { const l = Number(O[lv]); if (!(l >= 10 && l <= 99.99)) return 'level() must be between 10 and 99.99 inclusive'; cfg.level = String(l); }
    const gk = this.cdHas(O, 'generate', 3), ng = this.cdHas(O, 'nograph', 4); if (ng && !gk) return 'option nograph requires option generate()';
    if (kind === 'pac') { if (this.cdHas(O, 'yw', 2)) cfg.yw = true; if (this.cdHas(O, 'srv', 3)) return 'pac, srv is not available here. Nothing was drawn.'; }
    else if (this.cdHas(O, 'yw', 2)) return 'option yw not allowed';
    // build .154: generate(newvar): lag 1 in the first row, lag 2 in the second …
    if (gk) { const g = this.cdGenNames(O[gk], [1])[0], sp = this.ceSpecOf(s), a = this.ceNumA(v), S = this.ctSeries(sp, [a], 'corrgram'), n = S.rows.length, x = new Float64Array(S.at[n - 1] + 1).fill(NaN); S.rows.forEach((i, k) => { x[S.at[k]] = a[i]; });
      const K = Math.min(+cfg.lags || Math.min(Math.floor(n / 2) - 2, 40), n - 1, this.exRows().length); if (!(K >= 1)) return 'insufficient observations'; const r = this.ctAcf(x, K, cfg.yw); this.cdFirstRows(g, r[kind], 'double', '', (kind === 'ac' ? 'Autocorrelations of ' : 'Partial autocorrelations of ') + v); const tv = this.ctSet && this.ctSet(); rg = this.crAcGen(kind, v, K, cfg.yw, g, P, tv && tv.t || ''); if (ng) return this.cdGenDone(s, '', rg); }
    return this.cdOpen(s, kind, cfg, P, this.cdLook(O, cfg, [['lags', 1], ['level', 3], ['yw', 2], ['fft', 3], ['generate', 3], ['ciopts', 3], ['addplot', 7]]), '', '', rg);
  }
  // ---------- build .154: the numbers behind the graphs, in new variables: twoway__histogram_gen, generate() of kdensity,
  // lowess, ac and pac, checked against Stata 19 ----------
  // the bars of varname: Stata's number of bars (or bin(), width(), start(), discrete) and the heights
  cdHistCalc(P, O) {
    const toks = P.body.split(/\s+/).slice(1); if (toks.length !== 1) throw new Error(toks.length ? 'too many variables specified' : 'varlist required');
    const v = this.cxVarFind(toks[0]); if (!v) throw new Error('variable ' + toks[0] + ' not found'); if (!this.cdNum(v)) throw new Error('string variables not allowed in varlist;\n' + v + ' is a string variable'); if (P.wt && P.wt !== 'fw') throw new Error((P.wt === 'aw' ? 'aweights' : P.wt === 'pw' ? 'pweights' : 'iweights') + ' not allowed');
    const val = (full, min) => { const k = this.cdHas(O, full, min); if (!k) return undefined; const x = Number(O[k]); if (O[k] === true || !Number.isFinite(x)) throw new Error('option ' + k + '() incorrectly specified'); return x; }, nb = this.cdHas(O, 'bins', 3) ? val('bins', 3) : undefined, wd = val('width', 1), st = val('start', 2), disc = !!this.cdHas(O, 'discrete', 1);
    if (nb !== undefined && wd !== undefined) throw new Error('options bins() and width() may not be combined'); if (nb !== undefined && disc) throw new Error('options bins() and discrete may not be combined'); if (nb !== undefined && !(Number.isInteger(nb) && nb >= 1)) throw new Error('bins() must be a positive integer'); if (wd !== undefined && !(wd > 0)) throw new Error('width() must be positive');
    const a = this.ceNumA(v), w = P.wv ? this.ceNumA(this.cxVarFind(P.wv) || P.wv) : null, mk = this.cdRows(P.ifs, P.inr), xs = [], ws = []; for (let i = 0; i < a.length; i++) if ((!mk || mk[i]) && Number.isFinite(a[i]) && (!w || w[i] > 0)) { xs.push(a[i]); ws.push(w ? w[i] : 1); } if (!xs.length) throw new Error('no observations');
    const d = this._E.descNum(Float64Array.from(xs), w ? Float64Array.from(ws) : null); if (st !== undefined && st > d.mn) throw new Error('option start() may not be larger than minimum of ' + v);
    const N = ws.reduce((t, x) => t + x, 0), bins = this._E.cbHistBins(d, nb || 0, { discrete: disc, width: wd, start: st, n: N }), sp = bins.spec, f = x => this.cqNum(x); return { v, d, bins, sp, N, note: disc ? '(start=' + f(sp.start) + ', width=' + f(sp.width) + ')' : '(bin=' + sp.k + ', start=' + f(sp.start) + ', width=' + f(sp.width) + ')' };
  }
  // histogram: Stata's checks before the chart opens, and the line it prints under the command
  cdHistNote(s) { const P = this.cdSplit(s); if (P.body.split(/\s+/).length !== 2 || !this.cxVarFind(P.body.split(/\s+/)[1])) return ''; if (P.wt && P.wt !== 'fw') return ''; const H = this.cdHistCalc(P, P.O); if (!this.cdHas(P.O, 'by', 2)) this._cdHNote = (this._cpWN ? this._cpWN + '\n' : '') + H.note; return ''; }
  // a new variable whose first rows (in the order of the data) hold the values of L; the rest is missing
  cdFirstRows(nm, L, type, fmt, label) { const rows = this.exRows(), a = new Float64Array(this._raw.n).fill(NaN); L.forEach((x, k) => { a[rows[k]] = type === 'float' ? Math.fround(x) : x; }); this.ckPutCol(nm, a, type, false, label); const raw = this._raw; if (fmt) { raw.vfmts = raw.vfmts || {}; raw.vfmts[nm] = fmt; } }
  // the names in generate(): new, valid and as many as the command makes
  cdGenNames(t, ns) { const L = t === true ? [] : String(t).trim().split(/\s+/).filter(Boolean); if (!ns.includes(L.length)) throw new Error(L.length > Math.max(...ns) ? 'generate(): too many new variables specified' : 'generate(): too few new variables specified'); L.forEach((g, i) => { const e = this.exBadName(g); if (e) throw new Error(e); if (this._raw.names.includes(g) || L.indexOf(g) < i) throw new Error('variable ' + g + ' already defined'); }); return L; }
  cdGenDone(s, tbl, r) { this.pushLog({ t: 'stata', stata: s, r, tbl: tbl || '', res: '' }); this.setState({ mfCmd: '', mfCmdErr: '', mfCmdOk: '✓ ' + s }); }
  // twoway__histogram_gen varname [if] [in] [fweight] [, width() start() bin() discrete density|fraction|frequency|percent
  // generate(h x) display]: the heights and midpoints of the bars that are not empty
  cdHistGen(s) {
    const P = this.cdSplit(s), O = P.O, bad = Object.keys(O).find(k => ![['bins', 3], ['width', 1], ['start', 2], ['discrete', 1], ['density', 3], ['fraction', 4], ['frequency', 4], ['percent', 3], ['generate', 3], ['display', 4]].some(([f, m]) => f.startsWith(k) && k.length >= m)); if (bad) return 'option ' + bad + ' not allowed';
    const ty = ['density', 'fraction', 'frequency', 'percent'].filter((k, i) => this.cdHas(O, k, [3, 4, 4, 3][i])); if (ty.length > 1) return 'options ' + ty[0] + ' and ' + ty[1] + ' may not be combined';
    const gk = this.cdHas(O, 'generate', 3), g = gk ? this.cdGenNames(String(O[gk]).split(',')[0], [2]) : null, H = this.cdHistCalc(P, O), N = H.N, w = H.sp.width, t = ty[0] || 'density', mul = t === 'density' ? 1 / (N * w) : t === 'fraction' ? 1 / N : t === 'percent' ? 100 / N : 1, B = H.bins.filter(b => b.c > 0);
    this.crRows0 = this.exRows().length; if (g) { if (B.length > this.exRows().length) this.addRows(B.length - this.exRows().length, { quiet: true }); this.cdFirstRows(g[0], B.map(b => b.c * mul), 'float', '', { density: 'Density', fraction: 'Fraction', frequency: 'Frequency', percent: 'Percent' }[t]); this.cdFirstRows(g[1], B.map(b => H.sp.start + w * ((H.sp.discrete ? 0 : 0.5) + Math.round((b.a - H.sp.start) / w + (H.sp.discrete ? 0.5 : 0)))), 'float', this.cqStorage(H.v)[1], (this.effMeta(H.v) || {}).label || H.v); }
    this._cpR = { n_x: B.length + (this.cdHas(O, 'start', 2) && H.sp.start < H.d.mn ? 1 : 0), N, bin: H.bins.length, width: w, start: H.sp.start, min: H.sp.start, max: H.sp.start + H.bins.length * w, area: mul * N * w };
    const q = this.cdRq(H.v); return this.cdGenDone(s, this.cdHas(O, 'display', 4) ? H.note : '', 'h <- hist(' + (P.ifs ? 'with(df, ' + q + '[' + (this.rIf ? this.rIf(P.ifs) : 'TRUE') + '])' : 'df$' + q) + ', breaks = ' + this.cqNum(H.bins[0].a) + ' + ' + this.cqNum(w) + ' * (0:' + H.bins.length + '), right = FALSE, plot = FALSE); i <- h$counts > 0; y <- ' + (P.wt ? '' : '') + ({ density: 'h$density[i]', frequency: 'h$counts[i]', fraction: 'h$counts[i] / sum(h$counts)', percent: '100 * h$counts[i] / sum(h$counts)' }[t]) + '; x <- h$mids[i]; data.frame(h = y, x = x)' + (g ? '\n' + (B.length > this.crRows0 ? 'df[nrow(df) + seq_len(max(0, length(y) - nrow(df))), ] <- NA; ' : '') + this.crFirst([[g[0], 'y'], [g[1], 'x']]) : ''));
  }
  // kdensity x, generate(x d) [n() kernel() bwidth() at()] nograph
  cdKdGen(s, P, v, cfg) {
    const O = P.O, atk = this.cdHas(O, 'at', 2), gk = this.cdHas(O, 'generate', 3), at = atk ? this.cdVar(String(O[atk]).trim()) : '', g = gk ? this.cdGenNames(O[gk], at ? [1, 2] : [2]) : null, a = this.ceNumA(v), wv = P.wv ? this.cxVarFind(P.wv) : null, w = P.wv ? this.ceNumA(wv || P.wv) : null, mk = this.cdRows(P.ifs, P.inr), xs = [], ws = [];
    for (let i = 0; i < a.length; i++) if ((!mk || mk[i]) && Number.isFinite(a[i]) && (!w || w[i] > 0)) { xs.push(a[i]); ws.push(w ? w[i] : 1); } if (!xs.length) throw new Error('no observations');
    const rows = this.exRows(), st = this._E.cbWStats(Float64Array.from(xs), w ? Float64Array.from(ws) : null); if (P.wt === 'fw') { const N = ws.reduce((t, x) => t + x, 0); st.sd *= Math.sqrt((st.n - 1) / st.n * N / (N - 1)); st.n = N; } let n = +cfg.npts || Math.min(rows.length, 50), note = ''; if (!at && n > rows.length) { n = rows.length; note = '(n() set to ' + n + ')'; }
    const nk = P.wt === 'fw' ? Object.assign({}, st, { n: st.xs.length }) : st, h = +cfg.bw > 0 ? +cfg.bw : (() => { const m = Math.min(st.sd, (st.q3 - st.q1) / 1.349); return 0.9 * (m > 0 ? m : st.sd) / Math.pow(st.n, 0.2); })(), kern = cfg.kernel || 'epanechnikov', lab = (this.effMeta(v) || {}).label || v;
    if (at) { const A = this.ceNumA(at), d = new Float64Array(this._raw.n).fill(NaN), use = rows.filter(i => Number.isFinite(A[i])); use.forEach(i => { d[i] = this._E.cbKdeStata(nk, { kernel: kern, h, n: 2, range: [A[i], A[i]] }).pts[0].y; }); n = use.length; if (g) { if (g.length === 2) this.ckPutCol(g[0], Float64Array.from(A), 'double', false, lab); this.ckPutCol(g[g.length - 1], d, 'double', false, 'density: ' + lab); } }
    else if (g) { const K = this._E.cbKdeStata(nk, { kernel: kern, h, n, pad: true }); this.cdFirstRows(g[0], K.pts.map(q => q.x), 'double', '', lab); this.cdFirstRows(g[1], K.pts.map(q => q.y), 'double', '', 'density: ' + lab); }
    this._cpR = { bwidth: h, n, kernel: kern }; this._cdKr = this.crKdens(v, P, kern, h, n, at, g); return note;
  }
  // lowess y x, generate(s) [bwidth() mean noweight adjust logit]: the smoothed value in each row used
  cdLowGen(P, y, x, cfg) {
    const O = P.O, gk = this.cdHas(O, 'generate', 3), g = gk ? this.cdGenNames(O[gk], [1])[0] : '', X = this.ceNumA(x), Y = this.ceNumA(y), mk = this.cdRows(P.ifs, P.inr), rows = this.exRows().filter(i => (!mk || mk[i]) && Number.isFinite(X[i]) && Number.isFinite(Y[i])), N = rows.length; if (!N) throw new Error('no observations'); if (N < 3) throw new Error('insufficient observations');
    if (g && N > 20000) throw new Error('lowess, generate() is worked out here for up to 20,000 observations (' + this.fmtN(N) + ' given). Nothing was run.'); const px = rows.map(i => X[i]); this._cpR = { N, sum_w: N, sum: px.reduce((t, v) => t + v, 0), mean: px.reduce((t, v) => t + v, 0) / N, min: px.reduce((t, v) => Math.min(t, v), Infinity), max: px.reduce((t, v) => Math.max(t, v), -Infinity) }; if (!g) return;
    const L = this._E.cbLowessStata(px, rows.map(i => Y[i]), { bw: cfg.lbw, mean: cfg.lmean, noweight: cfg.noweight, all: true }), ord = px.map((_, i) => i).sort((p, q) => px[p] - px[q] || p - q), a = new Float64Array(this._raw.n).fill(NaN), my = rows.reduce((t, i) => t + Y[i], 0) / N, ms = L.reduce((t, q) => t + q.y, 0) / N;
    ord.forEach((r, k) => { let v = L[k].y; if (this.cdHas(O, 'adjust', 3)) v *= my / ms; if (this.cdHas(O, 'logit', 3)) { if (v < 0.0001) v = 1 / N; else if (v > 0.9999) v = 1 - 1 / N; v = Math.log(v / (1 - v)); } a[rows[r]] = v; }); this.ckPutCol(g, a, 'double', false, 'lowess: ' + ((this.effMeta(y) || {}).label || y));
  }
  // lowess yvar xvar [if] [in] [, bwidth(#) mean noweight]: the scatter and Stata's lowess line
  cdLowess(s, P0, extraNote) {
    const P = P0 || this.cdSplit(s); if (P.wv) return 'weights not allowed';
    const toks = P.body.split(/\s+/).slice(1); if (toks.length !== 2) return toks.length < 2 ? 'lowess needs two variables:  lowess yvar xvar' : 'too many variables specified';
    const y = this.cdVar(toks[0]), x = this.cdVar(toks[1]), O = P.O, bk = this.cdHas(O, 'bwidth', 2), cfg = { x, y, group: '', lbw: '', lmean: !!this.cdHas(O, 'mean', 4), noweight: !!this.cdHas(O, 'noweight', 3) }; let rg = '';
    if (bk) { const b = Number(O[bk]); if (!(b > 0 && b <= 1)) return 'bwidth() must be greater than 0 and at most 1'; cfg.lbw = String(b); }
    const ng = this.cdHas(O, 'nograph', 4); if (!ng) for (const o of ['logit', 'adjust']) if (this.cdHas(O, o, 3)) return 'lowess, ' + o + ' is not drawn here; its values are made with  lowess ' + y + ' ' + x + ', ' + o + ' generate(newvar) nograph. Nothing was drawn.';
    if (ng || this.cdHas(O, 'generate', 3)) { this.cdLowGen(P, y, x, cfg); const gk = this.cdHas(O, 'generate', 3); rg = this.crLowess(y, x, P, { bw: cfg.lbw, mean: cfg.lmean, nw: cfg.noweight, adjust: this.cdHas(O, 'adjust', 3), logit: this.cdHas(O, 'logit', 3), g: gk ? String(O[gk]).trim() : '' }); if (ng) return this.cdGenDone(s, '', rg); }
    // by(group): a smoother within each group (the page colours the groups; Stata draws a panel for each)
    const byk = this.cdHas(O, 'by', 2); if (byk) { const gv = this.cxVarFind(String(O[byk]).split(/[\s,]/)[0]); if (!gv) return 'variable ' + String(O[byk]).split(/[\s,]/)[0] + ' not found'; cfg.group = gv; }
    const note = [extraNote, this.cdLook(O, cfg, [['bwidth', 2], ['mean', 4], ['noweight', 3], ['by', 2], ['generate', 3], ['lineopts', 5], ['addplot', 7]])].filter(Boolean).join('\n');
    return this.cdOpen(s, 'smooth', cfg, P, note, '', '', rg);
  }
  // kdensity varname [if] [in] [weight] [, kernel() bwidth() n() normal]; twoway kdensity … [, by()] (tw: the plot's own parts)
  cdKdens(s, tw) {
    const P = tw ? tw.P : this.cdSplit(s); if (P.wt === 'pw') return 'pweights not allowed';
    const toks = P.body.split(/\s+/).slice(1); if (toks.length !== 1) return toks.length ? 'too many variables specified' : 'varlist required';
    const v = this.cdVar(toks[0]), O = Object.assign({}, P.O, tw ? tw.gO : {}), E = this._E, cfg = { x: v, group: '', kernel: '', bw: '', npts: '', normal: false, tw: !!tw };
    const kk = this.cdHas(O, 'kernel', 1); let kn = kk ? E.cbKernelName(O[kk]) : '';
    if (kk && !kn) return 'kernel(' + O[kk] + ') invalid — use epanechnikov, epan2, biweight, cosine, gaussian, parzen, rectangle or triangle';
    // the older form names the kernel as an option of its own (kdensity x, gauss)
    if (!kk) for (const k of Object.keys(O)) { const n = k.length >= 3 ? E.cbKernelName(k) : ''; if (n) { kn = n; delete O[k]; break; } }
    cfg.kernel = kn && kn !== 'epanechnikov' ? kn : '';
    const bk = this.cdHas(O, 'bwidth', 1) || this.cdHas(O, 'width', 1); if (bk) { const b = Number(O[bk]); if (!(b > 0)) return 'bwidth() must be greater than 0'; cfg.bw = String(b); }
    const nk = Object.keys(O).find(k => k === 'n'); if (nk) { const n = Number(O[nk]); if (!(Number.isInteger(n) && n >= 2)) return 'n() must be an integer of 2 or more'; cfg.npts = String(n); }
    if (this.cdHas(O, 'normal', 3)) { if (tw) return 'option normal not allowed with twoway kdensity'; cfg.normal = true; }
    const byk = this.cdHas(O, 'by', 2); if (byk) { if (!tw) return 'option by() not allowed'; const g = this.cxVarFind(String(O[byk]).split(/[\s,]/)[0]); if (!g) return 'variable ' + O[byk] + ' not found'; cfg.group = g; }
    const ng = this.cdHas(O, 'nograph', 4), gk = this.cdHas(O, 'generate', 3); for (const [o, m] of [['generate', 3], ['nograph', 4], ['at', 2], ['student', 3]]) if (this.cdHas(O, o, m) && (tw || o === 'student')) return (tw ? 'option ' + o + (o === 'nograph' ? '' : '()') + ' not allowed' : 'kdensity, student() is not available here. Nothing was drawn.');
    if (!tw && !ng && this.cdHas(O, 'at', 2)) return 'kdensity, at() is not drawn here; its values are made with  kdensity ' + v + ', at(' + O[this.cdHas(O, 'at', 2)] + ') generate(newvar) nograph. Nothing was drawn.';
    let gn = ''; if (ng || gk) { gn = this.cdKdGen(s, P, v, cfg); if (ng) return this.cdGenDone(s, gn, this._cdKr); }
    const note = gn + this.cdLook(O, cfg, [['kernel', 1], ['bwidth', 1], ['width', 1], ['n', 1], ['normal', 3], ['by', 2], ['generate', 3], ['normopts', 5], ['range', 1], ['boundary', 3], ['area', 2], ['horizontal', 3], ['addplot', 7]]);
    const extra = [['range', 1, '()'], ['boundary', 3, ''], ['area', 2, '()'], ['horizontal', 3, '']].filter(([o, m]) => this.cdHas(O, o, m)).map(([o, , p]) => o + p);
    return this.cdOpen(s, 'density', cfg, P, [note, extra.length ? 'note: ' + extra.join(' ') + ' not drawn here — the density is drawn over ' + (tw ? 'the data\'s range, at 300 points' : 'its default points') : ''].filter(Boolean).join('\n'), '', '', gk && !tw ? this._cdKr : '');
  }
  // graph dot [(stat)] [varname] [if] [weight], over(group [, sort(1) descending])
  cdGraphDot(s) {
    const P = this.cdSplit(s), m = P.body.match(/^\w+\s+dot\s*(?:\(\s*(\w+)\s*\))?\s*(.*)$/i); if (!m) return 'graph dot: use  graph dot (mean) y, over(group)';
    const vl = (m[2] || '').trim().split(/\s+/).filter(Boolean), O = P.O, ok = this.cdHas(O, 'over', 2);
    if (!ok) return 'graph dot is drawn here with over():  graph dot (mean) y, over(group)  — without over() it is not drawn';
    if (vl.length > 2) return 'graph dot draws one or two variables here (' + vl.join(' ') + ' given) — use  graph dot (mean) y, over(group)';
    const ov = String(O[ok]), g = this.cxVarFind(ov.split(/[\s,]/)[0]); if (!g) return 'variable ' + ov.split(/[\s,]/)[0] + ' not found';
    // two variables: a marker for the mean of each within every group, the dumbbell chart (with a line between them)
    if (vl.length === 2) { const st2 = (m[1] || 'mean').toLowerCase(); if (st2 !== 'mean') return 'graph dot (' + st2 + ') of two variables is not drawn here — the dumbbell chart shows (mean)'; const cfg2 = { x: g, lo: this.cdVar(vl[0]), y: this.cdVar(vl[1]) }; return this.cdOpen(s, 'dumbbell', cfg2, P, this.cdLook(O, cfg2, [['over', 2], ['marker', 3], ['ascategory', 5], ['linetype', 5], ['ndots', 3], ['dots', 4], ['exclude0', 5]]), g, cfg2.y); }
    let st = (m[1] || (vl.length ? 'mean' : 'percent')).toLowerCase(), note = '';
    const cfg = { x: g, stat: 'count', barSort: /\bsort\s*\(/i.test(s) ? (/\bdesc/i.test(s) ? 'desc' : 'asc') : 'none' };
    if (vl.length) { cfg.y = this.cdVar(vl[0]); cfg.stat = st === 'sum' ? 'sum' : st === 'count' ? 'count' : st === 'percent' ? 'percent' : 'mean'; if (!['mean', 'sum', 'count', 'percent'].includes(st)) note = 'note: (' + st + ') is drawn as the mean here'; }
    else cfg.stat = st === 'count' ? 'count' : 'percent';
    const look = this.cdLook(O, cfg, [['over', 2], ['ascategory', 5], ['marker', 3], ['linetype', 5], ['ndots', 3], ['dots', 4], ['exclude0', 5]]);
    return this.cdOpen(s, 'dot', cfg, P, [note, look].filter(Boolean).join('\n'));
  }
  // twoway: (plot) (plot) … [if] [, options] or plot || plot; each plot: type varlist [if] [, options]
  cdTwPlots(s) {
    const rest = s.replace(/^\s*(twoway|tw)\s+/i, ''); let pieces = [], tail = '';
    if (rest.startsWith('(')) {
      let i = 0;
      for (;;) { while (rest[i] === ' ') i++; if (rest[i] !== '(') break; let dep = 0, q = false, j = i; for (; j < rest.length; j++) { const ch = rest[j]; if (ch === '"') q = !q; else if (q) continue; else if (ch === '(') dep++; else if (ch === ')') { dep--; if (!dep) break; } } if (dep) return null; pieces.push(rest.slice(i + 1, j).trim()); i = j + 1; }
      tail = rest.slice(i).trim();
    } else pieces = rest.split('||').map(x => x.trim()).filter(Boolean);
    if (!pieces.length) return null;
    const plots = pieces.map(p => { const P = this.cdSplit(p); return { type: (P.body.match(/^\w+/) || [''])[0].toLowerCase(), P }; });
    let gO = {}, gifs = '';
    if (tail) { const T = this.cdSplit('x ' + tail); gO = T.O; gifs = T.ifs; if (T.body.trim() !== 'x') return null; }
    return { plots, gO, gifs };
  }
  cdTwKind(T) {
    const ty = T.plots.map(p => p.type === 'sc' ? 'scatter' : p.type), has = t => ty.includes(t);
    // a plot type the console does not draw is named (twoway (scatter y x) (qfit y x) drew the scatter alone, without a word)
    if (ty.some(t => !['scatter', 'lfit', 'line', 'connected', 'area', 'lowess', 'kdensity', 'kdens', 'pcspike', 'rspike'].includes(t))) return 'refuse';
    if (has('lowess') && ty.every(t => t === 'lowess' || t === 'scatter') && ty.filter(t => t === 'lowess').length === 1) return 'smooth';
    if (ty.length === 1 && (ty[0] === 'kdensity' || ty[0] === 'kdens')) return 'density';
    if (has('pcspike') && ty.every(t => t === 'pcspike' || t === 'scatter')) return 'pcspike';
    if (has('rspike') && ty.every(t => t === 'rspike' || t === 'scatter')) return 'rspike';
    return '';
  }
  cdTwDraw(s, T, kind) {
    const ifs = [...new Set(T.plots.map(p => p.P.ifs).filter(Boolean))]; if (ifs.length > 1 || (ifs.length && T.gifs && ifs[0] !== T.gifs)) return 'twoway with a different if on each plot is not drawn here — put one if after the plots';
    const cond = T.gifs || ifs[0] || '', wts = T.plots.map(p => p.P.wv).filter(Boolean);
    if (kind === 'refuse') { const bad = [...new Set(T.plots.map(p => p.type).filter(t => !['scatter', 'sc', 'lfit', 'line', 'connected', 'area', 'lowess', 'kdensity', 'kdens', 'pcspike', 'rspike'].includes(t)))]; return 'twoway ' + bad.join(', ') + ' is not drawn here — the console draws twoway scatter, line, connected, area, lfit, lowess, kdensity, pcspike and rspike. Nothing was drawn.'; }
    if (kind === 'smooth') {
      const lo = T.plots.find(p => p.type === 'lowess'), sc = T.plots.find(p => p.type === 'scatter' || p.type === 'sc');
      if (sc && sc.P.body.split(/\s+/).slice(1).join(' ') !== lo.P.body.split(/\s+/).slice(1).join(' ')) return 'twoway: the scatter and the lowess line are drawn here for the same y and x';
      const P = Object.assign({}, lo.P, { ifs: cond, O: Object.assign({}, T.gO, lo.P.O) });
      return this.cdLowess(s, P, sc ? '' : 'note: the points are drawn too (the Charts page draws the scatter with its lowess line)');
    }
    if (kind === 'density') { const p = T.plots[0]; return this.cdKdens(s, { P: Object.assign({}, p.P, { ifs: cond }), gO: T.gO }); }
    if (kind === 'pcspike') {
      // the slope chart (a mlabel() variable names the categories: the means of the first and second values within each) or,
      // without mlabel(), the paired chart (one line per row from the first value to the second)
      const pc = T.plots.filter(p => p.type === 'pcspike'); if (pc.length > 1) return 'twoway with more than one pcspike is not drawn here';
      const v = pc[0].P.body.split(/\s+/).slice(1); if (v.length !== 4) return 'pcspike needs four variables:  pcspike y1 x1 y2 x2';
      const [a, x1, b, x2] = v.map(t => this.cdVar(t)), lab = T.plots.map(p => p.P.O.mlabel || p.P.O.mlab).find(Boolean), P = { ifs: cond, wv: wts[0] || '' };
      // the page's forms: the first and second values at two fixed x positions (0 and 1); a spike at each row's own x is not drawn here
      const k1 = this.cdConst(x1), k2 = this.cdConst(x2);
      if (x1 === x2 || !Number.isFinite(k1) || !Number.isFinite(k2) || k1 === k2) return 'twoway pcspike is drawn here as the Charts page writes it: the first value at one fixed x and the second at another, e.g.  generate _first = 0,  generate _second = 1,  twoway (pcspike ' + a + ' _first ' + b + ' _second)  (add a scatter with mlabel(group) for the slope chart of group means). A spike at each row\'s own x is not drawn.';
      if (lab) { const g = this.cxVarFind(String(lab).trim()); if (!g) return 'variable ' + lab + ' not found'; return this.cdOpen(s, 'slope', { x: g, lo: a, y: b }, P, 'note: drawn as the slope chart: one line per ' + g + ' from the mean of ' + a + ' to the mean of ' + b + ' (the rows themselves after collapse)', g, b); }
      return this.cdOpen(s, 'paired', { x: a, y: b }, P, 'note: drawn as the paired chart: one line per row from ' + a + ' to ' + b, a, b);
    }
    if (kind === 'rspike') {
      const rs = T.plots.filter(p => p.type === 'rspike'); if (rs.length > 1) return 'twoway with more than one rspike is not drawn here';
      const v = rs[0].P.body.split(/\s+/).slice(1); if (v.length !== 3) return 'rspike needs three variables:  rspike y1 y2 x';
      const a = this.cdVar(v[0]), b = this.cdVar(v[1]), g = this.cxVarFind(v[2]); if (!g) return 'variable ' + v[2] + ' not found';
      return this.cdOpen(s, 'dumbbell', { x: g, lo: a, y: b }, { ifs: cond, wv: wts[0] || '' }, 'note: drawn as the dumbbell chart: the mean of ' + a + ' and of ' + b + ' within each ' + g + ' (the rows themselves after collapse)', g, b);
    }
    return 'twoway: not drawn here';
  }
  // ---------- build .153: helpers of the data commands
  // a command's parts, read outside quotes and brackets: body, if, in, options (and the weight stays in the body)
  exParts(s) {
    const ci = this.cxTopComma(s), opt = ci >= 0 ? s.slice(ci + 1).trim() : '', b = ci >= 0 ? s.slice(0, ci) : s; let d = 0, q = false; const at = [];
    for (let i = 0; i < b.length; i++) { const ch = b[i]; if (ch === '"') { q = !q; continue; } if (q) continue; if (ch === '(' || ch === '[') d++; else if (ch === ')' || ch === ']') d--; else if (!d && /\s/.test(ch)) { const t = b.slice(i), m = t.match(/^\s+if(?=[\s(!~])/) || t.match(/^\s+in\s+(?=(?:-?\d+|[fFlL])(?:\s*\/\s*(?:-?\d+|[fFlL]))?(?:\s|$))/); if (m) { const k = /^\s+if/.test(m[0]) ? 'if' : 'in'; if (!at.some(a => a.k === k)) at.push({ k, i, j: i + m[0].length }); i += m[0].length - 1; } } }
    const out = { body: (at.length ? b.slice(0, at[0].i) : b).trim(), ifs: '', inr: '', opt };
    at.forEach((a, k) => { let t = b.slice(a.j, k + 1 < at.length ? at[k + 1].i : b.length); if (a.k === 'in') { const m = t.match(/^\s*(-?\d+|[fFlL])(?:\s*\/\s*(-?\d+|[fFlL]))?/); out.inr = m[0].trim(); const rest = t.slice(m[0].length).trim(); if (rest) out.body += ' ' + rest; } else out.ifs = t.trim(); });
    return out;
  }
  // in 1/5, f/l, -3/l → [first, last]
  exIn(t, N) { const m = String(t).match(/^\s*(-?\d+|[fF]|first|[lL]|last)\s*(?:\/\s*(-?\d+|[fF]|[lL]|last))?\s*$/); if (!m) throw new Error('invalid syntax\n(in: use  in 1/100)'); const num = x => /^f/i.test(x) ? 1 : /^l/i.test(x) ? N : +x < 0 ? N + 1 + +x : +x, lo = num(m[1]), hi = m[2] ? num(m[2]) : lo; if (!(lo >= 1 && hi <= N && lo <= hi)) throw new Error('observation numbers out of range'); return [lo, hi]; }
  exBadName(v) { return !/^[\p{L}_][\p{L}\p{M}\p{N}_]{0,31}$/u.test(v) || /^(_all|_b|byte|_coef|_cons|double|float|if|in|int|long|_n|_N|_pi|_pred|_rc|_skip|str\d+|strL|using|with)$/.test(v) ? v + ' invalid name' : ''; }
  exBytes(t) { let b = 0; t = String(t == null ? '' : t); for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); if (c < 0x80) b++; else if (c < 0x800) b += 2; else if (c >= 0xD800 && c < 0xDC00) { b += 4; i++; } else b += 3; } return b; }
  exCutBytes(t, w) { if (this.exBytes(t) <= w) return t; let b = 0, o = ''; for (const ch of t) { b += this.exBytes(ch); if (b > w) break; o += ch; } return o; }
  // a value as a storage type keeps it: whole numbers cut, float rounded, and missing when it is past the type's range
  exFit(v, ty) {
    if (this.exMissK(v) >= 0) return v; const R = { byte: [-127, 100], int: [-32767, 32740], long: [-2147483647, 2147483620] }[ty];
    if (R) { const t = Math.trunc(v); return t >= R[0] && t <= R[1] ? t : this.exMiss(0); }
    if (ty === 'float') return Math.abs(v) > 1.70141173319e38 ? this.exMiss(0) : Math.fround(v); return v;
  }
  // the type replace moves a byte, int or long variable to ('' when it stays): decimals make it float (double from long),
  // whole numbers past its range int, long or double
  exPromote(st, rows, a) {
    if (!/^(byte|int|long)$/.test(st)) return '';   // float and double hold what is written into them
    let frac = false, lo = Infinity, hi = -Infinity; for (const i of rows) { const v = a[i]; if (v !== v) continue; if (v % 1) frac = true; if (v < lo) lo = v; if (v > hi) hi = v; } if (lo > hi) return '';
    const R = { byte: [-127, 100], int: [-32767, 32740], long: [-2147483647, 2147483620] }, fits = t => lo >= R[t][0] && hi <= R[t][1], to = frac ? (st === 'long' || Math.max(Math.abs(lo), Math.abs(hi)) > 16777216 ? 'double' : 'float') : fits(st) ? st : st === 'byte' && fits('int') ? 'int' : st !== 'long' && fits('long') ? 'long' : 'double';
    return to === st ? '' : to;
  }
  // "variable x not found", or Stata's words for an abbreviation that fits several names
  // build .154: an option Stata has for the command (written in full or shortened) and this console does not run is named as
  // such; one Stata does not have is a typing mistake: option detial not allowed
  exKnownOpt(kind, o) {
    const L = { summarize: 'detail meanonly format separator vsquish noemptycells baselevels allbaselevels nofvlabel fvwrap fvwrapon', mean: 'over stdize stdweight nostdrescale vce cluster level noheader nolegend cformat coeflegend', tabstat: 'by statistics labelwidth varwidth columns format casewise nototal missing noseparator longstub save', correlate: 'means noformat covariance wrap', pwcorr: 'listwise casewise obs sig list print star bonferroni sidak', tab1: 'subpop missing nofreq nolabel plot sort generate matcell matrow summarize means standard freq obs wrap', tab2: 'chi2 exact gamma lrchi2 taub v cchi2 column row clrchi2 cell expected nofreq rowsort colsort missing wrap nokey nolabel nolog firstonly matcell matrow matcol replace all summarize means standard freq obs' }[kind];
    return !L || L.split(' ').some(x => x.startsWith(o) || (/^no/.test(o) && x.startsWith(o.slice(2))));
  }
  cxMissing(t) { const raw = this._raw, ab = /^[\p{L}_][\p{L}\p{M}\p{N}_]*$/u.test(t) ? raw.names.filter(x => x.startsWith(t)) : []; return ab.length > 1 ? t + ' ambiguous abbreviation\n(it could be ' + ab.slice(0, 5).join(', ') + (ab.length > 5 ? ' …' : '') + ')' : 'variable ' + t + ' not found'; }
  // the return code Stata gives an error message (_rc after capture); 198, invalid syntax, for the rest
  exRc(msg) {
    const t = String(msg || ''), m = /\br\((\d+)\)/.exec(t); if (m) return +m[1];
    // build .155: Stata's own words decide, the first lines; the hint in parentheses after them only when they say nothing
    const T = [[/weight must be constant within/, 199], [/not regularly spaced or does not have|no time periods are common to all/, 459], [/factor variables may not contain/, 452], [/no such variables/, 111], [/predict needs a new variable name/, 100], [/stochastic quantities other than e\(b\)/, 498], [/likelihood information not found/, 321], [/observations differ:/, 498], [/string variables may not be used as factor variables/, 109], [/not found in list of covariates|is not supported by svy/, 322], [/data not set up for svy/, 119], [/^variable .* not found$/, 111], [/time variable not set, use tsset/, 111], [/outcome does not vary/, 2000], [/must be greater than or equal to zero|panels must be balanced/, 459], [/not sorted/, 5], [/assertion is false|no action taken|Type reshape error/, 9], [/\(null assertion\)/, 8], [/^(varlist|using|if|in range|= ?exp) not allowed|=exp not allowed|weights? not allowed|operators not allowed/, 101], [/not nested within clusters/, 498], [/recode only allows/, 108], [/ambiguous abbreviation/, 111], [/varlist (required|needed)/, 100], [/too few variables/, 102], [/too many variables/, 103], [/not possible with numeric variable|not a string variable/, 107], [/not possible with string/, 108],
      [/type mismatch|not allowed with statistic|string variables? not allowed|is text\b|is not numeric|needs numbers/, 109], [/already defined|already exists/, 110], [/no xij variables found/, 111], [/estimates? not found|run a (regression|model)|Run a regression/i, 301], [/\[.*\] not found|not found|is not a variable|Not (a )?variables?:|no variables defined/, 111],
      [/invalid numlist|not a valid numlist/, 121], [/expression too long/, 130], [/is not closed|unbalanced parenthes|too (few|many) ('[()]'|quotes)/, 132], [/unknown function/, 133], [/too many values|too many (sum of )?rows/, 134], [/invalid attempt to modify label/, 180], [/may not (be )?label/, 181], [/may not be combined with '?by\b/, 190], [/is not a Stata command|unrecognized/, 199],
      [/may not use noninteger/, 401], [/negative weights/, 402], [/groups? found, .*(required|allowed)/, 420], [/repeated time values|time values with period less than/, 451], [/convergence not achieved/, 430], [/uniquely identify|should never be missing|constant within|not unique within|must contain only integer|time variable not set|panel variable not set/, 459], [/already preserved/, 621], [/nothing to restore/, 622],
      [/no observations/, 2000], [/insufficient observations/, 2001], [/does not exist/, 111]];
    const own = t.split('\n').reduce((L, l) => { if (!L.end && L.n && /^\s*\(/.test(l)) L.end = true; if (!L.end) { L.t += (L.n ? '\n' : '') + l; L.n++; } return L; }, { t: '', n: 0, end: false }).t;
    for (const x of own === t ? [t] : [own, t]) for (const [re, c] of T) if (re.test(x)) return c; return 198;
  }
  // r(), e(), c(), _b[], _se[], scalar() and scalars by name, put into an expression as their values (outside "text");
  // text results (r(varlist), e(cmd), c(filename)) go in as quoted text. A variable wins over a scalar with its name.
  exFill(src, strict) {
    const raw = this._raw, Sc = this.cqStore('S'), names = Object.keys(Sc).filter(k => !raw || !raw.names.includes(k)), R = this._cpR || {};
    const held = [], lit = v => typeof v === 'string' ? (held.push('"' + v.replace(/"/g, '') + '"'), '\u0001' + (held.length - 1) + '\u0001') : typeof v === 'number' && Number.isFinite(v) ? (v < 0 ? '(' + v + ')' : String(v)) : '.';
    return String(src).split(/("[^"]*")/).map((t, k) => {
      if (k % 2) return t;
      t = t.replace(/\b(_b|_se)\[([^\]]*)\]/g, (m, kd, x) => { const v = this.cqCoef(x, kd === '_se'); if (v === undefined) throw new Error(this.ceE && this.ceE() ? '[' + x.trim() + '] not found' : 'last estimates not found'); return lit(v); })
        .replace(/\bscalar\(\s*([A-Za-z_]\w*)\s*\)/g, (m, n) => n in Sc ? lit(Sc[n]) : (() => { throw new Error(n + ' not found'); })())
        .replace(/\be\(\s*(?!sample\s*\))(\w+)\s*\)/g, (m, n) => { const v = this.exE(n); return v === undefined ? '.' : lit(v); }).replace(/\br\(\s*(\w+)\s*\)/g, (m, n) => R[n] === undefined ? '.' : lit(R[n])).replace(/\bc\(\s*(\w+)\s*\)/g, (m, n) => { const v = this.exC(n); return v === undefined ? '""' : lit(v); });
      for (const nm of names) t = t.replace(new RegExp('(^|[^\\w.])' + nm + '(?![\\w(\\[])', 'g'), (m, a) => a + lit(Sc[nm]));
      return t.replace(/\u0001(\d+)\u0001/g, (m, q) => held[q]);   // build .155: a text put in is not read again: e(cmdline) held c(ar1), which was taken for a c() value
    }).join('');
  }
  exE(n) { const o = this.cqEres(); return n in o ? o[n] : this.tqEmac()[n]; }
  exC(n) {
    const raw = this._raw, S = this.state, d = new Date(), p2 = v => String(v).padStart(2, '0');
    return { N: raw ? this.obsN() : 0, k: raw ? raw.names.length : 0, level: +(100 * (1 - (this.alpha ? this.alpha() : 0.05))).toFixed(2), pi: Math.PI, rc: this._cqRc || 0, filename: S.fileName || '', type: this._cqType || 'float', current_date: String(d.getDate()).padStart(2, ' ') + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + ' ' + d.getFullYear(), current_time: p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()), stata_version: 19, version: 19, linesize: 80, sortedby: raw ? this.exSortedBy() : '', maxbyte: 100, maxint: 32740, maxlong: 2147483620, minbyte: -127, minint: -32767, minlong: -2147483647, maxfloat: 1.70141173319e38, maxdouble: 8.98846567431157e307, epsdouble: 2.220446049250313e-16, epsfloat: 1.1920928955078125e-7, alpha: 'a b c d e f g h i j k l m n o p q r s t u v w x y z', ALPHA: 'A B C D E F G H I J K L M N O P Q R S T U V W X Y Z', Mons: 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec', Months: 'January February March April May June July August September October November December' }[n];
  }
  exSortedBy() { const raw = this._raw, b = raw && raw.sortBy || []; if (!raw || (raw.sortN !== undefined && raw.sortN !== raw.n)) return ''; const k = b.findIndex(v => !raw.names.includes(v)); return (k < 0 ? b : b.slice(0, k)).join(' '); }
  // are the data sorted by these variables, first to last (sort, gsort and bysort, or the file's own order)
  exIsSorted(vars) { const b = this.exSortedBy().split(' '); return vars.every((v, i) => b[i] === v); }

  // ---------- sort, gsort, order
  exSortCmd(s, w0) {
    const P = this.exParts(s), O = this.cxOpts(P.opt), body = P.body.replace(/^\w+\s*/, '').trim(), raw = this._raw, g = w0 === 'gsort';
    if (P.ifs) return 'if not allowed'; if (P.inr && g) return 'in range not allowed';
    const bad = Object.keys(O).find(k => !(g ? /^(mfirst|g|ge|gen|gene|gener|genera|generat|generate)$/ : /^(stable)$/).test(k)); if (bad) return 'option ' + bad + ' not allowed'; if (P.inr) return 'sort with in is not available here. Nothing was sorted.';
    if (!body) return 'varlist required'; const keys = [];
    for (const t of body.replace(/([+-])\s+/g, '$1').split(/\s+/)) { const m = t.match(/^([+-]?)(.+)$/), L = this.cxVarlist(m[2]); if (m[1] && !g) return 'invalid syntax\n(sort is always ascending; use  gsort ' + body + ')'; if (L.bad.length) return this.cxMissing(L.bad[0]); for (const v of L.vars) keys.push({ v, desc: m[1] === '-', mfirst: !!O.mfirst }); }
    const gen = Object.keys(O).find(k => /^g/.test(k)); if (gen) { const e = this.exBadName(String(O[gen])) || (raw.names.includes(String(O[gen])) ? 'variable ' + O[gen] + ' already defined' : ''); if (e) return e; }
    this._snapT = 0; this.snap(s.trim().slice(0, 60), []); this.exSort(keys);   // build .154: Undo brings the order back
    if (gen) { const nm = String(O[gen]).trim(), a = new Float64Array(raw.n).fill(NaN), C = this.exByCtx(keys.map(k => k.v)); for (const r of C.rows) a[r] = C.gid[r] + 1; raw.stype = raw.stype || {}; raw.stype[nm] = 'float'; this.addDerivedCol(nm, { k: 'n', a }, '', 'gen'); this.clearMemo(); }
    this.pushLog({ t: 'stata', stata: s, r: 'df <- df[order(' + keys.map(k => (k.desc ? 'dplyr::desc(df$' + this.cdRq(k.v) + ')' : 'df$' + this.cdRq(k.v))).join(', ') + '), ]', tbl: '', res: '' });
    this.setState(st => ({ dver: (st.dver || 0) + 1 })); this.cdOk(s + '   (list, Browse, in ranges, _n and x[1] follow this order)');
  }
  // the variables in a new order: names moved to the front (first), the end (last), or before / after another variable
  exMoveVars(names, where, ref) {
    const raw = this._raw, mv = new Set(names), rest = raw.names.filter(v => !mv.has(v)), at = where === 'first' ? 0 : where === 'last' ? rest.length : rest.indexOf(ref) + (where === 'after' ? 1 : 0); if (at < 0) return;
    this.exSetOrder([...rest.slice(0, at), ...names, ...rest.slice(at)]);
  }
  exSetOrder(nw) {
    const raw = this._raw, ix = nw.map(v => raw.names.indexOf(v)); if (ix.every((j, i) => j === i)) return;
    raw.names = nw.slice(); raw.labels = ix.map(j => raw.labels[j]); raw.cols = ix.map(j => raw.cols[j]); this._dataRev = (this._dataRev || 0) + 1; this.clearMemo();
    this.setState(s => { const by = new Map(s.cols.map(c => [c.name, c])); return { cols: nw.map((v, i) => by.has(v) ? Object.assign({}, by.get(v), { idx: i }) : null).filter(Boolean), dver: (s.dver || 0) + 1 }; });
  }
  exOrderCmd(s) {
    const P = this.exParts(s), O = this.cxOpts(P.opt), raw = this._raw, L = this.cxVarlist(P.body.replace(/^\w+\s*/, '')); if (L.bad.length) return this.cxMissing(L.bad[0]); if (!L.vars.length) return 'varlist required';
    const T = { first: /^fi(rst?)?$/, last: /^la(st?)?$/, before: /^b(efore?|efo?|e)?$/, after: /^a(fter?|ft?)$/, alphabetic: /^al(ph(a(b(e(t(ic?)?)?)?)?)?)?$/, sequential: /^seq/ }, on = {}; for (const k of Object.keys(O)) { const h = Object.keys(T).find(q => T[q].test(k)); if (!h) return 'option ' + k + ' not allowed'; on[h] = O[k]; }
    if (['first', 'last', 'before', 'after'].filter(k => on[k]).length > 1) return 'only one of the options first, last, before() and after() may be specified';
    let vars = L.vars.slice(), ref = ''; if (on.before || on.after) { ref = this.cxVarFind(String(on.before || on.after).trim()); if (!ref) return this.cxMissing(String(on.before || on.after)); vars = vars.filter(v => v !== ref); }
    if (on.alphabetic) vars.sort((a, b) => a < b ? -1 : a > b ? 1 : 0); if (on.sequential) vars.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
    this.snap('order'); this.exMoveVars(vars, on.last ? 'last' : on.before ? 'before' : on.after ? 'after' : 'first', ref);
    this.pushLog({ t: 'stata', stata: s, r: 'df <- dplyr::relocate(df, ' + vars.map(v => this.cdRq(v)).join(', ') + (on.last ? ', .after = dplyr::last_col()' : on.before ? ', .before = ' + this.cdRq(ref) : on.after ? ', .after = ' + this.cdRq(ref) : '') + ')', tbl: '', res: '' }); this.cdOk(s);
  }

  // ---------- value labels: one set per name, shared by the variables it is attached to, as in Stata: label define …,
  // modify changes the text wherever the set is used. A set may be attached before it is defined, and stays attached
  // (without text) after label drop
  exLabelSets() { const raw = this._raw, out = new Map(), D = raw && raw.lblDefs || {}, VN = raw && raw.vlabNames || {}; for (const k of Object.keys(D)) out.set(k, D[k]); if (raw) raw.names.forEach(v => { const m = raw.vlabs && raw.vlabs[v]; if (m && m.size && !out.has(VN[v] || v)) out.set(VN[v] || v, m); }); return out; }
  exLabelSet(n) { return this.exLabelSets().get(n) || null; }
  exLabelPut(n, map) {   // the set n becomes map (null: dropped), for every variable that uses it
    const raw = this._raw, VN = raw.vlabNames = raw.vlabNames || {}; raw.vlabs = raw.vlabs || {}; const users = raw.names.filter(v => (VN[v] || (raw.vlabs[v] && raw.vlabs[v].size ? v : '')) === n);
    raw.lblDefs = Object.assign({}, raw.lblDefs || {}); if (map) raw.lblDefs[n] = map; else delete raw.lblDefs[n];
    for (const v of users) { VN[v] = n; if (map) raw.vlabs[v] = map; else delete raw.vlabs[v]; } if (users.length) { this.rememberLabels(users, !map); this.exReLab(users); } return users;
  }
  exReLab(vars) { const raw = this._raw, S = this.state, w = new Set(vars.filter(v => !(S.treat || {})[v])); this._dataRev = (this._dataRev || 0) + 1; this.clearMemo(); this.setState(st => ({ dver: (st.dver || 0) + 1, cols: st.cols.map(c => w.has(c.name) ? Object.assign(this._E.profileCol(raw, c.idx, S.autoScreen), { idx: c.idx }) : c) })); }
  exAttach(vars, n) {
    const raw = this._raw, def = n && n !== '.' ? this.exLabelSet(n) : null; raw.vlabs = Object.assign({}, raw.vlabs || {}); raw.vlabNames = Object.assign({}, raw.vlabNames || {});
    if (def) { raw.lblDefs = Object.assign({}, raw.lblDefs || {}); raw.lblDefs[n] = def; }
    for (const v of vars) { if (def) raw.vlabs[v] = def; else delete raw.vlabs[v]; if (n && n !== '.') raw.vlabNames[v] = n; else delete raw.vlabNames[v]; if (!(n && n !== '.')) continue;
      // build .154: label values widens %8.0g to %9.0g; build .163: and to the longest label (S9-names:33), so that list shows the labels whole
      const m = /^%(\d+)\.0g$/.exec(this.cqStorage(v)[1]), L = def ? Math.max(0, ...[...def.values()].map(t => this.tqWide(String(t)))) : 0, w = m ? Math.min(2045, Math.max(m[1] === '8' && !/^encode/i.test(this._lastCmd || '') ? 9 : +m[1], L)) : 0; if (m && w !== +m[1]) (raw.vfmts = raw.vfmts || {})[v] = '%' + w + '.0g'; }
    this.rememberLabels(vars, !def); this.exReLab(vars);
  }
  exLabelCmd(s) {
    const raw = this._raw, m = s.match(/^lab(?:e|el)?\s+(\w+)\b\s*([\s\S]*)$/i); if (!m) return 'invalid syntax'; const k = m[1].toLowerCase(), rest = m[2].trim(), is = (w, n) => w.startsWith(k) && k.length >= n, done = (r, tbl) => { this.pushLog({ t: 'stata', stata: s, r: r || '# ' + s, tbl: tbl || '', res: '' }); this.cdOk(s); };
    if (is('language', 2) || is('save', 2)) return 'label ' + k + ' is not available here. Nothing was changed.';
    if (is('data', 2)) { raw.dlabel = rest.replace(/^`?"([\s\S]*)"'?$/, '$1'); return done('attr(df, "label") <- ' + JSON.stringify(raw.dlabel)); }
    if (is('variable', 3)) {
      const q = rest.match(/^(\S+)\s*([\s\S]*)$/); if (!q) return 'varlist required'; const v = this.cxVarFind(q[1]); if (!v) return this.cxMissing(q[1]); const t = q[2].trim(), lm = t.match(/^`"([\s\S]*)"'$/) || t.match(/^"([\s\S]*)"$/); if (t && !lm) return 'invalid syntax\n(put the label in quotes: label variable ' + v + ' "' + t + '")';
      const lab = (lm ? lm[1] : '').slice(0, 80); this.snap('label ' + v); raw.labels[raw.names.indexOf(v)] = lab; this.setState(st => ({ cols: st.cols.map(c => c.name === v ? Object.assign({}, c, { label: lab }) : c) })); this.clearMemo(); this.stataLog(s); this.cdOk(s); return;
    }
    if (is('define', 3)) {
      const ci = this.cxTopComma(rest), O = this.cxOpts(ci >= 0 ? rest.slice(ci + 1) : ''), b = (ci >= 0 ? rest.slice(0, ci) : rest).trim(), nm = (b.match(/^\S+/) || [''])[0], bad = Object.keys(O).find(q => !['add', 'modify', 'replace', 'nofix'].includes(q)); if (bad) return 'option ' + bad + ' not allowed'; if (!/^[\p{L}_][\p{L}\p{M}\p{N}_]{0,31}$/u.test(nm)) return (nm || 'label define') + ' invalid name';
      const T = b.slice(nm.length).match(/`"[\s\S]*?"'|"[^"]*"|[^\s"]+/g) || [], pairs = []; if (!T.length || T.length % 2) return 'invalid syntax\n(label define needs pairs like  1 "Yes" 0 "No")';
      for (let i = 0; i < T.length; i += 2) { const c = /^-?\d+$/.test(T[i]) ? +T[i] : /^\.[a-z]$/.test(T[i]) ? 2147483621 + T[i].charCodeAt(1) - 96 : NaN; if (!Number.isFinite(c)) return 'invalid syntax\n(' + T[i] + ' is not a whole number or .a to .z)'; pairs.push([c, T[i + 1].replace(/^`"([\s\S]*)"'$/, '$1').replace(/^"([\s\S]*)"$/, '$1')]); }
      const old = this.exLabelSet(nm); if (old && !O.add && !O.modify && !O.replace) return 'label ' + nm + ' already defined';
      if (old && O.add && !O.modify && pairs.some(p => old.has(p[0]))) return 'invalid attempt to modify label';
      this.snap('label ' + nm); const map = new Map(old && !O.replace ? old : []); for (const [c, l] of pairs) if (l === '') map.delete(c); else map.set(c, l); const users = this.exLabelPut(nm, map); this.stataLog(s); if (users.length) for (const v of users) this._lblTouched = v; this.cdOk(s); return;
    }
    if (is('values', 3)) {
      const T = rest.replace(/,\s*nofix\s*$/, '').trim().split(/\s+/).filter(Boolean); if (!T.length) return 'varlist required'; const nm = T.length > 1 ? T.pop() : '.'; const L = this.cxVarlist(T.join(' ')); if (L.bad.length) return this.cxMissing(L.bad[0]);
      if (nm !== '.' && !/^[\p{L}_][\p{L}\p{M}\p{N}_]{0,31}$/u.test(nm)) return nm + ' invalid name'; const str = L.vars.find(v => !this.cdNum(v)); if (str) return 'may not label strings'; this.snap('label values'); this.exAttach(L.vars, nm); L.vars.length === 1 ? this.stataLog('label values ' + L.vars[0] + ' ' + nm) : this.stataLog(s); this.cdOk(s); return;
    }
    if (is('drop', 4)) { const T = rest.split(/\s+/).filter(Boolean), all = T.length === 1 && T[0] === '_all', S = this.exLabelSets(); if (!T.length) return 'invalid syntax'; const no = all ? '' : T.find(t => !S.has(t)); if (no) return 'value label ' + no + ' not found'; this.snap('label drop'); for (const t of all ? [...S.keys()] : T) this.exLabelPut(t, null); return done('# value labels removed'); }
    if (is('copy', 4) || is('rename', 3)) { const ci = this.cxTopComma(rest), O = this.cxOpts(ci >= 0 ? rest.slice(ci + 1) : ''), T = (ci >= 0 ? rest.slice(0, ci) : rest).trim().split(/\s+/); if (T.length !== 2) return 'invalid syntax'; const S = this.exLabelSets(), a = S.get(T[0]); if (!a) return 'value label ' + T[0] + ' not found'; if (S.has(T[1]) && !O.replace) return 'label ' + T[1] + ' already defined'; this.snap('label ' + k); if (is('copy', 4)) this.exLabelPut(T[1], new Map(a)); else { const us = this.exLabelPut(T[0], null); this.exLabelPut(T[1], new Map(a)); this.exAttach(us, T[1]); } return done('# value label ' + T[0] + ' → ' + T[1]); }
    return 'invalid syntax\n(label ' + k + ')';
  }
  // ---------- by …: the groups are read in the data's order, as Stata does: by needs the data sorted by the variables
  // ("not sorted", r(5)); bysort, or by …, sort, sorts them first; by id (time): checks or sorts the variables in ( ) too
  exByHead(txt, sort) {
    const O = this.cxOpts(this.cxTopComma(txt) >= 0 ? txt.slice(this.cxTopComma(txt) + 1) : ''), head = this.cxTopComma(txt) >= 0 ? txt.slice(0, this.cxTopComma(txt)) : txt, bad = Object.keys(O).find(k => !/^(s|so|sor|sort|rc0|stable)$/.test(k)); if (bad) throw new Error('option ' + bad + ' not allowed');
    const pm = head.match(/^([^()]*)(?:\(([^()]*)\))?\s*$/); if (!pm) throw new Error('invalid syntax'); const L = this.cxVarlist(pm[1]), M = this.cxVarlist(pm[2] || ''), raw = this._raw; for (const b of [...L.bad, ...M.bad]) throw new Error(this.cxMissing(b)); if (!L.vars.length) throw new Error('varlist required');
    const all = [...L.vars, ...M.vars]; if (sort || Object.keys(O).some(k => /^s(ort?|o)?$/.test(k))) { if (!this.exIsSorted(all)) this.exSort(all.map(v => ({ v }))); }
    else if (!this.exIsSorted(all)) throw new Error('not sorted');
    return { vars: L.vars, rc0: !!O.rc0 };
  }
  // the commands that work within the groups in one pass: generate, replace, egen, assert, and drop / keep if
  exByOne(inner) { return /^(g|ge|gen|gene|gener|genera|generat|generate|replace|egen|assert)\s/i.test(inner) || /^(drop|keep)\s+if\b/i.test(inner); }

  // assert exp [if] [in] [, rc0 null fast]: silent when true; otherwise "# contradictions in # observations" and
  // "assertion is false" (r(9)), which stops a do-file; under by …:, _n, _N and x[1] are the group's (build .148; .153)
  cdAssert(s) {
    const P = this.exParts(s), O = this.cxOpts(P.opt), ex = P.body.replace(/^\S+\s*/, '').trim(), sh = this._byShown || s; if (!ex) return 'invalid syntax';
    const bad = Object.keys(O).find(k => !['rc0', 'null', 'fast'].includes(k)); if (bad) return 'option ' + bad + ' not allowed';
    const rows = this.exRows(); let lo = 1, hi = rows.length; if (P.inr) { if (this._byCtx) return "'in' may not be combined with 'by'"; [lo, hi] = this.exIn(P.inr, rows.length); }
    let cond = null; if (P.ifs) { const c = this.stataCond(P.ifs); if (c.error) return c.error; cond = c.mask; } const mask = this.cdRows('', ''), r = this.stataCond(ex); if (r.error) return r.error;
    let N = 0, no = 0; for (let k = lo - 1; k < hi; k++) { const i = rows[k]; if ((mask && !mask[i]) || (cond && !cond[i])) continue; N++; if (!r.mask[i]) no++; }
    const R = 'stopifnot(with(df, all(' + r.r + ')))';
    if (!N && O.null) return '(null assertion)'; if (!N) { this.pushLog({ t: 'stata', stata: sh, r: R, tbl: '(null assertion)', res: '' }); this.cdOk(sh); return; }
    if (!no) { this.pushLog({ t: 'stata', stata: sh, r: R, tbl: '', res: '' }); this.cdOk(sh); return; }
    let cn = no, cN = N, cu = ' observation'; if (this._byCtx) { const g0 = new Set(), g1 = new Set(); for (let k = lo - 1; k < hi; k++) { const i = rows[k]; if ((mask && !mask[i]) || (cond && !cond[i])) continue; const g = this._byCtx.gid[i]; g0.add(g); if (!r.mask[i]) g1.add(g); } cn = g1.size; cN = g0.size; cu = ' by-group'; }   // build .154: by …: counts the groups
    const msg = (O.fast ? '' : this.fmtN(cn) + ' contradiction' + (cn === 1 ? '' : 's') + ' in ' + this.fmtN(cN) + cu + (cN === 1 ? '' : 's') + '\n') + 'assertion is false';
    if (O.rc0) { this.pushLog({ t: 'stata', stata: sh, r: R, tbl: msg, res: '' }); this.cdOk(sh); return; }
    return msg;
  }

  // confirm [new | numeric | string | byte …] variable varlist; confirm [integer] number #; confirm existence …: silent
  // when it holds, else Stata's message and code (capture confirm variable x, then if _rc)
  exConfirm(s) {
    const raw = this._raw, t = s.replace(/^\w+\s*/, '').trim(), done = () => { this.cqPrint(s, '', '# checked'); this.cdOk(s); }; let m;
    if ((m = t.match(/^(?:(new|numeric|string|str|byte|int|long|float|double|str\d+)\s+)?v(?:a|ar|ari|aria|ariab|ariabl|ariable)?\s+([\s\S]+)$/i))) { const k = (m[1] || '').toLowerCase(), vs = m[2].replace(/,.*$/, '').trim().split(/\s+/), exact = /,\s*exact\b/.test(m[2]);
      if (k === 'new') { for (const v of vs) { const e = this.exBadName(v); if (e) return e; if (raw.names.includes(v)) return 'variable ' + v + ' already defined'; } return done(); }
      if (exact) { const no = vs.find(v => !raw.names.includes(v)); if (no) return 'variable ' + no + ' not found'; } const L = this.cxVarlist(vs.join(' ')); if (L.bad.length) return this.cxMissing(L.bad[0]);
      if (k === 'numeric') { const b = L.vars.find(v => !this.cdNum(v)); if (b) return '\'' + b + '\' found where numeric variable expected r(7)'; } else if (/^str(ing)?$/.test(k)) { const b = L.vars.find(v => this.cdNum(v)); if (b) return '\'' + b + '\' found where string variable expected r(7)'; } else if (k) { const b = L.vars.find(v => this.cqStorage(v)[0] !== k); if (b) return '\'' + b + '\' found where ' + k + ' variable expected r(7)'; } return done(); }
    if ((m = t.match(/^(integer\s+)?n(?:u|um|umb|umbe|umber)?\s*([\s\S]*)$/i))) { const v = m[2].trim(), x = Number(v); if (v === '' || !Number.isFinite(x) || (m[1] && !Number.isInteger(x))) return '\'' + v + '\' found where ' + (m[1] ? 'integer' : 'number') + ' expected r(7)'; return done(); }
    if ((m = t.match(/^e(?:x|xi|xis|xist|xiste|xisten|xistenc|xistence)?\s*([\s\S]*)$/i))) { if (!m[1].trim()) return '\'\' found where something expected r(6)'; return done(); }
    if (/^(new\s+)?file\b/i.test(t)) return 'confirm file is not available here: the browser cannot look at your files. Nothing was run.'; return 'invalid syntax';
  }

  // mvencode varlist [if] [in], mv(# | mvc=# \ …) [override]: missing values become numbers ([D] mvencode)
  exMvencode(s) {
    const raw = this._raw, P = this.exParts(s), m = P.opt.match(/(?:^|[\s,])mv\(\s*([^)]*?)\s*\)/i), body = P.body.replace(/^\S+\s*/, ''); if (!m) return 'option mv() required'; const ov = /(^|[\s,])o(verride|v|ve|ver|verr|verri|verrid)?\b/i.test(P.opt.replace(/mv\([^)]*\)/i, ''));
    const L = this.cxVarlist(body); if (L.bad.length) return this.cxMissing(L.bad[0]); if (!L.vars.length) return 'varlist required'; const rules = [], els = []; for (const p of m[1].split('\\').map(x => x.trim()).filter(Boolean)) { const q = p.match(/^(?:(\.[a-z]?|else)\s*=\s*)?(-?[\d.]+)$/i); if (!q || !Number.isFinite(+q[2])) return 'mv() invalid'; if (!q[1] || /^else$/i.test(q[1])) els.push(+q[2]); else rules.push([q[1].length > 1 ? q[1].charCodeAt(1) - 96 : 0, +q[2]]); }
    const mk = P.ifs || P.inr ? this.cdRows(P.ifs, P.inr, true) : null, F = this.asFltMask(), use = i => (!mk || mk[i]) && (!F || F[i]), num = L.vars.filter(v => this.cdNum(v)), codes = [...els, ...rules.map(r => r[1])], lines = [];
    if (!ov) { const hit = []; let bad = 0; for (const v of L.vars) { if (!this.cdNum(v)) { hit.push(this.abbr(v, 12).padStart(12) + ': string variable ignored'); continue; } const a = raw.cols[raw.names.indexOf(v)].a; for (const c of codes) { let k = 0; for (let i = 0; i < raw.n; i++) if (use(i) && a[i] === c) k++; if (k && ++bad) hit.push(this.abbr(v, 12).padStart(12) + ': already ' + this.cqNum(c) + ' in' + this.fmtN(k).padStart(5) + ' observation' + (k === 1 ? '' : 's')); } } if (bad) return hit.join('\n') + '\nno action taken'; }
    this.snap('mvencode', num.map(v => raw.names.indexOf(v))); const ch = [];
    for (const v of L.vars) { const pad = this.abbr(v, 12).padStart(12) + ': '; if (!this.cdNum(v)) { lines.push(pad + 'string variable ignored'); continue; } const j = raw.names.indexOf(v), c = raw.cols[j], hit = []; for (let i = 0; i < raw.n; i++) { if (!use(i) || Number.isFinite(c.a[i])) continue; const k = c.x ? c.x[i] : 0, r = rules.find(q => q[0] === k), to = r ? r[1] : els[0]; if (to === undefined) continue; c.a[i] = to; if (c.x) c.x[i] = 0; hit.push(i); }
      if (hit.length) { const st = this.cqStorage(v)[0], to = this.exPromote(st, hit, c.a); if (to) { raw.stype = raw.stype || {}; raw.stype[v] = to; } lines.push(pad + this.fmtN(hit.length) + ' missing value' + (hit.length === 1 ? '' : 's') + ' recoded'); ch.push(j); } }
    if (ch.length) this.reprofile(ch); this.pushLog({ t: 'stata', stata: s, r: num.map(v => 'df$' + v + '[is.na(df$' + v + ')] <- ' + (els.length ? els[0] : codes[0])).join('\n'), tbl: lines.join('\n'), res: '' }); this.cdOk(s);
  }
  // ---------- build .153: destring and tostring as Stata prints and does them ([D] destring)
  // destring varlist, generate(names) | replace [ignore("chars") percent dpcomma force float]: a variable with other
  // characters is left alone with a note; the commands after it go on
  exDestring(s) {
    const raw = this._raw, P = this.exParts(s), O = this.cxOpts(P.opt), body = P.body.replace(/^\w+\s*/, '').trim(), L = body ? this.cxVarlist(body) : { vars: raw.names.slice(), bad: [] }; if (P.ifs || P.inr) return (P.ifs ? 'if' : 'in range') + ' not allowed'; if (L.bad.length) return this.cxMissing(L.bad[0]);
    const T = { generate: /^g(e(n(e(r(a(te?)?)?)?)?)?)?$/, replace: /^replace$/, ignore: /^i(g(n(o(re?)?)?)?)?$/, percent: /^p(e(r(c(e(nt?)?)?)?)?)?$/, dpcomma: /^dpcomma$/, force: /^force$/, float: /^float$/ }, on = {}; for (const k of Object.keys(O)) { const h = Object.keys(T).find(q => T[q].test(k)); if (!h) return 'option ' + k + ' not allowed'; on[h] = O[k]; }
    if (!on.replace && !on.generate) return 'must specify either generate or replace option\n(e.g.  destring ' + (L.vars[0] || 'x') + ', replace)'; if (on.replace && on.generate) return 'options generate and replace may not be combined'; const gen = on.generate ? String(on.generate).split(/\s+/).filter(Boolean) : null, what = gen ? 'generate' : 'replace';
    if (gen) { if (gen.length !== L.vars.length) return 'number of variables in varlist must equal number of variables in generate(newvarlist)'; for (const g of gen) { const e = this.exBadName(g); if (e) return e; if (raw.names.includes(g)) return 'variable ' + g + ' already defined'; } }
    const im = P.opt.match(/i\w*\(\s*(?:`"([\s\S]*?)"'|"([^"]*)"|([^,)]*))/i), ign = on.ignore !== undefined ? Array.from(im ? (im[1] !== undefined ? im[1] : im[2] !== undefined ? im[2] : im[3].trim()) : '') : [], msgs = [], rl = []; let undoDone = false;
    for (const [k, v] of L.vars.entries()) {
      const i = raw.names.indexOf(v), col = raw.cols[i]; if (col.k === 'n') { msgs.push(v + ' already numeric; no ' + what); continue; }
      const a = new Float64Array(raw.n), cut = new Set(); let x = null, bad = 0, miss = 0, frac = false, lo = Infinity, hi = -Infinity; const drop = [...ign, ...(on.percent ? ['%'] : [])];
      for (let r = 0; r < raw.n; r++) { let t = col.a[r] == null ? '' : String(col.a[r]), pc = false; for (const ch of drop) if (t.includes(ch)) { cut.add(ch); if (ch === '%') pc = true; t = t.split(ch).join(''); } t = t.trim(); if (on.dpcomma && !t.includes('.')) t = t.replace(',', '.'); else if (on.dpcomma && t !== '.' && !/^\.[a-z]$/.test(t)) t = 'x';
        if (t === '' || t === '.' || /^\.[a-z]$/.test(t)) { a[r] = NaN; miss++; if (/^\.[a-z]$/.test(t)) (x || (x = new Uint8Array(raw.n)))[r] = t.charCodeAt(1) - 96; continue; }
        const z = /^[-+]?(\d+\.?\d*|\.\d+)([eEdD][-+]?\d+)?$/.test(t) ? Number(t.replace(/[dD]/, 'e')) : NaN; if (!Number.isFinite(z)) { bad++; miss++; a[r] = NaN; continue; } a[r] = on.percent ? z / 100 : z; if (a[r] % 1) frac = true; if (a[r] < lo) lo = a[r]; if (a[r] > hi) hi = a[r]; }
      const cs = drop.filter((c, j) => cut.has(c) && drop.indexOf(c) === j).map(c => c === ' ' ? 'space' : c), rem = cs.length ? 'character' + (cs.length === 1 ? ' ' : 's ') + cs.join(' ') + ' removed' : '';
      if (bad && !on.force) { const h = this.cxTextNumberHint(v); msgs.push(v + ': contains nonnumeric characters; no ' + what + (h && !on.dpcomma && !ign.length ? '\n  (' + h.replace(/^.*?Convert it with\s+/, 'to read them:  ') + ')' : '')); continue; }
      const ty = frac ? (on.float ? 'float' : 'double') : lo > hi ? 'byte' : lo >= -127 && hi <= 100 ? 'byte' : lo >= -32767 && hi <= 32740 ? 'int' : lo >= -2147483647 && hi <= 2147483620 ? 'long' : on.float ? 'float' : 'double'; if (ty === 'float') for (let r = 0; r < raw.n; r++) a[r] = Math.fround(a[r]);
      msgs.push(v + ': ' + (bad ? 'contains nonnumeric characters' : rem || 'all characters numeric') + '; ' + (gen ? gen[k] + ' generated as ' : 'replaced as ') + ty); if (miss) msgs.push('(' + this.fmtN(miss) + ' missing value' + (miss === 1 ? '' : 's') + ' generated)');
      raw.stype = raw.stype || {}; const c2 = x ? { k: 'n', a, x } : { k: 'n', a };
      if (gen) { raw.stype[gen[k]] = ty; (raw.vfmts = raw.vfmts || {})[gen[k]] = '%10.0g'; this.addDerivedCol(gen[k], c2, raw.labels[i] || '', 'gen'); this.exMoveVars([gen[k]], 'after', v); }
      else { if (!undoDone) { this.snap('destring'); undoDone = true; } raw.stype[v] = ty; raw.cols[i] = c2; if (raw.fmts && /s$/.test(raw.fmts[v] || '')) delete raw.fmts[v]; (raw.vfmts = raw.vfmts || {})[v] = '%10.0g'; this.setState(st => { const tr = { ...st.treat }; delete tr[v]; return { treat: tr }; }); this.reprofile([i]); }
      let e = 'df$' + this.cdRq(v); if (drop.length) e = 'gsub("[' + drop.join('').replace(/[\]\\^-]/g, '\\\\$&') + ']", "", ' + e + ')'; if (on.dpcomma) e = 'sub(",", ".", ' + e + ', fixed = TRUE)'; rl.push('df$' + this.cdRq(gen ? gen[k] : v) + ' <- as.numeric(' + e + ')' + (on.percent ? ' / 100' : ''));
    }
    this.clearMemo(); this.pushLog({ t: 'stata', stata: s, r: rl.join('\n') || '# nothing to change', tbl: msgs.join('\n'), res: '' }); this.cdOk(s);
  }
  // tostring varlist, generate(names) | replace [format(%fmt) usedisplayformat force]: numbers written with %12.0g, or the
  // format given; missing is "."; a variable whose text would not give the same number back is left alone unless force
  exTostring(s) {
    const raw = this._raw, P = this.exParts(s), O = this.cxOpts(P.opt), body = P.body.replace(/^\w+\s*/, '').trim(), L = this.cxVarlist(body); if (P.ifs || P.inr) return (P.ifs ? 'if' : 'in range') + ' not allowed'; if (L.bad.length) return this.cxMissing(L.bad[0]); if (!L.vars.length) return 'varlist required';
    const T = { generate: /^g(e(n(e(r(a(te?)?)?)?)?)?)?$/, replace: /^replace$/, format: /^fo(r(m(at?)?)?)?$/, usedisplayformat: /^u(s(e\w*)?)?$/, force: /^forc(e)?$/ }, on = {}; for (const k of Object.keys(O)) { const h = Object.keys(T).find(q => T[q].test(k)); if (!h) return 'option ' + k + ' not allowed'; on[h] = O[k]; }
    if (!on.replace && !on.generate) return 'must specify either generate or replace option\n(e.g.  tostring ' + L.vars[0] + ', replace)'; if (on.replace && on.generate) return 'options generate and replace may not be combined'; const gen = on.generate ? String(on.generate).split(/\s+/).filter(Boolean) : null, what = gen ? 'generate' : 'replace', fmt = on.format ? String(on.format).replace(/^"|"$/g, '') : '%12.0g'; if (on.format && !/^%/.test(fmt)) return 'invalid %format';
    if (gen) { if (gen.length !== L.vars.length) return 'number of variables in varlist must equal number of variables in generate(newvarlist)'; for (const g of gen) { const e = this.exBadName(g); if (e) return e; if (raw.names.includes(g)) return 'variable ' + g + ' already defined'; } }
    const msgs = [], rl = []; let undoDone = false;
    for (const [k, v] of L.vars.entries()) {
      const i = raw.names.indexOf(v), c = raw.cols[i]; if (c.k !== 'n') { msgs.push(v + ' already string; no ' + what); continue; }
      const f = on.usedisplayformat ? this.cqStorage(v)[1] : fmt, date = this.cdIsDateFmt(f), st = this.cqStorage(v)[0]; let lossy = false, w = 1;
      const a = Array.from(c.a, (x, r) => { if (!Number.isFinite(x)) return '.' + (c.x && c.x[r] ? String.fromCharCode(96 + c.x[r]) : ''); const t = date ? this.cdFmtDate(x, f) : this.cqFmt(x, f).trim(); if (Number(t.replace(/,/g, '')) !== x) lossy = true; return t; }); for (const t of a) { const b = this.exBytes(t); if (b > w) w = b; }
      if (lossy && !on.force) { msgs.push(v + ' cannot be converted reversibly; no ' + what + (date ? '' : '\n  (give the digits to keep, e.g.  format(%9.2f) force)')); continue; }
      if (gen) { this.addDerivedCol(gen[k], { k: 's', a }, raw.labels[i] || v, 'gen');   /* the source's label, or its name, as Stata's tostring */ msgs.push(gen[k] + ' generated as str' + w); this.exMoveVars([gen[k]], 'after', v); }
      else { if (!undoDone) { this.snap('tostring'); undoDone = true; } raw.cols[i] = { k: 's', a }; if (raw.stype) delete raw.stype[v]; if (raw.vfmts) delete raw.vfmts[v]; if (raw.fmts) delete raw.fmts[v]; if (raw.vlabs && raw.vlabs[v]) delete raw.vlabs[v]; if (raw.vlabNames) delete raw.vlabNames[v]; this.setState(q => { const tr = { ...q.treat }; delete tr[v]; return { treat: tr }; }); this.reprofile([i]); msgs.push(v + ' was ' + st + ' now str' + w); }
      const fm = /^%-?\d*\.([1-9]\d*)f$/.exec(f); rl.push('df$' + this.cdRq(gen ? gen[k] : v) + ' <- ' + (fm ? 'sprintf("%.' + fm[1] + 'f", df$' + this.cdRq(v) + ')' : 'as.character(df$' + this.cdRq(v) + ')'));
    }
    this.clearMemo(); this.pushLog({ t: 'stata', stata: s, r: rl.join('\n') || '# nothing to change', tbl: msgs.join('\n'), res: '' }); this.cdOk(s);
  }
  // build .154: r() of correlate (N, rho of the first pair, the matrix C) and pwcorr
  exCorrR(vars, mk, w, pair) {
    if (vars.length < 1) return; const A = vars.map(v => this.cxNum(v, mk)); if (A.some(a => !a)) return; const N = A[0].length, wt = i => (w ? w[i] : 1), all = i => A.every(a => Number.isFinite(a[i])) && (!w || Number.isFinite(w[i]));
    const cor = (a, b) => { let n = 0, sw = 0, x = 0, y = 0, xx = 0, yy = 0, xy = 0; const ok = i => (pair ? Number.isFinite(a[i]) && Number.isFinite(b[i]) && (!w || Number.isFinite(w[i])) : all(i)); for (let i = 0; i < N; i++) if (ok(i)) { n++; sw += wt(i); x += wt(i) * a[i]; y += wt(i) * b[i]; } x /= sw; y /= sw; for (let i = 0; i < N; i++) if (ok(i)) { xx += wt(i) * (a[i] - x) ** 2; yy += wt(i) * (b[i] - y) ** 2; xy += wt(i) * (a[i] - x) * (b[i] - y); } return { n, r: a === b ? 1 : xy / Math.sqrt(xx * yy) }; };
    const C = A.map(a => A.map(b => cor(a, b))), o = C[Math.min(1, vars.length - 1)][0]; this._cpR = { N: o.n, rho: o.r, C: C.map(r => r.map(q => q.r)) };
  }
  // build .154: alpha varlist [if] [in] [, asis casewise generate() item min(#) reverse(varlist) std] as [MV] alpha prints
  // it: pairwise covariances weighted by their number of observations; without asis or reverse() an item that enters the
  // first principal factor with a negative sign is reversed
  exAlpha(s) {
    const raw = this._raw, P = this.exParts(s), O = this.cxOpts(P.opt), L = this.cxVarlist(P.body.replace(/^alpha\s*/i, '')); if (L.bad.length) return this.cxMissing(L.bad[0]); if (!L.vars.length) return 'varlist required'; const V = [...new Set(L.vars)], k = V.length; if (k < 2) return 'too few variables specified';
    const has = (f, m) => { const q = Object.keys(O).find(x => f.startsWith(x) && x.length >= m); return q === undefined ? undefined : O[q]; }, OK = [['asis', 1], ['casewise', 1], ['detail', 1], ['generate', 1], ['item', 1], ['label', 1], ['min', 1], ['reverse', 1], ['std', 1]], bad = Object.keys(O).find(x => !OK.some(([f, m]) => f.startsWith(x) && x.length >= m)); if (bad) return 'option ' + bad + ' not allowed';
    for (const q of ['detail', 'label']) if (has(q, 1) && !(q === 'label' && !has('item', 1))) return 'alpha, ' + q + ' is not available here (item prints the same numbers). Nothing was run.';
    for (const v of V) if (!this.cdNum(v)) return 'string variables not allowed in varlist;\n' + v + ' is a string variable';
    const mk = this.cdRows(P.ifs, P.inr), std = !!has('std', 1), item = !!has('item', 1), mn = has('min', 1) !== undefined ? Number(has('min', 1)) : has('casewise', 1) ? k : 1; if (!(mn >= 1)) return 'min() invalid -- invalid number'; if (item && k < 3) return 'option item requires more than two variables';
    const rows = []; for (let i = 0; i < raw.n; i++) { if (mk && !mk[i]) continue; let c = 0; for (const v of V) if (Number.isFinite(raw.cols[raw.names.indexOf(v)].a[i])) c++; if (c >= mn) rows.push(i); }
    const X = V.map(v => { const a = raw.cols[raw.names.indexOf(v)].a; return rows.map(i => (Number.isFinite(a[i]) ? a[i] : NaN)); }), stat = (x, y) => { let n = 0, sx = 0, sy = 0; for (let i = 0; i < x.length; i++) if (x[i] === x[i] && y[i] === y[i]) { n++; sx += x[i]; sy += y[i]; } const mx = sx / n, my = sy / n; let a = 0, b = 0, c = 0; for (let i = 0; i < x.length; i++) if (x[i] === x[i] && y[i] === y[i]) { a += (x[i] - mx) ** 2; b += (y[i] - my) ** 2; c += (x[i] - mx) * (y[i] - my); } return { n, c: c / (n - 1), r: c / Math.sqrt(a * b), m: mx }; };
    const S2 = V.map((_, i) => V.map((_, j) => stat(X[i], X[j]))); if (S2.some(r => r.some(q => !(q.n > 1)))) return rows.length ? 'insufficient observations' : 'no observations'; if (S2.some((r, i) => !(r[i].c > 0))) return V[S2.findIndex((r, i) => !(r[i].c > 0))] + ' is constant in the sample, so alpha cannot be computed';
    let sg = V.map(() => 1); const rv = has('reverse', 1); if (rv && rv !== true) { const Q = this.cxVarlist(rv); if (Q.bad.length) return this.cxMissing(Q.bad[0]); sg = V.map(v => (Q.vars.includes(v) ? -1 : 1)); }
    else if (!has('asis', 1)) { const LA = this._E.gmLib.la, Rm = S2.map(r => r.map(q => q.r)); let h; try { h = LA.inv(Rm).map((r, i) => 1 - 1 / r[i]); } catch (e) { h = V.map((_, i) => Math.max(...Rm[i].map((x, j) => (i === j ? 0 : Math.abs(x))))); } const e = LA.eigenSym(Rm.map((r, i) => r.map((x, j) => (i === j ? h[i] : x)))), vec = V.map((_, i) => e.vectors[i][0]), tot = vec.reduce((a, b) => a + b, 0); sg = vec.map(x => (x * (tot < 0 ? -1 : 1) < 0 ? -1 : 1)); }
    const agg = I => { let c = 0, r = 0, n = 0, vv = 0, nv = 0; for (const i of I) { vv += S2[i][i].n * S2[i][i].c; nv += S2[i][i].n; for (const j of I) if (j < i) { const q = S2[i][j], z = sg[i] * sg[j] * q.n; c += z * q.c; r += z * q.r; n += q.n; } } c /= n; r /= n; const m = I.length, a = std ? m * r / (1 + (m - 1) * r) : m * c / (vv / nv + (m - 1) * c); return { c, r, a: a >= 0 ? a : NaN }; };
    const all = V.map((_, i) => i), T = agg(all), sd = V.map((_, i) => Math.sqrt(S2[i][i].c)), z = V.map((_, i) => X[i].map(x => sg[i] * (std ? (x - S2[i][i].m) / sd[i] : x))), scale = I => rows.map((_, r) => { let q = 0, n = 0; for (const i of I) if (z[i][r] === z[i][r]) { q += z[i][r]; n++; } return n ? q / n : NaN; });
    const F4 = x => (Number.isFinite(x) ? x.toFixed(4) : '.'), R = (t, w) => String(t).padStart(w), cv = q => (std ? F4(q.r) : this.stataG(q.c)), out = ['', 'Test scale = mean(' + (std ? '' : 'un') + 'standardized items)'], rev = V.filter((_, i) => sg[i] < 0);
    if (item) { const w = std ? 'correlation' : 'covariance', full = scale(all), ln = '-'.repeat(13) + '+' + '-'.repeat(65), line = (n, a, b, c, d, e, f) => this.abbr(n, 12).padEnd(13) + '|' + R(a, 5) + R(b, 5) + R(c, 13) + R(d, 14) + R(e, 16) + R(f, 12);
      out.push('', ' '.repeat(60) + 'Average', ' '.repeat(29) + 'Item-test     Item-rest       interitem', 'Item         |  Obs  Sign   correlation   correlation' + R(w, 15) + '      alpha', ln);
      V.forEach((v, i) => { const I = all.filter(j => j !== i), q = agg(I); out.push(line(v, this.fmtN(S2[i][i].n), sg[i] < 0 ? '-' : '+', F4(stat(X[i].map(x => (rv && rv !== true ? 1 : sg[i]) * x), full).r * (rv && rv !== true ? sg[i] : 1)), F4(stat(z[i], scale(I)).r), cv(q), F4(q.a))); });
      out.push(ln, line('Test scale', '', '', '', '', cv(T), F4(T.a)), '-'.repeat(79)); }
    else { if (rev.length && !(rv && rv !== true)) out.push('Reversed item' + (rev.length > 1 ? 's' : '') + ': ' + rev.join(' ')); out.push('', ('Average interitem ' + (std ? 'correlation:' : 'covariance:')).padEnd(32) + R(cv(T), 10), 'Number of items in the scale:'.padEnd(32) + R(k, 10), 'Scale reliability coefficient:'.padEnd(32) + R(F4(T.a), 10)); }
    const g = has('generate', 1); if (g && g !== true) { const nm = String(g).trim(), e = this.exBadName(nm) || (raw.names.includes(nm) ? 'variable ' + nm + ' already defined' : ''); if (e) return e; const a = new Float64Array(raw.n).fill(NaN), sc = scale(all); rows.forEach((i, r) => { a[i] = Math.fround(sc[r]); }); raw.stype = raw.stype || {}; raw.stype[nm] = 'float'; this.addDerivedCol(nm, { k: 'n', a }, 'mean(' + (std ? '' : 'un') + 'standardized items)', 'gen'); this.clearMemo(); }
    this._cpR = Object.assign({ alpha: T.a, k }, std ? { rho: T.r } : { cov: T.c });
    this.pushLog({ t: 'stata', stata: s, r: this.crAlpha({ vars: V, sg, std, item, min: mn, miss: S2.some(r => r.some(q => q.n !== S2[0][0].n)) || rows.length < (mk ? Array.from(mk).filter(Boolean).length : raw.n), gen: g && g !== true ? String(g).trim() : '', cond: P.ifs || P.inr ? this.crCond(P.ifs, P.inr ? { mk: this.cdRows('', P.inr) } : null) : '' }), tbl: out.join('\n'), res: '' }); this.cdOk(s);
  }
  // does a variable hold whole numbers only (a condition such as x == 3 then means the same on the page and in Stata)
  exWhole(v) { const raw = this._raw, c = raw.cols[raw.names.indexOf(v)]; return !!c && (c.k !== 'n' || this.memo('whole|' + v, () => { const a = c.a; for (let i = 0; i < a.length; i++) if (Number.isFinite(a[i]) && !Number.isInteger(a[i])) return false; return true; })); }
  // GM26 console data end
