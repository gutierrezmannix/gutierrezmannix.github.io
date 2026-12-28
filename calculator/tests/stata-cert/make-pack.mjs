// The Stata check (build .126): node calculator/tests/stata-cert/make-pack.mjs [pack folder]
// Writes gm26_certify.do — every validation case (tests/validation/cases, from the Stata manuals) and the extra cases
// here (extra-cases.json: what the manuals do not cover), each command run in Stata with every result it leaves in
// e() and r() saved at full precision (hexadecimal, exact) to gm26_results.txt, and the output to gm26_certify.log.
// With a folder, also writes the pack to give to someone with Stata: the do-file, README.txt and data/ (the datasets
// from tests/validation/.cache and data/ here; Stata downloads any that are missing from stata-press.com).
import fs from 'node:fs'; import zlib from 'node:zlib'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), VAL = path.join(HERE, '..', 'validation');
const cases = [];
for (const d of fs.readdirSync(path.join(VAL, 'cases')).sort()) for (const f of fs.readdirSync(path.join(VAL, 'cases', d)).sort()) cases.push(JSON.parse(fs.readFileSync(path.join(VAL, 'cases', d, f), 'utf8')));
const extra = JSON.parse(fs.readFileSync(path.join(HERE, 'extra-cases.json'), 'utf8'));
// part 2: only the cases a first run could not do — the ones whose data are written here as CSV files, and boottest
// build .134: --part4, the time-series commands (extra cases of area time-series)
// build .153: --part5, what builds .136 to .152 added (part5-cases.json), the manual cases no earlier run had, and the code
// of every Tests ▾ page and chart as it is logged (part5-pages.json, written by make-pages.mjs)
// build .155: --part6, panel data (part6-cases.json, on the invented countries of data/gm26_countries.csv), the manual cases added
// build .156: --part7, what the run of part 6 left open (part7-cases.json)
// after build .160: --part8, the commands of builds .159 and .160, and the ones the next build adds (part8-cases.json)
// since part 5, and the layouts of build .154 that no log had
// after build .162: --part9, what build .162 adds beyond the run of part 8, and the commands of the next builds (part9-cases.json)
const PART2 = process.argv.includes('--part2'), PART3 = process.argv.includes('--part3'), PART4 = process.argv.includes('--part4'), PART5 = process.argv.includes('--part5'), PART9 = process.argv.includes('--part9'), PART8 = process.argv.includes('--part8'), PART7 = process.argv.includes('--part7'), PART6 = PART9 || PART8 || PART7 || process.argv.includes('--part6'), SUF = PART9 ? '_part9' : PART8 ? '_part8' : PART7 ? '_part7' : PART6 ? '_part6' : PART5 ? '_part5' : PART4 ? '_part4' : PART3 ? '_part3' : PART2 ? '_part2' : '';
const opt = f => fs.existsSync(path.join(HERE, f)) ? JSON.parse(fs.readFileSync(path.join(HERE, f), 'utf8')) : [], part5 = PART9 ? opt('part9-cases.json') : PART8 ? opt('part8-cases.json') : PART7 ? opt('part7-cases.json') : PART6 ? opt('part6-cases.json') : PART5 ? [...opt('part5-cases.json'), ...opt('part5-pages.json')] : [];
const all = cases.concat(extra), q = s => '"' + String(s).replace(/"/g, "'") + '"';
const build = (fs.readFileSync(path.join(HERE, '..', '..', 'tools', 'build.py'), 'utf8').match(/^BUILD = '([^']+)'/m) || [0, '?'])[1];
const L = [];
L.push(
  '* GM26 calculator — the Stata check, generated for build ' + build + ' by tests/stata-cert/make-pack.mjs',
  SUF ? '* Runs this part\'s cases in Stata (see README.txt for what they check),' : '* Runs the calculator\'s ' + cases.length + ' validation cases (the Stata manuals\' examples) and ' + extra.length + ' extra cases in Stata,',
  '* and saves every result each command leaves in e() and r() at full precision. See README.txt.',
  '* It creates two files in this folder: gm26_results' + SUF + '.txt and gm26_certify' + SUF + '.log. Nothing else on the computer changes.',   // build .135: the part's own names
  // build .153: a run came back from Stata 16.1; its tables and messages are not Stata 19's, so the file says so and stops
  'if c(stata_version) < 19 & "`1\'" != "anyway" {', '    display as error "This check is for Stata 19; this is Stata " c(stata_version) ". Its layouts and some commands differ."', '    display as error "Please run it in Stata 19. (To run it here all the same:  do gm26_certify' + SUF + '.do anyway )"', '    exit 9', '}',
  'clear all', 'set more off', 'set linesize 80', 'set graphics off',
  'capture log close gm26', 'log using gm26_certify' + SUF + '.log, text replace name(gm26)',
  'capture file close gm26', 'file open gm26 using gm26_results' + SUF + '.txt, write text replace',
  'file write gm26 "case" _tab "step" _tab "kind" _tab "name" _tab "hex" _tab "value" _n',
  'file write gm26 "about" _tab "-9" _tab "stata" _tab "version" _tab "" _tab "`c(stata_version)\'" _n',
  'file write gm26 "about" _tab "-9" _tab "stata" _tab "flavor" _tab "" _tab "`c(flavor)\' `c(os)\' `c(born_date)\'" _n',
  'file write gm26 "about" _tab "-9" _tab "stata" _tab "run" _tab "" _tab "`c(current_date)\' `c(current_time)\'" _n',
  'file write gm26 "about" _tab "-9" _tab "calculator" _tab "build" _tab "" _tab "' + build + '" _n',
  '* boottest (Roodman; ssc install boottest) and wildbootstrap (Stata 18 and later) are used if available',
  'capture which boottest', 'global GM26_BT = (_rc == 0)', 'global GM26_V18 = (c(stata_version) >= 18)',
  '* boottest\'s compiled Mata library may be for a newer Stata (StataNow): check that it loads (build .128)',
  'if $GM26_BT {', '    capture mata: mata which boottest_stata()', '    if _rc {', '        global GM26_BT 0',
  '        display as error _n "boottest is installed, but its compiled library is for StataNow 19.5. To rebuild it for this Stata, type" _n "    findfile boottest.mata" _n `"    do "\\`r(fn)\'""\' _n "and run this file again. (Its steps are skipped.)" _n',
  '    }', '}', 'else display as error _n "boottest is not installed (type  ssc install boottest ): its steps are skipped." _n',
  'file write gm26 "about" _tab "-9" _tab "stata" _tab "boottest" _tab "" _tab "$GM26_BT" _n',
  '',
  '* the data: the copy in data/ if there is one, else from stata-press.com',
  'capture program drop gm26_use', 'program define gm26_use', '    args file url', '    capture confirm file "data/`file\'"',
  '    if !_rc {', '        if substr("`file\'", -4, .) == ".csv" import delimited using "data/`file\'", clear asdouble varnames(1)', '        else use "data/`file\'", clear', '    }', '    else {', '        use "`url\'", clear', '    }', 'end',
  '',
  '* every result of the step: e() when it is new (scalars, e(b) and the standard errors), r() scalars and matrices',
  'capture program drop gm26_save', 'program define gm26_save', '    args case step rc',
  '    if `rc\' {', '        file write gm26 "`case\'" _tab "`step\'" _tab "error" _tab "rc" _tab "" _tab "`rc\'" _n', '        exit', '    }',
  '    if `"`e(cmdline)\'"\' != "" & `"`e(cmdline)\'"\' != `"$GM26_LASTE"\' {',
  '        global GM26_LASTE `"`e(cmdline)\'"\'',
  '        file write gm26 "`case\'" _tab "`step\'" _tab "e" _tab "cmd" _tab "" _tab "`e(cmd)\'" _n',
  '        local es : e(scalars)',
  '        foreach s of local es {',
  '            file write gm26 "`case\'" _tab "`step\'" _tab "e" _tab "`s\'" _tab %21x (e(`s\')) _tab %24.0g (e(`s\')) _n',
  '        }',
  '        capture confirm matrix e(b)',
  '        if !_rc {',
  '            tempname B V', '            matrix `B\' = e(b)', '            local cn : colfullnames `B\'', '            local hasV 0',
  '            capture confirm matrix e(V)', '            if !_rc {', '                matrix `V\' = e(V)', '                local hasV 1', '            }',
  '            local j 0',
  '            foreach n of local cn {',
  '                local ++j',
  '                file write gm26 "`case\'" _tab "`step\'" _tab "b" _tab "`n\'" _tab %21x (`B\'[1,`j\']) _tab %24.0g (`B\'[1,`j\']) _n',
  '                if `hasV\' {',
  '                    file write gm26 "`case\'" _tab "`step\'" _tab "se" _tab "`n\'" _tab %21x (sqrt(`V\'[`j\',`j\'])) _tab %24.0g (sqrt(`V\'[`j\',`j\'])) _n',
  '                }',
  '            }',
  '        }',
  '    }',
  '    local rs : r(scalars)',
  '    foreach s of local rs {',
  '        file write gm26 "`case\'" _tab "`step\'" _tab "r" _tab "`s\'" _tab %21x (r(`s\')) _tab %24.0g (r(`s\')) _n',
  '    }',
  '    local rm : r(matrices)',
  '    foreach m of local rm {',
  '        tempname M', '        matrix `M\' = r(`m\')', '        local rn : rowfullnames `M\'', '        local cn : colfullnames `M\'',
  '        local nr = rowsof(`M\')', '        local nc = colsof(`M\')',
  '        forvalues i = 1/`nr\' {',
  '            local a : word `i\' of `rn\'',
  '            forvalues j = 1/`nc\' {',
  '                local c : word `j\' of `cn\'',
  '                file write gm26 "`case\'" _tab "`step\'" _tab "r(`m\')" _tab "`a\'|`c\'" _tab %21x (`M\'[`i\',`j\']) _tab %24.0g (`M\'[`i\',`j\']) _n',
  '            }',
  '        }',
  '    }',
  'end', '');
let nCmd = 0; const csvFiles = [], codeFiles = [];
// the manual cases no Stata run has seen: not in any results file (build .153)
const seen = new Set(); if (PART5 || PART6) for (const f of fs.readdirSync(path.join(HERE, 'results')).filter(f => /^stata19.*\.log\.gz$/.test(f))) for (const m of zlib.gunzipSync(fs.readFileSync(path.join(HERE, 'results', f))).toString('utf8').matchAll(/^==== (\S+)\s*$/gm)) seen.add(m[1]);
const runList = PART5 || PART6 ? cases.filter(cs => !seen.has(cs.id)).concat(part5) : PART4 ? all.filter(cs => cs.area === 'time-series') : PART3 ? all.filter(cs => cs.area === 'diagnostics') : PART2 ? all.filter(cs => (cs.csv && !/^z\n1\n?$/.test(cs.csv)) || cs.commands.some(c0 => typeof c0 !== 'string' && c0.needs === 'boottest')) : all;
for (const cs of runList) {
  L.push('', '* ' + '='.repeat(70), '* ' + cs.id + (cs.source ? ' · ' + cs.source.title + ', ' + cs.source.where : cs.note ? ' · ' + cs.note.slice(0, 120) : ''), 'display as text _n "==== ' + cs.id + '"',
    'global GM26_LASTE ""', 'capture ereturn clear', 'capture estimates clear', 'set level 95');
  if (cs.data) { const file = path.basename(cs.data), url = /^https?:/.test(cs.data) ? cs.data : '';
    L.push('capture noisily gm26_use ' + q(file) + ' ' + q(url), 'if _rc file write gm26 "' + cs.id + '" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc\'" _n'); }
  else if (cs.csv && !/^z\n1\n?$/.test(cs.csv)) { csvFiles.push(cs); L.push('capture noisily import delimited using "data/' + cs.id + '.csv", clear asdouble varnames(1)', 'if _rc file write gm26 "' + cs.id + '" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc\'" _n'); }
  else L.push('clear');   // immediate commands (cii, prtesti, tabi …) need no data
  cs.commands.forEach((c0, k) => {
    // a page's code runs as a do-file of its own, so that loops and preserve … restore work and an error ends only that file
    if (c0.do) { const f = cs.id + '-' + k + '.do'; codeFiles.push([f, c0.do.replace(/\n*$/, '\n')]); L.push('display as text _n "#### ' + cs.id + ' step ' + k + '"', 'capture noisily do "code/' + f + '"', 'gm26_save "' + cs.id + '" ' + k + ' `=_rc\''); nCmd++; return; }
    const cmd = typeof c0 === 'string' ? c0 : c0.cmd, needs = typeof c0 === 'string' ? '' : c0.needs || '', g = needs === 'boottest' ? '$GM26_BT' : needs === 'stata18' ? '$GM26_V18' : '';
    L.push('display as text _n "#### ' + cs.id + ' step ' + k + '"');
    if (g) L.push('if ' + g + ' capture noisily ' + cmd, 'if ' + g + ' gm26_save "' + cs.id + '" ' + k + ' `=_rc\'', 'if !' + g + ' file write gm26 "' + cs.id + '" _tab "' + k + '" _tab "skip" _tab "' + needs + '" _tab "" _tab "" _n');
    else L.push('capture noisily ' + cmd, 'gm26_save "' + cs.id + '" ' + k + ' `=_rc\'');
    nCmd++;
  });
}
L.push('', 'file close gm26', 'log close gm26', 'display as result _n "Done: ' + runList.length + ' cases, ' + nCmd + ' commands. Please send ' + 'gm26_results' + SUF + '.txt and gm26_certify' + SUF + '.log' + '."');
const doText = (PART9 ? L.map(l => l.replace(/^gm26_save "/, 'capture noisily gm26_save "')) : L).join('\n') + '\n',   // part 9: a result that cannot be written does not stop the run
  doName = 'gm26_certify' + SUF + '.do';
fs.writeFileSync(path.join(HERE, doName), doText);
console.log(doName + ': ' + runList.length + ' cases, ' + nCmd + ' commands');
const out = process.argv.slice(2).find(a => !a.startsWith('--'));
if (out) {
  fs.mkdirSync(path.join(out, 'data'), { recursive: true });
  fs.writeFileSync(path.join(out, doName), doText);
  if (codeFiles.length) { fs.mkdirSync(path.join(out, 'code'), { recursive: true }); for (const [f, t] of codeFiles) fs.writeFileSync(path.join(out, 'code', f), t); }
  for (const cs of csvFiles) fs.writeFileSync(path.join(out, 'data', cs.id + '.csv'), cs.csv);
  fs.copyFileSync(path.join(HERE, PART9 ? 'README_part9.txt' : PART8 ? 'README_part8.txt' : PART7 ? 'README_part7.txt' : PART6 ? 'README_part6.txt' : PART5 ? 'README_part5.txt' : PART4 ? 'README_part4.txt' : PART3 ? 'README_part3.txt' : PART2 ? 'README_part2.txt' : 'README.txt'), path.join(out, 'README.txt'));
  let n = 0; const want = new Set(runList.filter(c => c.data).map(c => path.basename(c.data)));
  for (const f of want) { for (const src of [path.join(VAL, '.cache', f), path.join(HERE, 'data', f)]) if (fs.existsSync(src)) { fs.copyFileSync(src, path.join(out, 'data', f)); n++; break; } }
  console.log('pack in ' + out + ': ' + n + ' of ' + want.size + ' datasets included (the rest download in Stata)');
}
