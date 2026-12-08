// Reads gm26_results.txt, written by gm26_certify.do in Stata: case, step, kind, name, hex, value — one result per
// line. The hex column is Stata's %21x format, the exact binary value: sign, 1. and 13 hex digits of the
// mantissa, X, and the power of two in hex (+1.8000000000000X+001 = 3; +0.0000000000000X-3ff = 0; "." = missing).
export function stataHex(s) {
  const t = String(s || '').trim(); if (!t || t === '.' || /^\.[a-z]?$/.test(t)) return NaN;
  const m = t.match(/^([+-])([01])\.([0-9a-f]{13})X([+-])([0-9a-f]+)$/i); if (!m) return NaN;
  const mant = (+m[2]) + parseInt(m[3], 16) / Math.pow(16, 13), e = (m[4] === '-' ? -1 : 1) * parseInt(m[5], 16);
  if (m[2] === '0') return (m[1] === '-' ? -1 : 1) * (mant === 0 ? 0 : mant * Math.pow(2, -1022));   // zero and subnormals
  return (m[1] === '-' ? -1 : 1) * mant * Math.pow(2, e);
}
// Map: case → step → [{ kind, name, v (exact when the hex is there, else the printed value), text }]
export function readStataResults(text) {
  const out = new Map(); const lines = String(text).replace(/\r/g, '').split('\n');
  for (const ln of lines.slice(1)) {
    if (!ln.trim()) continue; const [cs, step, kind, name, hex, val] = ln.split('\t');
    const v = hex ? stataHex(hex) : Number(val); let S = out.get(cs); if (!S) out.set(cs, S = new Map());
    const k = Number(step); let A = S.get(k); if (!A) S.set(k, A = []);
    A.push({ kind, name, v: Number.isFinite(v) || hex ? v : Number(val), text: (val || '').trim() });
  }
  return out;
}
