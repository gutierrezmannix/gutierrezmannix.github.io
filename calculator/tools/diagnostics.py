"""Regression diagnostics, build .130: the console's estat hettest / szroeter / ovtest / imtest, predict's influence
statistics, dfbeta, linktest, estimates store and lrtest, rvfplot / lvr2plot / avplot; Regression → 6 · Checks.

  engine     src/diagnostics.mjs → the block "GM26 diagnostics engine" in engine.mjs (after the robustness engine)
  component  src/diagnostics.js (dg* methods) → the block "GM26 diagnostics" before descFor(); the console routes the
             commands to it (src/console-post.js, ceRun) and the Regression steps show its panel (rgStep6)
  template   src/diagnostics.css → the block "GM26 diagnostics" before the Regression tab
Called from tools/build.py. Idempotent.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def _between(text, begin, end, body, anchor, after=False):
    if begin in text:
        a = text.index(begin)
        b = text.index(end, a) + len(end)
        return text[:a] + body + text[b:]
    i = text.index(anchor)
    if after:
        i += len(anchor)
        return text[:i] + '\n' + body + text[i:]
    return text[:i] + body + '\n' + text[i:]


def _one(text, old, new, what, count=1):
    if new in text:
        return text
    n = text.count(old)
    if n != count:
        raise RuntimeError(f'diagnostics: expected {count} anchor(s) for {what}, found {n}')
    return text.replace(old, new)


def integrate_engine(e):
    begin, end = '// GM26 diagnostics engine begin', '// GM26 diagnostics engine end'
    src = (ROOT / 'src' / 'diagnostics.mjs').read_text().rstrip()
    return _between(e, begin, end, begin + '\n' + src + '\n' + end, '// GM26 robustness engine end', after=True)


def integrate_component(c):
    body = (ROOT / 'src' / 'diagnostics.js').read_text().rstrip()
    c = _between(c, '  // GM26 diagnostics begin', '  // GM26 diagnostics end', body, '  descFor() {')
    c = _one(c, '"rb","corSel","pr","guideOn"', '"dg","rb","corSel","pr","guideOn"', 'session keys', 2)
    return c


def integrate_template(t):
    b0, b1 = '<!-- GM26 diagnostics begin -->', '<!-- GM26 diagnostics end -->'
    css = ' '.join(l.strip() for l in (ROOT / 'src' / 'diagnostics.css').read_text().splitlines() if l.strip() and not l.strip().startswith('/*'))
    css = css.replace('}}', '} }').replace('{{', '{ {')
    return _between(t, b0, b1, b0 + '<style>' + css + '</style>' + b1, '<sc-if value="{{ isReg }}" hint-placeholder-val="{{ false }}">')
