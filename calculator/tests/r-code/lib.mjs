// The R code the calculator logs, and what R answered (build .158). answers.json.gz keeps, for every step of the check cases and every
// Tests page, a fingerprint of the logged R code and the numbers on the calculator's side that R printed too, when that code was last
// run in R (tests/r-code/run.mjs). The tests then need no R: the code must be the code that was run, and the calculator must still
// print the numbers that R confirmed.
import fs from 'node:fs'; import zlib from 'node:zlib'; import { createHash } from 'node:crypto';

export const FILE = new URL('./answers.json.gz', import.meta.url);
let kept = null; export const answers = () => kept || (kept = fs.existsSync(FILE) ? JSON.parse(zlib.gunzipSync(fs.readFileSync(FILE))) : {});

// the R code of what a command (r: the answer of runner.mjs) added to the session log, and of the quiet commands among it, in order
export function codeOf(c, r) {
  const A = r.added || [], Q = (r.quiet || []).slice(), n = (c.state.conLog || []).length - A.length, out = [];
  A.forEach((d, i) => { while (Q.length && Q[0].at <= n + i) out.push(Q.shift().r); try { out.push(c.cmdText(d, 'r') || ''); } catch (e) { out.push('stop("cmdText: ' + e.message + '")'); } });
  return [...out, ...Q.map(q => q.r)].join('\n');
}
// comments and spacing do not change what R does
const bare = code => String(code).split('\n').map(l => l.replace(/(^|\s)#\s.*$/, '').replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
export const hasCode = code => !!bare(code);
export const mark = code => createHash('sha1').update(bare(code)).digest('hex').slice(0, 10);

// the numbers of a text, as printed; only those with a decimal point and three digits or more are compared
const NUM = /(?<![\w.])[-+]?(?:\d+\.\d*|\.\d+|\d+)(?:[eE][-+]?\d+)?(?![\w])/g;
export const nums = t => String(t).replace(/(?<=\d),(?=\d{3}\b)/g, '').match(NUM) || [];
const digits = n => n.replace(/[eE].*$/, '').replace(/\D/g, '').replace(/^0+/, '').length;
const decimals = n => { const m = /^[-+]?\d*\.?(\d*)(?:[eE]([-+]?\d+))?$/.exec(n); return m[1].length - Number(m[2] || 0); };
export const shown = text => [...new Set(nums(text).filter(n => n.includes('.') && digits(n) >= 3).map(n => n.replace(/^[-+]/, '')))];

// the numbers of a text that R's output holds too (signs aside): R's number rounds to the one printed, or R printed three digits or more
// of it; at five digits or more a difference of 2e-5 counts as the same, because two optimizers stop at slightly different points
export function confirmed(text, out) {
  const R = [...new Set(nums(out))].map(n => [Math.abs(Number(n)), decimals(n), digits(n)]).filter(q => Number.isFinite(q[0]));
  return shown(text).filter(n => { const v = Math.abs(Number(n)), u = 0.5001 * 10 ** -decimals(n), k = digits(n), d = decimals(n); return R.some(([a, e, g]) => { const x = Math.abs(v - a); return x <= u || g >= 3 && Math.min(d, e) >= 1 && x <= u + 0.5001 * 10 ** -e || k >= 5 && x <= 2e-5 * v; }); });
}

// one step against the kept answer: '' when nothing changed, else what did
export function check(id, k, code, text) {
  const a = (answers()[id] || {})[k]; if (!a) return hasCode(code) ? 'R code that was never run in R' : '';
  if (!hasCode(code)) return 'no R code any more';
  if (mark(code) !== a.code) return 'the R code changed since it was run in R';
  const now = new Set(shown(text)), gone = a.same.filter(n => !now.has(n)); return gone.length ? 'R confirmed ' + gone.slice(0, 4).join(', ') + (gone.length > 4 ? ' and ' + (gone.length - 4) + ' more' : '') + ', which the calculator no longer prints' : '';
}
