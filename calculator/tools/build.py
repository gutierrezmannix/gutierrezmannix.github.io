#!/usr/bin/env python3
"""Build calculator/index.html from its sources.

    python3 calculator/tools/build.py            build index.html and version.json
    python3 calculator/tools/build.py --check    exit 1 if index.html or src/app/* are out of date
    python3 calculator/tools/build.py --extract  recreate src/app/ from the current index.html (recovery only)

index.html is a build output: a single self-contained page (it works offline and from a downloaded copy).
Everything in it comes from files in this repository:

  src/app/page.html        the outer page and its unpacking loader
  src/app/template.html    the page template (the component is inserted at @@COMPONENT@@)
  src/app/component.js     the page logic (one React class component)
  src/app/engine.mjs       the statistics engine: parsing, statistics, charts
  src/app/assets.json      the order and type of every embedded asset
  src/app/embedded/        fonts, React, the design-system runtime, the world map (stored exactly as embedded)
  src/app/ext_resources.json
  src/engine/**/*.mjs     the analysis engine of the Tests menu (validated against R; bundled with Node)
  src/*.js, *.mjs, *.css   feature modules; the tools/*.py integrators copy them into the blocks marked
                           "GM26 … begin" / "GM26 … end" in component.js, template.html and engine.mjs
  src/lemmas/*.json.gz     lemma tables, embedded in a compact form (see compact_lemmas)
  src/maps/*.json.gz       built-in maps (tools/maps/), embedded as modules the page loads with import() when needed

The build runs every integrator, writes the result back to src/app/ (so src/app always shows exactly what the
page runs) and packs index.html. Edit code outside the marked blocks in src/app/*; edit code inside a block in
the module it names (src/…), because the next build copies the module over the block.
"""
import base64
import gzip
import json
import re
import sys
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
sys.path.insert(0, str(TOOLS))
ROOT = TOOLS.parent
APP = ROOT / 'src' / 'app'
PAGE = ROOT / 'index.html'
ENGINE = '7f0c6180-e6c1-4faf-bd4a-6b2fddc15715'
BUILD = '2026-12-28.163'
LANGS = ['es', 'en', 'pt', 'fr']
SCRIPT = r'<script type="__bundler/{}">(.*?)</script>'
COMPONENT = re.compile(r'(<script type="text/x-dc"[^>]*>)(.*?)(</script>)', re.S)


# ---------- reading and writing the packed page ----------
def unpack(h):
    """index.html → its parts (the shell keeps placeholders where the packed scripts were)."""
    parts = {}
    for key in ('manifest', 'template', 'ext_resources'):
        m = re.search(SCRIPT.format(key), h, re.S)
        parts[key] = m
    manifest = json.loads(parts['manifest'][1])
    template = json.loads(parts['template'][1])
    ext = json.loads(parts['ext_resources'][1])
    shell = h
    for key, ph in sorted([('manifest', '@@MANIFEST@@'), ('template', '@@TEMPLATE@@'), ('ext_resources', '@@EXT@@')], key=lambda kv: -parts[kv[0]].start(1)):
        m = parts[key]
        shell = shell[:m.start(1)] + ph + shell[m.end(1):]
    return shell, manifest, template, ext


def pack(shell, manifest, template, ext):
    h = shell
    h = h.replace('@@MANIFEST@@', '\n' + json.dumps(manifest, separators=(',', ':')) + '\n  ', 1)
    h = h.replace('@@EXT@@', '\n' + json.dumps(ext, separators=(',', ':')) + '\n  ', 1)
    h = h.replace('@@TEMPLATE@@', json.dumps(template, ensure_ascii=False).replace('</', '<\\/'), 1)
    return h


def split_component(template):
    m = COMPONENT.search(template)
    return template[:m.start(2)] + '@@COMPONENT@@' + template[m.end(2):], m[2]


def join_component(template, component):
    if template.count('@@COMPONENT@@') != 1:
        raise RuntimeError('build: src/app/template.html must contain @@COMPONENT@@ once')
    return template.replace('@@COMPONENT@@', component)


# ---------- lemma tables ----------
def gz(data, **kw):
    """gzip with a fixed header: mtime 0 and OS byte 255 ("unknown"). Python versions write different OS bytes
    (3.11 writes 3, later versions 255), which would make the same sources pack to a different index.html."""
    out = bytearray(gzip.compress(data, mtime=0, **kw))
    out[9] = 255
    return bytes(out)


def compact_lemmas(raw_gz):
    """spaCy lemma lookup (JSON word → lemma or [lemmas]) → the map the page uses, in a compact text form.

    The page lower-cases each word and keeps the first lemma; later words win on a clash (JSON order). That map is
    resolved here, sorted, and written one word per line: one character for how many leading characters the word
    shares with the previous word (chr(48 + k)), the rest of the word, a tab, then one character for how many
    characters to drop from the end of the word (chr(48 + n)) and the text to add. "0" alone means lemma = word.
    """
    obj = json.loads(gzip.decompress(raw_gz))
    resolved = {}
    for k, v in obj.items():
        resolved[k.lower()] = v[0] if isinstance(v, list) else v
    lines, prev = [], ''
    for w in sorted(resolved):
        lem = resolved[w]
        if '\t' in w or '\n' in w or '\n' in lem:
            raise RuntimeError('build: lemma entry with a tab or newline: ' + repr(w))
        k = 0
        while k < min(len(w), len(prev), 70) and w[k] == prev[k]:
            k += 1
        p = 0
        while p < min(len(w), len(lem)) and w[p] == lem[p]:
            p += 1
        if len(w) - p > 70:
            raise RuntimeError('build: lemma rule too long for ' + repr(w))
        lines.append(chr(48 + k) + w[k:] + '\t' + chr(48 + len(w) - p) + lem[p:])
        prev = w
    return gz('\n'.join(lines).encode(), compresslevel=9)


# ---------- src/app ----------
def extract(h=None):
    """Write src/app/ from a packed index.html."""
    h = h if h is not None else PAGE.read_text()
    shell, manifest, template, ext = unpack(h)
    template, component = split_component(template)
    (APP / 'embedded').mkdir(parents=True, exist_ok=True)
    assets = []
    for uid, a in manifest.items():
        if uid == ENGINE:
            assets.append({'uuid': uid, 'source': 'engine', 'mime': a['mime']})
            (APP / 'engine.mjs').write_text(gzip.decompress(base64.b64decode(a['data'])).decode())
            continue
        lang = next((x['id'][6:] for x in ext if x.get('uuid') == uid and str(x.get('id', '')).startswith('lemma_')), None)
        if lang:
            assets.append({'uuid': uid, 'source': 'lemma', 'lang': lang, 'mime': a['mime']})
            continue
        ext_name = {'font/woff2': '.woff2', 'application/javascript': '.js.gz', 'text/javascript': '.js.gz'}.get(a['mime'], '.bin')
        if not a.get('compressed'):
            ext_name = {'font/woff2': '.woff2'}.get(a['mime'], '.bin')
        f = 'embedded/' + uid + ext_name
        (APP / f).write_bytes(base64.b64decode(a['data']))
        assets.append({'uuid': uid, 'source': 'file', 'file': f, 'mime': a['mime'], 'compressed': a.get('compressed', False)})
    (APP / 'page.html').write_text(shell)
    (APP / 'template.html').write_text(template)
    (APP / 'component.js').write_text(component)
    (APP / 'assets.json').write_text(json.dumps(assets, indent=1) + '\n')
    (APP / 'ext_resources.json').write_text(json.dumps(ext, indent=1) + '\n')


def load_app():
    shell = (APP / 'page.html').read_text()
    template = (APP / 'template.html').read_text()
    component = (APP / 'component.js').read_text()
    engine = (APP / 'engine.mjs').read_text()
    assets = json.loads((APP / 'assets.json').read_text())
    ext = json.loads((APP / 'ext_resources.json').read_text())
    return shell, template, component, engine, assets, ext


# ---------- the build ----------
def integrate(template, component, engine):
    """Every integrator, in order. Each one is idempotent: re-running it on its own output changes nothing."""
    import text_lab, breakdown, net_lab, data_edit, chart_builder, analysis_suite, console_stata, map_lab, intro_page, compare_means, regression_guide, predict_lab, console_page, robustness, diagnostics, shell_themes
    text_lab.BUILD = BUILD
    full = join_component(template, component)
    m = COMPONENT.search(full)
    c = m[2]
    # GM26 .70: the chart-suite and time-series method blocks follow their src files too (their full integrators live in
    # tools/build_time_series.py; only the method blocks are refreshed here)
    # GM26 .109: and the scrolling Data Editor (src/browse-scroll.js, its CSS in the fluid-workspace block)
    # build .144: and the Plots pane's editor (src/plot-editor.js); build .145: the console's data commands (src/console-data.js);
    # build .147: the refused Tests ▾ pages' commands (src/console-tests.js); build .150: power and ciwidth (src/console-power.js);
    # build .152: lincom, tnbreg, tpoisson, roctab, brier and mkspline (src/console-models.js); build .153: tables and
    # descriptives (src/console-tables.js)
    for f, b0, b1 in (('chart-suite.js', '  // GM26 chart suite begin', '  // GM26 chart suite end'), ('ts-simple.js', '  // GM26 time-series setup begin', '  // GM26 time-series setup end'), ('browse-scroll.js', '  // GM26 scrolling browser begin', '  // GM26 scrolling browser end'), ('plot-editor.js', '  // GM26 plot editor begin', '  // GM26 plot editor end'), ('console-data.js', '  // GM26 console data begin', '  // GM26 console data end'), ('console-tests.js', '  // GM26 console tests begin', '  // GM26 console tests end'), ('console-power.js', '  // GM26 console power begin', '  // GM26 console power end'), ('console-models.js', '  // GM26 console models begin', '  // GM26 console models end'), ('console-tables.js', '  // GM26 console tables begin', '  // GM26 console tables end'),
    ('console-iv.js', '  // GM26 console iv begin', '  // GM26 console iv end'),   # build .160
    ('console-me.js', '  // GM26 console mixed models begin', '  // GM26 console mixed models end'),   # build .162
    ('console-nt.js', '  // GM26 console more tests begin', '  // GM26 console more tests end'),   # build .162
    ('console-lm.js', '  // GM26 console lm begin', '  // GM26 console lm end'),   # build .162
                      # build .155: panel data (xtreg and what follows it; xtsum …, xtpcse; xtlogit …)
                      ('console-xt.js', '  // GM26 console panel begin', '  // GM26 console panel end'), ('console-xtd.js', '  // GM26 console panel data begin', '  // GM26 console panel data end'), ('console-xtl.js', '  // GM26 console panel limited begin', '  // GM26 console panel limited end'),
                      # build .158: the R code beside the console's commands
                      ('console-r.js', '  // GM26 console R code begin', '  // GM26 console R code end'),
                      # build .153: these two were not refreshed, so an edit to the first never reached the page
                      ('stata-output.js', '  // GM26 Stata output order begin', '  // GM26 Stata output order end'), ('sem-run.js', '  // GM26 SEM run begin', '  // GM26 SEM run end')):
        body = (ROOT / 'src' / f).read_text().rstrip()
        if b0 in c and b1 in c:
            c = re.sub(re.escape(b0) + '.*?' + re.escape(b1), lambda _: body, c, count=1, flags=re.S)
    # build .133: the Help guide data (src/model-guide.json, with src/analysis-guide-text.json applied) is refreshed here too
    b0, b1 = '  // GM26 model guide methods begin', '  // GM26 model guide methods end'
    if b0 in c and b1 in c:
        from apply_guide_text import apply as guide_text
        gdata = guide_text(json.loads((ROOT / 'src' / 'model-guide.json').read_text()))
        gbody = (ROOT / 'src' / 'model-guide.js').read_text().rstrip().replace('__MODEL_GUIDE_DATA__', json.dumps(gdata, ensure_ascii=False, separators=(',', ':')))
        c = re.sub(re.escape(b0) + '.*?' + re.escape(b1), lambda _: gbody, c, count=1, flags=re.S)
    c = text_lab.integrate_component(c)
    c = breakdown.integrate_component(c)
    c = net_lab.integrate_component(c)
    c = data_edit.integrate_component(c)
    c = chart_builder.integrate_component(c)
    c = map_lab.integrate_component(c)
    c = analysis_suite.integrate_component(c)
    c = console_stata.integrate_component(c)
    c = intro_page.integrate_component(c)
    c = compare_means.integrate_component(c)
    c = regression_guide.integrate_component(c)
    c = predict_lab.integrate_component(c)
    c = console_page.integrate_component(c)
    c = robustness.integrate_component(c)
    c = diagnostics.integrate_component(c)
    c = shell_themes.integrate_component(c)
    full = full[:m.start(2)] + c + full[m.end(2):]
    t = text_lab.integrate_template(full)
    t = breakdown.integrate_template(t)
    t = net_lab.integrate_template(t)
    t = data_edit.integrate_template(t)
    t = chart_builder.integrate_template(t)
    t = map_lab.integrate_template(t)
    t = analysis_suite.integrate_template(t)
    t = intro_page.integrate_template(t)
    t = compare_means.integrate_template(t)
    t = regression_guide.integrate_template(t)
    t = predict_lab.integrate_template(t)
    t = console_page.integrate_template(t)
    t = robustness.integrate_template(t)
    t = diagnostics.integrate_template(t)
    t = shell_themes.integrate_template(t)
    fw0, fw1 = '<!-- GM26 fluid workspace begin -->', '<!-- GM26 fluid workspace end -->'
    if fw0 in t and fw1 in t:
        css = (ROOT / 'src' / 'browse-scroll.css').read_text()
        t = re.sub(re.escape(fw0) + '.*?' + re.escape(fw1), lambda _: fw0 + '<style>' + css + '</style>' + fw1, t, count=1, flags=re.S)
    t = re.sub(r'2026-1[0-2]-\d{2}\.\d+', BUILD, t)
    e = text_lab.integrate_engine(engine)
    e = net_lab.integrate_engine(e)
    e = chart_builder.integrate_engine(e)
    e = predict_lab.integrate_engine(e)
    e = robustness.integrate_engine(e)
    e = diagnostics.integrate_engine(e)
    e = sync_analysis_engine(e)
    # build .148: the time-series engine modules follow their src files too (the calendar setup and the text dates)
    for f, b0, b1 in (('time-series-setup.mjs', '// GM26 time-series module begin', '// GM26 time-series module end'), ('ts-dates.mjs', '// GM26 time-series dates begin', '// GM26 time-series dates end')):
        body = (ROOT / 'src' / f).read_text()
        if b0 in e and b1 in e:
            e = re.sub(re.escape(b0) + '.*?' + re.escape(b1), lambda _: b0 + '\n' + body + '\n' + b1, e, count=1, flags=re.S)
    template, component = split_component(t)
    return template, component, e


def sync_analysis_engine(e):
    """The R-validated analysis engine (src/engine/**/*.mjs, bundled by tools/engine/bundle.mjs) replaces its block in place."""
    import analysis_engine
    a = e.index(analysis_engine.BEGIN)
    b = e.index(analysis_engine.END, a) + len(analysis_engine.END)
    return e[:a] + analysis_engine.integrate_engine('').strip() + e[b:]


# build .151: a colour written as #194F39 in the page's styles could not be changed by a palette or a theme, so some text
# stayed dark on the dark ones. On the way into index.html every such colour becomes var(--c194F39,#194F39): without a
# palette it is the same colour as before. What must keep its colour whatever the theme is listed in KEEP_COLOUR: the
# site's own bar, colour pickers, the white ground of drawings, and small parts that bring both their text and ground.
KEEP_COLOUR = re.compile(r'data-gm-theme|data-gm-charts|site-back|mf-ginkgo|type=color|\.tl-svg|cm-charts figure|\.nl-map|\.pe-preview|\.mf-zoom-stage|\.cr-scale|\.cr-cell|\.tl-code|\.mf-tip|\.mf-badge|\.mf-plotnew')
_THEMED_PROP = re.compile(r'^\s*(color|background(-color)?|border(-(top|right|bottom|left|block|inline))?(-color)?|outline(-color)?|box-shadow|scrollbar-color)\s*:')


def themed_colours(template):
    """→ the template with the fixed colours of its <style> blocks as page colours, and the set of those colours."""
    used = set()

    def token(m):
        if m.group(1):
            return m.group(0)
        h = m.group(2).upper()
        h = ''.join(c * 2 for c in h) if len(h) == 3 else h
        used.add(h)
        return f'var(--c{h},#{h})'

    def rule(m):
        sel = re.sub(r'/\*.*?\*/', '', m.group(1), flags=re.S)
        if KEEP_COLOUR.search(sel) or sel.strip() == ':root':
            return m.group(0)
        decls = re.split(r';(?![^()]*\))', m.group(2))
        return m.group(1) + '{' + ';'.join(re.sub(r'(var\([^()]*\))|#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})(?![0-9A-Fa-f])', token, d) if _THEMED_PROP.match(re.sub(r'/\*.*?\*/', '', d, flags=re.S)) else d for d in decls) + '}'

    def sheet(m):
        css, out, i = m.group(2), [], 0
        # what is printed stays dark on white
        for p in re.finditer(r'@media print\s*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}', css):
            out += [re.sub(r'([^{}]+)\{([^{}]*)\}', rule, css[i:p.start()]), p.group(0)]
            i = p.end()
        return m.group(1) + ''.join(out) + re.sub(r'([^{}]+)\{([^{}]*)\}', rule, css[i:]) + m.group(3)

    page = re.sub(r'(<style[^>]*>)(.*?)(</style>)', sheet, template, flags=re.S)
    return page, used | set(re.findall(r'var\(--c([0-9A-F]{6})\b', page))


def palette_hexes(component, used):
    """The component recolours the colours in DL_HEX: add the ones found in the styles."""
    m = re.search(r'const DL_HEX = (\[[^\]]*\]);', component)
    have = json.loads(m.group(1))
    used = used | set(re.findall(r'var\(--c([0-9A-F]{6})\b', component))
    return component[:m.start(1)] + json.dumps(have + sorted(used - set(have)), separators=(',', ':')) + component[m.end(1):]


def build():
    shell, template, component, engine, assets, ext = load_app()
    template, component, engine = integrate(template, component, engine)
    manifest = {}
    for a in assets:
        uid = a['uuid']
        if a['source'] == 'engine':
            manifest[uid] = {'mime': a['mime'], 'compressed': True, 'data': base64.b64encode(gz(engine.encode())).decode()}
        elif a['source'] == 'json-module':
            # a gzipped JSON file in the repository (e.g. src/maps/*.json.gz), loaded by the page with import()
            js = b'export default ' + gzip.decompress((ROOT / a['file']).read_bytes()) + b';'
            manifest[uid] = {'mime': 'application/javascript', 'compressed': True, 'data': base64.b64encode(gz(js, compresslevel=9)).decode()}
        elif a['source'] == 'lemma':
            data = compact_lemmas((ROOT / 'src' / 'lemmas' / f"{a['lang']}_lemma_lookup.json.gz").read_bytes())
            manifest[uid] = {'mime': a['mime'], 'compressed': False, 'data': base64.b64encode(data).decode()}
        else:
            entry = {'mime': a['mime'], 'compressed': a['compressed'], 'data': base64.b64encode((APP / a['file']).read_bytes()).decode()}
            manifest[uid] = entry
    page_template, used = themed_colours(template)
    h = pack(shell, manifest, join_component(page_template, palette_hexes(component, used)), ext)
    h = re.sub(r'2026-1[0-2]-\d{2}\.\d+', BUILD, h)
    return h, template, component, engine


def outputs():
    h, template, component, engine = build()
    return {
        PAGE: h,
        ROOT / 'version.json': json.dumps({'build': BUILD}) + '\n',
        APP / 'template.html': template,
        APP / 'component.js': component,
        APP / 'engine.mjs': engine,
    }


def main(argv=None):
    argv = sys.argv[1:] if argv is None else argv
    if '--extract' in argv:
        extract()
        print('Extracted src/app/ from index.html')
        return 0
    out = outputs()
    if '--check' in argv:
        stale = [str(p.relative_to(ROOT)) for p, text in out.items() if not p.exists() or p.read_text() != text]
        if stale:
            print('Out of date (run python3 calculator/tools/build.py):', ', '.join(stale))
            return 1
        print('index.html and src/app are up to date with the sources')
        return 0
    for p, text in out.items():
        if not p.exists() or p.read_text() != text:
            p.write_text(text)
    h = out[PAGE]
    print('Built GM 26.11', BUILD, f'({len(h.encode()) / 1048576:.1f} MB)')
    return 0


if __name__ == '__main__':
    sys.exit(main())
