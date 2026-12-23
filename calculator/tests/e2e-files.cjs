// Made-up files for the browser suites that need one (net-lab-e2e.cjs, text-lab-e2e.cjs), written to a temporary folder, so that
// they run without GM26_NET_FILES or GM26_TEXT_FILES (build .155: they printed a line and stopped, which looked like a pass).
const fs = require('fs'), os = require('os'), path = require('path');
const rng = s => () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'gm26-files-')), write = (f, rows) => { fs.writeFileSync(f, rows.map(r => r.join(',')).join('\n') + '\n'); return f; };
// a directed, weighted network of 36 people in three parties, most ties inside a party
exports.network = () => {
  const R = rng(155), int = (a, b) => a + Math.floor(R() * (b - a + 1)), n = 36, d = dir(), id = i => 'p' + String(i + 1).padStart(2, '0'), ties = new Map();
  while (ties.size < 130) { const a = int(0, n - 1), b = int(0, n - 1); if (a !== b && R() < (a % 3 === b % 3 ? 0.8 : 0.22)) ties.set(a * n + b, [id(a), id(b), 2019 + int(0, 2), int(1, 5)]); }
  return [write(path.join(d, 'edges.csv'), [['from', 'to', 'year', 'weight'], ...ties.values()]), write(path.join(d, 'nodes.csv'), [['id', 'party', 'gender', 'age', 'seats'], ...Array.from({ length: n }, (_, i) => [id(i), ['north', 'south', 'east'][i % 3], R() < 0.5 ? 'woman' : 'man', int(25, 70), int(1, 9)])])];
};
// 260 short invented texts in Spanish on four themes, with a date and a party
exports.texts = () => {
  const R = rng(26), int = (a, b) => a + Math.floor(R() * (b - a + 1)), T = ['la economía necesita empleo y salario digno para las familias; la inversión pública crea empleos en cada región del país',
    'el hospital requiere médicos y vacunas; la salud de la población depende de hospitales con medicinas y personal suficiente',
    'la seguridad en las calles y la violencia preocupan; los delitos y homicidios bajaron con la guardia nacional en la ciudad',
    'la corrupción daña la confianza; combatir a los corruptos exige transparencia y rendición de cuentas en el gobierno federal'].map(t => t.split(' '));
  const pick = (a, k) => { const b = a.slice(), o = []; while (o.length < k && b.length) o.push(b.splice(int(0, b.length - 1), 1)[0]); return o; };
  return write(path.join(dir(), 'texts.csv'), [['fecha', 'partido', 'texto', 'likes'], ...Array.from({ length: 260 }, (_, i) => { const a = T[int(0, 3)], q = R() < 0.35 ? a : pick([...pick(a, 14), ...pick(T[int(0, 3)], 4)], 18); return [(2019 + i % 4) + '-' + String(1 + i % 12).padStart(2, '0') + '-' + String(1 + i % 28).padStart(2, '0'), ['Azul', 'Verde', 'Rojo'][int(0, 2)], q.join(' ') + '. ' + pick(a, 8).join(' ') + '.', int(0, 400)]; })]);
};
