* GM26 calculator — the Stata check, generated for build 2026-12-23.155 by tests/stata-cert/make-pack.mjs
* Runs this part's cases in Stata (see README.txt for what they check),
* and saves every result each command leaves in e() and r() at full precision. See README.txt.
* It creates two files in this folder: gm26_results_part6.txt and gm26_certify_part6.log. Nothing else on the computer changes.
if c(stata_version) < 19 & "`1'" != "anyway" {
    display as error "This check is for Stata 19; this is Stata " c(stata_version) ". Its layouts and some commands differ."
    display as error "Please run it in Stata 19. (To run it here all the same:  do gm26_certify_part6.do anyway )"
    exit 9
}
clear all
set more off
set linesize 80
set graphics off
capture log close gm26
log using gm26_certify_part6.log, text replace name(gm26)
capture file close gm26
file open gm26 using gm26_results_part6.txt, write text replace
file write gm26 "case" _tab "step" _tab "kind" _tab "name" _tab "hex" _tab "value" _n
file write gm26 "about" _tab "-9" _tab "stata" _tab "version" _tab "" _tab "`c(stata_version)'" _n
file write gm26 "about" _tab "-9" _tab "stata" _tab "flavor" _tab "" _tab "`c(flavor)' `c(os)' `c(born_date)'" _n
file write gm26 "about" _tab "-9" _tab "stata" _tab "run" _tab "" _tab "`c(current_date)' `c(current_time)'" _n
file write gm26 "about" _tab "-9" _tab "calculator" _tab "build" _tab "" _tab "2026-12-23.155" _n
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
* R-hausman-2 · Stata 19 Base Reference Manual, [R] hausman, Remarks and examples, example 2: independence of irrelevant alternatives after mlogit, alleqs constant
display as text _n "==== R-hausman-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "sysdsn3.dta" "https://www.stata-press.com/data/r19/sysdsn3.dta"
if _rc file write gm26 "R-hausman-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-hausman-2 step 0"
capture noisily mlogit insure age male
gm26_save "R-hausman-2" 0 `=_rc'
display as text _n "#### R-hausman-2 step 1"
capture noisily estimates store allcats
gm26_save "R-hausman-2" 1 `=_rc'
display as text _n "#### R-hausman-2 step 2"
capture noisily mlogit insure age male if insure != "Uninsure":insure
gm26_save "R-hausman-2" 2 `=_rc'
display as text _n "#### R-hausman-2 step 3"
capture noisily hausman . allcats, alleqs constant
gm26_save "R-hausman-2" 3 `=_rc'
display as text _n "#### R-hausman-2 step 4"
capture noisily mlogit insure age male if insure != "Prepaid":insure
gm26_save "R-hausman-2" 4 `=_rc'
display as text _n "#### R-hausman-2 step 5"
capture noisily hausman . allcats, alleqs constant
gm26_save "R-hausman-2" 5 `=_rc'

* ======================================================================
* R-clogit-1 · Stata 19 Base Reference Manual, [R] clogit, Remarks and examples, example 1
display as text _n "==== R-clogit-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "clogitid.dta" "https://www.stata-press.com/data/r19/clogitid.dta"
if _rc file write gm26 "R-clogit-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-clogit-1 step 0"
capture noisily clogit y x1 x2, group(id)
gm26_save "R-clogit-1" 0 `=_rc'

* ======================================================================
* R-clogit-2 · Stata 19 Base Reference Manual, [R] clogit, Remarks and examples, example 2: matched pairs, odds ratios on replay, test
display as text _n "==== R-clogit-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "lowbirth2.dta" "https://www.stata-press.com/data/r19/lowbirth2.dta"
if _rc file write gm26 "R-clogit-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-clogit-2 step 0"
capture noisily clogit low lwt smoke ptd ht ui i.race, group(pairid) nolog
gm26_save "R-clogit-2" 0 `=_rc'
display as text _n "#### R-clogit-2 step 1"
capture noisily clogit, or
gm26_save "R-clogit-2" 1 `=_rc'
display as text _n "#### R-clogit-2 step 2"
capture noisily test 2.race 3.race
gm26_save "R-clogit-2" 2 `=_rc'
display as text _n "#### R-clogit-2 step 3"
capture noisily clogit low smoke, group(pairid) or
gm26_save "R-clogit-2" 3 `=_rc'

* ======================================================================
* R-clogit-4 · Stata 19 Base Reference Manual, [R] clogit, Remarks and examples, example 4: fixed-effects logit, a variable without within-group variance
display as text _n "==== R-clogit-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "union.dta" "https://www.stata-press.com/data/r19/union.dta"
if _rc file write gm26 "R-clogit-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-clogit-4 step 0"
capture noisily clogit union age grade not_smsa south black, group(idcode)
gm26_save "R-clogit-4" 0 `=_rc'

* ======================================================================
* R-hausman-1 · Stata 19 Base Reference Manual, [R] hausman, Remarks and examples, example 1: fixed against random effects, sigmamore
display as text _n "==== R-hausman-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork4.dta" "https://www.stata-press.com/data/r19/nlswork4.dta"
if _rc file write gm26 "R-hausman-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-hausman-1 step 0"
capture noisily xtset idcode year
gm26_save "R-hausman-1" 0 `=_rc'
display as text _n "#### R-hausman-1 step 1"
capture noisily xtreg ln_wage age msp ttl_exp, fe
gm26_save "R-hausman-1" 1 `=_rc'
display as text _n "#### R-hausman-1 step 2"
capture noisily estimates store fixed
gm26_save "R-hausman-1" 2 `=_rc'
display as text _n "#### R-hausman-1 step 3"
capture noisily xtreg ln_wage age msp ttl_exp, re
gm26_save "R-hausman-1" 3 `=_rc'
display as text _n "#### R-hausman-1 step 4"
capture noisily hausman fixed ., sigmamore
gm26_save "R-hausman-1" 4 `=_rc'

* ======================================================================
* XT-xtcloglog-1b · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtcloglog, Remarks and examples, example 1: population-averaged model, and with vce(robust)
display as text _n "==== XT-xtcloglog-1b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "union.dta" "https://www.stata-press.com/data/r19/union.dta"
if _rc file write gm26 "XT-xtcloglog-1b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtcloglog-1b step 0"
capture noisily xtset idcode year
gm26_save "XT-xtcloglog-1b" 0 `=_rc'
display as text _n "#### XT-xtcloglog-1b step 1"
capture noisily xtgee union age grade not_smsa south##c.year, family(binomial) link(cloglog)
gm26_save "XT-xtcloglog-1b" 1 `=_rc'
display as text _n "#### XT-xtcloglog-1b step 2"
capture noisily xtgee union age grade not_smsa south##c.year, family(binomial) link(cloglog) vce(robust) nolog
gm26_save "XT-xtcloglog-1b" 2 `=_rc'

* ======================================================================
* XT-xtdescribe-1 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtdescribe, Remarks and examples, example 1
display as text _n "==== XT-xtdescribe-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork.dta" "https://www.stata-press.com/data/r19/nlswork.dta"
if _rc file write gm26 "XT-xtdescribe-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtdescribe-1 step 0"
capture noisily xtdescribe
gm26_save "XT-xtdescribe-1" 0 `=_rc'

* ======================================================================
* XT-xtdescribe-2 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtdescribe, Remarks and examples, example 2: columns of more than one period
display as text _n "==== XT-xtdescribe-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "xtdesxmpl.dta" "https://www.stata-press.com/data/r19/xtdesxmpl.dta"
if _rc file write gm26 "XT-xtdescribe-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtdescribe-2 step 0"
capture noisily xtdescribe, width(16)
gm26_save "XT-xtdescribe-2" 0 `=_rc'

* ======================================================================
* XT-xtgee-1 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtgee, Remarks and examples, example 1: ordinary least squares by corr(independent)
display as text _n "==== XT-xtgee-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork2.dta" "https://www.stata-press.com/data/r19/nlswork2.dta"
if _rc file write gm26 "XT-xtgee-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtgee-1 step 0"
capture noisily xtset idcode year
gm26_save "XT-xtgee-1" 0 `=_rc'
display as text _n "#### XT-xtgee-1 step 1"
capture noisily xtgee ln_w grade age c.age#c.age, corr(indep) nmp
gm26_save "XT-xtgee-1" 1 `=_rc'

* ======================================================================
* XT-xtgee-2 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtgee, Remarks and examples, example 2: equal-correlation linear model, and with vce(robust)
display as text _n "==== XT-xtgee-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork2.dta" "https://www.stata-press.com/data/r19/nlswork2.dta"
if _rc file write gm26 "XT-xtgee-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtgee-2 step 0"
capture noisily xtset idcode year
gm26_save "XT-xtgee-2" 0 `=_rc'
display as text _n "#### XT-xtgee-2 step 1"
capture noisily xtgee ln_w grade age c.age#c.age, nolog
gm26_save "XT-xtgee-2" 1 `=_rc'
display as text _n "#### XT-xtgee-2 step 2"
capture noisily xtgee ln_w grade age c.age#c.age, vce(robust) nolog
gm26_save "XT-xtgee-2" 2 `=_rc'

* ======================================================================
* XT-xtgeepost-1 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtgee postestimation, Remarks and examples, example 1: the working correlation, exchangeable and unstructured
display as text _n "==== XT-xtgeepost-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork2.dta" "https://www.stata-press.com/data/r19/nlswork2.dta"
if _rc file write gm26 "XT-xtgeepost-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtgeepost-1 step 0"
capture noisily xtset idcode year
gm26_save "XT-xtgeepost-1" 0 `=_rc'
display as text _n "#### XT-xtgeepost-1 step 1"
capture noisily quietly xtgee ln_w grade age c.age#c.age
gm26_save "XT-xtgeepost-1" 1 `=_rc'
display as text _n "#### XT-xtgeepost-1 step 2"
capture noisily estat wcorrelation
gm26_save "XT-xtgeepost-1" 2 `=_rc'
display as text _n "#### XT-xtgeepost-1 step 3"
capture noisily xtgee ln_w grade age c.age#c.age, corr(unstructured) nolog
gm26_save "XT-xtgeepost-1" 3 `=_rc'
display as text _n "#### XT-xtgeepost-1 step 4"
capture noisily estat wcorrelation
gm26_save "XT-xtgeepost-1" 4 `=_rc'

* ======================================================================
* XT-xtgeepost-2 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtgee postestimation, Remarks and examples, example 2: probit link, exchangeable and unstructured
display as text _n "==== XT-xtgeepost-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "union.dta" "https://www.stata-press.com/data/r19/union.dta"
if _rc file write gm26 "XT-xtgeepost-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtgeepost-2 step 0"
capture noisily xtset idcode year
gm26_save "XT-xtgeepost-2" 0 `=_rc'
display as text _n "#### XT-xtgeepost-2 step 1"
capture noisily xtgee union age grade i.not_smsa south##c.year, family(binomial) link(probit)
gm26_save "XT-xtgeepost-2" 1 `=_rc'
display as text _n "#### XT-xtgeepost-2 step 2"
capture noisily estat wcorrelation, format(%8.4f)
gm26_save "XT-xtgeepost-2" 2 `=_rc'
display as text _n "#### XT-xtgeepost-2 step 3"
capture noisily xtgee union age grade i.not_smsa south##c.year, family(binomial) link(probit) corr(unstructured) nolog
gm26_save "XT-xtgeepost-2" 3 `=_rc'
display as text _n "#### XT-xtgeepost-2 step 4"
capture noisily estat wcorrelation, format(%8.4f)
gm26_save "XT-xtgeepost-2" 4 `=_rc'

* ======================================================================
* XT-xtgeepost-3 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtgee postestimation, Remarks and examples, example 3: Poisson model with 20 airlines
display as text _n "==== XT-xtgeepost-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "airacc.dta" "https://www.stata-press.com/data/r19/airacc.dta"
if _rc file write gm26 "XT-xtgeepost-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtgeepost-3 step 0"
capture noisily generate lnpm = ln(pmiles)
gm26_save "XT-xtgeepost-3" 0 `=_rc'
display as text _n "#### XT-xtgeepost-3 step 1"
capture noisily xtset airline time
gm26_save "XT-xtgeepost-3" 1 `=_rc'
display as text _n "#### XT-xtgeepost-3 step 2"
capture noisily xtgee i_cnt inprog, family(poisson) eform offset(lnpm) nolog
gm26_save "XT-xtgeepost-3" 2 `=_rc'
display as text _n "#### XT-xtgeepost-3 step 3"
capture noisily estat wcorrelation
gm26_save "XT-xtgeepost-3" 3 `=_rc'
display as text _n "#### XT-xtgeepost-3 step 4"
capture noisily xtgee i_cnt inprog, family(poisson) eform offset(lnpm) corr(unstructured) nolog
gm26_save "XT-xtgeepost-3" 4 `=_rc'
display as text _n "#### XT-xtgeepost-3 step 5"
capture noisily estat wcorrelation
gm26_save "XT-xtgeepost-3" 5 `=_rc'

* ======================================================================
* XT-xtgeepost-3b · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtgee postestimation, Remarks and examples, example 3: Poisson model with 400 airlines
display as text _n "==== XT-xtgeepost-3b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "airacc2.dta" "https://www.stata-press.com/data/r19/airacc2.dta"
if _rc file write gm26 "XT-xtgeepost-3b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtgeepost-3b step 0"
capture noisily capture generate lnpm = ln(pmiles)
gm26_save "XT-xtgeepost-3b" 0 `=_rc'
display as text _n "#### XT-xtgeepost-3b step 1"
capture noisily xtset airline time
gm26_save "XT-xtgeepost-3b" 1 `=_rc'
display as text _n "#### XT-xtgeepost-3b step 2"
capture noisily xtgee i_cnt inprog, family(poisson) eform offset(lnpm) nolog
gm26_save "XT-xtgeepost-3b" 2 `=_rc'
display as text _n "#### XT-xtgeepost-3b step 3"
capture noisily estat wcorrelation
gm26_save "XT-xtgeepost-3b" 3 `=_rc'
display as text _n "#### XT-xtgeepost-3b step 4"
capture noisily xtgee i_cnt inprog, family(poisson) corr(unstructured) eform offset(lnpm) nolog
gm26_save "XT-xtgeepost-3b" 4 `=_rc'
display as text _n "#### XT-xtgeepost-3b step 5"
capture noisily estat wcorrelation
gm26_save "XT-xtgeepost-3b" 5 `=_rc'

* ======================================================================
* XT-xtgls-0 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtpcse, Remarks and examples, example 2: comparing the FGLS and PCSE approaches
display as text _n "==== XT-xtgls-0"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "grunfeld.dta" "https://www.stata-press.com/data/r19/grunfeld.dta"
if _rc file write gm26 "XT-xtgls-0" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtgls-0 step 0"
capture noisily xtset company year, yearly
gm26_save "XT-xtgls-0" 0 `=_rc'
display as text _n "#### XT-xtgls-0 step 1"
capture noisily xtgls invest mvalue kstock, panels(correlated)
gm26_save "XT-xtgls-0" 1 `=_rc'

* ======================================================================
* XT-xtgls-1 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtgls, Remarks and examples, example 1: heteroskedasticity across panels
display as text _n "==== XT-xtgls-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "invest2.dta" "https://www.stata-press.com/data/r19/invest2.dta"
if _rc file write gm26 "XT-xtgls-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtgls-1 step 0"
capture noisily xtgls invest market stock, panels(hetero)
gm26_save "XT-xtgls-1" 0 `=_rc'

* ======================================================================
* XT-xtgls-2 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtgls, Remarks and examples, example 2: correlation across panels, and e(Sigma)
display as text _n "==== XT-xtgls-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "invest2.dta" "https://www.stata-press.com/data/r19/invest2.dta"
if _rc file write gm26 "XT-xtgls-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtgls-2 step 0"
capture noisily xtgls invest market stock, panels(correlated)
gm26_save "XT-xtgls-2" 0 `=_rc'
display as text _n "#### XT-xtgls-2 step 1"
capture noisily matrix list e(Sigma)
gm26_save "XT-xtgls-2" 1 `=_rc'

* ======================================================================
* XT-xtgls-3 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtgls, Remarks and examples, example 3: iterated GLS
display as text _n "==== XT-xtgls-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "invest2.dta" "https://www.stata-press.com/data/r19/invest2.dta"
if _rc file write gm26 "XT-xtgls-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtgls-3 step 0"
capture noisily xtgls invest market stock, panels(correlated) igls
gm26_save "XT-xtgls-3" 0 `=_rc'

* ======================================================================
* XT-xtgls-4 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtgls, Remarks and examples, example 4: a common AR(1) process
display as text _n "==== XT-xtgls-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "invest2.dta" "https://www.stata-press.com/data/r19/invest2.dta"
if _rc file write gm26 "XT-xtgls-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtgls-4 step 0"
capture noisily xtgls invest market stock, panels(hetero) corr(ar1)
gm26_save "XT-xtgls-4" 0 `=_rc'

* ======================================================================
* XT-xtgls-5 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtgls, Remarks and examples, example 5: an AR(1) process of its own in each panel
display as text _n "==== XT-xtgls-5"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "invest2.dta" "https://www.stata-press.com/data/r19/invest2.dta"
if _rc file write gm26 "XT-xtgls-5" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtgls-5 step 0"
capture noisily xtgls invest market stock, panels(iid) corr(psar1)
gm26_save "XT-xtgls-5" 0 `=_rc'

* ======================================================================
* XT-xtlogit-1 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtlogit, Remarks and examples, example 1: random-effects model
display as text _n "==== XT-xtlogit-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "union.dta" "https://www.stata-press.com/data/r19/union.dta"
if _rc file write gm26 "XT-xtlogit-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtlogit-1 step 0"
capture noisily xtset idcode year
gm26_save "XT-xtlogit-1" 0 `=_rc'
display as text _n "#### XT-xtlogit-1 step 1"
capture noisily xtlogit union age grade not_smsa south##c.year
gm26_save "XT-xtlogit-1" 1 `=_rc'

* ======================================================================
* XT-xtlogit-1b · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtlogit, Remarks and examples, example 1: population-averaged model
display as text _n "==== XT-xtlogit-1b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "union.dta" "https://www.stata-press.com/data/r19/union.dta"
if _rc file write gm26 "XT-xtlogit-1b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtlogit-1b step 0"
capture noisily xtset idcode year
gm26_save "XT-xtlogit-1b" 0 `=_rc'
display as text _n "#### XT-xtlogit-1b step 1"
capture noisily xtlogit union age grade not_smsa south##c.year, pa
gm26_save "XT-xtlogit-1b" 1 `=_rc'

* ======================================================================
* XT-xtlogit-2 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtlogit, Remarks and examples, example 2: population-averaged model with vce(robust), and the fixed-effects model
display as text _n "==== XT-xtlogit-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "union.dta" "https://www.stata-press.com/data/r19/union.dta"
if _rc file write gm26 "XT-xtlogit-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtlogit-2 step 0"
capture noisily xtset idcode year
gm26_save "XT-xtlogit-2" 0 `=_rc'
display as text _n "#### XT-xtlogit-2 step 1"
capture noisily xtlogit union age grade not_smsa south##c.year, pa vce(robust) nolog
gm26_save "XT-xtlogit-2" 1 `=_rc'
display as text _n "#### XT-xtlogit-2 step 2"
capture noisily xtlogit union age grade not_smsa south##c.year, fe
gm26_save "XT-xtlogit-2" 2 `=_rc'

* ======================================================================
* XT-xtlogitpost-1 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtlogit postestimation, Remarks and examples, example 1: test after the random-effects model
display as text _n "==== XT-xtlogitpost-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "union.dta" "https://www.stata-press.com/data/r19/union.dta"
if _rc file write gm26 "XT-xtlogitpost-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtlogitpost-1 step 0"
capture noisily xtset idcode year
gm26_save "XT-xtlogitpost-1" 0 `=_rc'
display as text _n "#### XT-xtlogitpost-1 step 1"
capture noisily quietly xtlogit union age grade not_smsa south##c.year
gm26_save "XT-xtlogitpost-1" 1 `=_rc'
display as text _n "#### XT-xtlogitpost-1 step 2"
capture noisily estimates store fullmodel
gm26_save "XT-xtlogitpost-1" 2 `=_rc'
display as text _n "#### XT-xtlogitpost-1 step 3"
capture noisily test 1.south 1.south#c.year
gm26_save "XT-xtlogitpost-1" 3 `=_rc'
display as text _n "#### XT-xtlogitpost-1 step 4"
capture noisily quietly xtlogit union age grade not_smsa
gm26_save "XT-xtlogitpost-1" 4 `=_rc'
display as text _n "#### XT-xtlogitpost-1 step 5"
capture noisily lrtest fullmodel .
gm26_save "XT-xtlogitpost-1" 5 `=_rc'

* ======================================================================
* XT-xtnbreg-2 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtnbreg, Remarks and examples, example 2: population-averaged model with vce(robust)
display as text _n "==== XT-xtnbreg-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "airacc.dta" "https://www.stata-press.com/data/r19/airacc.dta"
if _rc file write gm26 "XT-xtnbreg-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtnbreg-2 step 0"
capture noisily xtset airline
gm26_save "XT-xtnbreg-2" 0 `=_rc'
display as text _n "#### XT-xtnbreg-2 step 1"
capture noisily xtgee i_cnt inprog, family(nbinomial 1) exposure(pmiles) vce(robust) eform
gm26_save "XT-xtnbreg-2" 1 `=_rc'

* ======================================================================
* XT-xtpcse-1 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtpcse, Remarks and examples, example 1: controlling for heteroskedasticity and cross-panel correlation
display as text _n "==== XT-xtpcse-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "grunfeld.dta" "https://www.stata-press.com/data/r19/grunfeld.dta"
if _rc file write gm26 "XT-xtpcse-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtpcse-1 step 0"
capture noisily xtset company year, yearly
gm26_save "XT-xtpcse-1" 0 `=_rc'
display as text _n "#### XT-xtpcse-1 step 1"
capture noisily xtpcse invest mvalue kstock
gm26_save "XT-xtpcse-1" 1 `=_rc'

* ======================================================================
* XT-xtpcse-2 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtpcse, Remarks and examples, example 2: a common AR(1) parameter
display as text _n "==== XT-xtpcse-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "grunfeld.dta" "https://www.stata-press.com/data/r19/grunfeld.dta"
if _rc file write gm26 "XT-xtpcse-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtpcse-2 step 0"
capture noisily xtset company year, yearly
gm26_save "XT-xtpcse-2" 0 `=_rc'
display as text _n "#### XT-xtpcse-2 step 1"
capture noisily xtpcse invest mvalue kstock, correlation(ar1)
gm26_save "XT-xtpcse-2" 1 `=_rc'

* ======================================================================
* XT-xtpcse-3 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtpcse, Remarks and examples, example 3: panel-specific autocorrelation, rhotype(tscorr)
display as text _n "==== XT-xtpcse-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "grunfeld.dta" "https://www.stata-press.com/data/r19/grunfeld.dta"
if _rc file write gm26 "XT-xtpcse-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtpcse-3 step 0"
capture noisily xtset company year, yearly
gm26_save "XT-xtpcse-3" 0 `=_rc'
display as text _n "#### XT-xtpcse-3 step 1"
capture noisily xtpcse invest mvalue kstock, correlation(psar1) rhotype(tscorr)
gm26_save "XT-xtpcse-3" 1 `=_rc'

* ======================================================================
* XT-xtpcse-4 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtpcse, Remarks and examples, example 4: controlling for heteroskedasticity only
display as text _n "==== XT-xtpcse-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "grunfeld.dta" "https://www.stata-press.com/data/r19/grunfeld.dta"
if _rc file write gm26 "XT-xtpcse-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtpcse-4 step 0"
capture noisily xtset company year, yearly
gm26_save "XT-xtpcse-4" 0 `=_rc'
display as text _n "#### XT-xtpcse-4 step 1"
capture noisily xtpcse invest mvalue kstock, correlation(ar1) hetonly
gm26_save "XT-xtpcse-4" 1 `=_rc'

* ======================================================================
* XT-xtpoisson-1 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtpoisson, Remarks and examples, example 1: random-effects model (gamma)
display as text _n "==== XT-xtpoisson-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "ships.dta" "https://www.stata-press.com/data/r19/ships.dta"
if _rc file write gm26 "XT-xtpoisson-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtpoisson-1 step 0"
capture noisily xtset ship
gm26_save "XT-xtpoisson-1" 0 `=_rc'
display as text _n "#### XT-xtpoisson-1 step 1"
capture noisily xtpoisson accident op_75_79 co_65_69 co_70_74 co_75_79, exp(service) irr
gm26_save "XT-xtpoisson-1" 1 `=_rc'

* ======================================================================
* XT-xtpoisson-1b · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtpoisson, Remarks and examples, example 1: fixed-effects model
display as text _n "==== XT-xtpoisson-1b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "ships.dta" "https://www.stata-press.com/data/r19/ships.dta"
if _rc file write gm26 "XT-xtpoisson-1b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtpoisson-1b step 0"
capture noisily xtset ship
gm26_save "XT-xtpoisson-1b" 0 `=_rc'
display as text _n "#### XT-xtpoisson-1b step 1"
capture noisily xtpoisson accident op_75_79 co_65_69 co_70_74 co_75_79, exp(service) irr fe
gm26_save "XT-xtpoisson-1b" 1 `=_rc'

* ======================================================================
* XT-xtpoisson-1c · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtpoisson, Remarks and examples, example 1: random-effects model (normal)
display as text _n "==== XT-xtpoisson-1c"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "ships.dta" "https://www.stata-press.com/data/r19/ships.dta"
if _rc file write gm26 "XT-xtpoisson-1c" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtpoisson-1c step 0"
capture noisily xtset ship
gm26_save "XT-xtpoisson-1c" 0 `=_rc'
display as text _n "#### XT-xtpoisson-1c step 1"
capture noisily xtpoisson accident op_75_79 co_65_69 co_70_74 co_75_79, exp(service) irr normal nolog
gm26_save "XT-xtpoisson-1c" 1 `=_rc'

* ======================================================================
* XT-xtpoisson-2 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtpoisson, Remarks and examples, example 2: population-averaged model with vce(robust)
display as text _n "==== XT-xtpoisson-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "ships.dta" "https://www.stata-press.com/data/r19/ships.dta"
if _rc file write gm26 "XT-xtpoisson-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtpoisson-2 step 0"
capture noisily xtset ship
gm26_save "XT-xtpoisson-2" 0 `=_rc'
display as text _n "#### XT-xtpoisson-2 step 1"
capture noisily xtpoisson accident op_75_79 co_65_69 co_70_74 co_75_79, exp(service) pa vce(robust) eform
gm26_save "XT-xtpoisson-2" 1 `=_rc'

* ======================================================================
* XT-xtpoissonpost-1 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtpoisson postestimation, Remarks and examples, example 1: number of events and incidence rate with no random effect
display as text _n "==== XT-xtpoissonpost-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "ships.dta" "https://www.stata-press.com/data/r19/ships.dta"
if _rc file write gm26 "XT-xtpoissonpost-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtpoissonpost-1 step 0"
capture noisily xtset ship
gm26_save "XT-xtpoissonpost-1" 0 `=_rc'
display as text _n "#### XT-xtpoissonpost-1 step 1"
capture noisily quietly xtpoisson accident op_75_79 co_65_69 co_70_74 co_75_79, exp(service) irr
gm26_save "XT-xtpoissonpost-1" 1 `=_rc'
display as text _n "#### XT-xtpoissonpost-1 step 2"
capture noisily predict n_acc, nu0
gm26_save "XT-xtpoissonpost-1" 2 `=_rc'
display as text _n "#### XT-xtpoissonpost-1 step 3"
capture noisily summarize n_acc
gm26_save "XT-xtpoissonpost-1" 3 `=_rc'
display as text _n "#### XT-xtpoissonpost-1 step 4"
capture noisily predict acc_rate, iru0
gm26_save "XT-xtpoissonpost-1" 4 `=_rc'
display as text _n "#### XT-xtpoissonpost-1 step 5"
capture noisily summarize acc_rate
gm26_save "XT-xtpoissonpost-1" 5 `=_rc'

* ======================================================================
* XT-xtprobit-1 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtprobit, Remarks and examples, example 1: random-effects model
display as text _n "==== XT-xtprobit-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "union.dta" "https://www.stata-press.com/data/r19/union.dta"
if _rc file write gm26 "XT-xtprobit-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtprobit-1 step 0"
capture noisily xtset idcode year
gm26_save "XT-xtprobit-1" 0 `=_rc'
display as text _n "#### XT-xtprobit-1 step 1"
capture noisily xtprobit union age grade i.not_smsa south##c.year
gm26_save "XT-xtprobit-1" 1 `=_rc'

* ======================================================================
* XT-xtprobit-1b · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtprobit, Remarks and examples, example 1: random-effects model, nonadaptive quadrature
display as text _n "==== XT-xtprobit-1b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "union.dta" "https://www.stata-press.com/data/r19/union.dta"
if _rc file write gm26 "XT-xtprobit-1b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtprobit-1b step 0"
capture noisily xtset idcode year
gm26_save "XT-xtprobit-1b" 0 `=_rc'
display as text _n "#### XT-xtprobit-1b step 1"
capture noisily xtprobit union age grade i.not_smsa south##c.year, intmethod(ghermite)
gm26_save "XT-xtprobit-1b" 1 `=_rc'

* ======================================================================
* XT-xtprobit-2 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtprobit, Remarks and examples, examples 2 and 3: population-averaged model, and with vce(robust)
display as text _n "==== XT-xtprobit-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "union.dta" "https://www.stata-press.com/data/r19/union.dta"
if _rc file write gm26 "XT-xtprobit-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtprobit-2 step 0"
capture noisily xtset idcode year
gm26_save "XT-xtprobit-2" 0 `=_rc'
display as text _n "#### XT-xtprobit-2 step 1"
capture noisily xtprobit union age grade i.not_smsa south##c.year, pa
gm26_save "XT-xtprobit-2" 1 `=_rc'
display as text _n "#### XT-xtprobit-2 step 2"
capture noisily xtprobit union age grade i.not_smsa south##c.year, pa vce(robust) nolog
gm26_save "XT-xtprobit-2" 2 `=_rc'

* ======================================================================
* XT-xtprobitpost-1 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtprobit postestimation, Remarks and examples, example 1: average marginal effects after the population-averaged model
display as text _n "==== XT-xtprobitpost-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "union.dta" "https://www.stata-press.com/data/r19/union.dta"
if _rc file write gm26 "XT-xtprobitpost-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtprobitpost-1 step 0"
capture noisily xtset idcode year
gm26_save "XT-xtprobitpost-1" 0 `=_rc'
display as text _n "#### XT-xtprobitpost-1 step 1"
capture noisily quietly xtprobit union age grade i.not_smsa south##c.year, pa
gm26_save "XT-xtprobitpost-1" 1 `=_rc'
display as text _n "#### XT-xtprobitpost-1 step 2"
capture noisily margins, dydx(*)
gm26_save "XT-xtprobitpost-1" 2 `=_rc'

* ======================================================================
* XT-xtreg-8b · Stata News, volume 39 number 4: Correlated random-effects models, the example with nlswork.dta
display as text _n "==== XT-xtreg-8b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork.dta" "https://www.stata-press.com/data/r19/nlswork.dta"
if _rc file write gm26 "XT-xtreg-8b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtreg-8b step 0"
capture noisily xtreg ln_wage tenure age i.race, cre vce(cluster idcode)
gm26_save "XT-xtreg-8b" 0 `=_rc'
display as text _n "#### XT-xtreg-8b step 1"
capture noisily estat mundlak
gm26_save "XT-xtreg-8b" 1 `=_rc'
display as text _n "#### XT-xtreg-8b step 2"
capture noisily xtreg ln_wage tenure age i.race, fe vce(cluster idcode)
gm26_save "XT-xtreg-8b" 2 `=_rc'
display as text _n "#### XT-xtreg-8b step 3"
capture noisily estat mundlak
gm26_save "XT-xtreg-8b" 3 `=_rc'

* ======================================================================
* XT-xtregpost-1 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtreg postestimation, Remarks and examples, example 1: Lagrange multiplier test for random effects
display as text _n "==== XT-xtregpost-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork.dta" "https://www.stata-press.com/data/r19/nlswork.dta"
if _rc file write gm26 "XT-xtregpost-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtregpost-1 step 0"
capture noisily xtreg ln_w grade age c.age#c.age ttl_exp c.ttl_exp#c.ttl_exp tenure c.tenure#c.tenure 2.race not_smsa south, re theta
gm26_save "XT-xtregpost-1" 0 `=_rc'
display as text _n "#### XT-xtregpost-1 step 1"
capture noisily xttest0
gm26_save "XT-xtregpost-1" 1 `=_rc'

* ======================================================================
* XT-xtregpost-2 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtreg postestimation, Remarks and examples, example 2: Hausman specification test, and the technical note after it
display as text _n "==== XT-xtregpost-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork.dta" "https://www.stata-press.com/data/r19/nlswork.dta"
if _rc file write gm26 "XT-xtregpost-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtregpost-2 step 0"
capture noisily xtreg ln_w grade age c.age#c.age ttl_exp c.ttl_exp#c.ttl_exp tenure c.tenure#c.tenure 2.race not_smsa south, re
gm26_save "XT-xtregpost-2" 0 `=_rc'
display as text _n "#### XT-xtregpost-2 step 1"
capture noisily estimates store random_effects
gm26_save "XT-xtregpost-2" 1 `=_rc'
display as text _n "#### XT-xtregpost-2 step 2"
capture noisily xtreg ln_w grade age c.age#c.age ttl_exp c.ttl_exp#c.ttl_exp tenure c.tenure#c.tenure 2.race not_smsa south, fe
gm26_save "XT-xtregpost-2" 2 `=_rc'
display as text _n "#### XT-xtregpost-2 step 3"
capture noisily hausman . random_effects
gm26_save "XT-xtregpost-2" 3 `=_rc'
display as text _n "#### XT-xtregpost-2 step 4"
capture noisily egen avgnsmsa = mean(not_smsa), by(id)
gm26_save "XT-xtregpost-2" 4 `=_rc'
display as text _n "#### XT-xtregpost-2 step 5"
capture noisily generate devnsma = not_smsa -avgnsmsa
gm26_save "XT-xtregpost-2" 5 `=_rc'
display as text _n "#### XT-xtregpost-2 step 6"
capture noisily egen avgsouth = mean(south), by(id)
gm26_save "XT-xtregpost-2" 6 `=_rc'
display as text _n "#### XT-xtregpost-2 step 7"
capture noisily generate devsouth = south - avgsouth
gm26_save "XT-xtregpost-2" 7 `=_rc'
display as text _n "#### XT-xtregpost-2 step 8"
capture noisily xtreg ln_w grade age c.age#c.age ttl_exp c.ttl_exp#c.ttl_exp tenure c.tenure#c.tenure 2.race avgnsm devnsm avgsou devsou
gm26_save "XT-xtregpost-2" 8 `=_rc'
display as text _n "#### XT-xtregpost-2 step 9"
capture noisily estimates store new_random_effects
gm26_save "XT-xtregpost-2" 9 `=_rc'
display as text _n "#### XT-xtregpost-2 step 10"
capture noisily xtreg ln_w grade age c.age#c.age ttl_exp c.ttl_exp#c.ttl_exp tenure c.tenure#c.tenure 2.race avgnsm devnsm avgsou devsou, fe
gm26_save "XT-xtregpost-2" 10 `=_rc'
display as text _n "#### XT-xtregpost-2 step 11"
capture noisily hausman . new_random_effects
gm26_save "XT-xtregpost-2" 11 `=_rc'

* ======================================================================
* XT-xtregpost-3 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtreg postestimation, Remarks and examples, example 3: Mundlak specification test after vce(cluster), and [XT] xtreg, example 2, after the fixed-effects model
display as text _n "==== XT-xtregpost-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork.dta" "https://www.stata-press.com/data/r19/nlswork.dta"
if _rc file write gm26 "XT-xtregpost-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtregpost-3 step 0"
capture noisily xtreg ln_w grade age c.age#c.age ttl_exp c.ttl_exp#c.ttl_exp tenure c.tenure#c.tenure 2.race not_smsa south, re vce(cluster idcode)
gm26_save "XT-xtregpost-3" 0 `=_rc'
display as text _n "#### XT-xtregpost-3 step 1"
capture noisily estat mundlak
gm26_save "XT-xtregpost-3" 1 `=_rc'
display as text _n "#### XT-xtregpost-3 step 2"
capture noisily xtreg ln_w grade age c.age#c.age ttl_exp c.ttl_exp#c.ttl_exp tenure c.tenure#c.tenure 2.race not_smsa south, fe
gm26_save "XT-xtregpost-3" 2 `=_rc'
display as text _n "#### XT-xtregpost-3 step 3"
capture noisily estat mundlak
gm26_save "XT-xtregpost-3" 3 `=_rc'

* ======================================================================
* XT-xtsum-1 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtsum, Remarks and examples, hours of work
display as text _n "==== XT-xtsum-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork.dta" "https://www.stata-press.com/data/r19/nlswork.dta"
if _rc file write gm26 "XT-xtsum-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtsum-1 step 0"
capture noisily xtsum hours
gm26_save "XT-xtsum-1" 0 `=_rc'

* ======================================================================
* XT-xtsum-2 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtsum, Remarks and examples, a variable that does not change over time
display as text _n "==== XT-xtsum-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork.dta" "https://www.stata-press.com/data/r19/nlswork.dta"
if _rc file write gm26 "XT-xtsum-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtsum-2 step 0"
capture noisily xtsum birth_yr
gm26_save "XT-xtsum-2" 0 `=_rc'

* ======================================================================
* XT-xttab-1 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xttab, Remarks and examples, example 1: xttab
display as text _n "==== XT-xttab-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork.dta" "https://www.stata-press.com/data/r19/nlswork.dta"
if _rc file write gm26 "XT-xttab-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xttab-1 step 0"
capture noisily xttab msp
gm26_save "XT-xttab-1" 0 `=_rc'

* ======================================================================
* XT-xttab-2 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xttab, Remarks and examples, example 1: a time-invariant variable
display as text _n "==== XT-xttab-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork.dta" "https://www.stata-press.com/data/r19/nlswork.dta"
if _rc file write gm26 "XT-xttab-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xttab-2 step 0"
capture noisily xttab race
gm26_save "XT-xttab-2" 0 `=_rc'

* ======================================================================
* XT-xttrans-1 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xttab, Remarks and examples, example 2: xttrans
display as text _n "==== XT-xttrans-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork.dta" "https://www.stata-press.com/data/r19/nlswork.dta"
if _rc file write gm26 "XT-xttrans-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xttrans-1 step 0"
capture noisily xttrans msp
gm26_save "XT-xttrans-1" 0 `=_rc'
display as text _n "#### XT-xttrans-1 step 1"
capture noisily xttrans msp, freq
gm26_save "XT-xttrans-1" 1 `=_rc'

* ======================================================================
* S6-set · declaring a panel, and what comes without it
display as text _n "==== S6-set"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-set" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-set step 0"
capture noisily xtreg turnout democ lgdp, fe
gm26_save "S6-set" 0 `=_rc'
display as text _n "#### S6-set step 1"
capture noisily xtsum turnout
gm26_save "S6-set" 1 `=_rc'
display as text _n "#### S6-set step 2"
capture noisily xtdescribe
gm26_save "S6-set" 2 `=_rc'
display as text _n "#### S6-set step 3"
capture noisily xttab conflict
gm26_save "S6-set" 3 `=_rc'
display as text _n "#### S6-set step 4"
capture noisily xtlogit conflict democ
gm26_save "S6-set" 4 `=_rc'
display as text _n "#### S6-set step 5"
capture noisily xtpcse turnout democ
gm26_save "S6-set" 5 `=_rc'
display as text _n "#### S6-set step 6"
capture noisily xtset country year
gm26_save "S6-set" 6 `=_rc'
display as text _n "#### S6-set step 7"
capture noisily xtset cid year
gm26_save "S6-set" 7 `=_rc'
display as text _n "#### S6-set step 8"
capture noisily xtset
gm26_save "S6-set" 8 `=_rc'
display as text _n "#### S6-set step 9"
capture noisily xtset cid
gm26_save "S6-set" 9 `=_rc'
display as text _n "#### S6-set step 10"
capture noisily xtset
gm26_save "S6-set" 10 `=_rc'
display as text _n "#### S6-set step 11"
capture noisily xtdescribe
gm26_save "S6-set" 11 `=_rc'
display as text _n "#### S6-set step 12"
capture noisily xtset cid year
gm26_save "S6-set" 12 `=_rc'
display as text _n "#### S6-set step 13"
capture noisily xtdescribe
gm26_save "S6-set" 13 `=_rc'

* ======================================================================
* S6-describe · xtdescribe, xtsum, xttab and xttrans with gaps, a country with one year, missing values and text
display as text _n "==== S6-describe"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-describe" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-describe step 0"
capture noisily quietly xtset cid year
gm26_save "S6-describe" 0 `=_rc'
display as text _n "#### S6-describe step 1"
capture noisily xtdescribe
gm26_save "S6-describe" 1 `=_rc'
display as text _n "#### S6-describe step 2"
capture noisily xtdescribe, patterns(3)
gm26_save "S6-describe" 2 `=_rc'
display as text _n "#### S6-describe step 3"
capture noisily xtdescribe, patterns(0)
gm26_save "S6-describe" 3 `=_rc'
display as text _n "#### S6-describe step 4"
capture noisily xtdescribe, width(20)
gm26_save "S6-describe" 4 `=_rc'
display as text _n "#### S6-describe step 5"
capture noisily xtdescribe if year >= 2010
gm26_save "S6-describe" 5 `=_rc'
display as text _n "#### S6-describe step 6"
capture noisily xtdescribe if cid <= 3
gm26_save "S6-describe" 6 `=_rc'
display as text _n "#### S6-describe step 7"
capture noisily xtsum
gm26_save "S6-describe" 7 `=_rc'
display as text _n "#### S6-describe step 8"
capture noisily xtsum turnout democ trade region
gm26_save "S6-describe" 8 `=_rc'
display as text _n "#### S6-describe step 9"
capture noisily xtsum turnout if year > 2015
gm26_save "S6-describe" 9 `=_rc'
display as text _n "#### S6-describe step 10"
capture noisily xtsum country
gm26_save "S6-describe" 10 `=_rc'
display as text _n "#### S6-describe step 11"
capture noisily xttab conflict
gm26_save "S6-describe" 11 `=_rc'
display as text _n "#### S6-describe step 12"
capture noisily xttab regime
gm26_save "S6-describe" 12 `=_rc'
display as text _n "#### S6-describe step 13"
capture noisily xttab region
gm26_save "S6-describe" 13 `=_rc'
display as text _n "#### S6-describe step 14"
capture noisily xttrans conflict
gm26_save "S6-describe" 14 `=_rc'
display as text _n "#### S6-describe step 15"
capture noisily xttrans regime
gm26_save "S6-describe" 15 `=_rc'
display as text _n "#### S6-describe step 16"
capture noisily xttrans regime, freq
gm26_save "S6-describe" 16 `=_rc'
display as text _n "#### S6-describe step 17"
capture noisily bysort colony: xtsum turnout
gm26_save "S6-describe" 17 `=_rc'
display as text _n "#### S6-describe step 18"
capture noisily do "code/S6-describe-18.do"
gm26_save "S6-describe" 18 `=_rc'
display as text _n "#### S6-describe step 19"
capture noisily do "code/S6-describe-19.do"
gm26_save "S6-describe" 19 `=_rc'
display as text _n "#### S6-describe step 20"
capture noisily do "code/S6-describe-20.do"
gm26_save "S6-describe" 20 `=_rc'
display as text _n "#### S6-describe step 21"
capture noisily do "code/S6-describe-21.do"
gm26_save "S6-describe" 21 `=_rc'

* ======================================================================
* S6-fe · fixed effects and what follows
display as text _n "==== S6-fe"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-fe" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-fe step 0"
capture noisily quietly xtset cid year
gm26_save "S6-fe" 0 `=_rc'
display as text _n "#### S6-fe step 1"
capture noisily xtreg turnout democ lgdp trade, fe
gm26_save "S6-fe" 1 `=_rc'
display as text _n "#### S6-fe step 2"
capture noisily test democ = trade
gm26_save "S6-fe" 2 `=_rc'
display as text _n "#### S6-fe step 3"
capture noisily testparm democ lgdp
gm26_save "S6-fe" 3 `=_rc'
display as text _n "#### S6-fe step 4"
capture noisily lincom democ + trade
gm26_save "S6-fe" 4 `=_rc'
display as text _n "#### S6-fe step 5"
capture noisily margins
gm26_save "S6-fe" 5 `=_rc'
display as text _n "#### S6-fe step 6"
capture noisily margins, dydx(*)
gm26_save "S6-fe" 6 `=_rc'
display as text _n "#### S6-fe step 7"
capture noisily margins, at(democ = (20(20)80))
gm26_save "S6-fe" 7 `=_rc'
display as text _n "#### S6-fe step 8"
capture noisily predict xb
gm26_save "S6-fe" 8 `=_rc'
display as text _n "#### S6-fe step 9"
capture noisily predict double u, u
gm26_save "S6-fe" 9 `=_rc'
display as text _n "#### S6-fe step 10"
capture noisily predict double e, e
gm26_save "S6-fe" 10 `=_rc'
display as text _n "#### S6-fe step 11"
capture noisily predict double ue, ue
gm26_save "S6-fe" 11 `=_rc'
display as text _n "#### S6-fe step 12"
capture noisily predict double xbu, xbu
gm26_save "S6-fe" 12 `=_rc'
display as text _n "#### S6-fe step 13"
capture noisily predict sp, stdp
gm26_save "S6-fe" 13 `=_rc'
display as text _n "#### S6-fe step 14"
capture noisily predict r, residuals
gm26_save "S6-fe" 14 `=_rc'
display as text _n "#### S6-fe step 15"
capture noisily summarize xb u e ue xbu sp
gm26_save "S6-fe" 15 `=_rc'
display as text _n "#### S6-fe step 16"
capture noisily estat ic
gm26_save "S6-fe" 16 `=_rc'
display as text _n "#### S6-fe step 17"
capture noisily xttest0
gm26_save "S6-fe" 17 `=_rc'
display as text _n "#### S6-fe step 18"
capture noisily estat vif
gm26_save "S6-fe" 18 `=_rc'
display as text _n "#### S6-fe step 19"
capture noisily xtreg
gm26_save "S6-fe" 19 `=_rc'
display as text _n "#### S6-fe step 20"
capture noisily xtreg, level(90)
gm26_save "S6-fe" 20 `=_rc'
display as text _n "#### S6-fe step 21"
capture noisily display e(r2_w) " " e(r2_b) " " e(r2_o) " " e(rho) " " e(F_f)
gm26_save "S6-fe" 21 `=_rc'
display as text _n "#### S6-fe step 22"
capture noisily ereturn list
gm26_save "S6-fe" 22 `=_rc'

* ======================================================================
* S6-re · random effects and what follows
display as text _n "==== S6-re"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-re" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-re step 0"
capture noisily quietly xtset cid year
gm26_save "S6-re" 0 `=_rc'
display as text _n "#### S6-re step 1"
capture noisily xtreg turnout democ lgdp trade
gm26_save "S6-re" 1 `=_rc'
display as text _n "#### S6-re step 2"
capture noisily xtreg turnout democ lgdp trade, re theta
gm26_save "S6-re" 2 `=_rc'
display as text _n "#### S6-re step 3"
capture noisily xttest0
gm26_save "S6-re" 3 `=_rc'
display as text _n "#### S6-re step 4"
capture noisily test democ lgdp
gm26_save "S6-re" 4 `=_rc'
display as text _n "#### S6-re step 5"
capture noisily lincom democ - trade, level(90)
gm26_save "S6-re" 5 `=_rc'
display as text _n "#### S6-re step 6"
capture noisily margins, at(lgdp = (8 9 10)) level(90)
gm26_save "S6-re" 6 `=_rc'
display as text _n "#### S6-re step 7"
capture noisily predict double u, u
gm26_save "S6-re" 7 `=_rc'
display as text _n "#### S6-re step 8"
capture noisily predict double e, e
gm26_save "S6-re" 8 `=_rc'
display as text _n "#### S6-re step 9"
capture noisily predict double xbu, xbu
gm26_save "S6-re" 9 `=_rc'
display as text _n "#### S6-re step 10"
capture noisily summarize u e xbu
gm26_save "S6-re" 10 `=_rc'
display as text _n "#### S6-re step 11"
capture noisily estat ic
gm26_save "S6-re" 11 `=_rc'
display as text _n "#### S6-re step 12"
capture noisily ereturn list
gm26_save "S6-re" 12 `=_rc'
display as text _n "#### S6-re step 13"
capture noisily xtreg turnout democ lgdp trade, re sa
gm26_save "S6-re" 13 `=_rc'
display as text _n "#### S6-re step 14"
capture noisily xtreg turnout democ lgdp trade, re vce(robust)
gm26_save "S6-re" 14 `=_rc'
display as text _n "#### S6-re step 15"
capture noisily xttest0
gm26_save "S6-re" 15 `=_rc'
display as text _n "#### S6-re step 16"
capture noisily xtreg turnout democ lgdp trade i.colony i.region, re vce(cluster cid)
gm26_save "S6-re" 16 `=_rc'
display as text _n "#### S6-re step 17"
capture noisily testparm i.region
gm26_save "S6-re" 17 `=_rc'
display as text _n "#### S6-re step 18"
capture noisily margins region
gm26_save "S6-re" 18 `=_rc'
display as text _n "#### S6-re step 19"
capture noisily pwcompare region
gm26_save "S6-re" 19 `=_rc'
display as text _n "#### S6-re step 20"
capture noisily contrast region
gm26_save "S6-re" 20 `=_rc'

* ======================================================================
* S6-hausman · hausman and its options, warnings and refusals
display as text _n "==== S6-hausman"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-hausman" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-hausman step 0"
capture noisily quietly xtset cid year
gm26_save "S6-hausman" 0 `=_rc'
display as text _n "#### S6-hausman step 1"
capture noisily quietly xtreg turnout democ lgdp trade, fe
gm26_save "S6-hausman" 1 `=_rc'
display as text _n "#### S6-hausman step 2"
capture noisily estimates store fixed
gm26_save "S6-hausman" 2 `=_rc'
display as text _n "#### S6-hausman step 3"
capture noisily quietly xtreg turnout democ lgdp trade, re
gm26_save "S6-hausman" 3 `=_rc'
display as text _n "#### S6-hausman step 4"
capture noisily estimates store random
gm26_save "S6-hausman" 4 `=_rc'
display as text _n "#### S6-hausman step 5"
capture noisily hausman fixed random
gm26_save "S6-hausman" 5 `=_rc'
display as text _n "#### S6-hausman step 6"
capture noisily return list
gm26_save "S6-hausman" 6 `=_rc'
display as text _n "#### S6-hausman step 7"
capture noisily hausman fixed .
gm26_save "S6-hausman" 7 `=_rc'
display as text _n "#### S6-hausman step 8"
capture noisily hausman fixed random, sigmamore
gm26_save "S6-hausman" 8 `=_rc'
display as text _n "#### S6-hausman step 9"
capture noisily hausman fixed random, sigmaless
gm26_save "S6-hausman" 9 `=_rc'
display as text _n "#### S6-hausman step 10"
capture noisily hausman fixed random, constant
gm26_save "S6-hausman" 10 `=_rc'
display as text _n "#### S6-hausman step 11"
capture noisily hausman random fixed
gm26_save "S6-hausman" 11 `=_rc'
display as text _n "#### S6-hausman step 12"
capture noisily hausman fixed random, df(2)
gm26_save "S6-hausman" 12 `=_rc'
display as text _n "#### S6-hausman step 13"
capture noisily hausman fixed
gm26_save "S6-hausman" 13 `=_rc'
display as text _n "#### S6-hausman step 14"
capture noisily hausman fixed nosuch
gm26_save "S6-hausman" 14 `=_rc'
display as text _n "#### S6-hausman step 15"
capture noisily quietly xtreg turnout democ lgdp trade, fe vce(robust)
gm26_save "S6-hausman" 15 `=_rc'
display as text _n "#### S6-hausman step 16"
capture noisily estimates store fr
gm26_save "S6-hausman" 16 `=_rc'
display as text _n "#### S6-hausman step 17"
capture noisily hausman fr random
gm26_save "S6-hausman" 17 `=_rc'
display as text _n "#### S6-hausman step 18"
capture noisily hausman fr random, force
gm26_save "S6-hausman" 18 `=_rc'
display as text _n "#### S6-hausman step 19"
capture noisily quietly regress turnout democ lgdp trade
gm26_save "S6-hausman" 19 `=_rc'
display as text _n "#### S6-hausman step 20"
capture noisily estimates store ols
gm26_save "S6-hausman" 20 `=_rc'
display as text _n "#### S6-hausman step 21"
capture noisily hausman fixed ols
gm26_save "S6-hausman" 21 `=_rc'
display as text _n "#### S6-hausman step 22"
capture noisily quietly xtreg turnout democ lgdp trade i.year, fe
gm26_save "S6-hausman" 22 `=_rc'
display as text _n "#### S6-hausman step 23"
capture noisily estimates store fy
gm26_save "S6-hausman" 23 `=_rc'
display as text _n "#### S6-hausman step 24"
capture noisily quietly xtreg turnout democ lgdp trade i.year, re
gm26_save "S6-hausman" 24 `=_rc'
display as text _n "#### S6-hausman step 25"
capture noisily hausman fy .
gm26_save "S6-hausman" 25 `=_rc'
display as text _n "#### S6-hausman step 26"
capture noisily hausman fy ., sigmamore
gm26_save "S6-hausman" 26 `=_rc'

* ======================================================================
* S6-terms · factor variables, interactions, squares, lags, omitted terms and clusters above the panel
display as text _n "==== S6-terms"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-terms" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-terms step 0"
capture noisily quietly xtset cid year
gm26_save "S6-terms" 0 `=_rc'
display as text _n "#### S6-terms step 1"
capture noisily xtreg turnout c.democ##c.democ lgdp, fe
gm26_save "S6-terms" 1 `=_rc'
display as text _n "#### S6-terms step 2"
capture noisily margins, dydx(democ) at(democ = (20 50 80))
gm26_save "S6-terms" 2 `=_rc'
display as text _n "#### S6-terms step 3"
capture noisily xtreg turnout c.democ##i.colony lgdp, fe
gm26_save "S6-terms" 3 `=_rc'
display as text _n "#### S6-terms step 4"
capture noisily xtreg turnout democ colony region, fe
gm26_save "S6-terms" 4 `=_rc'
display as text _n "#### S6-terms step 5"
capture noisily xtreg turnout democ i.year, fe
gm26_save "S6-terms" 5 `=_rc'
display as text _n "#### S6-terms step 6"
capture noisily testparm i.year
gm26_save "S6-terms" 6 `=_rc'
display as text _n "#### S6-terms step 7"
capture noisily xtreg turnout L.turnout L.democ, fe
gm26_save "S6-terms" 7 `=_rc'
display as text _n "#### S6-terms step 8"
capture noisily xtreg turnout L(0/2).democ, re
gm26_save "S6-terms" 8 `=_rc'
display as text _n "#### S6-terms step 9"
capture noisily xtreg turnout democ lgdp trade, fe vce(cluster region)
gm26_save "S6-terms" 9 `=_rc'
display as text _n "#### S6-terms step 10"
capture noisily xtreg turnout democ lgdp trade, fe vce(cluster year)
gm26_save "S6-terms" 10 `=_rc'
display as text _n "#### S6-terms step 11"
capture noisily xtreg turnout democ lgdp trade, re vce(cluster region)
gm26_save "S6-terms" 11 `=_rc'
display as text _n "#### S6-terms step 12"
capture noisily xtreg turnout democ lgdp trade i.year, fe vce(cluster region)
gm26_save "S6-terms" 12 `=_rc'
display as text _n "#### S6-terms step 13"
capture noisily xtreg turnout democ lgdp trade if year > 2010, fe
gm26_save "S6-terms" 13 `=_rc'
display as text _n "#### S6-terms step 14"
capture noisily xtreg turnout democ if cid == 1, fe
gm26_save "S6-terms" 14 `=_rc'
display as text _n "#### S6-terms step 15"
capture noisily xtreg turnout democ if cid == 1, re
gm26_save "S6-terms" 15 `=_rc'
display as text _n "#### S6-terms step 16"
capture noisily xtreg turnout democ if cid == 15, fe
gm26_save "S6-terms" 16 `=_rc'
display as text _n "#### S6-terms step 17"
capture noisily xtreg turnout country, fe
gm26_save "S6-terms" 17 `=_rc'
display as text _n "#### S6-terms step 18"
capture noisily xtreg turnout, fe
gm26_save "S6-terms" 18 `=_rc'
display as text _n "#### S6-terms step 19"
capture noisily xtreg turnout, re
gm26_save "S6-terms" 19 `=_rc'
display as text _n "#### S6-terms step 20"
capture noisily xtreg turnout democ, fe re
gm26_save "S6-terms" 20 `=_rc'
display as text _n "#### S6-terms step 21"
capture noisily xtreg turnout democ, fe vce(hc3)
gm26_save "S6-terms" 21 `=_rc'

* ======================================================================
* S6-other · between effects, maximum likelihood, correlated random effects, population-averaged
display as text _n "==== S6-other"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-other" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-other step 0"
capture noisily quietly xtset cid year
gm26_save "S6-other" 0 `=_rc'
display as text _n "#### S6-other step 1"
capture noisily xtreg turnout democ lgdp trade, be
gm26_save "S6-other" 1 `=_rc'
display as text _n "#### S6-other step 2"
capture noisily predict double u, u
gm26_save "S6-other" 2 `=_rc'
display as text _n "#### S6-other step 3"
capture noisily summarize u
gm26_save "S6-other" 3 `=_rc'
display as text _n "#### S6-other step 4"
capture noisily estat ic
gm26_save "S6-other" 4 `=_rc'
display as text _n "#### S6-other step 5"
capture noisily xtreg turnout democ lgdp trade, be wls
gm26_save "S6-other" 5 `=_rc'
display as text _n "#### S6-other step 6"
capture noisily xtreg turnout democ lgdp trade, mle nolog
gm26_save "S6-other" 6 `=_rc'
display as text _n "#### S6-other step 7"
capture noisily estat ic
gm26_save "S6-other" 7 `=_rc'
display as text _n "#### S6-other step 8"
capture noisily estimates store full
gm26_save "S6-other" 8 `=_rc'
display as text _n "#### S6-other step 9"
capture noisily predict double um, u
gm26_save "S6-other" 9 `=_rc'
display as text _n "#### S6-other step 10"
capture noisily summarize um
gm26_save "S6-other" 10 `=_rc'
display as text _n "#### S6-other step 11"
capture noisily test democ
gm26_save "S6-other" 11 `=_rc'
display as text _n "#### S6-other step 12"
capture noisily xtreg turnout democ lgdp, mle nolog
gm26_save "S6-other" 12 `=_rc'
display as text _n "#### S6-other step 13"
capture noisily lrtest full
gm26_save "S6-other" 13 `=_rc'
display as text _n "#### S6-other step 14"
capture noisily xtreg turnout democ lgdp trade, cre
gm26_save "S6-other" 14 `=_rc'
display as text _n "#### S6-other step 15"
capture noisily xtreg turnout democ lgdp trade, cre vce(robust)
gm26_save "S6-other" 15 `=_rc'
display as text _n "#### S6-other step 16"
capture noisily xtreg turnout democ lgdp trade, pa nolog
gm26_save "S6-other" 16 `=_rc'
display as text _n "#### S6-other step 17"
capture noisily xtreg turnout democ lgdp trade, pa corr(ar1) nolog
gm26_save "S6-other" 17 `=_rc'
display as text _n "#### S6-other step 18"
capture noisily xtreg turnout democ lgdp trade, pa vce(robust) nolog
gm26_save "S6-other" 18 `=_rc'
display as text _n "#### S6-other step 19"
capture noisily xtreg turnout democ lgdp trade, re
gm26_save "S6-other" 19 `=_rc'
display as text _n "#### S6-other step 20"
capture noisily estat mundlak
gm26_save "S6-other" 20 `=_rc'

* ======================================================================
* S6-table · stored panel models side by side
display as text _n "==== S6-table"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-table" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-table step 0"
capture noisily quietly xtset cid year
gm26_save "S6-table" 0 `=_rc'
display as text _n "#### S6-table step 1"
capture noisily do "code/S6-table-1.do"
gm26_save "S6-table" 1 `=_rc'
display as text _n "#### S6-table step 2"
capture noisily estimates table ols fe re be
gm26_save "S6-table" 2 `=_rc'
display as text _n "#### S6-table step 3"
capture noisily estimates table fe re, b(%9.3f) se(%9.3f) stats(N N_g r2_w r2_b r2_o sigma_u sigma_e rho)
gm26_save "S6-table" 3 `=_rc'
display as text _n "#### S6-table step 4"
capture noisily estimates table fe re, star(.05 .01 .001) stats(N)
gm26_save "S6-table" 4 `=_rc'
display as text _n "#### S6-table step 5"
capture noisily estimates stats fe be
gm26_save "S6-table" 5 `=_rc'
display as text _n "#### S6-table step 6"
capture noisily estimates restore fe
gm26_save "S6-table" 6 `=_rc'
display as text _n "#### S6-table step 7"
capture noisily xtreg
gm26_save "S6-table" 7 `=_rc'
display as text _n "#### S6-table step 8"
capture noisily estimates replay re
gm26_save "S6-table" 8 `=_rc'
display as text _n "#### S6-table step 9"
capture noisily estimates dir
gm26_save "S6-table" 9 `=_rc'

* ======================================================================
* S6-pcse · panel-corrected standard errors
display as text _n "==== S6-pcse"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-pcse" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-pcse step 0"
capture noisily quietly xtset cid year
gm26_save "S6-pcse" 0 `=_rc'
display as text _n "#### S6-pcse step 1"
capture noisily xtpcse turnout democ lgdp trade
gm26_save "S6-pcse" 1 `=_rc'
display as text _n "#### S6-pcse step 2"
capture noisily xtpcse turnout democ lgdp trade if cid != 15
gm26_save "S6-pcse" 2 `=_rc'
display as text _n "#### S6-pcse step 3"
capture noisily xtpcse turnout democ lgdp trade if cid != 15, pairwise
gm26_save "S6-pcse" 3 `=_rc'
display as text _n "#### S6-pcse step 4"
capture noisily xtpcse turnout democ lgdp trade if cid != 15, hetonly
gm26_save "S6-pcse" 4 `=_rc'
display as text _n "#### S6-pcse step 5"
capture noisily xtpcse turnout democ lgdp trade if cid != 15, independent
gm26_save "S6-pcse" 5 `=_rc'
display as text _n "#### S6-pcse step 6"
capture noisily xtpcse turnout democ lgdp trade if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12)
gm26_save "S6-pcse" 6 `=_rc'
display as text _n "#### S6-pcse step 7"
capture noisily xtpcse turnout democ lgdp trade if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12), correlation(ar1)
gm26_save "S6-pcse" 7 `=_rc'
display as text _n "#### S6-pcse step 8"
capture noisily predict double xb
gm26_save "S6-pcse" 8 `=_rc'
display as text _n "#### S6-pcse step 9"
capture noisily predict double sp, stdp
gm26_save "S6-pcse" 9 `=_rc'
display as text _n "#### S6-pcse step 10"
capture noisily summarize xb sp
gm26_save "S6-pcse" 10 `=_rc'
display as text _n "#### S6-pcse step 11"
capture noisily test democ lgdp
gm26_save "S6-pcse" 11 `=_rc'
display as text _n "#### S6-pcse step 12"
capture noisily lincom democ + trade
gm26_save "S6-pcse" 12 `=_rc'
display as text _n "#### S6-pcse step 13"
capture noisily margins, at(democ = (20 50 80))
gm26_save "S6-pcse" 13 `=_rc'
display as text _n "#### S6-pcse step 14"
capture noisily ereturn list
gm26_save "S6-pcse" 14 `=_rc'
display as text _n "#### S6-pcse step 15"
capture noisily xtpcse turnout democ lgdp trade if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12), correlation(psar1)
gm26_save "S6-pcse" 15 `=_rc'
display as text _n "#### S6-pcse step 16"
capture noisily xtpcse turnout democ lgdp trade if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12), correlation(ar1) rhotype(tscorr)
gm26_save "S6-pcse" 16 `=_rc'
display as text _n "#### S6-pcse step 17"
capture noisily xtpcse turnout democ lgdp trade if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12), nmk np1
gm26_save "S6-pcse" 17 `=_rc'
display as text _n "#### S6-pcse step 18"
capture noisily xtpcse turnout democ i.colony lgdp if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12)
gm26_save "S6-pcse" 18 `=_rc'
display as text _n "#### S6-pcse step 19"
capture noisily xtpcse turnout L.turnout democ if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12)
gm26_save "S6-pcse" 19 `=_rc'
display as text _n "#### S6-pcse step 20"
capture noisily xtpcse
gm26_save "S6-pcse" 20 `=_rc'

* ======================================================================
* S6-gls · feasible generalized least squares
display as text _n "==== S6-gls"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-gls" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-gls step 0"
capture noisily quietly xtset cid year
gm26_save "S6-gls" 0 `=_rc'
display as text _n "#### S6-gls step 1"
capture noisily keep if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12)
gm26_save "S6-gls" 1 `=_rc'
display as text _n "#### S6-gls step 2"
capture noisily xtgls turnout democ lgdp trade
gm26_save "S6-gls" 2 `=_rc'
display as text _n "#### S6-gls step 3"
capture noisily xtgls turnout democ lgdp trade, panels(heteroskedastic)
gm26_save "S6-gls" 3 `=_rc'
display as text _n "#### S6-gls step 4"
capture noisily xtgls turnout democ lgdp trade, panels(correlated)
gm26_save "S6-gls" 4 `=_rc'
display as text _n "#### S6-gls step 5"
capture noisily xtgls turnout democ lgdp trade, corr(ar1)
gm26_save "S6-gls" 5 `=_rc'
display as text _n "#### S6-gls step 6"
capture noisily xtgls turnout democ lgdp trade, panels(heteroskedastic) corr(psar1)
gm26_save "S6-gls" 6 `=_rc'
display as text _n "#### S6-gls step 7"
capture noisily xtgls turnout democ lgdp trade, igls panels(heteroskedastic) nolog
gm26_save "S6-gls" 7 `=_rc'
display as text _n "#### S6-gls step 8"
capture noisily test democ
gm26_save "S6-gls" 8 `=_rc'

* ======================================================================
* S6-logit-re · random-effects logit and what follows
display as text _n "==== S6-logit-re"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-logit-re" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-logit-re step 0"
capture noisily quietly xtset cid year
gm26_save "S6-logit-re" 0 `=_rc'
display as text _n "#### S6-logit-re step 1"
capture noisily xtlogit conflict democ lgdp
gm26_save "S6-logit-re" 1 `=_rc'
display as text _n "#### S6-logit-re step 2"
capture noisily xtlogit conflict democ lgdp, or
gm26_save "S6-logit-re" 2 `=_rc'
display as text _n "#### S6-logit-re step 3"
capture noisily xtlogit, level(90)
gm26_save "S6-logit-re" 3 `=_rc'
display as text _n "#### S6-logit-re step 4"
capture noisily xtlogit conflict democ lgdp, re nolog intpoints(20)
gm26_save "S6-logit-re" 4 `=_rc'
display as text _n "#### S6-logit-re step 5"
capture noisily predict xb
gm26_save "S6-logit-re" 5 `=_rc'
display as text _n "#### S6-logit-re step 6"
capture noisily predict pr, pr
gm26_save "S6-logit-re" 6 `=_rc'
display as text _n "#### S6-logit-re step 7"
capture noisily predict pu0, pu0
gm26_save "S6-logit-re" 7 `=_rc'
display as text _n "#### S6-logit-re step 8"
capture noisily predict sp, stdp
gm26_save "S6-logit-re" 8 `=_rc'
display as text _n "#### S6-logit-re step 9"
capture noisily summarize xb pr pu0 sp
gm26_save "S6-logit-re" 9 `=_rc'
display as text _n "#### S6-logit-re step 10"
capture noisily margins
gm26_save "S6-logit-re" 10 `=_rc'
display as text _n "#### S6-logit-re step 11"
capture noisily margins, dydx(*)
gm26_save "S6-logit-re" 11 `=_rc'
display as text _n "#### S6-logit-re step 12"
capture noisily margins, at(democ = (20 50 80))
gm26_save "S6-logit-re" 12 `=_rc'
display as text _n "#### S6-logit-re step 13"
capture noisily margins, predict(pu0) at(democ = (20 50 80))
gm26_save "S6-logit-re" 13 `=_rc'
display as text _n "#### S6-logit-re step 14"
capture noisily test democ lgdp
gm26_save "S6-logit-re" 14 `=_rc'
display as text _n "#### S6-logit-re step 15"
capture noisily lincom democ, or
gm26_save "S6-logit-re" 15 `=_rc'
display as text _n "#### S6-logit-re step 16"
capture noisily estat ic
gm26_save "S6-logit-re" 16 `=_rc'
display as text _n "#### S6-logit-re step 17"
capture noisily ereturn list
gm26_save "S6-logit-re" 17 `=_rc'
display as text _n "#### S6-logit-re step 18"
capture noisily xtlogit conflict democ lgdp i.colony, vce(robust) nolog
gm26_save "S6-logit-re" 18 `=_rc'
display as text _n "#### S6-logit-re step 19"
capture noisily xtlogit conflict democ c.democ#c.democ, nolog
gm26_save "S6-logit-re" 19 `=_rc'

* ======================================================================
* S6-logit-fe · conditional logit: countries without variation, time-invariant terms, clogit, hausman
display as text _n "==== S6-logit-fe"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-logit-fe" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-logit-fe step 0"
capture noisily quietly xtset cid year
gm26_save "S6-logit-fe" 0 `=_rc'
display as text _n "#### S6-logit-fe step 1"
capture noisily xtlogit conflict democ lgdp, fe
gm26_save "S6-logit-fe" 1 `=_rc'
display as text _n "#### S6-logit-fe step 2"
capture noisily estimates store fe
gm26_save "S6-logit-fe" 2 `=_rc'
display as text _n "#### S6-logit-fe step 3"
capture noisily predict pc1
gm26_save "S6-logit-fe" 3 `=_rc'
display as text _n "#### S6-logit-fe step 4"
capture noisily predict xb, xb
gm26_save "S6-logit-fe" 4 `=_rc'
display as text _n "#### S6-logit-fe step 5"
capture noisily predict pu0, pu0
gm26_save "S6-logit-fe" 5 `=_rc'
display as text _n "#### S6-logit-fe step 6"
capture noisily summarize pc1 xb pu0
gm26_save "S6-logit-fe" 6 `=_rc'
display as text _n "#### S6-logit-fe step 7"
capture noisily margins, dydx(democ)
gm26_save "S6-logit-fe" 7 `=_rc'
display as text _n "#### S6-logit-fe step 8"
capture noisily margins, dydx(democ) predict(pu0)
gm26_save "S6-logit-fe" 8 `=_rc'
display as text _n "#### S6-logit-fe step 9"
capture noisily xtlogit conflict democ lgdp colony, fe nolog
gm26_save "S6-logit-fe" 9 `=_rc'
display as text _n "#### S6-logit-fe step 10"
capture noisily xtlogit conflict democ lgdp, fe or nolog
gm26_save "S6-logit-fe" 10 `=_rc'
display as text _n "#### S6-logit-fe step 11"
capture noisily clogit conflict democ lgdp, group(cid)
gm26_save "S6-logit-fe" 11 `=_rc'
display as text _n "#### S6-logit-fe step 12"
capture noisily clogit conflict democ lgdp, group(cid) or nolog vce(robust)
gm26_save "S6-logit-fe" 12 `=_rc'
display as text _n "#### S6-logit-fe step 13"
capture noisily clogit conflict democ lgdp
gm26_save "S6-logit-fe" 13 `=_rc'
display as text _n "#### S6-logit-fe step 14"
capture noisily estat ic
gm26_save "S6-logit-fe" 14 `=_rc'
display as text _n "#### S6-logit-fe step 15"
capture noisily xtlogit conflict democ lgdp, re nolog
gm26_save "S6-logit-fe" 15 `=_rc'
display as text _n "#### S6-logit-fe step 16"
capture noisily hausman fe .
gm26_save "S6-logit-fe" 16 `=_rc'
display as text _n "#### S6-logit-fe step 17"
capture noisily xtlogit conflict democ lgdp if cid == 7, fe
gm26_save "S6-logit-fe" 17 `=_rc'

* ======================================================================
* S6-probit · random-effects and population-averaged probit
display as text _n "==== S6-probit"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-probit" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-probit step 0"
capture noisily quietly xtset cid year
gm26_save "S6-probit" 0 `=_rc'
display as text _n "#### S6-probit step 1"
capture noisily xtprobit conflict democ lgdp
gm26_save "S6-probit" 1 `=_rc'
display as text _n "#### S6-probit step 2"
capture noisily predict pr, pr
gm26_save "S6-probit" 2 `=_rc'
display as text _n "#### S6-probit step 3"
capture noisily predict pu0, pu0
gm26_save "S6-probit" 3 `=_rc'
display as text _n "#### S6-probit step 4"
capture noisily summarize pr pu0
gm26_save "S6-probit" 4 `=_rc'
display as text _n "#### S6-probit step 5"
capture noisily margins, dydx(*)
gm26_save "S6-probit" 5 `=_rc'
display as text _n "#### S6-probit step 6"
capture noisily xtprobit conflict democ lgdp, pa
gm26_save "S6-probit" 6 `=_rc'
display as text _n "#### S6-probit step 7"
capture noisily xtprobit conflict democ lgdp, pa corr(independent) nolog
gm26_save "S6-probit" 7 `=_rc'
display as text _n "#### S6-probit step 8"
capture noisily xtlogit conflict democ lgdp, pa nolog
gm26_save "S6-probit" 8 `=_rc'
display as text _n "#### S6-probit step 9"
capture noisily xtlogit conflict democ lgdp, pa vce(robust) or nolog
gm26_save "S6-probit" 9 `=_rc'
display as text _n "#### S6-probit step 10"
capture noisily margins, dydx(democ)
gm26_save "S6-probit" 10 `=_rc'
display as text _n "#### S6-probit step 11"
capture noisily xtprobit conflict democ lgdp, fe
gm26_save "S6-probit" 11 `=_rc'

* ======================================================================
* S6-poisson · random- and fixed-effects Poisson
display as text _n "==== S6-poisson"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-poisson" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-poisson step 0"
capture noisily quietly xtset cid year
gm26_save "S6-poisson" 0 `=_rc'
display as text _n "#### S6-poisson step 1"
capture noisily xtpoisson protests democ lgdp
gm26_save "S6-poisson" 1 `=_rc'
display as text _n "#### S6-poisson step 2"
capture noisily xtpoisson protests democ lgdp, irr nolog
gm26_save "S6-poisson" 2 `=_rc'
display as text _n "#### S6-poisson step 3"
capture noisily predict n
gm26_save "S6-poisson" 3 `=_rc'
display as text _n "#### S6-poisson step 4"
capture noisily predict nu0, nu0
gm26_save "S6-poisson" 4 `=_rc'
display as text _n "#### S6-poisson step 5"
capture noisily summarize n nu0
gm26_save "S6-poisson" 5 `=_rc'
display as text _n "#### S6-poisson step 6"
capture noisily margins, dydx(democ)
gm26_save "S6-poisson" 6 `=_rc'
display as text _n "#### S6-poisson step 7"
capture noisily estat ic
gm26_save "S6-poisson" 7 `=_rc'
display as text _n "#### S6-poisson step 8"
capture noisily estimates store re
gm26_save "S6-poisson" 8 `=_rc'
display as text _n "#### S6-poisson step 9"
capture noisily xtpoisson protests democ lgdp, fe
gm26_save "S6-poisson" 9 `=_rc'
display as text _n "#### S6-poisson step 10"
capture noisily estimates store fe
gm26_save "S6-poisson" 10 `=_rc'
display as text _n "#### S6-poisson step 11"
capture noisily hausman fe re
gm26_save "S6-poisson" 11 `=_rc'
display as text _n "#### S6-poisson step 12"
capture noisily xtpoisson protests democ lgdp, fe vce(robust) nolog
gm26_save "S6-poisson" 12 `=_rc'
display as text _n "#### S6-poisson step 13"
capture noisily xtpoisson protests democ lgdp, normal nolog
gm26_save "S6-poisson" 13 `=_rc'
display as text _n "#### S6-poisson step 14"
capture noisily xtpoisson protests democ lgdp, pa nolog
gm26_save "S6-poisson" 14 `=_rc'
display as text _n "#### S6-poisson step 15"
capture noisily xtpoisson protests democ lgdp, re vce(robust) nolog
gm26_save "S6-poisson" 15 `=_rc'
display as text _n "#### S6-poisson step 16"
capture noisily ereturn list
gm26_save "S6-poisson" 16 `=_rc'

* ======================================================================
* S6-gee · xtgee
display as text _n "==== S6-gee"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-gee" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-gee step 0"
capture noisily quietly xtset cid year
gm26_save "S6-gee" 0 `=_rc'
display as text _n "#### S6-gee step 1"
capture noisily xtgee turnout democ lgdp trade
gm26_save "S6-gee" 1 `=_rc'
display as text _n "#### S6-gee step 2"
capture noisily xtgee turnout democ lgdp trade, corr(ar1) force nolog
gm26_save "S6-gee" 2 `=_rc'
display as text _n "#### S6-gee step 3"
capture noisily xtgee turnout democ lgdp trade if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12), corr(ar1) nolog
gm26_save "S6-gee" 3 `=_rc'
display as text _n "#### S6-gee step 4"
capture noisily estat wcorrelation
gm26_save "S6-gee" 4 `=_rc'
display as text _n "#### S6-gee step 5"
capture noisily xtgee conflict democ lgdp, family(binomial) link(logit) corr(exchangeable) vce(robust) nolog eform
gm26_save "S6-gee" 5 `=_rc'
display as text _n "#### S6-gee step 6"
capture noisily xtgee protests democ lgdp, family(poisson) corr(independent) nolog
gm26_save "S6-gee" 6 `=_rc'
display as text _n "#### S6-gee step 7"
capture noisily predict mu
gm26_save "S6-gee" 7 `=_rc'
display as text _n "#### S6-gee step 8"
capture noisily summarize mu
gm26_save "S6-gee" 8 `=_rc'
display as text _n "#### S6-gee step 9"
capture noisily test democ
gm26_save "S6-gee" 9 `=_rc'

* ======================================================================
* S6-cre-corr · the correlation in the header of xtreg, cre: one predictor, then two; balanced and not (its formula is not known)
display as text _n "==== S6-cre-corr"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-cre-corr" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-cre-corr step 0"
capture noisily quietly xtset cid year
gm26_save "S6-cre-corr" 0 `=_rc'
display as text _n "#### S6-cre-corr step 1"
capture noisily xtreg turnout democ, cre
gm26_save "S6-cre-corr" 1 `=_rc'
display as text _n "#### S6-cre-corr step 2"
capture noisily xtreg turnout democ if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12), cre
gm26_save "S6-cre-corr" 2 `=_rc'
display as text _n "#### S6-cre-corr step 3"
capture noisily xtreg turnout democ lgdp if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12), cre
gm26_save "S6-cre-corr" 3 `=_rc'
display as text _n "#### S6-cre-corr step 4"
capture noisily xtreg turnout democ colony if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12), cre
gm26_save "S6-cre-corr" 4 `=_rc'
display as text _n "#### S6-cre-corr step 5"
capture noisily xtreg turnout democ lgdp, cre
gm26_save "S6-cre-corr" 5 `=_rc'
display as text _n "#### S6-cre-corr step 6"
capture noisily do "code/S6-cre-corr-6.do"
gm26_save "S6-cre-corr" 6 `=_rc'
display as text _n "#### S6-cre-corr step 7"
capture noisily predict double xb, xb
gm26_save "S6-cre-corr" 7 `=_rc'
display as text _n "#### S6-cre-corr step 8"
capture noisily summarize xb
gm26_save "S6-cre-corr" 8 `=_rc'

* ======================================================================
* S6-labels · the labels of predicted variables
display as text _n "==== S6-labels"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-labels" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-labels step 0"
capture noisily quietly xtset cid year
gm26_save "S6-labels" 0 `=_rc'
display as text _n "#### S6-labels step 1"
capture noisily do "code/S6-labels-1.do"
gm26_save "S6-labels" 1 `=_rc'
display as text _n "#### S6-labels step 2"
capture noisily describe a* b* c* d* e* f* g*
gm26_save "S6-labels" 2 `=_rc'
display as text _n "#### S6-labels step 3"
capture noisily summarize a* b* c* d* e* f* g*
gm26_save "S6-labels" 3 `=_rc'

* ======================================================================
* S6-zero · no panel effect at all: sigma_u is 0
display as text _n "==== S6-zero"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-zero" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-zero step 0"
capture noisily quietly xtset cid year
gm26_save "S6-zero" 0 `=_rc'
display as text _n "#### S6-zero step 1"
capture noisily do "code/S6-zero-1.do"
gm26_save "S6-zero" 1 `=_rc'
display as text _n "#### S6-zero step 2"
capture noisily xtreg r democ, re
gm26_save "S6-zero" 2 `=_rc'
display as text _n "#### S6-zero step 3"
capture noisily xttest0
gm26_save "S6-zero" 3 `=_rc'
display as text _n "#### S6-zero step 4"
capture noisily predict double u, u
gm26_save "S6-zero" 4 `=_rc'
display as text _n "#### S6-zero step 5"
capture noisily summarize u
gm26_save "S6-zero" 5 `=_rc'
display as text _n "#### S6-zero step 6"
capture noisily xtreg r democ, mle nolog
gm26_save "S6-zero" 6 `=_rc'
display as text _n "#### S6-zero step 7"
capture noisily estat ic
gm26_save "S6-zero" 7 `=_rc'
display as text _n "#### S6-zero step 8"
capture noisily xtreg r democ, be
gm26_save "S6-zero" 8 `=_rc'
display as text _n "#### S6-zero step 9"
capture noisily xtreg r democ, re sa
gm26_save "S6-zero" 9 `=_rc'

* ======================================================================
* S6-weights · weights that do not change within a country
display as text _n "==== S6-weights"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-weights" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-weights step 0"
capture noisily quietly xtset cid year
gm26_save "S6-weights" 0 `=_rc'
display as text _n "#### S6-weights step 1"
capture noisily do "code/S6-weights-1.do"
gm26_save "S6-weights" 1 `=_rc'
display as text _n "#### S6-weights step 2"
capture noisily xtreg turnout democ lgdp [aw=w], fe
gm26_save "S6-weights" 2 `=_rc'
display as text _n "#### S6-weights step 3"
capture noisily xtreg turnout democ lgdp [fw=w], fe
gm26_save "S6-weights" 3 `=_rc'
display as text _n "#### S6-weights step 4"
capture noisily xtreg turnout democ lgdp [pw=w], fe
gm26_save "S6-weights" 4 `=_rc'
display as text _n "#### S6-weights step 5"
capture noisily xtreg turnout democ lgdp [aw=v], fe
gm26_save "S6-weights" 5 `=_rc'
display as text _n "#### S6-weights step 6"
capture noisily xtreg turnout democ lgdp [aw=w], re
gm26_save "S6-weights" 6 `=_rc'
display as text _n "#### S6-weights step 7"
capture noisily xtreg turnout democ lgdp [iw=w], mle nolog
gm26_save "S6-weights" 7 `=_rc'
display as text _n "#### S6-weights step 8"
capture noisily xtgee turnout democ lgdp [pw=w], nolog
gm26_save "S6-weights" 8 `=_rc'
display as text _n "#### S6-weights step 9"
capture noisily clogit conflict democ lgdp [fw=w], group(cid) nolog
gm26_save "S6-weights" 9 `=_rc'
display as text _n "#### S6-weights step 10"
capture noisily xtlogit conflict democ lgdp [iw=w], re nolog
gm26_save "S6-weights" 10 `=_rc'
display as text _n "#### S6-weights step 11"
capture noisily xtpcse turnout democ lgdp [aw=w] if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12)
gm26_save "S6-weights" 11 `=_rc'

* ======================================================================
* S6-dkraay · Driscoll-Kraay errors, absorb() and other options of xtreg in Stata 19
display as text _n "==== S6-dkraay"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-dkraay" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-dkraay step 0"
capture noisily quietly xtset cid year
gm26_save "S6-dkraay" 0 `=_rc'
display as text _n "#### S6-dkraay step 1"
capture noisily xtreg turnout democ lgdp, fe vce(dkraay 3)
gm26_save "S6-dkraay" 1 `=_rc'
display as text _n "#### S6-dkraay step 2"
capture noisily xtreg turnout democ lgdp, fe vce(dkraay)
gm26_save "S6-dkraay" 2 `=_rc'
display as text _n "#### S6-dkraay step 3"
capture noisily xtreg turnout democ lgdp, re vce(dkraay 3)
gm26_save "S6-dkraay" 3 `=_rc'
display as text _n "#### S6-dkraay step 4"
capture noisily xtreg turnout democ lgdp, fe absorb(year)
gm26_save "S6-dkraay" 4 `=_rc'
display as text _n "#### S6-dkraay step 5"
capture noisily xtreg turnout democ lgdp, fe vce(cluster cid year)
gm26_save "S6-dkraay" 5 `=_rc'
display as text _n "#### S6-dkraay step 6"
capture noisily xtreg turnout democ lgdp, fe vce(hc2)
gm26_save "S6-dkraay" 6 `=_rc'
display as text _n "#### S6-dkraay step 7"
capture noisily xtreg turnout democ lgdp, be wls
gm26_save "S6-dkraay" 7 `=_rc'
display as text _n "#### S6-dkraay step 8"
capture noisily xtreg turnout democ lgdp trade, re theta
gm26_save "S6-dkraay" 8 `=_rc'
display as text _n "#### S6-dkraay step 9"
capture noisily xtreg turnout democ if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12), re theta
gm26_save "S6-dkraay" 9 `=_rc'

* ======================================================================
* S6-describe2 · few panels, many rows, long labels, odd conditions
display as text _n "==== S6-describe2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-describe2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-describe2 step 0"
capture noisily quietly xtset cid year
gm26_save "S6-describe2" 0 `=_rc'
display as text _n "#### S6-describe2 step 1"
capture noisily xtdescribe if cid <= 2
gm26_save "S6-describe2" 1 `=_rc'
display as text _n "#### S6-describe2 step 2"
capture noisily xtdescribe if cid == 3
gm26_save "S6-describe2" 2 `=_rc'
display as text _n "#### S6-describe2 step 3"
capture noisily xtdescribe if year <= 1998
gm26_save "S6-describe2" 3 `=_rc'
display as text _n "#### S6-describe2 step 4"
capture noisily xtdescribe if year <= 1997
gm26_save "S6-describe2" 4 `=_rc'
display as text _n "#### S6-describe2 step 5"
capture noisily xtdescribe if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12)
gm26_save "S6-describe2" 5 `=_rc'
display as text _n "#### S6-describe2 step 6"
capture noisily xttab colony if cid <= 3
gm26_save "S6-describe2" 6 `=_rc'
display as text _n "#### S6-describe2 step 7"
capture noisily xttrans conflict if year > 2010
gm26_save "S6-describe2" 7 `=_rc'
display as text _n "#### S6-describe2 step 8"
capture noisily xttrans region
gm26_save "S6-describe2" 8 `=_rc'
display as text _n "#### S6-describe2 step 9"
capture noisily xtsum L.turnout D.democ
gm26_save "S6-describe2" 9 `=_rc'
display as text _n "#### S6-describe2 step 10"
capture noisily do "code/S6-describe2-10.do"
gm26_save "S6-describe2" 10 `=_rc'
display as text _n "#### S6-describe2 step 11"
capture noisily xttab regime
gm26_save "S6-describe2" 11 `=_rc'
display as text _n "#### S6-describe2 step 12"
capture noisily xttrans regime, freq
gm26_save "S6-describe2" 12 `=_rc'
display as text _n "#### S6-describe2 step 13"
capture noisily do "code/S6-describe2-13.do"
gm26_save "S6-describe2" 13 `=_rc'
display as text _n "#### S6-describe2 step 14"
capture noisily xtset cid year, delta(2)
gm26_save "S6-describe2" 14 `=_rc'
display as text _n "#### S6-describe2 step 15"
capture noisily quietly xtset cid year
gm26_save "S6-describe2" 15 `=_rc'
display as text _n "#### S6-describe2 step 16"
capture noisily do "code/S6-describe2-16.do"
gm26_save "S6-describe2" 16 `=_rc'
display as text _n "#### S6-describe2 step 17"
capture noisily xtdescribe
gm26_save "S6-describe2" 17 `=_rc'
display as text _n "#### S6-describe2 step 18"
capture noisily xttrans conflict
gm26_save "S6-describe2" 18 `=_rc'

* ======================================================================
* S6-pcse2 · xtpcse and xtgls: gaps, year indicators, unequal lengths
display as text _n "==== S6-pcse2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-pcse2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-pcse2 step 0"
capture noisily quietly xtset cid year
gm26_save "S6-pcse2" 0 `=_rc'
display as text _n "#### S6-pcse2 step 1"
capture noisily xtpcse turnout democ lgdp trade if cid != 15, correlation(ar1)
gm26_save "S6-pcse2" 1 `=_rc'
display as text _n "#### S6-pcse2 step 2"
capture noisily xtpcse turnout democ lgdp trade if cid != 15, correlation(ar1) detail
gm26_save "S6-pcse2" 2 `=_rc'
display as text _n "#### S6-pcse2 step 3"
capture noisily xtpcse turnout democ lgdp trade if cid != 15, correlation(ar1) pairwise
gm26_save "S6-pcse2" 3 `=_rc'
display as text _n "#### S6-pcse2 step 4"
capture noisily xtpcse turnout democ lgdp trade if cid != 15, correlation(psar1) hetonly
gm26_save "S6-pcse2" 4 `=_rc'
display as text _n "#### S6-pcse2 step 5"
capture noisily xtpcse turnout democ lgdp trade if cid != 15, nmk hetonly
gm26_save "S6-pcse2" 5 `=_rc'
display as text _n "#### S6-pcse2 step 6"
capture noisily xtpcse turnout democ lgdp i.year if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12)
gm26_save "S6-pcse2" 6 `=_rc'
display as text _n "#### S6-pcse2 step 7"
capture noisily testparm i.year
gm26_save "S6-pcse2" 7 `=_rc'
display as text _n "#### S6-pcse2 step 8"
capture noisily xtpcse turnout democ lgdp trade if cid <= 6, correlation(psar1)
gm26_save "S6-pcse2" 8 `=_rc'
display as text _n "#### S6-pcse2 step 9"
capture noisily xtpcse turnout democ lgdp trade, robust
gm26_save "S6-pcse2" 9 `=_rc'
display as text _n "#### S6-pcse2 step 10"
capture noisily xtpcse turnout democ, noconstant hetonly
gm26_save "S6-pcse2" 10 `=_rc'
display as text _n "#### S6-pcse2 step 11"
capture noisily xtgls turnout democ lgdp trade if cid != 15, corr(ar1) force
gm26_save "S6-pcse2" 11 `=_rc'
display as text _n "#### S6-pcse2 step 12"
capture noisily xtgls turnout democ lgdp trade if cid != 15, corr(ar1)
gm26_save "S6-pcse2" 12 `=_rc'
display as text _n "#### S6-pcse2 step 13"
capture noisily xtgls turnout democ lgdp trade if cid != 15, panels(heteroskedastic) corr(psar1) force
gm26_save "S6-pcse2" 13 `=_rc'
display as text _n "#### S6-pcse2 step 14"
capture noisily xtgls turnout democ lgdp trade if cid != 15, panels(heteroskedastic)
gm26_save "S6-pcse2" 14 `=_rc'
display as text _n "#### S6-pcse2 step 15"
capture noisily margins, dydx(democ)
gm26_save "S6-pcse2" 15 `=_rc'
display as text _n "#### S6-pcse2 step 16"
capture noisily xtgls turnout democ lgdp trade if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12) & year < 2001, panels(correlated)
gm26_save "S6-pcse2" 16 `=_rc'
display as text _n "#### S6-pcse2 step 17"
capture noisily xtgls turnout democ lgdp trade if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12), panels(heteroskedastic) corr(ar1) igls nolog
gm26_save "S6-pcse2" 17 `=_rc'
display as text _n "#### S6-pcse2 step 18"
capture noisily xtgls turnout democ lgdp trade if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12), panels(heteroskedastic) igls nolog
gm26_save "S6-pcse2" 18 `=_rc'
display as text _n "#### S6-pcse2 step 19"
capture noisily ereturn list
gm26_save "S6-pcse2" 19 `=_rc'

* ======================================================================
* S6-terms2 · terms that drop out, and margins of them; hausman with factor levels
display as text _n "==== S6-terms2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-terms2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-terms2 step 0"
capture noisily quietly xtset cid year
gm26_save "S6-terms2" 0 `=_rc'
display as text _n "#### S6-terms2 step 1"
capture noisily xtreg turnout democ i.regime colony, fe
gm26_save "S6-terms2" 1 `=_rc'
display as text _n "#### S6-terms2 step 2"
capture noisily margins, dydx(colony)
gm26_save "S6-terms2" 2 `=_rc'
display as text _n "#### S6-terms2 step 3"
capture noisily margins, dydx(regime)
gm26_save "S6-terms2" 3 `=_rc'
display as text _n "#### S6-terms2 step 4"
capture noisily margins regime
gm26_save "S6-terms2" 4 `=_rc'
display as text _n "#### S6-terms2 step 5"
capture noisily estimates store f
gm26_save "S6-terms2" 5 `=_rc'
display as text _n "#### S6-terms2 step 6"
capture noisily quietly xtreg turnout democ i.regime colony, re
gm26_save "S6-terms2" 6 `=_rc'
display as text _n "#### S6-terms2 step 7"
capture noisily hausman f .
gm26_save "S6-terms2" 7 `=_rc'
display as text _n "#### S6-terms2 step 8"
capture noisily test 2.regime = 3.regime
gm26_save "S6-terms2" 8 `=_rc'
display as text _n "#### S6-terms2 step 9"
capture noisily pwcompare regime, effects
gm26_save "S6-terms2" 9 `=_rc'
display as text _n "#### S6-terms2 step 10"
capture noisily xtreg turnout democ i.regime colony, mle nolog
gm26_save "S6-terms2" 10 `=_rc'
display as text _n "#### S6-terms2 step 11"
capture noisily margins regime
gm26_save "S6-terms2" 11 `=_rc'
display as text _n "#### S6-terms2 step 12"
capture noisily marginsplot
gm26_save "S6-terms2" 12 `=_rc'
display as text _n "#### S6-terms2 step 13"
capture noisily xtlogit conflict i.regime lgdp, fe nolog
gm26_save "S6-terms2" 13 `=_rc'
display as text _n "#### S6-terms2 step 14"
capture noisily margins regime
gm26_save "S6-terms2" 14 `=_rc'
display as text _n "#### S6-terms2 step 15"
capture noisily estimates store l
gm26_save "S6-terms2" 15 `=_rc'
display as text _n "#### S6-terms2 step 16"
capture noisily estimates dir
gm26_save "S6-terms2" 16 `=_rc'
display as text _n "#### S6-terms2 step 17"
capture noisily xtlogit conflict i.regime lgdp, re nolog
gm26_save "S6-terms2" 17 `=_rc'
display as text _n "#### S6-terms2 step 18"
capture noisily hausman l .
gm26_save "S6-terms2" 18 `=_rc'
display as text _n "#### S6-terms2 step 19"
capture noisily xtlogit conflict democ if conflict == 0
gm26_save "S6-terms2" 19 `=_rc'

* ======================================================================
* S6-count2 · xtpoisson and clogit: countries without events, clusters, notes
display as text _n "==== S6-count2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-count2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-count2 step 0"
capture noisily quietly xtset cid year
gm26_save "S6-count2" 0 `=_rc'
display as text _n "#### S6-count2 step 1"
capture noisily do "code/S6-count2-1.do"
gm26_save "S6-count2" 1 `=_rc'
display as text _n "#### S6-count2 step 2"
capture noisily predict double n1
gm26_save "S6-count2" 2 `=_rc'
display as text _n "#### S6-count2 step 3"
capture noisily margins, dydx(democ)
gm26_save "S6-count2" 3 `=_rc'
display as text _n "#### S6-count2 step 4"
capture noisily margins, dydx(democ) predict(nu0)
gm26_save "S6-count2" 4 `=_rc'
display as text _n "#### S6-count2 step 5"
capture noisily xtpoisson protests democ lgdp, fe vce(robust) irr nolog
gm26_save "S6-count2" 5 `=_rc'
display as text _n "#### S6-count2 step 6"
capture noisily xtpoisson protests democ lgdp, exposure(democ) nolog
gm26_save "S6-count2" 6 `=_rc'
display as text _n "#### S6-count2 step 7"
capture noisily xtpoisson protests democ lgdp, normal intpoints(20) nolog
gm26_save "S6-count2" 7 `=_rc'
display as text _n "#### S6-count2 step 8"
capture noisily margins, dydx(democ)
gm26_save "S6-count2" 8 `=_rc'
display as text _n "#### S6-count2 step 9"
capture noisily clogit conflict democ lgdp, group(cid) vce(cluster region) nolog
gm26_save "S6-count2" 9 `=_rc'
display as text _n "#### S6-count2 step 10"
capture noisily clogit conflict democ lgdp colony, group(cid) nolog
gm26_save "S6-count2" 10 `=_rc'
display as text _n "#### S6-count2 step 11"
capture noisily xtpoisson conflict democ lgdp, pa corr(ar1) nolog
gm26_save "S6-count2" 11 `=_rc'
display as text _n "#### S6-count2 step 12"
capture noisily xtpoisson turnout democ, nolog
gm26_save "S6-count2" 12 `=_rc'
display as text _n "#### S6-count2 step 13"
capture noisily xtpoisson protests democ, fe or
gm26_save "S6-count2" 13 `=_rc'

* ======================================================================
* S6-gee2 · xtgee: working correlations, families, unequal lengths
display as text _n "==== S6-gee2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-gee2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-gee2 step 0"
capture noisily quietly xtset cid year
gm26_save "S6-gee2" 0 `=_rc'
display as text _n "#### S6-gee2 step 1"
capture noisily xtgee turnout democ lgdp if cid != 15, corr(ar1) nolog
gm26_save "S6-gee2" 1 `=_rc'
display as text _n "#### S6-gee2 step 2"
capture noisily estat wcorrelation, compact
gm26_save "S6-gee2" 2 `=_rc'
display as text _n "#### S6-gee2 step 3"
capture noisily estat wcorrelation, format(%6.3f)
gm26_save "S6-gee2" 3 `=_rc'
display as text _n "#### S6-gee2 step 4"
capture noisily xtgee turnout democ lgdp if cid != 15, corr(ar1) force nolog
gm26_save "S6-gee2" 4 `=_rc'
display as text _n "#### S6-gee2 step 5"
capture noisily xtgee turnout democ lgdp if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12) & year >= 2016, corr(unstructured) nolog
gm26_save "S6-gee2" 5 `=_rc'
display as text _n "#### S6-gee2 step 6"
capture noisily estat wcorrelation
gm26_save "S6-gee2" 6 `=_rc'
display as text _n "#### S6-gee2 step 7"
capture noisily xtgee conflict democ lgdp, family(binomial) link(probit) vce(robust) nolog
gm26_save "S6-gee2" 7 `=_rc'
display as text _n "#### S6-gee2 step 8"
capture noisily margins, dydx(democ)
gm26_save "S6-gee2" 8 `=_rc'
display as text _n "#### S6-gee2 step 9"
capture noisily margins
gm26_save "S6-gee2" 9 `=_rc'
display as text _n "#### S6-gee2 step 10"
capture noisily lincom democ + lgdp
gm26_save "S6-gee2" 10 `=_rc'
display as text _n "#### S6-gee2 step 11"
capture noisily xtgee protests democ lgdp, family(nbinomial 1) nolog
gm26_save "S6-gee2" 11 `=_rc'
display as text _n "#### S6-gee2 step 12"
capture noisily xtgee turnout democ lgdp, family(gamma) link(log) nolog
gm26_save "S6-gee2" 12 `=_rc'
display as text _n "#### S6-gee2 step 13"
capture noisily ereturn list
gm26_save "S6-gee2" 13 `=_rc'

* ======================================================================
* S6-omitted · margins and tests of a predictor that fixed effects omit, and t or z
display as text _n "==== S6-omitted"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-omitted" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-omitted step 0"
capture noisily quietly xtset cid year
gm26_save "S6-omitted" 0 `=_rc'
display as text _n "#### S6-omitted step 1"
capture noisily quietly xtreg turnout democ lgdp colony, fe
gm26_save "S6-omitted" 1 `=_rc'
display as text _n "#### S6-omitted step 2"
capture noisily margins, dydx(*)
gm26_save "S6-omitted" 2 `=_rc'
display as text _n "#### S6-omitted step 3"
capture noisily margins, at(colony = 1)
gm26_save "S6-omitted" 3 `=_rc'
display as text _n "#### S6-omitted step 4"
capture noisily margins, over(colony)
gm26_save "S6-omitted" 4 `=_rc'
display as text _n "#### S6-omitted step 5"
capture noisily test colony
gm26_save "S6-omitted" 5 `=_rc'
display as text _n "#### S6-omitted step 6"
capture noisily test colony democ
gm26_save "S6-omitted" 6 `=_rc'
display as text _n "#### S6-omitted step 7"
capture noisily testparm colony
gm26_save "S6-omitted" 7 `=_rc'
display as text _n "#### S6-omitted step 8"
capture noisily display _b[o.colony]
gm26_save "S6-omitted" 8 `=_rc'
display as text _n "#### S6-omitted step 9"
capture noisily quietly xtreg turnout democ, be
gm26_save "S6-omitted" 9 `=_rc'
display as text _n "#### S6-omitted step 10"
capture noisily margins, dydx(democ)
gm26_save "S6-omitted" 10 `=_rc'
display as text _n "#### S6-omitted step 11"
capture noisily quietly xtpoisson protests democ colony, fe
gm26_save "S6-omitted" 11 `=_rc'
display as text _n "#### S6-omitted step 12"
capture noisily margins
gm26_save "S6-omitted" 12 `=_rc'
display as text _n "#### S6-omitted step 13"
capture noisily quietly xtreg turnout democ lgdp trade L.democ if cid <= 5, fe vce(robust)
gm26_save "S6-omitted" 13 `=_rc'
display as text _n "#### S6-omitted step 14"
capture noisily xtreg turnout democ lgdp trade L.democ if cid <= 4, fe vce(robust)
gm26_save "S6-omitted" 14 `=_rc'

* ======================================================================
* S6-refusals · words and codes of refusals
display as text _n "==== S6-refusals"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-refusals" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-refusals step 0"
capture noisily quietly xtset cid year
gm26_save "S6-refusals" 0 `=_rc'
display as text _n "#### S6-refusals step 1"
capture noisily xtreg turnout democ, cluster
gm26_save "S6-refusals" 1 `=_rc'
display as text _n "#### S6-refusals step 2"
capture noisily estat ic
gm26_save "S6-refusals" 2 `=_rc'
display as text _n "#### S6-refusals step 3"
capture noisily quietly xtreg turnout democ, re
gm26_save "S6-refusals" 3 `=_rc'
display as text _n "#### S6-refusals step 4"
capture noisily estat ic
gm26_save "S6-refusals" 4 `=_rc'
display as text _n "#### S6-refusals step 5"
capture noisily xtsum i.regime
gm26_save "S6-refusals" 5 `=_rc'
display as text _n "#### S6-refusals step 6"
capture noisily xttab i.regime
gm26_save "S6-refusals" 6 `=_rc'
display as text _n "#### S6-refusals step 7"
capture noisily xtreg turnout democ#, re
gm26_save "S6-refusals" 7 `=_rc'
display as text _n "#### S6-refusals step 8"
capture noisily xtreg i.regime democ, re
gm26_save "S6-refusals" 8 `=_rc'
display as text _n "#### S6-refusals step 9"
capture noisily xtreg turnout democ, FE
gm26_save "S6-refusals" 9 `=_rc'
display as text _n "#### S6-refusals step 10"
capture noisily Xtreg turnout democ, fe
gm26_save "S6-refusals" 10 `=_rc'
display as text _n "#### S6-refusals step 11"
capture noisily svy: xtreg turnout democ, fe
gm26_save "S6-refusals" 11 `=_rc'
display as text _n "#### S6-refusals step 12"
capture noisily svyset cid
gm26_save "S6-refusals" 12 `=_rc'
display as text _n "#### S6-refusals step 13"
capture noisily svy: xtreg turnout democ, fe
gm26_save "S6-refusals" 13 `=_rc'
display as text _n "#### S6-refusals step 14"
capture noisily xtreg turnout democ, fe i(country)
gm26_save "S6-refusals" 14 `=_rc'
display as text _n "#### S6-refusals step 15"
capture noisily quietly xtreg turnout democ, fe
gm26_save "S6-refusals" 15 `=_rc'
display as text _n "#### S6-refusals step 16"
capture noisily margins, at(lgdp = 3)
gm26_save "S6-refusals" 16 `=_rc'
display as text _n "#### S6-refusals step 17"
capture noisily margins, predict(u)
gm26_save "S6-refusals" 17 `=_rc'
display as text _n "#### S6-refusals step 18"
capture noisily predict democ
gm26_save "S6-refusals" 18 `=_rc'
display as text _n "#### S6-refusals step 19"
capture noisily bysort colony: hausman
gm26_save "S6-refusals" 19 `=_rc'
display as text _n "#### S6-refusals step 20"
capture noisily iis
gm26_save "S6-refusals" 20 `=_rc'
display as text _n "#### S6-refusals step 21"
capture noisily iis cid
gm26_save "S6-refusals" 21 `=_rc'
display as text _n "#### S6-refusals step 22"
capture noisily tis year
gm26_save "S6-refusals" 22 `=_rc'
display as text _n "#### S6-refusals step 23"
capture noisily xtgee turnout democ, correlation(ar1)
gm26_save "S6-refusals" 23 `=_rc'
display as text _n "#### S6-refusals step 24"
capture noisily clogit conflict democ, group()
gm26_save "S6-refusals" 24 `=_rc'

* ======================================================================
* S6-lrtest · likelihood-ratio tests between commands and outcomes
display as text _n "==== S6-lrtest"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-lrtest" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-lrtest step 0"
capture noisily quietly xtset cid year
gm26_save "S6-lrtest" 0 `=_rc'
display as text _n "#### S6-lrtest step 1"
capture noisily do "code/S6-lrtest-1.do"
gm26_save "S6-lrtest" 1 `=_rc'
display as text _n "#### S6-lrtest step 2"
capture noisily lrtest m o
gm26_save "S6-lrtest" 2 `=_rc'
display as text _n "#### S6-lrtest step 3"
capture noisily lrtest m o, force
gm26_save "S6-lrtest" 3 `=_rc'
display as text _n "#### S6-lrtest step 4"
capture noisily do "code/S6-lrtest-4.do"
gm26_save "S6-lrtest" 4 `=_rc'
display as text _n "#### S6-lrtest step 5"
capture noisily lrtest a b
gm26_save "S6-lrtest" 5 `=_rc'
display as text _n "#### S6-lrtest step 6"
capture noisily do "code/S6-lrtest-6.do"
gm26_save "S6-lrtest" 6 `=_rc'
display as text _n "#### S6-lrtest step 7"
capture noisily lrtest o c
gm26_save "S6-lrtest" 7 `=_rc'

* ======================================================================
* S6-lags · names of lagged factors and lags in interactions
display as text _n "==== S6-lags"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-lags" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-lags step 0"
capture noisily quietly xtset cid year
gm26_save "S6-lags" 0 `=_rc'
display as text _n "#### S6-lags step 1"
capture noisily xtreg turnout iL.regime cL.democ##i.colony, re
gm26_save "S6-lags" 1 `=_rc'
display as text _n "#### S6-lags step 2"
capture noisily test 2L.regime
gm26_save "S6-lags" 2 `=_rc'
display as text _n "#### S6-lags step 3"
capture noisily margins, dydx(L.democ)
gm26_save "S6-lags" 3 `=_rc'
display as text _n "#### S6-lags step 4"
capture noisily margins L.regime
gm26_save "S6-lags" 4 `=_rc'
display as text _n "#### S6-lags step 5"
capture noisily estimates store g
gm26_save "S6-lags" 5 `=_rc'
display as text _n "#### S6-lags step 6"
capture noisily estimates table g
gm26_save "S6-lags" 6 `=_rc'
display as text _n "#### S6-lags step 7"
capture noisily xtreg turnout i.(regime colony) c.(democ lgdp)##i.colony, re
gm26_save "S6-lags" 7 `=_rc'
display as text _n "#### S6-lags step 8"
capture noisily regress turnout i.colony##(c.democ c.lgdp)
gm26_save "S6-lags" 8 `=_rc'
display as text _n "#### S6-lags step 9"
capture noisily regress turnout L.democ#c.lgdp
gm26_save "S6-lags" 9 `=_rc'
display as text _n "#### S6-lags step 10"
capture noisily regress turnout o.democ lgdp
gm26_save "S6-lags" 10 `=_rc'
display as text _n "#### S6-lags step 11"
capture noisily regress turnout i2.regime
gm26_save "S6-lags" 11 `=_rc'
display as text _n "#### S6-lags step 12"
capture noisily regress turnout i(2/3).regime
gm26_save "S6-lags" 12 `=_rc'

* ======================================================================
* S6-stored · names and values of stored results
display as text _n "==== S6-stored"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-stored" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-stored step 0"
capture noisily do "code/S6-stored-0.do"
gm26_save "S6-stored" 0 `=_rc'
display as text _n "#### S6-stored step 1"
capture noisily do "code/S6-stored-1.do"
gm26_save "S6-stored" 1 `=_rc'
display as text _n "#### S6-stored step 2"
capture noisily do "code/S6-stored-2.do"
gm26_save "S6-stored" 2 `=_rc'
display as text _n "#### S6-stored step 3"
capture noisily do "code/S6-stored-3.do"
gm26_save "S6-stored" 3 `=_rc'
display as text _n "#### S6-stored step 4"
capture noisily do "code/S6-stored-4.do"
gm26_save "S6-stored" 4 `=_rc'
display as text _n "#### S6-stored step 5"
capture noisily do "code/S6-stored-5.do"
gm26_save "S6-stored" 5 `=_rc'
display as text _n "#### S6-stored step 6"
capture noisily do "code/S6-stored-6.do"
gm26_save "S6-stored" 6 `=_rc'

* ======================================================================
* S6-year2 · year and its square, not centred
display as text _n "==== S6-year2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-year2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-year2 step 0"
capture noisily quietly xtset cid year
gm26_save "S6-year2" 0 `=_rc'
display as text _n "#### S6-year2 step 1"
capture noisily xtreg turnout democ c.year##c.year, fe
gm26_save "S6-year2" 1 `=_rc'
display as text _n "#### S6-year2 step 2"
capture noisily xtreg turnout democ c.year##c.year, re sa
gm26_save "S6-year2" 2 `=_rc'
display as text _n "#### S6-year2 step 3"
capture noisily xtreg turnout democ c.year##c.year, re vce(robust)
gm26_save "S6-year2" 3 `=_rc'
display as text _n "#### S6-year2 step 4"
capture noisily xtreg turnout democ c.year##c.year, mle nolog
gm26_save "S6-year2" 4 `=_rc'
display as text _n "#### S6-year2 step 5"
capture noisily margins, at(year = (2000 2010 2020))
gm26_save "S6-year2" 5 `=_rc'
display as text _n "#### S6-year2 step 6"
capture noisily xtlogit conflict c.year##c.year, nolog vce(robust)
gm26_save "S6-year2" 6 `=_rc'
display as text _n "#### S6-year2 step 7"
capture noisily probit conflict c.year##c.year, nolog
gm26_save "S6-year2" 7 `=_rc'
display as text _n "#### S6-year2 step 8"
capture noisily logit conflict c.year##c.year, nolog vce(cluster cid)
gm26_save "S6-year2" 8 `=_rc'
display as text _n "#### S6-year2 step 9"
capture noisily regress turnout c.year##c.year, vce(cluster cid year)
gm26_save "S6-year2" 9 `=_rc'
display as text _n "#### S6-year2 step 10"
capture noisily nbreg protests c.year##c.year, nolog
gm26_save "S6-year2" 10 `=_rc'
display as text _n "#### S6-year2 step 11"
capture noisily xtpcse turnout democ c.year##c.year if inlist(cid, 1, 3, 5, 6, 8, 10, 11, 12)
gm26_save "S6-year2" 11 `=_rc'

* ======================================================================
* S6-m-hausman · [R] hausman and [XT] xtreg postestimation on nlswork
display as text _n "==== S6-m-hausman"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork.dta" "https://www.stata-press.com/data/r19/nlswork.dta"
if _rc file write gm26 "S6-m-hausman" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-m-hausman step 0"
capture noisily xtset idcode year
gm26_save "S6-m-hausman" 0 `=_rc'
display as text _n "#### S6-m-hausman step 1"
capture noisily do "code/S6-m-hausman-1.do"
gm26_save "S6-m-hausman" 1 `=_rc'
display as text _n "#### S6-m-hausman step 2"
capture noisily xtsum hours birth_yr
gm26_save "S6-m-hausman" 2 `=_rc'
display as text _n "#### S6-m-hausman step 3"
capture noisily xttab msp
gm26_save "S6-m-hausman" 3 `=_rc'
display as text _n "#### S6-m-hausman step 4"
capture noisily xttrans msp
gm26_save "S6-m-hausman" 4 `=_rc'
display as text _n "#### S6-m-hausman step 5"
capture noisily xtdescribe
gm26_save "S6-m-hausman" 5 `=_rc'

* ======================================================================
* S6-m-union · [XT] xtlogit and xtprobit on the union data
display as text _n "==== S6-m-union"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "union.dta" "https://www.stata-press.com/data/r19/union.dta"
if _rc file write gm26 "S6-m-union" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-m-union step 0"
capture noisily xtlogit union age grade i.not_smsa south##c.year
gm26_save "S6-m-union" 0 `=_rc'
display as text _n "#### S6-m-union step 1"
capture noisily margins, dydx(age)
gm26_save "S6-m-union" 1 `=_rc'
display as text _n "#### S6-m-union step 2"
capture noisily xtlogit union age grade i.not_smsa south##c.year, fe nolog
gm26_save "S6-m-union" 2 `=_rc'
display as text _n "#### S6-m-union step 3"
capture noisily xtprobit union age grade i.not_smsa south##c.year, nolog
gm26_save "S6-m-union" 3 `=_rc'

* ======================================================================
* S6-m-pcse · [XT] xtpcse on the Grunfeld data
display as text _n "==== S6-m-pcse"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "grunfeld.dta" "https://www.stata-press.com/data/r19/grunfeld.dta"
if _rc file write gm26 "S6-m-pcse" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-m-pcse step 0"
capture noisily xtpcse invest mvalue kstock
gm26_save "S6-m-pcse" 0 `=_rc'
display as text _n "#### S6-m-pcse step 1"
capture noisily xtpcse invest mvalue kstock, correlation(ar1)
gm26_save "S6-m-pcse" 1 `=_rc'
display as text _n "#### S6-m-pcse step 2"
capture noisily xtpcse invest mvalue kstock, correlation(ar1) rhotype(tscorr)
gm26_save "S6-m-pcse" 2 `=_rc'
display as text _n "#### S6-m-pcse step 3"
capture noisily xtpcse invest mvalue kstock, correlation(psar1)
gm26_save "S6-m-pcse" 3 `=_rc'
display as text _n "#### S6-m-pcse step 4"
capture noisily xtpcse invest mvalue kstock, correlation(ar1) hetonly
gm26_save "S6-m-pcse" 4 `=_rc'
display as text _n "#### S6-m-pcse step 5"
capture noisily xtpcse invest mvalue kstock, correlation(ar1) independent
gm26_save "S6-m-pcse" 5 `=_rc'
display as text _n "#### S6-m-pcse step 6"
capture noisily xtgls invest mvalue kstock, panels(correlated)
gm26_save "S6-m-pcse" 6 `=_rc'
display as text _n "#### S6-m-pcse step 7"
capture noisily matrix list e(Sigma)
gm26_save "S6-m-pcse" 7 `=_rc'

* ======================================================================
* S6-154-formats · formats narrower than the number, one-letter date codes, regress with the constant alone
display as text _n "==== S6-154-formats"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-154-formats" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-154-formats step 0"
capture noisily display %4.3f .517
gm26_save "S6-154-formats" 0 `=_rc'
display as text _n "#### S6-154-formats step 1"
capture noisily display %5.4f .5968
gm26_save "S6-154-formats" 1 `=_rc'
display as text _n "#### S6-154-formats step 2"
capture noisily display %3.2f 12.345
gm26_save "S6-154-formats" 2 `=_rc'
display as text _n "#### S6-154-formats step 3"
capture noisily display %4.2f 1145
gm26_save "S6-154-formats" 3 `=_rc'
display as text _n "#### S6-154-formats step 4"
capture noisily display %tdCYND td(22dec2026)
gm26_save "S6-154-formats" 4 `=_rc'
display as text _n "#### S6-154-formats step 5"
capture noisily tabstat turnout, by(region) stat(n mean) format(%4.2f)
gm26_save "S6-154-formats" 5 `=_rc'
display as text _n "#### S6-154-formats step 6"
capture noisily regress turnout
gm26_save "S6-154-formats" 6 `=_rc'
display as text _n "#### S6-154-formats step 7"
capture noisily regress turnout, vce(robust)
gm26_save "S6-154-formats" 7 `=_rc'
display as text _n "#### S6-154-formats step 8"
capture noisily logit conflict
gm26_save "S6-154-formats" 8 `=_rc'
display as text _n "#### S6-154-formats step 9"
capture noisily poisson protests
gm26_save "S6-154-formats" 9 `=_rc'
display as text _n "#### S6-154-formats step 10"
capture noisily sdtest democ == trade
gm26_save "S6-154-formats" 10 `=_rc'

* ======================================================================
* S6-154-labels · long and equal value labels in interactions and margins
display as text _n "==== S6-154-labels"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-154-labels" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-154-labels step 0"
capture noisily do "code/S6-154-labels-0.do"
gm26_save "S6-154-labels" 0 `=_rc'
display as text _n "#### S6-154-labels step 1"
capture noisily regress turnout i.regime##i.colony
gm26_save "S6-154-labels" 1 `=_rc'
display as text _n "#### S6-154-labels step 2"
capture noisily margins regime#colony
gm26_save "S6-154-labels" 2 `=_rc'
display as text _n "#### S6-154-labels step 3"
capture noisily margins regime, over(colony)
gm26_save "S6-154-labels" 3 `=_rc'
display as text _n "#### S6-154-labels step 4"
capture noisily estimates store a
gm26_save "S6-154-labels" 4 `=_rc'
display as text _n "#### S6-154-labels step 5"
capture noisily estimates table a, varwidth(24)
gm26_save "S6-154-labels" 5 `=_rc'

* ======================================================================
* S6-154-mixed · a random slope on calendar years, centred and not
display as text _n "==== S6-154-mixed"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S6-154-mixed" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S6-154-mixed step 0"
capture noisily mixed turnout year if cid != 15 || cid: year, nolog
gm26_save "S6-154-mixed" 0 `=_rc'
display as text _n "#### S6-154-mixed step 1"
capture noisily mixed turnout year if cid != 15 || cid: year, covariance(unstructured) nolog
gm26_save "S6-154-mixed" 1 `=_rc'
display as text _n "#### S6-154-mixed step 2"
capture noisily generate t = year - 2008
gm26_save "S6-154-mixed" 2 `=_rc'
display as text _n "#### S6-154-mixed step 3"
capture noisily mixed turnout t if cid != 15 || cid: t, nolog
gm26_save "S6-154-mixed" 3 `=_rc'
display as text _n "#### S6-154-mixed step 4"
capture noisily mixed turnout t if cid != 15 || cid: t, covariance(unstructured) nolog
gm26_save "S6-154-mixed" 4 `=_rc'

file close gm26
log close gm26
display as result _n "Done: 84 cases, 651 commands. Please send gm26_results_part6.txt and gm26_certify_part6.log."
