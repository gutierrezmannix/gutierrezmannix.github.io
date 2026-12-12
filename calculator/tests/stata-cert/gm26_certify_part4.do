* GM26 calculator — the Stata check, generated for build 2026-12-12.134 by tests/stata-cert/make-pack.mjs
* Runs the calculator's 262 validation cases (the Stata manuals' examples) and 8 extra cases in Stata,
* and saves every result each command leaves in e() and r() at full precision. See README.txt.
* It creates two files in this folder: gm26_results.txt and gm26_certify.log. Nothing else on the computer changes.
clear all
set more off
set linesize 80
set graphics off
capture log close gm26
log using gm26_certify_part4.log, text replace name(gm26)
capture file close gm26
file open gm26 using gm26_results_part4.txt, write text replace
file write gm26 "case" _tab "step" _tab "kind" _tab "name" _tab "hex" _tab "value" _n
file write gm26 "about" _tab "-9" _tab "stata" _tab "version" _tab "" _tab "`c(stata_version)'" _n
file write gm26 "about" _tab "-9" _tab "stata" _tab "flavor" _tab "" _tab "`c(flavor)' `c(os)' `c(born_date)'" _n
file write gm26 "about" _tab "-9" _tab "stata" _tab "run" _tab "" _tab "`c(current_date)' `c(current_time)'" _n
file write gm26 "about" _tab "-9" _tab "calculator" _tab "build" _tab "" _tab "2026-12-12.134" _n
* boottest (Roodman; ssc install boottest) and wildbootstrap (Stata 18 and later) are used if available
capture which boottest
global GM26_BT = (_rc == 0)
global GM26_V18 = (c(stata_version) >= 18)
* boottest's compiled Mata library may be for a newer Stata (StataNow): check that it loads (build .128)
if $GM26_BT {
    capture mata: mata which boottest_stata()
    if _rc {
        global GM26_BT 0
        display as error _n "boottest is installed, but its compiled library is for StataNow 19.5. To rebuild it for this Stata, type" _n "    findfile boottest.mata" _n `"    do "\`r(fn)'""' _n "and run this file again. (Its steps are skipped.)" _n
    }
}
else display as error _n "boottest is not installed (type  ssc install boottest ): its steps are skipped." _n
file write gm26 "about" _tab "-9" _tab "stata" _tab "boottest" _tab "" _tab "$GM26_BT" _n

* the data: the copy in data/ if there is one, else from stata-press.com
capture program drop gm26_use
program define gm26_use
    args file url
    capture confirm file "data/`file'"
    if !_rc {
        use "data/`file'", clear
    }
    else {
        use "`url'", clear
    }
end

* every result of the step: e() when it is new (scalars, e(b) and the standard errors), r() scalars and matrices
capture program drop gm26_save
program define gm26_save
    args case step rc
    if `rc' {
        file write gm26 "`case'" _tab "`step'" _tab "error" _tab "rc" _tab "" _tab "`rc'" _n
        exit
    }
    if `"`e(cmdline)'"' != "" & `"`e(cmdline)'"' != `"$GM26_LASTE"' {
        global GM26_LASTE `"`e(cmdline)'"'
        file write gm26 "`case'" _tab "`step'" _tab "e" _tab "cmd" _tab "" _tab "`e(cmd)'" _n
        local es : e(scalars)
        foreach s of local es {
            file write gm26 "`case'" _tab "`step'" _tab "e" _tab "`s'" _tab %21x (e(`s')) _tab %24.0g (e(`s')) _n
        }
        capture confirm matrix e(b)
        if !_rc {
            tempname B V
            matrix `B' = e(b)
            local cn : colfullnames `B'
            local hasV 0
            capture confirm matrix e(V)
            if !_rc {
                matrix `V' = e(V)
                local hasV 1
            }
            local j 0
            foreach n of local cn {
                local ++j
                file write gm26 "`case'" _tab "`step'" _tab "b" _tab "`n'" _tab %21x (`B'[1,`j']) _tab %24.0g (`B'[1,`j']) _n
                if `hasV' {
                    file write gm26 "`case'" _tab "`step'" _tab "se" _tab "`n'" _tab %21x (sqrt(`V'[`j',`j'])) _tab %24.0g (sqrt(`V'[`j',`j'])) _n
                }
            }
        }
    }
    local rs : r(scalars)
    foreach s of local rs {
        file write gm26 "`case'" _tab "`step'" _tab "r" _tab "`s'" _tab %21x (r(`s')) _tab %24.0g (r(`s')) _n
    }
    local rm : r(matrices)
    foreach m of local rm {
        tempname M
        matrix `M' = r(`m')
        local rn : rowfullnames `M'
        local cn : colfullnames `M'
        local nr = rowsof(`M')
        local nc = colsof(`M')
        forvalues i = 1/`nr' {
            local a : word `i' of `rn'
            forvalues j = 1/`nc' {
                local c : word `j' of `cn'
                file write gm26 "`case'" _tab "`step'" _tab "r(`m')" _tab "`a'|`c'" _tab %21x (`M'[`i',`j']) _tab %24.0g (`M'[`i',`j']) _n
            }
        }
    }
end


* ======================================================================
* TS-1 · Build .134, part-4 run: the time-series commands now run in the console (tsset, L. F. D. S. operators, newey, prais, ari
display as text _n "==== TS-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/TS-1.csv", clear asdouble varnames(1)
if _rc file write gm26 "TS-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### TS-1 step 0"
capture noisily tsset t
gm26_save "TS-1" 0 `=_rc'
display as text _n "#### TS-1 step 1"
capture noisily regress y L.y x L.x
gm26_save "TS-1" 1 `=_rc'
display as text _n "#### TS-1 step 2"
capture noisily estat dwatson
gm26_save "TS-1" 2 `=_rc'
display as text _n "#### TS-1 step 3"
capture noisily regress y L(1/2).y D.x
gm26_save "TS-1" 3 `=_rc'
display as text _n "#### TS-1 step 4"
capture noisily newey y x, lag(3)
gm26_save "TS-1" 4 `=_rc'
display as text _n "#### TS-1 step 5"
capture noisily newey y L.y x, lag(2)
gm26_save "TS-1" 5 `=_rc'
display as text _n "#### TS-1 step 6"
capture noisily prais y x
gm26_save "TS-1" 6 `=_rc'
display as text _n "#### TS-1 step 7"
capture noisily prais y x, corc
gm26_save "TS-1" 7 `=_rc'
display as text _n "#### TS-1 step 8"
capture noisily prais y x, twostep
gm26_save "TS-1" 8 `=_rc'
display as text _n "#### TS-1 step 9"
capture noisily dfuller y
gm26_save "TS-1" 9 `=_rc'
display as text _n "#### TS-1 step 10"
capture noisily dfuller y, lags(2) trend regress
gm26_save "TS-1" 10 `=_rc'
display as text _n "#### TS-1 step 11"
capture noisily dfuller y, drift
gm26_save "TS-1" 11 `=_rc'
display as text _n "#### TS-1 step 12"
capture noisily dfuller y, noconstant
gm26_save "TS-1" 12 `=_rc'
display as text _n "#### TS-1 step 13"
capture noisily dfuller D.y, lags(1)
gm26_save "TS-1" 13 `=_rc'
display as text _n "#### TS-1 step 14"
capture noisily corrgram y, lags(10)
gm26_save "TS-1" 14 `=_rc'
display as text _n "#### TS-1 step 15"
capture noisily corrgram x, lags(4) noplot
gm26_save "TS-1" 15 `=_rc'
display as text _n "#### TS-1 step 16"
capture noisily arima y x, ar(1)
gm26_save "TS-1" 16 `=_rc'
display as text _n "#### TS-1 step 17"
capture noisily arima y, arima(1,0,1)
gm26_save "TS-1" 17 `=_rc'
display as text _n "#### TS-1 step 18"
capture noisily arima y x, arima(1,1,1)
gm26_save "TS-1" 18 `=_rc'
display as text _n "#### TS-1 step 19"
capture noisily arima D.y, ar(1 2) ma(1) noconstant vce(oim)
gm26_save "TS-1" 19 `=_rc'
display as text _n "#### TS-1 step 20"
capture noisily var y x
gm26_save "TS-1" 20 `=_rc'
display as text _n "#### TS-1 step 21"
capture noisily var y x, lags(1/3) small dfk
gm26_save "TS-1" 21 `=_rc'
display as text _n "#### TS-1 step 22"
capture noisily generate ly = L.y
gm26_save "TS-1" 22 `=_rc'
display as text _n "#### TS-1 step 23"
capture noisily generate dy = D.y
gm26_save "TS-1" 23 `=_rc'
display as text _n "#### TS-1 step 24"
capture noisily generate s2 = S2.y
gm26_save "TS-1" 24 `=_rc'
display as text _n "#### TS-1 step 25"
capture noisily generate f1 = F.x
gm26_save "TS-1" 25 `=_rc'
display as text _n "#### TS-1 step 26"
capture noisily summarize ly dy s2 f1
gm26_save "TS-1" 26 `=_rc'

* ======================================================================
* TS-2 · Build .134, part-4 run: the time-series commands now run in the console (tsset, L. F. D. S. operators, newey, prais, ari
display as text _n "==== TS-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/TS-2.csv", clear asdouble varnames(1)
if _rc file write gm26 "TS-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### TS-2 step 0"
capture noisily generate q = 120 + t - 1
gm26_save "TS-2" 0 `=_rc'
display as text _n "#### TS-2 step 1"
capture noisily format q %tq
gm26_save "TS-2" 1 `=_rc'
display as text _n "#### TS-2 step 2"
capture noisily tsset q, quarterly
gm26_save "TS-2" 2 `=_rc'
display as text _n "#### TS-2 step 3"
capture noisily tsset
gm26_save "TS-2" 3 `=_rc'
display as text _n "#### TS-2 step 4"
capture noisily arima y x, ar(1)
gm26_save "TS-2" 4 `=_rc'
display as text _n "#### TS-2 step 5"
capture noisily var y x, lags(1)
gm26_save "TS-2" 5 `=_rc'
display as text _n "#### TS-2 step 6"
capture noisily tsset q, delta(2)
gm26_save "TS-2" 6 `=_rc'
display as text _n "#### TS-2 step 7"
capture noisily tsset, clear
gm26_save "TS-2" 7 `=_rc'

* ======================================================================
* TS-3 · Build .134, part-4 run: the time-series commands now run in the console (tsset, L. F. D. S. operators, newey, prais, ari
display as text _n "==== TS-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/TS-3.csv", clear asdouble varnames(1)
if _rc file write gm26 "TS-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### TS-3 step 0"
capture noisily xtset id yr
gm26_save "TS-3" 0 `=_rc'
display as text _n "#### TS-3 step 1"
capture noisily generate lv = L.v
gm26_save "TS-3" 1 `=_rc'
display as text _n "#### TS-3 step 2"
capture noisily generate fv = F.v
gm26_save "TS-3" 2 `=_rc'
display as text _n "#### TS-3 step 3"
capture noisily generate d2v = D2.v
gm26_save "TS-3" 3 `=_rc'
display as text _n "#### TS-3 step 4"
capture noisily summarize lv fv d2v
gm26_save "TS-3" 4 `=_rc'
display as text _n "#### TS-3 step 5"
capture noisily regress v L.v w
gm26_save "TS-3" 5 `=_rc'
display as text _n "#### TS-3 step 6"
capture noisily estat dwatson
gm26_save "TS-3" 6 `=_rc'

file close gm26
log close gm26
display as result _n "Done: 3 cases, 42 commands. Please send gm26_results_part4.txt and gm26_certify_part4.log."
