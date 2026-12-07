# High-precision reference values (mpmath, 50-digit arithmetic, kept to 20 digits) for the distribution functions behind
# every p-value, critical value and confidence interval in the calculator (tests/distributions.test.mjs).
#   Rscript calculator/tests/r/dist-seeds.R seeds.json          # R's double-precision quantiles, only as starting points
#   python3 calculator/tests/r/dist-reference.py seeds.json calculator/tests/data/dist-reference.json
# Probabilities come from mpmath's incomplete beta / gamma functions; quantiles are refined from the seeds by Newton's
# method with the exact density until the step is below 1e-42 of the value, so they do not depend on R's accuracy.
import mpmath as mp, json, sys
mp.mp.dps = 50
S = lambda v: mp.nstr(v, 20, min_fixed=-mp.inf, max_fixed=mp.inf) if v != 0 else '0'
H = mp.mpf('0.5')
def I(a, b, x):   # regularized incomplete beta, with the complement where the series struggles
    a, b, x = mp.mpf(a), mp.mpf(b), mp.mpf(x)
    try: return mp.betainc(a, b, 0, x, regularized=True)
    except ValueError: return 1 - mp.betainc(b, a, 0, 1 - x, regularized=True)
def t2(t, df):  # two-sided P(|T| > t)
    t, df = mp.mpf(t), mp.mpf(df); return I(df/2, H, df/(df+t*t))
def z2(z): return mp.erfc(abs(mp.mpf(z))/mp.sqrt(2))
def chi2u(x, k): return mp.gammainc(mp.mpf(k)/2, mp.mpf(x)/2, mp.inf, regularized=True)
def Fu(F, a, b): F, a, b = mp.mpf(F), mp.mpf(a), mp.mpf(b); return I(b/2, a/2, b/(b+a*F))
SEEDS = json.load(open(sys.argv[1]))
def newton(F, dens, x0, target):
    x = mp.mpf(x0)
    for _ in range(30):
        step = (F(x) - target) / dens(x); x -= step
        if abs(step) < abs(x) * mp.mpf(10)**-42: break
    return x
def dt_(t, df): df = mp.mpf(df); return mp.gamma((df+1)/2) / (mp.sqrt(df*mp.pi) * mp.gamma(df/2)) * (1 + t*t/df)**(-(df+1)/2)
def dchi(x, k): k = mp.mpf(k); return mp.exp((k/2-1)*mp.log(x) - x/2 - (k/2)*mp.log(2) - mp.loggamma(k/2))
def dF(x, a, b): a, b = mp.mpf(a), mp.mpf(b); return mp.exp((a/2)*mp.log(a/b) + (a/2-1)*mp.log(x) - ((a+b)/2)*mp.log(1 + a*x/b) - (mp.loggamma(a/2) + mp.loggamma(b/2) - mp.loggamma((a+b)/2)))
def root(f, lo, hi):  # bisection to full precision (monotone f, f(lo) and f(hi) of opposite signs)
    lo, hi = mp.mpf(lo), mp.mpf(hi); flo = f(lo)
    for _ in range(400):
        mid = (lo+hi)/2; fm = f(mid)
        if (fm > 0) == (flo > 0): lo, flo = mid, fm
        else: hi = mid
        if hi - lo < abs(mid) * mp.mpf(10)**-45: break
    return (lo+hi)/2
out = {'z2': [], 't2': [], 'chi2u': [], 'Fu': [], 'qt2': [], 'qz': [], 'qchi2': [], 'qF': [], 'binom': [], 'pois': [], 'hyper': []}
for z in ['0.01', '0.1', '0.5', '1', '1.644853626951', '1.959963984540', '2.5', '3', '3.290526731492', '4', '5', '6', '8', '10', '15', '20', '30', '37']:
    out['z2'].append([z, S(z2(z))])
DFS = ['1', '2', '3', '4', '5', '7.3', '10', '24.62', '30', '100', '1000', '10000', '100000', '1000000']
for df in DFS:
    for t in ['0.01', '0.5', '1', '1.5', '2', '2.5', '3', '4', '5', '8', '12', '20', '50', '100', '1000']:
        out['t2'].append([t, df, S(t2(t, df))])
for k in ['1', '2', '3', '4', '5', '9', '10', '24', '50', '100', '500', '2000', '10000']:
    for x in ['0.001', '0.1', '0.5', '1', '2', '3.841458820694', '5', '10', '20', '50', '100', '200', '500', '1000', '3000', '12000']:
        out['chi2u'].append([x, k, S(chi2u(x, k))])
for a in ['1', '2', '3', '5', '10', '30']:
    for b in ['1', '2', '5', '10', '28.7', '30', '100', '1000', '100000']:
        for F in ['0.05', '0.5', '1', '2', '4', '10', '50', '500']:
            out['Fu'].append([F, a, b, S(Fu(F, a, b))])
for df in DFS:   # two-sided critical values: t with P(|T| > t) = alpha
    for al in ['0.2', '0.1', '0.05', '0.01', '0.001', '0.0001']:
        x0 = SEEDS['qt2'][al + '|' + df]
        out['qt2'].append([al, df, S(newton(lambda t: -t2(t, df), lambda t: 2*dt_(t, df), x0, -mp.mpf(al)))])
for p in ['1e-300', '1e-50', '1e-10', '0.0001', '0.001', '0.01', '0.025', '0.05', '0.1', '0.25', '0.5', '0.75', '0.9', '0.95', '0.975', '0.99', '0.999', '0.9999']:
    x0 = SEEDS['qz'][p]
    out['qz'].append([p, S(x0 if p == '0.5' else newton(lambda x: mp.erfc(-x/mp.sqrt(2))/2, lambda x: mp.npdf(x), x0, mp.mpf(p)))])
for k in ['1', '2', '3', '5', '10', '30', '100', '1000']:
    for p in ['0.001', '0.025', '0.05', '0.5', '0.95', '0.975', '0.999']:
        x0 = SEEDS['qchi2'][p + '|' + k]
        out['qchi2'].append([p, k, S(newton(lambda x: 1 - chi2u(x, k), lambda x: dchi(x, k), x0, mp.mpf(p)))])
for a in ['1', '2', '3', '5', '10']:
    for b in ['2', '5', '10', '30', '100', '1000']:
        for p in ['0.9', '0.95', '0.99', '0.999']:
            x0 = SEEDS['qF'][p + '|' + a + '|' + b]
            out['qF'].append([p, a, b, S(newton(lambda F: 1 - Fu(F, a, b), lambda F: dF(F, a, b), x0, mp.mpf(p)))])
for n, p in [(10, '0.5'), (20, '0.3'), (50, '0.1'), (100, '0.5'), (500, '0.02'), (1000, '0.5')]:
    P = mp.mpf(p)
    for k in sorted(set([0, 1, n//10, n//4, n//2, 3*n//4, n-1, n])):
        cdf = mp.fsum(mp.binomial(n, j) * P**j * (1-P)**(n-j) for j in range(0, k+1))
        out['binom'].append([k, n, p, S(cdf)])
for lam in ['0.5', '3', '10', '50', '200']:
    L = mp.mpf(lam)
    for k in [0, 1, 2, 5, 10, 20, 50, 100, 250]:
        out['pois'].append([k, lam, S(mp.fsum(mp.exp(-L) * L**j / mp.factorial(j) for j in range(0, k+1)))])
for x, r, b, n in [(0, 5, 5, 5), (2, 5, 5, 5), (3, 10, 20, 8), (12, 30, 40, 20), (1, 3, 100, 10), (50, 100, 100, 100), (7, 12, 9, 10)]:
    out['hyper'].append([x, r, b, n, S(mp.binomial(r, x) * mp.binomial(b, n - x) / mp.binomial(r + b, n))])
json.dump(out, open(sys.argv[2], 'w'), indent=0)
print({k: len(v) for k, v in out.items()})
