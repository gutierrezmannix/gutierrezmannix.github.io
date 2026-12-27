* GM26 calculator — the Stata check, generated for build 2026-12-26.156 by tests/stata-cert/make-pack.mjs
* Runs this part's cases in Stata (see README.txt for what they check),
* and saves every result each command leaves in e() and r() at full precision. See README.txt.
* It creates two files in this folder: gm26_results_part7.txt and gm26_certify_part7.log. Nothing else on the computer changes.
if c(stata_version) < 19 & "`1'" != "anyway" {
    display as error "This check is for Stata 19; this is Stata " c(stata_version) ". Its layouts and some commands differ."
    display as error "Please run it in Stata 19. (To run it here all the same:  do gm26_certify_part7.do anyway )"
    exit 9
}
clear all
set more off
set linesize 80
set graphics off
capture log close gm26
log using gm26_certify_part7.log, text replace name(gm26)
capture file close gm26
file open gm26 using gm26_results_part7.txt, write text replace
file write gm26 "case" _tab "step" _tab "kind" _tab "name" _tab "hex" _tab "value" _n
file write gm26 "about" _tab "-9" _tab "stata" _tab "version" _tab "" _tab "`c(stata_version)'" _n
file write gm26 "about" _tab "-9" _tab "stata" _tab "flavor" _tab "" _tab "`c(flavor)' `c(os)' `c(born_date)'" _n
file write gm26 "about" _tab "-9" _tab "stata" _tab "run" _tab "" _tab "`c(current_date)' `c(current_time)'" _n
file write gm26 "about" _tab "-9" _tab "calculator" _tab "build" _tab "" _tab "2026-12-26.156" _n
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
        if substr("`file'", -4, .) == ".csv" import delimited using "data/`file'", clear asdouble varnames(1)
        else use "data/`file'", clear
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
* XT-xtgls-3b · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtgls, Remarks and examples, example 3: iterated GLS
display as text _n "==== XT-xtgls-3b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "invest2.dta" "https://www.stata-press.com/data/r19/invest2.dta"
if _rc file write gm26 "XT-xtgls-3b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtgls-3b step 0"
capture noisily xtgls invest market stock, panels(correlated) igls iterate(16000)
gm26_save "XT-xtgls-3b" 0 `=_rc'

* ======================================================================
* S7-fe-resid · what predict, residuals gives after xtreg
display as text _n "==== S7-fe-resid"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S7-fe-resid" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S7-fe-resid step 0"
capture noisily quietly xtset cid year
gm26_save "S7-fe-resid" 0 `=_rc'
display as text _n "#### S7-fe-resid step 1"
capture noisily do "code/S7-fe-resid-1.do"
gm26_save "S7-fe-resid" 1 `=_rc'
display as text _n "#### S7-fe-resid step 2"
capture noisily do "code/S7-fe-resid-2.do"
gm26_save "S7-fe-resid" 2 `=_rc'
display as text _n "#### S7-fe-resid step 3"
capture noisily quietly xtreg turnout democ lgdp trade, be
gm26_save "S7-fe-resid" 3 `=_rc'
display as text _n "#### S7-fe-resid step 4"
capture noisily predict double r3, residuals
gm26_save "S7-fe-resid" 4 `=_rc'
display as text _n "#### S7-fe-resid step 5"
capture noisily quietly xtreg turnout democ lgdp trade, mle
gm26_save "S7-fe-resid" 5 `=_rc'
display as text _n "#### S7-fe-resid step 6"
capture noisily predict double r4, residuals
gm26_save "S7-fe-resid" 6 `=_rc'
display as text _n "#### S7-fe-resid step 7"
capture noisily summarize r3 r4
gm26_save "S7-fe-resid" 7 `=_rc'

* ======================================================================
* S7-fe-post · t or z after fe in pwcompare, contrast and lincom
display as text _n "==== S7-fe-post"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S7-fe-post" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S7-fe-post step 0"
capture noisily quietly xtset cid year
gm26_save "S7-fe-post" 0 `=_rc'
display as text _n "#### S7-fe-post step 1"
capture noisily quietly xtreg turnout democ i.regime, fe
gm26_save "S7-fe-post" 1 `=_rc'
display as text _n "#### S7-fe-post step 2"
capture noisily pwcompare regime, effects
gm26_save "S7-fe-post" 2 `=_rc'
display as text _n "#### S7-fe-post step 3"
capture noisily contrast regime
gm26_save "S7-fe-post" 3 `=_rc'
display as text _n "#### S7-fe-post step 4"
capture noisily contrast r.regime, effects
gm26_save "S7-fe-post" 4 `=_rc'
display as text _n "#### S7-fe-post step 5"
capture noisily lincom 2.regime - 3.regime
gm26_save "S7-fe-post" 5 `=_rc'
display as text _n "#### S7-fe-post step 6"
capture noisily margins r.regime
gm26_save "S7-fe-post" 6 `=_rc'
display as text _n "#### S7-fe-post step 7"
capture noisily quietly areg turnout democ i.regime, absorb(cid)
gm26_save "S7-fe-post" 7 `=_rc'
display as text _n "#### S7-fe-post step 8"
capture noisily margins, dydx(democ)
gm26_save "S7-fe-post" 8 `=_rc'
display as text _n "#### S7-fe-post step 9"
capture noisily quietly regress turnout democ i.regime, vce(cluster cid)
gm26_save "S7-fe-post" 9 `=_rc'
display as text _n "#### S7-fe-post step 10"
capture noisily contrast regime
gm26_save "S7-fe-post" 10 `=_rc'

* ======================================================================
* S7-absorb · xtreg, fe absorb(): clusters, options, predictions
display as text _n "==== S7-absorb"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S7-absorb" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S7-absorb step 0"
capture noisily quietly xtset cid year
gm26_save "S7-absorb" 0 `=_rc'
display as text _n "#### S7-absorb step 1"
capture noisily xtreg turnout democ lgdp, fe absorb(year) vce(cluster cid)
gm26_save "S7-absorb" 1 `=_rc'
display as text _n "#### S7-absorb step 2"
capture noisily xtreg turnout democ lgdp, fe absorb(year) nouitest
gm26_save "S7-absorb" 2 `=_rc'
display as text _n "#### S7-absorb step 3"
capture noisily xtreg turnout democ lgdp, fe nosigmau
gm26_save "S7-absorb" 3 `=_rc'
display as text _n "#### S7-absorb step 4"
capture noisily do "code/S7-absorb-4.do"
gm26_save "S7-absorb" 4 `=_rc'
display as text _n "#### S7-absorb step 5"
capture noisily xtreg turnout democ lgdp, fe absorb(year region)
gm26_save "S7-absorb" 5 `=_rc'
display as text _n "#### S7-absorb step 6"
capture noisily xtreg turnout democ lgdp trade, fe vce(hc2 region)
gm26_save "S7-absorb" 6 `=_rc'

* ======================================================================
* S7-mle · the standard errors of xtreg, mle at a tight tolerance
display as text _n "==== S7-mle"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S7-mle" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S7-mle step 0"
capture noisily quietly xtset cid year
gm26_save "S7-mle" 0 `=_rc'
display as text _n "#### S7-mle step 1"
capture noisily do "code/S7-mle-1.do"
gm26_save "S7-mle" 1 `=_rc'
display as text _n "#### S7-mle step 2"
capture noisily do "code/S7-mle-2.do"
gm26_save "S7-mle" 2 `=_rc'

* ======================================================================
* S7-omitted · margins after fixed-effects models of counts and yes/no outcomes with an omitted predictor
display as text _n "==== S7-omitted"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S7-omitted" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S7-omitted step 0"
capture noisily quietly xtset cid year
gm26_save "S7-omitted" 0 `=_rc'
display as text _n "#### S7-omitted step 1"
capture noisily quietly xtpoisson protests democ colony, fe
gm26_save "S7-omitted" 1 `=_rc'
display as text _n "#### S7-omitted step 2"
capture noisily margins
gm26_save "S7-omitted" 2 `=_rc'
display as text _n "#### S7-omitted step 3"
capture noisily margins, at(colony = 1)
gm26_save "S7-omitted" 3 `=_rc'
display as text _n "#### S7-omitted step 4"
capture noisily margins, over(colony)
gm26_save "S7-omitted" 4 `=_rc'
display as text _n "#### S7-omitted step 5"
capture noisily margins, dydx(colony)
gm26_save "S7-omitted" 5 `=_rc'
display as text _n "#### S7-omitted step 6"
capture noisily quietly xtlogit conflict democ colony, fe
gm26_save "S7-omitted" 6 `=_rc'
display as text _n "#### S7-omitted step 7"
capture noisily margins
gm26_save "S7-omitted" 7 `=_rc'
display as text _n "#### S7-omitted step 8"
capture noisily margins, dydx(*)
gm26_save "S7-omitted" 8 `=_rc'

* ======================================================================
* S7-stored · widths of estimates dir, replay and table
display as text _n "==== S7-stored"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S7-stored" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S7-stored step 0"
capture noisily quietly xtset cid year
gm26_save "S7-stored" 0 `=_rc'
display as text _n "#### S7-stored step 1"
capture noisily do "code/S7-stored-1.do"
gm26_save "S7-stored" 1 `=_rc'
display as text _n "#### S7-stored step 2"
capture noisily estimates dir
gm26_save "S7-stored" 2 `=_rc'
display as text _n "#### S7-stored step 3"
capture noisily do "code/S7-stored-3.do"
gm26_save "S7-stored" 3 `=_rc'
display as text _n "#### S7-stored step 4"
capture noisily estimates dir
gm26_save "S7-stored" 4 `=_rc'
display as text _n "#### S7-stored step 5"
capture noisily estimates replay
gm26_save "S7-stored" 5 `=_rc'
display as text _n "#### S7-stored step 6"
capture noisily estimates replay a
gm26_save "S7-stored" 6 `=_rc'
display as text _n "#### S7-stored step 7"
capture noisily estimates table a b, modelwidth(8)
gm26_save "S7-stored" 7 `=_rc'
display as text _n "#### S7-stored step 8"
capture noisily estimates table a b, b(%7.4f) se(%7.4f) p stats(N ll)
gm26_save "S7-stored" 8 `=_rc'

* ======================================================================
* S7-oldnames · i() and iis
display as text _n "==== S7-oldnames"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S7-oldnames" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S7-oldnames step 0"
capture noisily quietly xtset cid year
gm26_save "S7-oldnames" 0 `=_rc'
display as text _n "#### S7-oldnames step 1"
capture noisily xtreg turnout democ, fe i(region)
gm26_save "S7-oldnames" 1 `=_rc'
display as text _n "#### S7-oldnames step 2"
capture noisily iis region
gm26_save "S7-oldnames" 2 `=_rc'
display as text _n "#### S7-oldnames step 3"
capture noisily xtset
gm26_save "S7-oldnames" 3 `=_rc'
display as text _n "#### S7-oldnames step 4"
capture noisily quietly xtset cid year
gm26_save "S7-oldnames" 4 `=_rc'
display as text _n "#### S7-oldnames step 5"
capture noisily do "code/S7-oldnames-5.do"
gm26_save "S7-oldnames" 5 `=_rc'

* ======================================================================
* S7-pcse · xtpcse: np1 with gaps, weights, stored results
display as text _n "==== S7-pcse"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S7-pcse" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S7-pcse step 0"
capture noisily quietly xtset cid year
gm26_save "S7-pcse" 0 `=_rc'
display as text _n "#### S7-pcse step 1"
capture noisily xtpcse turnout democ lgdp trade if cid != 15, correlation(ar1) np1
gm26_save "S7-pcse" 1 `=_rc'
display as text _n "#### S7-pcse step 2"
capture noisily xtpcse turnout democ lgdp trade if cid != 15, correlation(psar1) np1
gm26_save "S7-pcse" 2 `=_rc'
display as text _n "#### S7-pcse step 3"
capture noisily do "code/S7-pcse-3.do"
gm26_save "S7-pcse" 3 `=_rc'
display as text _n "#### S7-pcse step 4"
capture noisily do "code/S7-pcse-4.do"
gm26_save "S7-pcse" 4 `=_rc'
display as text _n "#### S7-pcse step 5"
capture noisily generate w = 1 + mod(cid, 4)
gm26_save "S7-pcse" 5 `=_rc'
display as text _n "#### S7-pcse step 6"
capture noisily do "code/S7-pcse-6.do"
gm26_save "S7-pcse" 6 `=_rc'
display as text _n "#### S7-pcse step 7"
capture noisily do "code/S7-pcse-7.do"
gm26_save "S7-pcse" 7 `=_rc'
display as text _n "#### S7-pcse step 8"
capture noisily xtpcse turnout democ lgdp [iw=w] if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12)
gm26_save "S7-pcse" 8 `=_rc'
display as text _n "#### S7-pcse step 9"
capture noisily xtpcse turnout democ lgdp [w=w] if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12)
gm26_save "S7-pcse" 9 `=_rc'
display as text _n "#### S7-pcse step 10"
capture noisily quietly xtpcse turnout democ lgdp trade if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12)
gm26_save "S7-pcse" 10 `=_rc'
display as text _n "#### S7-pcse step 11"
capture noisily margins, predict(xb)
gm26_save "S7-pcse" 11 `=_rc'

* ======================================================================
* S7-gls · xtgls: iterations, AIC, weights, more countries than years
display as text _n "==== S7-gls"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S7-gls" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S7-gls step 0"
capture noisily quietly xtset cid year
gm26_save "S7-gls" 0 `=_rc'
display as text _n "#### S7-gls step 1"
capture noisily xtgls turnout democ lgdp trade if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12), panels(heteroskedastic) igls iterate(5)
gm26_save "S7-gls" 1 `=_rc'
display as text _n "#### S7-gls step 2"
capture noisily display e(rc)
gm26_save "S7-gls" 2 `=_rc'
display as text _n "#### S7-gls step 3"
capture noisily quietly xtgls turnout democ lgdp trade if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12), panels(heteroskedastic) igls nolog
gm26_save "S7-gls" 3 `=_rc'
display as text _n "#### S7-gls step 4"
capture noisily estat ic
gm26_save "S7-gls" 4 `=_rc'
display as text _n "#### S7-gls step 5"
capture noisily xtgls turnout democ lgdp trade if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12) & year < 2001, panels(correlated) igls
gm26_save "S7-gls" 5 `=_rc'
display as text _n "#### S7-gls step 6"
capture noisily do "code/S7-gls-6.do"
gm26_save "S7-gls" 6 `=_rc'
display as text _n "#### S7-gls step 7"
capture noisily do "code/S7-gls-7.do"
gm26_save "S7-gls" 7 `=_rc'
display as text _n "#### S7-gls step 8"
capture noisily generate w = 1 + mod(cid, 4)
gm26_save "S7-gls" 8 `=_rc'
display as text _n "#### S7-gls step 9"
capture noisily xtgls turnout democ lgdp [aw=w] if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12)
gm26_save "S7-gls" 9 `=_rc'
display as text _n "#### S7-gls step 10"
capture noisily xtgls turnout democ lgdp [aw=w] if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12), panels(heteroskedastic)
gm26_save "S7-gls" 10 `=_rc'
display as text _n "#### S7-gls step 11"
capture noisily xtgls turnout democ lgdp i.year if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12), panels(correlated)
gm26_save "S7-gls" 11 `=_rc'

* ======================================================================
* S7-describe · xtdescribe with narrow patterns
display as text _n "==== S7-describe"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S7-describe" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S7-describe step 0"
capture noisily quietly xtset cid year
gm26_save "S7-describe" 0 `=_rc'
display as text _n "#### S7-describe step 1"
capture noisily xtdescribe, width(14)
gm26_save "S7-describe" 1 `=_rc'
display as text _n "#### S7-describe step 2"
capture noisily xtdescribe, width(10)
gm26_save "S7-describe" 2 `=_rc'
display as text _n "#### S7-describe step 3"
capture noisily xtdescribe, width(5)
gm26_save "S7-describe" 3 `=_rc'

* ======================================================================
* S7-gamma · xtpoisson with gamma effects: robust and clustered errors, the Hessian on the way
display as text _n "==== S7-gamma"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S7-gamma" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S7-gamma step 0"
capture noisily quietly xtset cid year
gm26_save "S7-gamma" 0 `=_rc'
display as text _n "#### S7-gamma step 1"
capture noisily xtpoisson protests democ lgdp, vce(robust)
gm26_save "S7-gamma" 1 `=_rc'
display as text _n "#### S7-gamma step 2"
capture noisily xtpoisson protests democ lgdp, vce(cluster cid)
gm26_save "S7-gamma" 2 `=_rc'
display as text _n "#### S7-gamma step 3"
capture noisily xtpoisson protests democ lgdp, vce(cluster region)
gm26_save "S7-gamma" 3 `=_rc'
display as text _n "#### S7-gamma step 4"
capture noisily test democ lgdp
gm26_save "S7-gamma" 4 `=_rc'
display as text _n "#### S7-gamma step 5"
capture noisily xtpoisson protests democ lgdp, trace hessian
gm26_save "S7-gamma" 5 `=_rc'
display as text _n "#### S7-gamma step 6"
capture noisily poisson turnout democ, nolog
gm26_save "S7-gamma" 6 `=_rc'
display as text _n "#### S7-gamma step 7"
capture noisily nbreg turnout democ, nolog
gm26_save "S7-gamma" 7 `=_rc'
display as text _n "#### S7-gamma step 8"
capture noisily xtpoisson turnout democ, pa nolog
gm26_save "S7-gamma" 8 `=_rc'
display as text _n "#### S7-gamma step 9"
capture noisily xtpoisson turnout democ, fe nolog
gm26_save "S7-gamma" 9 `=_rc'
display as text _n "#### S7-gamma step 10"
capture noisily do "code/S7-gamma-10.do"
gm26_save "S7-gamma" 10 `=_rc'
display as text _n "#### S7-gamma step 11"
capture noisily do "code/S7-gamma-11.do"
gm26_save "S7-gamma" 11 `=_rc'

* ======================================================================
* S7-gee · estat wcorrelation, and what clogit says margins cannot do
display as text _n "==== S7-gee"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S7-gee" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S7-gee step 0"
capture noisily quietly xtset cid year
gm26_save "S7-gee" 0 `=_rc'
display as text _n "#### S7-gee step 1"
capture noisily quietly xtgee turnout democ lgdp
gm26_save "S7-gee" 1 `=_rc'
display as text _n "#### S7-gee step 2"
capture noisily estat wcorrelation, compact
gm26_save "S7-gee" 2 `=_rc'
display as text _n "#### S7-gee step 3"
capture noisily estat wcorrelation, format(%4.2f)
gm26_save "S7-gee" 3 `=_rc'
display as text _n "#### S7-gee step 4"
capture noisily quietly clogit conflict democ, group(cid)
gm26_save "S7-gee" 4 `=_rc'
display as text _n "#### S7-gee step 5"
capture noisily display "`e(marginsnotok)'"
gm26_save "S7-gee" 5 `=_rc'

* ======================================================================
* S7-union · the iterations of the random-effects logit
display as text _n "==== S7-union"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "union.dta" "https://www.stata-press.com/data/r19/union.dta"
if _rc file write gm26 "S7-union" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S7-union step 0"
capture noisily xtlogit union age grade not_smsa, trace
gm26_save "S7-union" 0 `=_rc'
display as text _n "#### S7-union step 1"
capture noisily ereturn list
gm26_save "S7-union" 1 `=_rc'

* ======================================================================
* S7-collin · the threshold in logit: as they are, far from 0, centred, and with other scales
display as text _n "==== S7-collin"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S7-collin" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S7-collin step 0"
capture noisily quietly xtset cid year
gm26_save "S7-collin" 0 `=_rc'
display as text _n "#### S7-collin step 1"
capture noisily do "code/S7-collin-1.do"
gm26_save "S7-collin" 1 `=_rc'
display as text _n "#### S7-collin step 2"
capture noisily summarize u v1 v17
gm26_save "S7-collin" 2 `=_rc'
display as text _n "#### S7-collin step 3"
capture noisily logit conflict u v1, nolog
gm26_save "S7-collin" 3 `=_rc'
display as text _n "#### S7-collin step 4"
capture noisily logit conflict u v17, nolog
gm26_save "S7-collin" 4 `=_rc'
display as text _n "#### S7-collin step 5"
capture noisily do "code/S7-collin-5.do"
gm26_save "S7-collin" 5 `=_rc'
display as text _n "#### S7-collin step 6"
capture noisily do "code/S7-collin-6.do"
gm26_save "S7-collin" 6 `=_rc'
display as text _n "#### S7-collin step 7"
capture noisily do "code/S7-collin-7.do"
gm26_save "S7-collin" 7 `=_rc'
display as text _n "#### S7-collin step 8"
capture noisily do "code/S7-collin-8.do"
gm26_save "S7-collin" 8 `=_rc'
display as text _n "#### S7-collin step 9"
capture noisily do "code/S7-collin-9.do"
gm26_save "S7-collin" 9 `=_rc'
display as text _n "#### S7-collin step 10"
capture noisily do "code/S7-collin-10.do"
gm26_save "S7-collin" 10 `=_rc'

* ======================================================================
* S7-collin-cmds · the same predictors in the other commands: which of them leave v out
display as text _n "==== S7-collin-cmds"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S7-collin-cmds" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S7-collin-cmds step 0"
capture noisily quietly xtset cid year
gm26_save "S7-collin-cmds" 0 `=_rc'
display as text _n "#### S7-collin-cmds step 1"
capture noisily do "code/S7-collin-cmds-1.do"
gm26_save "S7-collin-cmds" 1 `=_rc'
display as text _n "#### S7-collin-cmds step 2"
capture noisily do "code/S7-collin-cmds-2.do"
gm26_save "S7-collin-cmds" 2 `=_rc'
display as text _n "#### S7-collin-cmds step 3"
capture noisily do "code/S7-collin-cmds-3.do"
gm26_save "S7-collin-cmds" 3 `=_rc'
display as text _n "#### S7-collin-cmds step 4"
capture noisily do "code/S7-collin-cmds-4.do"
gm26_save "S7-collin-cmds" 4 `=_rc'
display as text _n "#### S7-collin-cmds step 5"
capture noisily do "code/S7-collin-cmds-5.do"
gm26_save "S7-collin-cmds" 5 `=_rc'
display as text _n "#### S7-collin-cmds step 6"
capture noisily do "code/S7-collin-cmds-6.do"
gm26_save "S7-collin-cmds" 6 `=_rc'
display as text _n "#### S7-collin-cmds step 7"
capture noisily do "code/S7-collin-cmds-7.do"
gm26_save "S7-collin-cmds" 7 `=_rc'
display as text _n "#### S7-collin-cmds step 8"
capture noisily do "code/S7-collin-cmds-8.do"
gm26_save "S7-collin-cmds" 8 `=_rc'
display as text _n "#### S7-collin-cmds step 9"
capture noisily do "code/S7-collin-cmds-9.do"
gm26_save "S7-collin-cmds" 9 `=_rc'
display as text _n "#### S7-collin-cmds step 10"
capture noisily do "code/S7-collin-cmds-10.do"
gm26_save "S7-collin-cmds" 10 `=_rc'
display as text _n "#### S7-collin-cmds step 11"
capture noisily do "code/S7-collin-cmds-11.do"
gm26_save "S7-collin-cmds" 11 `=_rc'
display as text _n "#### S7-collin-cmds step 12"
capture noisily do "code/S7-collin-cmds-12.do"
gm26_save "S7-collin-cmds" 12 `=_rc'
display as text _n "#### S7-collin-cmds step 13"
capture noisily do "code/S7-collin-cmds-13.do"
gm26_save "S7-collin-cmds" 13 `=_rc'
display as text _n "#### S7-collin-cmds step 14"
capture noisily do "code/S7-collin-cmds-14.do"
gm26_save "S7-collin-cmds" 14 `=_rc'
display as text _n "#### S7-collin-cmds step 15"
capture noisily do "code/S7-collin-cmds-15.do"
gm26_save "S7-collin-cmds" 15 `=_rc'
display as text _n "#### S7-collin-cmds step 16"
capture noisily do "code/S7-collin-cmds-16.do"
gm26_save "S7-collin-cmds" 16 `=_rc'
display as text _n "#### S7-collin-cmds step 17"
capture noisily do "code/S7-collin-cmds-17.do"
gm26_save "S7-collin-cmds" 17 `=_rc'
display as text _n "#### S7-collin-cmds step 18"
capture noisily do "code/S7-collin-cmds-18.do"
gm26_save "S7-collin-cmds" 18 `=_rc'
display as text _n "#### S7-collin-cmds step 19"
capture noisily do "code/S7-collin-cmds-19.do"
gm26_save "S7-collin-cmds" 19 `=_rc'
display as text _n "#### S7-collin-cmds step 20"
capture noisily do "code/S7-collin-cmds-20.do"
gm26_save "S7-collin-cmds" 20 `=_rc'
display as text _n "#### S7-collin-cmds step 21"
capture noisily do "code/S7-collin-cmds-21.do"
gm26_save "S7-collin-cmds" 21 `=_rc'
display as text _n "#### S7-collin-cmds step 22"
capture noisily do "code/S7-collin-cmds-22.do"
gm26_save "S7-collin-cmds" 22 `=_rc'
display as text _n "#### S7-collin-cmds step 23"
capture noisily do "code/S7-collin-cmds-23.do"
gm26_save "S7-collin-cmds" 23 `=_rc'
display as text _n "#### S7-collin-cmds step 24"
capture noisily do "code/S7-collin-cmds-24.do"
gm26_save "S7-collin-cmds" 24 `=_rc'

* ======================================================================
* S7-labels2 · long labels, empty cells, contrasts
display as text _n "==== S7-labels2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S7-labels2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S7-labels2 step 0"
capture noisily do "code/S7-labels2-0.do"
gm26_save "S7-labels2" 0 `=_rc'
display as text _n "#### S7-labels2 step 1"
capture noisily regress y a##b
gm26_save "S7-labels2" 1 `=_rc'
display as text _n "#### S7-labels2 step 2"
capture noisily margins a#b
gm26_save "S7-labels2" 2 `=_rc'
display as text _n "#### S7-labels2 step 3"
capture noisily contrast r.a, effects
gm26_save "S7-labels2" 3 `=_rc'
display as text _n "#### S7-labels2 step 4"
capture noisily contrast a#b, effects
gm26_save "S7-labels2" 4 `=_rc'
display as text _n "#### S7-labels2 step 5"
capture noisily regress y i(2).a
gm26_save "S7-labels2" 5 `=_rc'
display as text _n "#### S7-labels2 step 6"
capture noisily replace b = 0 if a == 3
gm26_save "S7-labels2" 6 `=_rc'
display as text _n "#### S7-labels2 step 7"
capture noisily regress y a##b
gm26_save "S7-labels2" 7 `=_rc'
display as text _n "#### S7-labels2 step 8"
capture noisily contrast a
gm26_save "S7-labels2" 8 `=_rc'
display as text _n "#### S7-labels2 step 9"
capture noisily contrast a#b
gm26_save "S7-labels2" 9 `=_rc'
display as text _n "#### S7-labels2 step 10"
capture noisily contrast a@b
gm26_save "S7-labels2" 10 `=_rc'

* ======================================================================
* S7-big-u · a very large panel effect: 12 points, predict and margins
display as text _n "==== S7-big-u"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S7-big-u" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S7-big-u step 0"
capture noisily do "code/S7-big-u-0.do"
gm26_save "S7-big-u" 0 `=_rc'
display as text _n "#### S7-big-u step 1"
capture noisily xtpoisson n x, normal
gm26_save "S7-big-u" 1 `=_rc'
display as text _n "#### S7-big-u step 2"
capture noisily xtlogit b x, re
gm26_save "S7-big-u" 2 `=_rc'
display as text _n "#### S7-big-u step 3"
capture noisily predict p, pr
gm26_save "S7-big-u" 3 `=_rc'
display as text _n "#### S7-big-u step 4"
capture noisily summarize p
gm26_save "S7-big-u" 4 `=_rc'
display as text _n "#### S7-big-u step 5"
capture noisily margins, dydx(x)
gm26_save "S7-big-u" 5 `=_rc'
display as text _n "#### S7-big-u step 6"
capture noisily xtprobit b x, re
gm26_save "S7-big-u" 6 `=_rc'

* ======================================================================
* S7-review · few clusters after cre, absorb() inside the panels, empty cells and weights of contrast
display as text _n "==== S7-review"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S7-review" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S7-review step 0"
capture noisily quietly xtset cid year
gm26_save "S7-review" 0 `=_rc'
display as text _n "#### S7-review step 1"
capture noisily xtreg turnout democ lgdp trade conflict protests, cre vce(cluster region)
gm26_save "S7-review" 1 `=_rc'
display as text _n "#### S7-review step 2"
capture noisily estat mundlak
gm26_save "S7-review" 2 `=_rc'
display as text _n "#### S7-review step 3"
capture noisily xtreg turnout democ lgdp, fe absorb(region)
gm26_save "S7-review" 3 `=_rc'
display as text _n "#### S7-review step 4"
capture noisily xtreg turnout democ lgdp, fe absorb(region) dfabsorb
gm26_save "S7-review" 4 `=_rc'
display as text _n "#### S7-review step 5"
capture noisily quietly regress turnout i.regime##i.colony
gm26_save "S7-review" 5 `=_rc'
display as text _n "#### S7-review step 6"
capture noisily contrast regime regime#colony
gm26_save "S7-review" 6 `=_rc'
display as text _n "#### S7-review step 7"
capture noisily quietly regress turnout i.region##i.conflict
gm26_save "S7-review" 7 `=_rc'
display as text _n "#### S7-review step 8"
capture noisily contrast gw.region@conflict pw.region, effects
gm26_save "S7-review" 8 `=_rc'

* ======================================================================
* S7-collin-shift · a year moved away from 0, alone, squared and by group: which of two rules Stata uses
display as text _n "==== S7-collin-shift"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S7-collin-shift" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S7-collin-shift step 0"
capture noisily quietly xtset cid year
gm26_save "S7-collin-shift" 0 `=_rc'
display as text _n "#### S7-collin-shift step 1"
capture noisily do "code/S7-collin-shift-1.do"
gm26_save "S7-collin-shift" 1 `=_rc'
display as text _n "#### S7-collin-shift step 2"
capture noisily do "code/S7-collin-shift-2.do"
gm26_save "S7-collin-shift" 2 `=_rc'
display as text _n "#### S7-collin-shift step 3"
capture noisily do "code/S7-collin-shift-3.do"
gm26_save "S7-collin-shift" 3 `=_rc'

* ======================================================================
* S7-levels · levels typed one by one, chosen levels, and a trend by group in few years
display as text _n "==== S7-levels"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S7-levels" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S7-levels step 0"
capture noisily quietly xtset cid year
gm26_save "S7-levels" 0 `=_rc'
display as text _n "#### S7-levels step 1"
capture noisily logit conflict i.colony##c.year if year > 2005, nolog
gm26_save "S7-levels" 1 `=_rc'
display as text _n "#### S7-levels step 2"
capture noisily xtreg turnout i.colony##c.year if year > 2005, re
gm26_save "S7-levels" 2 `=_rc'
display as text _n "#### S7-levels step 3"
capture noisily regress turnout 2.regime 3.regime
gm26_save "S7-levels" 3 `=_rc'
display as text _n "#### S7-levels step 4"
capture noisily margins 2.regime 3.regime
gm26_save "S7-levels" 4 `=_rc'
display as text _n "#### S7-levels step 5"
capture noisily contrast i(2/3).regime
gm26_save "S7-levels" 5 `=_rc'
display as text _n "#### S7-levels step 6"
capture noisily pwcompare 2.regime
gm26_save "S7-levels" 6 `=_rc'
display as text _n "#### S7-levels step 7"
capture noisily estimates store a
gm26_save "S7-levels" 7 `=_rc'
display as text _n "#### S7-levels step 8"
capture noisily estimates table a, b(%5.2f) se(%5.2f)
gm26_save "S7-levels" 8 `=_rc'
display as text _n "#### S7-levels step 9"
capture noisily estimates table a, varlabel
gm26_save "S7-levels" 9 `=_rc'
display as text _n "#### S7-levels step 10"
capture noisily quietly svyset cid
gm26_save "S7-levels" 10 `=_rc'
display as text _n "#### S7-levels step 11"
capture noisily svy: logit conflict c.year##c.year
gm26_save "S7-levels" 11 `=_rc'

* ======================================================================
* S7-collin-year · a year and its square over 25, 50 and 100 years, and what the hint suggests
display as text _n "==== S7-collin-year"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S7-collin-year" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S7-collin-year step 0"
capture noisily quietly xtset cid year
gm26_save "S7-collin-year" 0 `=_rc'
display as text _n "#### S7-collin-year step 1"
capture noisily do "code/S7-collin-year-1.do"
gm26_save "S7-collin-year" 1 `=_rc'
display as text _n "#### S7-collin-year step 2"
capture noisily logit conflict c.y50##c.y50, nolog
gm26_save "S7-collin-year" 2 `=_rc'
display as text _n "#### S7-collin-year step 3"
capture noisily logit conflict c.y100##c.y100, nolog
gm26_save "S7-collin-year" 3 `=_rc'
display as text _n "#### S7-collin-year step 4"
capture noisily logit conflict c.c50##c.c50, nolog
gm26_save "S7-collin-year" 4 `=_rc'
display as text _n "#### S7-collin-year step 5"
capture noisily xtreg turnout c.y50##c.y50, re
gm26_save "S7-collin-year" 5 `=_rc'
display as text _n "#### S7-collin-year step 6"
capture noisily xtreg turnout c.y100##c.y100, re
gm26_save "S7-collin-year" 6 `=_rc'
display as text _n "#### S7-collin-year step 7"
capture noisily glm turnout c.year##c.year
gm26_save "S7-collin-year" 7 `=_rc'
display as text _n "#### S7-collin-year step 8"
capture noisily mixed turnout c.year##c.year || cid:, nolog
gm26_save "S7-collin-year" 8 `=_rc'
display as text _n "#### S7-collin-year step 9"
capture noisily ologit regime c.year##c.year, nolog
gm26_save "S7-collin-year" 9 `=_rc'
display as text _n "#### S7-collin-year step 10"
capture noisily mlogit regime c.year##c.year, nolog
gm26_save "S7-collin-year" 10 `=_rc'
display as text _n "#### S7-collin-year step 11"
capture noisily poisson protests c.year##c.year, nolog
gm26_save "S7-collin-year" 11 `=_rc'
display as text _n "#### S7-collin-year step 12"
capture noisily _rmcoll c.year##c.year
gm26_save "S7-collin-year" 12 `=_rc'
display as text _n "#### S7-collin-year step 13"
capture noisily return list
gm26_save "S7-collin-year" 13 `=_rc'

file close gm26
log close gm26
display as result _n "Done: 22 cases, 195 commands. Please send gm26_results_part7.txt and gm26_certify_part7.log."
