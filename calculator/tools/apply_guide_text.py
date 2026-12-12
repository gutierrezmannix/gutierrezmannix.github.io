"""build .133: give each Tests-menu method its own Help text and a Stata manual link (src/analysis-guide-text.json).
Fields per method: question, when to use it, how to read it, an example, the Stata command, the Stata manual entry."""
import json
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
def entry_name(slug):
    for pre, book in (('pss-2', 'PSS-2'), ('pss-3', 'PSS-3'), ('lasso', 'LASSO'), ('svy', 'SVY'), ('mv', 'MV'), ('ts', 'TS'), ('xt', 'XT'), ('me', 'ME'), ('st', 'ST'), ('mi', 'MI'), ('d', 'D'), ('r', 'R')):
        if slug.startswith(pre): return '[' + book + '] ' + slug[len(pre):]
    return slug
# Stata manual entries for the core Help pages (already used elsewhere in the calculator's links)
CORE = {'univariate': 'rsummarize', 'ttest-groups': 'rttest', 'ttest-value': 'rttest', 'ttest-paired': 'rttest', 'anova': 'roneway',
        'chi-square': 'rtabulatetwoway', 'pearson': 'rcorrelate', 'spearman': 'rspearman', 'ols': 'rregress', 'logistic': 'rlogit',
        'ordinal': 'rologit', 'poisson': 'rpoisson', 'time-series': 'tstsset', 'cfa': 'sem', 'sem': 'sem', 'alpha': 'mvalpha'}
def apply(entries):
    for e in entries:
        slug = CORE.get(e['id'])
        if slug and not any('stata.com' in s.get('url', '') for s in e.get('sources', [])):
            e['sources'] = [{'label': 'Stata manual ' + (entry_name(slug) if slug != 'sem' else '[SEM]'), 'url': 'https://www.stata.com/manuals/' + slug + '.pdf'}] + e.get('sources', [])
    text = json.loads((ROOT / 'src/analysis-guide-text.json').read_text())
    for e in entries:
        k = e['id'][len('advanced-'):] if e['id'].startswith('advanced-') else None
        if k not in text: continue
        q, use, read, ex, cmd, slug = text[k]
        e['question'] = q; e['read'] = read; e['example'] = ex
        e['use'] = use + (' In Stata: ' + cmd if not cmd.startswith('*') else ' Stata: ' + cmd.lstrip('* ').strip())
        e['stata'] = cmd
        src = [s for s in e.get('sources', []) if 'stata.com' not in s.get('url', '')]
        if slug: src.insert(0, {'label': 'Stata manual ' + entry_name(slug), 'url': 'https://www.stata.com/manuals/' + slug + '.pdf'})
        e['sources'] = src
    return entries
if __name__ == '__main__':
    p = ROOT / 'src/model-guide.json'
    d = apply(json.loads(p.read_text()))
    p.write_text(json.dumps(d, ensure_ascii=False, indent=2) + '\n'); print(sum(1 for e in d if e.get('stata')), 'methods with Stata text')
