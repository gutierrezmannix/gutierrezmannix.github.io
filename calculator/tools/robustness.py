"""Robustness check, build .126: Regression → 6 · Checks → Robustness.

  engine     src/wild-boot.mjs (the wild cluster restricted bootstrap) and src/robustness.mjs (robustnessTable, the
             model refitted with each kind of standard error) → the block "GM26 robustness engine" in engine.mjs
  component  src/robustness.js (rb* methods) → the block "GM26 robustness" before descFor(); the model context keeps
             the page's predictor builder (interactions included); the panel's settings are saved with the session.
             The panel itself and the check items are placed by src/regression-guide.js (rgStep6, rgStep4).
  template   src/robustness.css → the block "GM26 robustness" before the Regression tab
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
        raise RuntimeError(f'robustness: expected {count} anchor(s) for {what}, found {n}')
    return text.replace(old, new)


def integrate_engine(e):
    begin, end = '// GM26 robustness engine begin', '// GM26 robustness engine end'
    src = (ROOT / 'src' / 'wild-boot.mjs').read_text().rstrip() + '\n' + (ROOT / 'src' / 'robustness.mjs').read_text().rstrip()
    return _between(e, begin, end, begin + '\n' + src + '\n' + end, '// GM26 predict lab engine end', after=True)


def integrate_component(c):
    body = (ROOT / 'src' / 'robustness.js').read_text().rstrip()
    c = _between(c, '  // GM26 robustness begin', '  // GM26 robustness end', body, '  descFor() {')
    c = _one(c, "this._rgCtx = { mdl, bp, preds, ixIdx, yM, w: mdl === 'ols' ? w : wML, a, M, oneLabel, olLv, ixSig };",
             "this._rgCtx = { mdl, bp, preds, ixIdx, yM, w: mdl === 'ols' ? w : wML, a, M, oneLabel, olLv, ixSig, full: buildPreds };", 'model context')
    c = _one(c, '"corSel","pr","guideOn"', '"rb","corSel","pr","guideOn"', 'session keys', 2)
    return c


def integrate_template(t):
    b0, b1 = '<!-- GM26 robustness begin -->', '<!-- GM26 robustness end -->'
    css = ' '.join(l.strip() for l in (ROOT / 'src' / 'robustness.css').read_text().splitlines() if l.strip() and not l.strip().startswith('/*'))
    css = css.replace('}}', '} }').replace('{{', '{ {')
    return _between(t, b0, b1, b0 + '<style>' + css + '</style>' + b1, '<sc-if value="{{ isReg }}" hint-placeholder-val="{{ false }}">')
