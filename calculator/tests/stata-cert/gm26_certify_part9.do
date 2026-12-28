* GM26 calculator — the Stata check, generated for build 2026-12-28.162 by tests/stata-cert/make-pack.mjs
* Runs this part's cases in Stata (see README.txt for what they check),
* and saves every result each command leaves in e() and r() at full precision. See README.txt.
* It creates two files in this folder: gm26_results_part9.txt and gm26_certify_part9.log. Nothing else on the computer changes.
if c(stata_version) < 19 & "`1'" != "anyway" {
    display as error "This check is for Stata 19; this is Stata " c(stata_version) ". Its layouts and some commands differ."
    display as error "Please run it in Stata 19. (To run it here all the same:  do gm26_certify_part9.do anyway )"
    exit 9
}
clear all
set more off
set linesize 80
set graphics off
capture log close gm26
log using gm26_certify_part9.log, text replace name(gm26)
capture file close gm26
file open gm26 using gm26_results_part9.txt, write text replace
file write gm26 "case" _tab "step" _tab "kind" _tab "name" _tab "hex" _tab "value" _n
file write gm26 "about" _tab "-9" _tab "stata" _tab "version" _tab "" _tab "`c(stata_version)'" _n
file write gm26 "about" _tab "-9" _tab "stata" _tab "flavor" _tab "" _tab "`c(flavor)' `c(os)' `c(born_date)'" _n
file write gm26 "about" _tab "-9" _tab "stata" _tab "run" _tab "" _tab "`c(current_date)' `c(current_time)'" _n
file write gm26 "about" _tab "-9" _tab "calculator" _tab "build" _tab "" _tab "2026-12-28.162" _n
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
* R-centile-1 · Stata 19 Base Reference Manual, [R] centile, examples 1 to 3, auto data: the default, cci, normal and meansd
display as text _n "==== R-centile-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-centile-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-centile-1 step 0"
capture noisily format price %8.2fc
capture noisily gm26_save "R-centile-1" 0 `=_rc'
display as text _n "#### R-centile-1 step 1"
capture noisily centile price, centile(5 50 95)
capture noisily gm26_save "R-centile-1" 1 `=_rc'
display as text _n "#### R-centile-1 step 2"
capture noisily centile price, c(5 50 95) cci
capture noisily gm26_save "R-centile-1" 2 `=_rc'
display as text _n "#### R-centile-1 step 3"
capture noisily centile price, c(5 50 95) normal
capture noisily gm26_save "R-centile-1" 3 `=_rc'
display as text _n "#### R-centile-1 step 4"
capture noisily centile price, c(5 50 95) meansd
capture noisily gm26_save "R-centile-1" 4 `=_rc'

* ======================================================================
* R-esize-1 · Stata 19 Base Reference Manual, [R] esize, example 1, depression data: all effect sizes
display as text _n "==== R-esize-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "depression.dta" "https://www.stata-press.com/data/r19/depression.dta"
if _rc file write gm26 "R-esize-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-esize-1 step 0"
capture noisily esize twosample qu1, by(sex) all
capture noisily gm26_save "R-esize-1" 0 `=_rc'

* ======================================================================
* R-esize-2 · Stata 19 Base Reference Manual, [R] esize, example 2, depression data, by race
display as text _n "==== R-esize-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "depression.dta" "https://www.stata-press.com/data/r19/depression.dta"
if _rc file write gm26 "R-esize-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-esize-2 step 0"
capture noisily by race, sort: esize twosample qu1, by(sex)
capture noisily gm26_save "R-esize-2" 0 `=_rc'

* ======================================================================
* R-esize-3 · Stata 19 Base Reference Manual, [R] esize, examples with unpaired data, summary statistics and an F test
display as text _n "==== R-esize-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "fuel.dta" "https://www.stata-press.com/data/r19/fuel.dta"
if _rc file write gm26 "R-esize-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-esize-3 step 0"
capture noisily esize unpaired mpg1==mpg2
capture noisily gm26_save "R-esize-3" 0 `=_rc'
display as text _n "#### R-esize-3 step 1"
capture noisily esizei 30 13 2.74 30 11 2.24
capture noisily gm26_save "R-esize-3" 1 `=_rc'
display as text _n "#### R-esize-3 step 2"
capture noisily esizei 4 50 4.2317, level(90)
capture noisily gm26_save "R-esize-3" 2 `=_rc'

* ======================================================================
* R-sktest-1 · Stata 19 Base Reference Manual, [R] sktest, example, auto data, and the example with price of [R] centile
display as text _n "==== R-sktest-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-sktest-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-sktest-1 step 0"
capture noisily sktest mpg trunk
capture noisily gm26_save "R-sktest-1" 0 `=_rc'
display as text _n "#### R-sktest-1 step 1"
capture noisily sktest price
capture noisily gm26_save "R-sktest-1" 1 `=_rc'

* ======================================================================
* R-swilk-1 · Stata 19 Base Reference Manual, [R] swilk, example 1, auto data: tied values share the average of their ranks
display as text _n "==== R-swilk-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-swilk-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-swilk-1 step 0"
capture noisily swilk mpg trunk
capture noisily gm26_save "R-swilk-1" 0 `=_rc'
display as text _n "#### R-swilk-1 step 1"
capture noisily sfrancia mpg trunk
capture noisily gm26_save "R-swilk-1" 1 `=_rc'

* ======================================================================
* R-swilk-2 · Stata 19 Base Reference Manual, [R] swilk, example 2, cancer data
display as text _n "==== R-swilk-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "cancer.dta" "https://www.stata-press.com/data/r19/cancer.dta"
if _rc file write gm26 "R-swilk-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-swilk-2 step 0"
capture noisily generate lnstudytime = ln(studytime)
capture noisily gm26_save "R-swilk-2" 0 `=_rc'
display as text _n "#### R-swilk-2 step 1"
capture noisily swilk lnstudytime
capture noisily gm26_save "R-swilk-2" 1 `=_rc'

* ======================================================================
* R-cloglog-1 · Stata 19 Base Reference Manual, [R] cloglog, example 1, auto data: the default and robust standard errors
display as text _n "==== R-cloglog-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-cloglog-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-cloglog-1 step 0"
capture noisily cloglog foreign weight mpg
capture noisily gm26_save "R-cloglog-1" 0 `=_rc'
display as text _n "#### R-cloglog-1 step 1"
capture noisily cloglog foreign weight mpg, vce(robust)
capture noisily gm26_save "R-cloglog-1" 1 `=_rc'

* ======================================================================
* R-cloglog-2 · Stata 19 Base Reference Manual, [R] cloglog, example 2, union data: an interaction, and standard errors by cluster
display as text _n "==== R-cloglog-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "union.dta" "https://www.stata-press.com/data/r19/union.dta"
if _rc file write gm26 "R-cloglog-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-cloglog-2 step 0"
capture noisily cloglog union age grade not_smsa south##c.year
capture noisily gm26_save "R-cloglog-2" 0 `=_rc'
display as text _n "#### R-cloglog-2 step 1"
capture noisily cloglog union age grade not_smsa south##c.year, vce(cluster id) nolog
capture noisily gm26_save "R-cloglog-2" 1 `=_rc'

* ======================================================================
* R-lsens-1 · Stata 19 Base Reference Manual, [R] lsens, example 1, lbw data: the graph and the new variables; the numbers are those of estat classification at the same cutoffs
display as text _n "==== R-lsens-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "lbw.dta" "https://www.stata-press.com/data/r19/lbw.dta"
if _rc file write gm26 "R-lsens-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-lsens-1 step 0"
capture noisily logistic low age i.race smoke ui
capture noisily gm26_save "R-lsens-1" 0 `=_rc'
display as text _n "#### R-lsens-1 step 1"
capture noisily lsens
capture noisily gm26_save "R-lsens-1" 1 `=_rc'
display as text _n "#### R-lsens-1 step 2"
capture noisily lsens, genprob(p) gensens(sens) genspec(spec) nograph
capture noisily gm26_save "R-lsens-1" 2 `=_rc'
display as text _n "#### R-lsens-1 step 3"
capture noisily summarize p sens spec in 1/1
capture noisily gm26_save "R-lsens-1" 3 `=_rc'

* ======================================================================
* D-contract-1 · Stata 19 Data Management Reference Manual, [D] contract, example 1, auto2 data
display as text _n "==== D-contract-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto2.dta" "https://www.stata-press.com/data/r19/auto2.dta"
if _rc file write gm26 "D-contract-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### D-contract-1 step 0"
capture noisily contract rep78 foreign
capture noisily gm26_save "D-contract-1" 0 `=_rc'
display as text _n "#### D-contract-1 step 1"
capture noisily list
capture noisily gm26_save "D-contract-1" 1 `=_rc'
display as text _n "#### D-contract-1 step 2"
capture noisily list, nolabel clean
capture noisily gm26_save "D-contract-1" 2 `=_rc'

* ======================================================================
* D-contract-2 · Stata 19 Data Management Reference Manual, [D] contract, example 2, auto2 data: zero
display as text _n "==== D-contract-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto2.dta" "https://www.stata-press.com/data/r19/auto2.dta"
if _rc file write gm26 "D-contract-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### D-contract-2 step 0"
capture noisily contract rep78 foreign, zero
capture noisily gm26_save "D-contract-2" 0 `=_rc'
display as text _n "#### D-contract-2 step 1"
capture noisily list, nolabel clean
capture noisily gm26_save "D-contract-2" 1 `=_rc'

* ======================================================================
* R-estatsummarize-1 · Stata 19 Base Reference Manual, [R] estat summarize, example 1, sysdsn1 data
display as text _n "==== R-estatsummarize-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "sysdsn1.dta" "https://www.stata-press.com/data/r19/sysdsn1.dta"
if _rc file write gm26 "R-estatsummarize-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-estatsummarize-1 step 0"
capture noisily mlogit insure age male nonwhite i.site
capture noisily gm26_save "R-estatsummarize-1" 0 `=_rc'
display as text _n "#### R-estatsummarize-1 step 1"
capture noisily estat summarize, noomitted
capture noisily gm26_save "R-estatsummarize-1" 1 `=_rc'

* ======================================================================
* R-ivprobit-1 · Stata 19 Base Reference Manual, [R] ivprobit, examples 1 and 2, laborsup data: maximum likelihood and the two-step estimator
display as text _n "==== R-ivprobit-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "laborsup.dta" "https://www.stata-press.com/data/r19/laborsup.dta"
if _rc file write gm26 "R-ivprobit-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ivprobit-1 step 0"
capture noisily ivprobit fem_work fem_educ kids (other_inc = male_educ)
capture noisily gm26_save "R-ivprobit-1" 0 `=_rc'
display as text _n "#### R-ivprobit-1 step 1"
capture noisily ivprobit fem_work fem_educ kids (other_inc = male_educ), twostep
capture noisily gm26_save "R-ivprobit-1" 1 `=_rc'

* ======================================================================
* R-ivtobit-1 · Stata 19 Base Reference Manual, [R] ivtobit, example 1, smedia data, and the marginal effects of [R] ivtobit postestimation
display as text _n "==== R-ivtobit-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "smedia.dta" "https://www.stata-press.com/data/r19/smedia.dta"
if _rc file write gm26 "R-ivtobit-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ivtobit-1 step 0"
capture noisily ivtobit hsocial i.sphone i.computer i.year (hstudy = tvhours i.pedu), ul(12)
capture noisily gm26_save "R-ivtobit-1" 0 `=_rc'
display as text _n "#### R-ivtobit-1 step 1"
capture noisily margins, dydx(*) predict(p(12, .))
capture noisily gm26_save "R-ivtobit-1" 1 `=_rc'

* ======================================================================
* R-nlcom-1 · Stata 19 Base Reference Manual, [R] nlcom, regress data: one ratio, three ratios, names, and post
display as text _n "==== R-nlcom-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "regress.dta" "https://www.stata-press.com/data/r19/regress.dta"
if _rc file write gm26 "R-nlcom-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-nlcom-1 step 0"
capture noisily regress y x1 x2 x3
capture noisily gm26_save "R-nlcom-1" 0 `=_rc'
display as text _n "#### R-nlcom-1 step 1"
capture noisily nlcom _b[x2]/_b[x1]
capture noisily gm26_save "R-nlcom-1" 1 `=_rc'
display as text _n "#### R-nlcom-1 step 2"
capture noisily nlcom (_b[x2]/_b[x1]) (_b[x3]/_b[x1]) (_b[x3]/_b[x2])
capture noisily gm26_save "R-nlcom-1" 2 `=_rc'
display as text _n "#### R-nlcom-1 step 3"
capture noisily nlcom (ratio21:_b[x2]/_b[x1]) (ratio31:_b[x3]/_b[x1]) (ratio32:_b[x3]/_b[x2])
capture noisily gm26_save "R-nlcom-1" 3 `=_rc'
display as text _n "#### R-nlcom-1 step 4"
capture noisily quietly nlcom (ratio21:_b[x2]/_b[x1]) (ratio31:_b[x3]/_b[x1]) (ratio32:_b[x3]/_b[x2]), post
capture noisily gm26_save "R-nlcom-1" 4 `=_rc'
display as text _n "#### R-nlcom-1 step 5"
capture noisily nlcom
capture noisily gm26_save "R-nlcom-1" 5 `=_rc'
display as text _n "#### R-nlcom-1 step 6"
capture noisily display _b[ratio31]
capture noisily gm26_save "R-nlcom-1" 6 `=_rc'
display as text _n "#### R-nlcom-1 step 7"
capture noisily estat vce, correlation
capture noisily gm26_save "R-nlcom-1" 7 `=_rc'
display as text _n "#### R-nlcom-1 step 8"
capture noisily test _b[ratio21] = 1
capture noisily gm26_save "R-nlcom-1" 8 `=_rc'

* ======================================================================
* R-nlcom-2 · Stata 19 Base Reference Manual, [R] nlcom, trafint data: other parameters of a negative binomial
display as text _n "==== R-nlcom-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "trafint.dta" "https://www.stata-press.com/data/r19/trafint.dta"
if _rc file write gm26 "R-nlcom-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-nlcom-2 step 0"
capture noisily nbreg accidents
capture noisily gm26_save "R-nlcom-2" 0 `=_rc'
display as text _n "#### R-nlcom-2 step 1"
capture noisily nlcom (p:1/(1 + exp(_b[/lnalpha] + _b[_cons]))) (r:exp(-_b[/lnalpha]))
capture noisily gm26_save "R-nlcom-2" 1 `=_rc'

* ======================================================================
* R-nlcom-3 · Stata 19 Base Reference Manual, [R] nlcom, airline data: exponentiated coefficients, with and without eform
display as text _n "==== R-nlcom-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "airline.dta" "https://www.stata-press.com/data/r19/airline.dta"
if _rc file write gm26 "R-nlcom-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-nlcom-3 step 0"
capture noisily generate lnN = ln(n)
capture noisily gm26_save "R-nlcom-3" 0 `=_rc'
display as text _n "#### R-nlcom-3 step 1"
capture noisily poisson injuries XYZowned lnN
capture noisily gm26_save "R-nlcom-3" 1 `=_rc'
display as text _n "#### R-nlcom-3 step 2"
capture noisily nlcom (E_XYZowned:exp(_b[XYZowned])) (E_lnN:exp(_b[lnN]))
capture noisily gm26_save "R-nlcom-3" 2 `=_rc'
display as text _n "#### R-nlcom-3 step 3"
capture noisily nlcom (E_XYZowned:_b[XYZowned]) (E_lnN:_b[lnN]), eform
capture noisily gm26_save "R-nlcom-3" 3 `=_rc'

* ======================================================================
* R-truncreg-1 · Stata 19 Base Reference Manual, [R] truncreg, example 1, laborsub data: hours of work, with ll(0), beside regress and tobit
display as text _n "==== R-truncreg-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "laborsub.dta" "https://www.stata-press.com/data/r19/laborsub.dta"
if _rc file write gm26 "R-truncreg-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-truncreg-1 step 0"
capture noisily regress whrs kl6 k618 wa we if whrs > 0
capture noisily gm26_save "R-truncreg-1" 0 `=_rc'
display as text _n "#### R-truncreg-1 step 1"
capture noisily truncreg whrs kl6 k618 wa we, ll(0)
capture noisily gm26_save "R-truncreg-1" 1 `=_rc'
display as text _n "#### R-truncreg-1 step 2"
capture noisily tobit whrs kl6 k618 wa we, ll(0)
capture noisily gm26_save "R-truncreg-1" 2 `=_rc'

* ======================================================================
* R-zinb-2 · Stata 19 Base Reference Manual, [R] zinb, example 1, fish data, and the marginal effects of [R] zinb postestimation
display as text _n "==== R-zinb-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "fish.dta" "https://www.stata-press.com/data/r19/fish.dta"
if _rc file write gm26 "R-zinb-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-zinb-2 step 0"
capture noisily zinb count persons livebait, inflate(child camper)
capture noisily gm26_save "R-zinb-2" 0 `=_rc'
display as text _n "#### R-zinb-2 step 1"
capture noisily margins, dydx(child camper) predict(pr)
capture noisily gm26_save "R-zinb-2" 1 `=_rc'

* ======================================================================
* R-zip-2 · Stata 19 Base Reference Manual, [R] zip, example 1, fish data: zip beside poisson with estimates stats, and predict of [R] zip postestimation
display as text _n "==== R-zip-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "fish.dta" "https://www.stata-press.com/data/r19/fish.dta"
if _rc file write gm26 "R-zip-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-zip-2 step 0"
capture noisily zip count persons livebait, inflate(child camper)
capture noisily gm26_save "R-zip-2" 0 `=_rc'
display as text _n "#### R-zip-2 step 1"
capture noisily estimates store zip
capture noisily gm26_save "R-zip-2" 1 `=_rc'
display as text _n "#### R-zip-2 step 2"
capture noisily predict numfish
capture noisily gm26_save "R-zip-2" 2 `=_rc'
display as text _n "#### R-zip-2 step 3"
capture noisily summarize numfish
capture noisily gm26_save "R-zip-2" 3 `=_rc'
display as text _n "#### R-zip-2 step 4"
capture noisily predict pr, pr
capture noisily gm26_save "R-zip-2" 4 `=_rc'
display as text _n "#### R-zip-2 step 5"
capture noisily predict pr0, pr(0)
capture noisily gm26_save "R-zip-2" 5 `=_rc'
display as text _n "#### R-zip-2 step 6"
capture noisily list pr pr0 in 1
capture noisily gm26_save "R-zip-2" 6 `=_rc'
display as text _n "#### R-zip-2 step 7"
capture noisily poisson count persons livebait
capture noisily gm26_save "R-zip-2" 7 `=_rc'
display as text _n "#### R-zip-2 step 8"
capture noisily estimates store pois
capture noisily gm26_save "R-zip-2" 8 `=_rc'
display as text _n "#### R-zip-2 step 9"
capture noisily estimates stats pois zip
capture noisily gm26_save "R-zip-2" 9 `=_rc'

* ======================================================================
* ME-melogit-5 · Stata 19 Multilevel Mixed-Effects Reference Manual, [ME] melogit postestimation, example 1, toenail data: 30 integration points, and the intraclass correlation
display as text _n "==== ME-melogit-5"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "toenail.dta" "https://www.stata-press.com/data/r19/toenail.dta"
if _rc file write gm26 "ME-melogit-5" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ME-melogit-5 step 0"
capture noisily melogit outcome treatment month trt_month || patient:, intpoints(30)
capture noisily gm26_save "ME-melogit-5" 0 `=_rc'
display as text _n "#### ME-melogit-5 step 1"
capture noisily estat icc
capture noisily gm26_save "ME-melogit-5" 1 `=_rc'

* ======================================================================
* ME-mepoisson-1 · Stata 19 Multilevel Mixed-Effects Reference Manual, [ME] mepoisson, example 1, epilepsy data: a random intercept
display as text _n "==== ME-mepoisson-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "epilepsy.dta" "https://www.stata-press.com/data/r19/epilepsy.dta"
if _rc file write gm26 "ME-mepoisson-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ME-mepoisson-1 step 0"
capture noisily mepoisson seizures treat lbas lbas_trt lage v4 || subject:
capture noisily gm26_save "ME-mepoisson-1" 0 `=_rc'

* ======================================================================
* ME-mixed-17 · Stata 19 Multilevel Mixed-Effects Reference Manual, [ME] mixed postestimation, example 1, pig data: estat sd, estat recovariance, BLUPs, and standardized residuals
display as text _n "==== ME-mixed-17"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "pig.dta" "https://www.stata-press.com/data/r19/pig.dta"
if _rc file write gm26 "ME-mixed-17" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ME-mixed-17 step 0"
capture noisily mixed weight week || id: week, covariance(unstructured)
capture noisily gm26_save "ME-mixed-17" 0 `=_rc'
display as text _n "#### ME-mixed-17 step 1"
capture noisily estat sd
capture noisily gm26_save "ME-mixed-17" 1 `=_rc'
display as text _n "#### ME-mixed-17 step 2"
capture noisily estat recovariance, correlation
capture noisily gm26_save "ME-mixed-17" 2 `=_rc'
display as text _n "#### ME-mixed-17 step 3"
capture noisily predict u1 u0, reffects
capture noisily gm26_save "ME-mixed-17" 3 `=_rc'
display as text _n "#### ME-mixed-17 step 4"
capture noisily by id, sort: generate tolist = (_n==1)
capture noisily gm26_save "ME-mixed-17" 4 `=_rc'
display as text _n "#### ME-mixed-17 step 5"
capture noisily list id u0 u1 if id <=10 & tolist
capture noisily gm26_save "ME-mixed-17" 5 `=_rc'
display as text _n "#### ME-mixed-17 step 6"
capture noisily generate intercept = _b[_cons] + u0
capture noisily gm26_save "ME-mixed-17" 6 `=_rc'
display as text _n "#### ME-mixed-17 step 7"
capture noisily generate slope = _b[week] + u1
capture noisily gm26_save "ME-mixed-17" 7 `=_rc'
display as text _n "#### ME-mixed-17 step 8"
capture noisily list id intercept slope if id<=10 & tolist
capture noisily gm26_save "ME-mixed-17" 8 `=_rc'
display as text _n "#### ME-mixed-17 step 9"
capture noisily predict rs, rstandard
capture noisily gm26_save "ME-mixed-17" 9 `=_rc'
display as text _n "#### ME-mixed-17 step 10"
capture noisily summarize rs
capture noisily gm26_save "ME-mixed-17" 10 `=_rc'

* ======================================================================
* ME-mixed-18 · Stata 19 Multilevel Mixed-Effects Reference Manual, [ME] mixed postestimation, example 2, pefrate data: the intraclass correlation
display as text _n "==== ME-mixed-18"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "pefrate.dta" "https://www.stata-press.com/data/r19/pefrate.dta"
if _rc file write gm26 "ME-mixed-18" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ME-mixed-18 step 0"
capture noisily mixed wm || id:
capture noisily gm26_save "ME-mixed-18" 0 `=_rc'
display as text _n "#### ME-mixed-18 step 1"
capture noisily estat icc
capture noisily gm26_save "ME-mixed-18" 1 `=_rc'

* ======================================================================
* ST-ststest-3b · Stata 19 Survival Analysis Reference Manual, [ST] sts test, Remarks and examples: the Cox test of posttran (stan3, Stanford heart transplant)
display as text _n "==== ST-ststest-3b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "stan3.dta" "https://www.stata-press.com/data/r19/stan3.dta"
if _rc file write gm26 "ST-ststest-3b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-ststest-3b step 0"
capture noisily stset t1, failure(died) id(id)
capture noisily gm26_save "ST-ststest-3b" 0 `=_rc'
display as text _n "#### ST-ststest-3b step 1"
capture noisily sts test posttran, cox
capture noisily gm26_save "ST-ststest-3b" 1 `=_rc'

* ======================================================================
* ST-ststest-3c · Stata 19 Survival Analysis Reference Manual, [ST] sts test, Remarks and examples: the Fleming–Harrington tests fh(0 0) and fh(0 3) of posttran, also stratified (stan3, Stanford heart transplant)
display as text _n "==== ST-ststest-3c"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "stan3.dta" "https://www.stata-press.com/data/r19/stan3.dta"
if _rc file write gm26 "ST-ststest-3c" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-ststest-3c step 0"
capture noisily stset t1, failure(died) id(id)
capture noisily gm26_save "ST-ststest-3c" 0 `=_rc'
display as text _n "#### ST-ststest-3c step 1"
capture noisily sts test posttran, fh(0 0)
capture noisily gm26_save "ST-ststest-3c" 1 `=_rc'
display as text _n "#### ST-ststest-3c step 2"
capture noisily sts test posttran, fh(0 3)
capture noisily gm26_save "ST-ststest-3c" 2 `=_rc'

* ======================================================================
* S9-melogit · after melogit: contrasts, standard deviations, tests and predictions
display as text _n "==== S9-melogit"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-melogit" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-melogit step 0"
capture noisily generate byte bg = y2 + mod(7*id, 11)*.6 + (mod(3*id, 7) - 3)/6*(x1 - 4) > 10
capture noisily gm26_save "S9-melogit" 0 `=_rc'
display as text _n "#### S9-melogit step 1"
capture noisily melogit bg x1 i.gnum || id:, nolog
capture noisily gm26_save "S9-melogit" 1 `=_rc'
display as text _n "#### S9-melogit step 2"
capture noisily estat sd
capture noisily gm26_save "S9-melogit" 2 `=_rc'
display as text _n "#### S9-melogit step 3"
capture noisily estat sd, coeflegend
capture noisily gm26_save "S9-melogit" 3 `=_rc'
display as text _n "#### S9-melogit step 4"
capture noisily estat recovariance
capture noisily gm26_save "S9-melogit" 4 `=_rc'
display as text _n "#### S9-melogit step 5"
capture noisily contrast gnum
capture noisily gm26_save "S9-melogit" 5 `=_rc'
display as text _n "#### S9-melogit step 6"
capture noisily contrast gnum, effects
capture noisily gm26_save "S9-melogit" 6 `=_rc'
display as text _n "#### S9-melogit step 7"
capture noisily contrast r.gnum
capture noisily gm26_save "S9-melogit" 7 `=_rc'
display as text _n "#### S9-melogit step 8"
capture noisily pwcompare gnum, effects
capture noisily gm26_save "S9-melogit" 8 `=_rc'
display as text _n "#### S9-melogit step 9"
capture noisily pwcompare gnum, mcompare(bonferroni) groups
capture noisily gm26_save "S9-melogit" 9 `=_rc'
display as text _n "#### S9-melogit step 10"
capture noisily pwcompare gnum, eform effects
capture noisily gm26_save "S9-melogit" 10 `=_rc'
display as text _n "#### S9-melogit step 11"
capture noisily nlcom _b[x1]/_b[2.gnum]
capture noisily gm26_save "S9-melogit" 11 `=_rc'
display as text _n "#### S9-melogit step 12"
capture noisily nlcom exp(_b[x1])
capture noisily gm26_save "S9-melogit" 12 `=_rc'
display as text _n "#### S9-melogit step 13"
capture noisily test 2.gnum = 3.gnum
capture noisily gm26_save "S9-melogit" 13 `=_rc'
display as text _n "#### S9-melogit step 14"
capture noisily testparm i.gnum
capture noisily gm26_save "S9-melogit" 14 `=_rc'
display as text _n "#### S9-melogit step 15"
capture noisily margins, at(x1=(2 4 6))
capture noisily gm26_save "S9-melogit" 15 `=_rc'
display as text _n "#### S9-melogit step 16"
capture noisily margins gnum, predict(mu conditional(fixedonly))
capture noisily gm26_save "S9-melogit" 16 `=_rc'
display as text _n "#### S9-melogit step 17"
capture noisily margins, dydx(gnum)
capture noisily gm26_save "S9-melogit" 17 `=_rc'
display as text _n "#### S9-melogit step 18"
capture noisily margins r.gnum
capture noisily gm26_save "S9-melogit" 18 `=_rc'
display as text _n "#### S9-melogit step 19"
capture noisily predict double u1, reffects reses(s1)
capture noisily gm26_save "S9-melogit" 19 `=_rc'
display as text _n "#### S9-melogit step 20"
capture noisily predict double um, reffects ebmodes reses(sm)
capture noisily gm26_save "S9-melogit" 20 `=_rc'
display as text _n "#### S9-melogit step 21"
capture noisily predict double mm, mu marginal
capture noisily gm26_save "S9-melogit" 21 `=_rc'
display as text _n "#### S9-melogit step 22"
capture noisily predict double pe, pearson
capture noisily gm26_save "S9-melogit" 22 `=_rc'
display as text _n "#### S9-melogit step 23"
capture noisily summarize u1 s1 um sm mm pe
capture noisily gm26_save "S9-melogit" 23 `=_rc'
display as text _n "#### S9-melogit step 24"
capture noisily estat ic
capture noisily gm26_save "S9-melogit" 24 `=_rc'
display as text _n "#### S9-melogit step 25"
capture noisily estat vce
capture noisily gm26_save "S9-melogit" 25 `=_rc'
display as text _n "#### S9-melogit step 26"
capture noisily estat summarize
capture noisily gm26_save "S9-melogit" 26 `=_rc'
display as text _n "#### S9-melogit step 27"
capture noisily estimates store a
capture noisily gm26_save "S9-melogit" 27 `=_rc'
display as text _n "#### S9-melogit step 28"
capture noisily melogit bg x1 || id:, nolog
capture noisily gm26_save "S9-melogit" 28 `=_rc'
display as text _n "#### S9-melogit step 29"
capture noisily lrtest a
capture noisily gm26_save "S9-melogit" 29 `=_rc'
display as text _n "#### S9-melogit step 30"
capture noisily estimates table a ., b se
capture noisily gm26_save "S9-melogit" 30 `=_rc'
display as text _n "#### S9-melogit step 31"
capture noisily melogit, or level(90)
capture noisily gm26_save "S9-melogit" 31 `=_rc'
display as text _n "#### S9-melogit step 32"
capture noisily melogit bg x1 || id:, nolog or
capture noisily gm26_save "S9-melogit" 32 `=_rc'
display as text _n "#### S9-melogit step 33"
capture noisily melogit bg x1 || id:, nolog intmethod(laplace)
capture noisily gm26_save "S9-melogit" 33 `=_rc'
display as text _n "#### S9-melogit step 34"
capture noisily melogit bg x1 || id:, nolog intmethod(mcaghermite) intpoints(12)
capture noisily gm26_save "S9-melogit" 34 `=_rc'
display as text _n "#### S9-melogit step 35"
capture noisily melogit bg x1 || id:, nolog noconstant
capture noisily gm26_save "S9-melogit" 35 `=_rc'
display as text _n "#### S9-melogit step 36"
capture noisily melogit bg x1 if gnum == 1 || id:, nolog
capture noisily gm26_save "S9-melogit" 36 `=_rc'
display as text _n "#### S9-melogit step 37"
capture noisily ereturn list
capture noisily gm26_save "S9-melogit" 37 `=_rc'

* ======================================================================
* S9-mepoisson · after mepoisson and menbreg
display as text _n "==== S9-mepoisson"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-mepoisson" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-mepoisson step 0"
capture noisily generate byte cg = cnt + floor(mod(7*id, 11)/2.5)
capture noisily gm26_save "S9-mepoisson" 0 `=_rc'
display as text _n "#### S9-mepoisson step 1"
capture noisily generate int ng = cg*(1 + mod(t, 3))
capture noisily gm26_save "S9-mepoisson" 1 `=_rc'
display as text _n "#### S9-mepoisson step 2"
capture noisily mepoisson cg x1 i.gnum || id:, nolog
capture noisily gm26_save "S9-mepoisson" 2 `=_rc'
display as text _n "#### S9-mepoisson step 3"
capture noisily mepoisson, irr
capture noisily gm26_save "S9-mepoisson" 3 `=_rc'
display as text _n "#### S9-mepoisson step 4"
capture noisily estat sd
capture noisily gm26_save "S9-mepoisson" 4 `=_rc'
display as text _n "#### S9-mepoisson step 5"
capture noisily estat icc
capture noisily gm26_save "S9-mepoisson" 5 `=_rc'
display as text _n "#### S9-mepoisson step 6"
capture noisily estat recovariance
capture noisily gm26_save "S9-mepoisson" 6 `=_rc'
display as text _n "#### S9-mepoisson step 7"
capture noisily contrast gnum, effects
capture noisily gm26_save "S9-mepoisson" 7 `=_rc'
display as text _n "#### S9-mepoisson step 8"
capture noisily pwcompare gnum, effects eform
capture noisily gm26_save "S9-mepoisson" 8 `=_rc'
display as text _n "#### S9-mepoisson step 9"
capture noisily lincom x1, irr
capture noisily gm26_save "S9-mepoisson" 9 `=_rc'
display as text _n "#### S9-mepoisson step 10"
capture noisily nlcom exp(_b[2.gnum])
capture noisily gm26_save "S9-mepoisson" 10 `=_rc'
display as text _n "#### S9-mepoisson step 11"
capture noisily testparm i.gnum
capture noisily gm26_save "S9-mepoisson" 11 `=_rc'
display as text _n "#### S9-mepoisson step 12"
capture noisily margins gnum
capture noisily gm26_save "S9-mepoisson" 12 `=_rc'
display as text _n "#### S9-mepoisson step 13"
capture noisily margins, dydx(x1)
capture noisily gm26_save "S9-mepoisson" 13 `=_rc'
display as text _n "#### S9-mepoisson step 14"
capture noisily margins, predict(eta)
capture noisily gm26_save "S9-mepoisson" 14 `=_rc'
display as text _n "#### S9-mepoisson step 15"
capture noisily predict double m1
capture noisily gm26_save "S9-mepoisson" 15 `=_rc'
display as text _n "#### S9-mepoisson step 16"
capture noisily predict double m2, mu conditional(fixedonly)
capture noisily gm26_save "S9-mepoisson" 16 `=_rc'
display as text _n "#### S9-mepoisson step 17"
capture noisily predict double e1, eta
capture noisily gm26_save "S9-mepoisson" 17 `=_rc'
display as text _n "#### S9-mepoisson step 18"
capture noisily predict double u1, reffects reses(s1)
capture noisily gm26_save "S9-mepoisson" 18 `=_rc'
display as text _n "#### S9-mepoisson step 19"
capture noisily summarize m1 m2 e1 u1 s1
capture noisily gm26_save "S9-mepoisson" 19 `=_rc'
display as text _n "#### S9-mepoisson step 20"
capture noisily estat ic
capture noisily gm26_save "S9-mepoisson" 20 `=_rc'
display as text _n "#### S9-mepoisson step 21"
capture noisily ereturn list
capture noisily gm26_save "S9-mepoisson" 21 `=_rc'
display as text _n "#### S9-mepoisson step 22"
capture noisily mepoisson cg x1 || id:, nolog exposure(dur) irr
capture noisily gm26_save "S9-mepoisson" 22 `=_rc'
display as text _n "#### S9-mepoisson step 23"
capture noisily mepoisson cg x1 || id:, nolog offset(prob)
capture noisily gm26_save "S9-mepoisson" 23 `=_rc'
display as text _n "#### S9-mepoisson step 24"
capture noisily menbreg ng x1 i.gnum || id:, nolog
capture noisily gm26_save "S9-mepoisson" 24 `=_rc'
display as text _n "#### S9-mepoisson step 25"
capture noisily menbreg, irr
capture noisily gm26_save "S9-mepoisson" 25 `=_rc'
display as text _n "#### S9-mepoisson step 26"
capture noisily estat sd
capture noisily gm26_save "S9-mepoisson" 26 `=_rc'
display as text _n "#### S9-mepoisson step 27"
capture noisily test x1
capture noisily gm26_save "S9-mepoisson" 27 `=_rc'
display as text _n "#### S9-mepoisson step 28"
capture noisily margins gnum
capture noisily gm26_save "S9-mepoisson" 28 `=_rc'
display as text _n "#### S9-mepoisson step 29"
capture noisily predict double n1
capture noisily gm26_save "S9-mepoisson" 29 `=_rc'
display as text _n "#### S9-mepoisson step 30"
capture noisily summarize n1
capture noisily gm26_save "S9-mepoisson" 30 `=_rc'
display as text _n "#### S9-mepoisson step 31"
capture noisily menbreg ng x1 || id:, nolog dispersion(constant)
capture noisily gm26_save "S9-mepoisson" 31 `=_rc'

* ======================================================================
* S9-melogit-slope · melogit and mepoisson with a random slope
display as text _n "==== S9-melogit-slope"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-melogit-slope" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-melogit-slope step 0"
capture noisily generate double xc = x1 - 4
capture noisily gm26_save "S9-melogit-slope" 0 `=_rc'
display as text _n "#### S9-melogit-slope step 1"
capture noisily generate byte bg = y2 + mod(7*id, 11)*.6 + (mod(3*id, 7) - 3)/3*xc > 10
capture noisily gm26_save "S9-melogit-slope" 1 `=_rc'
display as text _n "#### S9-melogit-slope step 2"
capture noisily generate byte cg = max(0, cnt + floor(mod(7*id, 11)/2.5) + round((mod(3*id, 7) - 3)/4*xc))
capture noisily gm26_save "S9-melogit-slope" 2 `=_rc'
display as text _n "#### S9-melogit-slope step 3"
capture noisily melogit bg xc || id: xc, covariance(unstructured) nolog
capture noisily gm26_save "S9-melogit-slope" 3 `=_rc'
display as text _n "#### S9-melogit-slope step 4"
capture noisily estat recovariance
capture noisily gm26_save "S9-melogit-slope" 4 `=_rc'
display as text _n "#### S9-melogit-slope step 5"
capture noisily estat recovariance, correlation
capture noisily gm26_save "S9-melogit-slope" 5 `=_rc'
display as text _n "#### S9-melogit-slope step 6"
capture noisily estat sd
capture noisily gm26_save "S9-melogit-slope" 6 `=_rc'
display as text _n "#### S9-melogit-slope step 7"
capture noisily estat icc
capture noisily gm26_save "S9-melogit-slope" 7 `=_rc'
display as text _n "#### S9-melogit-slope step 8"
capture noisily test xc
capture noisily gm26_save "S9-melogit-slope" 8 `=_rc'
display as text _n "#### S9-melogit-slope step 9"
capture noisily margins, dydx(xc)
capture noisily gm26_save "S9-melogit-slope" 9 `=_rc'
display as text _n "#### S9-melogit-slope step 10"
capture noisily predict double b*, reffects
capture noisily gm26_save "S9-melogit-slope" 10 `=_rc'
display as text _n "#### S9-melogit-slope step 11"
capture noisily describe b*
capture noisily gm26_save "S9-melogit-slope" 11 `=_rc'
display as text _n "#### S9-melogit-slope step 12"
capture noisily summarize b*
capture noisily gm26_save "S9-melogit-slope" 12 `=_rc'
display as text _n "#### S9-melogit-slope step 13"
capture noisily melogit bg xc || id: xc, nolog
capture noisily gm26_save "S9-melogit-slope" 13 `=_rc'
display as text _n "#### S9-melogit-slope step 14"
capture noisily estat recovariance
capture noisily gm26_save "S9-melogit-slope" 14 `=_rc'
display as text _n "#### S9-melogit-slope step 15"
capture noisily melogit bg xc || id: xc, covariance(unstructured) nolog intpoints(5)
capture noisily gm26_save "S9-melogit-slope" 15 `=_rc'
display as text _n "#### S9-melogit-slope step 16"
capture noisily mepoisson cg xc || id: xc, nolog
capture noisily gm26_save "S9-melogit-slope" 16 `=_rc'
display as text _n "#### S9-melogit-slope step 17"
capture noisily mepoisson cg xc || id: xc, covariance(unstructured) nolog
capture noisily gm26_save "S9-melogit-slope" 17 `=_rc'

* ======================================================================
* S9-mixed · after mixed: standard deviations, slopes, levels, stored models
display as text _n "==== S9-mixed"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-mixed" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-mixed step 0"
capture noisily generate double yg = y + mod(7*id, 11)/3 + (mod(3*id, 7) - 3)/8*(x1 - 4)
capture noisily gm26_save "S9-mixed" 0 `=_rc'
display as text _n "#### S9-mixed step 1"
capture noisily mixed yg x1 i.gnum || id:, reml nolog
capture noisily gm26_save "S9-mixed" 1 `=_rc'
display as text _n "#### S9-mixed step 2"
capture noisily estat sd
capture noisily gm26_save "S9-mixed" 2 `=_rc'
display as text _n "#### S9-mixed step 3"
capture noisily estat sd, post
capture noisily gm26_save "S9-mixed" 3 `=_rc'
display as text _n "#### S9-mixed step 4"
capture noisily mixed yg x1 i.gnum || id:, stddeviations nolog
capture noisily gm26_save "S9-mixed" 4 `=_rc'
display as text _n "#### S9-mixed step 5"
capture noisily mixed, variance
capture noisily gm26_save "S9-mixed" 5 `=_rc'
display as text _n "#### S9-mixed step 6"
capture noisily mixed, level(90)
capture noisily gm26_save "S9-mixed" 6 `=_rc'
display as text _n "#### S9-mixed step 7"
capture noisily estat icc, level(90)
capture noisily gm26_save "S9-mixed" 7 `=_rc'
display as text _n "#### S9-mixed step 8"
capture noisily estat recovariance, correlation
capture noisily gm26_save "S9-mixed" 8 `=_rc'
display as text _n "#### S9-mixed step 9"
capture noisily estat group
capture noisily gm26_save "S9-mixed" 9 `=_rc'
display as text _n "#### S9-mixed step 10"
capture noisily estat df
capture noisily gm26_save "S9-mixed" 10 `=_rc'
display as text _n "#### S9-mixed step 11"
capture noisily estat wcorrelation
capture noisily gm26_save "S9-mixed" 11 `=_rc'
display as text _n "#### S9-mixed step 12"
capture noisily nlcom _b[x1]/_b[2.gnum]
capture noisily gm26_save "S9-mixed" 12 `=_rc'
display as text _n "#### S9-mixed step 13"
capture noisily contrast gnum, effects
capture noisily gm26_save "S9-mixed" 13 `=_rc'
display as text _n "#### S9-mixed step 14"
capture noisily contrast r.gnum
capture noisily gm26_save "S9-mixed" 14 `=_rc'
display as text _n "#### S9-mixed step 15"
capture noisily margins r.gnum
capture noisily gm26_save "S9-mixed" 15 `=_rc'
display as text _n "#### S9-mixed step 16"
capture noisily margins, predict(fitted)
capture noisily gm26_save "S9-mixed" 16 `=_rc'
display as text _n "#### S9-mixed step 17"
capture noisily predict double u1, reffects reses(s1)
capture noisily gm26_save "S9-mixed" 17 `=_rc'
display as text _n "#### S9-mixed step 18"
capture noisily predict double p1, stdp
capture noisily gm26_save "S9-mixed" 18 `=_rc'
display as text _n "#### S9-mixed step 19"
capture noisily summarize u1 s1 p1
capture noisily gm26_save "S9-mixed" 19 `=_rc'
display as text _n "#### S9-mixed step 20"
capture noisily estat ic, n(30)
capture noisily gm26_save "S9-mixed" 20 `=_rc'
display as text _n "#### S9-mixed step 21"
capture noisily estat summarize
capture noisily gm26_save "S9-mixed" 21 `=_rc'
display as text _n "#### S9-mixed step 22"
capture noisily estat vce
capture noisily gm26_save "S9-mixed" 22 `=_rc'
display as text _n "#### S9-mixed step 23"
capture noisily ereturn list
capture noisily gm26_save "S9-mixed" 23 `=_rc'
display as text _n "#### S9-mixed step 24"
capture noisily mixed, noretable
capture noisily gm26_save "S9-mixed" 24 `=_rc'
display as text _n "#### S9-mixed step 25"
capture noisily mixed, nofetable
capture noisily gm26_save "S9-mixed" 25 `=_rc'
display as text _n "#### S9-mixed step 26"
capture noisily mixed, noheader nogroup
capture noisily gm26_save "S9-mixed" 26 `=_rc'
display as text _n "#### S9-mixed step 27"
capture noisily mixed, estmetric
capture noisily gm26_save "S9-mixed" 27 `=_rc'
display as text _n "#### S9-mixed step 28"
capture noisily mixed yg x1 || id: x1, covariance(unstructured) nolog
capture noisily gm26_save "S9-mixed" 28 `=_rc'
display as text _n "#### S9-mixed step 29"
capture noisily estat sd
capture noisily gm26_save "S9-mixed" 29 `=_rc'
display as text _n "#### S9-mixed step 30"
capture noisily estat recovariance, correlation
capture noisily gm26_save "S9-mixed" 30 `=_rc'
display as text _n "#### S9-mixed step 31"
capture noisily margins, at(x1=(2 6))
capture noisily gm26_save "S9-mixed" 31 `=_rc'
display as text _n "#### S9-mixed step 32"
capture noisily test x1
capture noisily gm26_save "S9-mixed" 32 `=_rc'
display as text _n "#### S9-mixed step 33"
capture noisily predict double e*, reses
capture noisily gm26_save "S9-mixed" 33 `=_rc'
display as text _n "#### S9-mixed step 34"
capture noisily predict double b*, reffects
capture noisily gm26_save "S9-mixed" 34 `=_rc'
display as text _n "#### S9-mixed step 35"
capture noisily describe e* b*
capture noisily gm26_save "S9-mixed" 35 `=_rc'
display as text _n "#### S9-mixed step 36"
capture noisily mixed yg x1 || id:, reml nolog
capture noisily gm26_save "S9-mixed" 36 `=_rc'
display as text _n "#### S9-mixed step 37"
capture noisily estimates store r1
capture noisily gm26_save "S9-mixed" 37 `=_rc'
display as text _n "#### S9-mixed step 38"
capture noisily mixed yg x1 i.gnum || id:, reml nolog
capture noisily gm26_save "S9-mixed" 38 `=_rc'
display as text _n "#### S9-mixed step 39"
capture noisily lrtest r1
capture noisily gm26_save "S9-mixed" 39 `=_rc'
display as text _n "#### S9-mixed step 40"
capture noisily lrtest r1, force
capture noisily gm26_save "S9-mixed" 40 `=_rc'
display as text _n "#### S9-mixed step 41"
capture noisily mixed yg || id:, nolog
capture noisily gm26_save "S9-mixed" 41 `=_rc'
display as text _n "#### S9-mixed step 42"
capture noisily mixed yg x1, nolog
capture noisily gm26_save "S9-mixed" 42 `=_rc'
display as text _n "#### S9-mixed step 43"
capture noisily mixed yg x1 if gnum == 2 || id:, nolog
capture noisily gm26_save "S9-mixed" 43 `=_rc'

* ======================================================================
* S9-centile · centiles: limits at the smallest and largest value, small samples, the other formulas
display as text _n "==== S9-centile"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-centile" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-centile step 0"
capture noisily centile y
capture noisily gm26_save "S9-centile" 0 `=_rc'
display as text _n "#### S9-centile step 1"
capture noisily return list
capture noisily gm26_save "S9-centile" 1 `=_rc'
display as text _n "#### S9-centile step 2"
capture noisily centile y x1 x2, centile(5 25 75 95)
capture noisily gm26_save "S9-centile" 2 `=_rc'
display as text _n "#### S9-centile step 3"
capture noisily centile y, centile(1 99)
capture noisily gm26_save "S9-centile" 3 `=_rc'
display as text _n "#### S9-centile step 4"
capture noisily centile y in 1/6
capture noisily gm26_save "S9-centile" 4 `=_rc'
display as text _n "#### S9-centile step 5"
capture noisily centile y in 1/6, centile(10 90)
capture noisily gm26_save "S9-centile" 5 `=_rc'
display as text _n "#### S9-centile step 6"
capture noisily centile y in 1/3
capture noisily gm26_save "S9-centile" 6 `=_rc'
display as text _n "#### S9-centile step 7"
capture noisily centile y in 1/2
capture noisily gm26_save "S9-centile" 7 `=_rc'
display as text _n "#### S9-centile step 8"
capture noisily centile y in 1/1
capture noisily gm26_save "S9-centile" 8 `=_rc'
display as text _n "#### S9-centile step 9"
capture noisily centile ord cnt, centile(50 90)
capture noisily gm26_save "S9-centile" 9 `=_rc'
display as text _n "#### S9-centile step 10"
capture noisily centile y, normal centile(10 50 90)
capture noisily gm26_save "S9-centile" 10 `=_rc'
display as text _n "#### S9-centile step 11"
capture noisily centile y, meansd centile(10 50 90)
capture noisily gm26_save "S9-centile" 11 `=_rc'
display as text _n "#### S9-centile step 12"
capture noisily centile y, cci centile(10 50 90)
capture noisily gm26_save "S9-centile" 12 `=_rc'
display as text _n "#### S9-centile step 13"
capture noisily centile y in 1/6, normal
capture noisily gm26_save "S9-centile" 13 `=_rc'
display as text _n "#### S9-centile step 14"
capture noisily centile y, level(90) centile(10(20)90)
capture noisily gm26_save "S9-centile" 14 `=_rc'
display as text _n "#### S9-centile step 15"
capture noisily centile y, centile(0 50)
capture noisily gm26_save "S9-centile" 15 `=_rc'
display as text _n "#### S9-centile step 16"
capture noisily centile y, centile(100)
capture noisily gm26_save "S9-centile" 16 `=_rc'
display as text _n "#### S9-centile step 17"
capture noisily centile y, centile(2.5 97.5)
capture noisily gm26_save "S9-centile" 17 `=_rc'
display as text _n "#### S9-centile step 18"
capture noisily centile grp
capture noisily gm26_save "S9-centile" 18 `=_rc'
display as text _n "#### S9-centile step 19"
capture noisily centile
capture noisily gm26_save "S9-centile" 19 `=_rc'
display as text _n "#### S9-centile step 20"
capture noisily bysort gnum: centile y
capture noisily gm26_save "S9-centile" 20 `=_rc'
display as text _n "#### S9-centile step 21"
capture noisily centile y if bin == 5
capture noisily gm26_save "S9-centile" 21 `=_rc'

* ======================================================================
* S9-normal · sktest, swilk and sfrancia: options, weights, very small samples, equal values
display as text _n "==== S9-normal"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-normal" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-normal step 0"
capture noisily sktest y x1 x2
capture noisily gm26_save "S9-normal" 0 `=_rc'
display as text _n "#### S9-normal step 1"
capture noisily sktest y x1, noadjust
capture noisily gm26_save "S9-normal" 1 `=_rc'
display as text _n "#### S9-normal step 2"
capture noisily return list
capture noisily gm26_save "S9-normal" 2 `=_rc'
display as text _n "#### S9-normal step 3"
capture noisily sktest y x1 [fw=ord]
capture noisily gm26_save "S9-normal" 3 `=_rc'
display as text _n "#### S9-normal step 4"
capture noisily sktest y [aw=w]
capture noisily gm26_save "S9-normal" 4 `=_rc'
display as text _n "#### S9-normal step 5"
capture noisily sktest y in 1/20
capture noisily gm26_save "S9-normal" 5 `=_rc'
display as text _n "#### S9-normal step 6"
capture noisily sktest y in 1/8
capture noisily gm26_save "S9-normal" 6 `=_rc'
display as text _n "#### S9-normal step 7"
capture noisily sktest y in 1/7
capture noisily gm26_save "S9-normal" 7 `=_rc'
display as text _n "#### S9-normal step 8"
capture noisily sktest bin ord cnt
capture noisily gm26_save "S9-normal" 8 `=_rc'
display as text _n "#### S9-normal step 9"
capture noisily swilk y in 1/3
capture noisily gm26_save "S9-normal" 9 `=_rc'
display as text _n "#### S9-normal step 10"
capture noisily swilk y in 1/4
capture noisily gm26_save "S9-normal" 10 `=_rc'
display as text _n "#### S9-normal step 11"
capture noisily swilk y in 1/5
capture noisily gm26_save "S9-normal" 11 `=_rc'
display as text _n "#### S9-normal step 12"
capture noisily swilk y in 1/6
capture noisily gm26_save "S9-normal" 12 `=_rc'
display as text _n "#### S9-normal step 13"
capture noisily swilk y in 1/7
capture noisily gm26_save "S9-normal" 13 `=_rc'
display as text _n "#### S9-normal step 14"
capture noisily swilk y in 1/9
capture noisily gm26_save "S9-normal" 14 `=_rc'
display as text _n "#### S9-normal step 15"
capture noisily swilk y in 1/11
capture noisily gm26_save "S9-normal" 15 `=_rc'
display as text _n "#### S9-normal step 16"
capture noisily swilk y in 1/12
capture noisily gm26_save "S9-normal" 16 `=_rc'
display as text _n "#### S9-normal step 17"
capture noisily swilk y in 1/2
capture noisily gm26_save "S9-normal" 17 `=_rc'
display as text _n "#### S9-normal step 18"
capture noisily swilk ord cnt bin
capture noisily gm26_save "S9-normal" 18 `=_rc'
display as text _n "#### S9-normal step 19"
capture noisily swilk ord cnt bin, noties
capture noisily gm26_save "S9-normal" 19 `=_rc'
display as text _n "#### S9-normal step 20"
capture noisily swilk item1, lnnormal
capture noisily gm26_save "S9-normal" 20 `=_rc'
display as text _n "#### S9-normal step 21"
capture noisily swilk y, generate(a1)
capture noisily gm26_save "S9-normal" 21 `=_rc'
display as text _n "#### S9-normal step 22"
capture noisily list a1 in 1/5
capture noisily gm26_save "S9-normal" 22 `=_rc'
display as text _n "#### S9-normal step 23"
capture noisily return list
capture noisily gm26_save "S9-normal" 23 `=_rc'
display as text _n "#### S9-normal step 24"
capture noisily sfrancia y x1
capture noisily gm26_save "S9-normal" 24 `=_rc'
display as text _n "#### S9-normal step 25"
capture noisily sfrancia ord cnt
capture noisily gm26_save "S9-normal" 25 `=_rc'
display as text _n "#### S9-normal step 26"
capture noisily sfrancia ord cnt, noties
capture noisily gm26_save "S9-normal" 26 `=_rc'
display as text _n "#### S9-normal step 27"
capture noisily sfrancia y x1, boxcox
capture noisily gm26_save "S9-normal" 27 `=_rc'
display as text _n "#### S9-normal step 28"
capture noisily sfrancia y in 1/5
capture noisily gm26_save "S9-normal" 28 `=_rc'
display as text _n "#### S9-normal step 29"
capture noisily sfrancia y in 1/9
capture noisily gm26_save "S9-normal" 29 `=_rc'
display as text _n "#### S9-normal step 30"
capture noisily sfrancia y in 1/11
capture noisily gm26_save "S9-normal" 30 `=_rc'
display as text _n "#### S9-normal step 31"
capture noisily sfrancia y in 1/4
capture noisily gm26_save "S9-normal" 31 `=_rc'
display as text _n "#### S9-normal step 32"
capture noisily return list
capture noisily gm26_save "S9-normal" 32 `=_rc'
display as text _n "#### S9-normal step 33"
capture noisily bysort gnum: swilk y
capture noisily gm26_save "S9-normal" 33 `=_rc'
display as text _n "#### S9-normal step 34"
capture noisily generate byte one = 1
capture noisily gm26_save "S9-normal" 34 `=_rc'
display as text _n "#### S9-normal step 35"
capture noisily sktest one
capture noisily gm26_save "S9-normal" 35 `=_rc'
display as text _n "#### S9-normal step 36"
capture noisily swilk one
capture noisily gm26_save "S9-normal" 36 `=_rc'
display as text _n "#### S9-normal step 37"
capture noisily sfrancia one
capture noisily gm26_save "S9-normal" 37 `=_rc'

* ======================================================================
* S9-esize · effect sizes: limits below 0, the other measures, small groups
display as text _n "==== S9-esize"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-esize" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-esize step 0"
capture noisily regress y x1 x2
capture noisily gm26_save "S9-esize" 0 `=_rc'
display as text _n "#### S9-esize step 1"
capture noisily estat esize
capture noisily gm26_save "S9-esize" 1 `=_rc'
display as text _n "#### S9-esize step 2"
capture noisily return list
capture noisily gm26_save "S9-esize" 2 `=_rc'
display as text _n "#### S9-esize step 3"
capture noisily estat esize, omega
capture noisily gm26_save "S9-esize" 3 `=_rc'
display as text _n "#### S9-esize step 4"
capture noisily estat esize, epsilon
capture noisily gm26_save "S9-esize" 4 `=_rc'
display as text _n "#### S9-esize step 5"
capture noisily estat esize, level(90)
capture noisily gm26_save "S9-esize" 5 `=_rc'
display as text _n "#### S9-esize step 6"
capture noisily regress y x2 prob in 1/20
capture noisily gm26_save "S9-esize" 6 `=_rc'
display as text _n "#### S9-esize step 7"
capture noisily estat esize
capture noisily gm26_save "S9-esize" 7 `=_rc'
display as text _n "#### S9-esize step 8"
capture noisily estat esize, omega
capture noisily gm26_save "S9-esize" 8 `=_rc'
display as text _n "#### S9-esize step 9"
capture noisily estat esize, epsilon
capture noisily gm26_save "S9-esize" 9 `=_rc'
display as text _n "#### S9-esize step 10"
capture noisily regress y x1 i.gnum##i.bin
capture noisily gm26_save "S9-esize" 10 `=_rc'
display as text _n "#### S9-esize step 11"
capture noisily estat esize
capture noisily gm26_save "S9-esize" 11 `=_rc'
display as text _n "#### S9-esize step 12"
capture noisily regress y x1, vce(robust)
capture noisily gm26_save "S9-esize" 12 `=_rc'
display as text _n "#### S9-esize step 13"
capture noisily estat esize
capture noisily gm26_save "S9-esize" 13 `=_rc'
display as text _n "#### S9-esize step 14"
capture noisily anova y gnum##bin
capture noisily gm26_save "S9-esize" 14 `=_rc'
display as text _n "#### S9-esize step 15"
capture noisily estat esize
capture noisily gm26_save "S9-esize" 15 `=_rc'
display as text _n "#### S9-esize step 16"
capture noisily anova y gnum c.x1
capture noisily gm26_save "S9-esize" 16 `=_rc'
display as text _n "#### S9-esize step 17"
capture noisily estat esize, omega
capture noisily gm26_save "S9-esize" 17 `=_rc'
display as text _n "#### S9-esize step 18"
capture noisily esize twosample y, by(bin)
capture noisily gm26_save "S9-esize" 18 `=_rc'
display as text _n "#### S9-esize step 19"
capture noisily return list
capture noisily gm26_save "S9-esize" 19 `=_rc'
display as text _n "#### S9-esize step 20"
capture noisily esize twosample y, by(bin) all
capture noisily gm26_save "S9-esize" 20 `=_rc'
display as text _n "#### S9-esize step 21"
capture noisily esize twosample y, by(bin) glassdelta pbcorr level(90)
capture noisily gm26_save "S9-esize" 21 `=_rc'
display as text _n "#### S9-esize step 22"
capture noisily esize twosample y, by(bin) unequal
capture noisily gm26_save "S9-esize" 22 `=_rc'
display as text _n "#### S9-esize step 23"
capture noisily esize twosample y, by(bin) welch all
capture noisily gm26_save "S9-esize" 23 `=_rc'
display as text _n "#### S9-esize step 24"
capture noisily esize twosample y, by(bin) reverse
capture noisily gm26_save "S9-esize" 24 `=_rc'
display as text _n "#### S9-esize step 25"
capture noisily esize twosample y, by(grp2)
capture noisily gm26_save "S9-esize" 25 `=_rc'
display as text _n "#### S9-esize step 26"
capture noisily esize twosample y in 1/12, by(bin) all
capture noisily gm26_save "S9-esize" 26 `=_rc'
display as text _n "#### S9-esize step 27"
capture noisily esize twosample y, by(gnum)
capture noisily gm26_save "S9-esize" 27 `=_rc'
display as text _n "#### S9-esize step 28"
capture noisily esize unpaired y == y2, all
capture noisily gm26_save "S9-esize" 28 `=_rc'
display as text _n "#### S9-esize step 29"
capture noisily esizei 30 10 3 25 12 4
capture noisily gm26_save "S9-esize" 29 `=_rc'
display as text _n "#### S9-esize step 30"
capture noisily esizei 30 10 3 25 12 4, all unequal
capture noisily gm26_save "S9-esize" 30 `=_rc'
display as text _n "#### S9-esize step 31"
capture noisily esizei 2 40 5.5
capture noisily gm26_save "S9-esize" 31 `=_rc'
display as text _n "#### S9-esize step 32"
capture noisily return list
capture noisily gm26_save "S9-esize" 32 `=_rc'
display as text _n "#### S9-esize step 33"
capture noisily esizei 2 40 .3
capture noisily gm26_save "S9-esize" 33 `=_rc'
display as text _n "#### S9-esize step 34"
capture noisily esizei 1 12 80, level(90)
capture noisily gm26_save "S9-esize" 34 `=_rc'
display as text _n "#### S9-esize step 35"
capture noisily bysort gnum: esize twosample y, by(bin)
capture noisily gm26_save "S9-esize" 35 `=_rc'

* ======================================================================
* S9-median · median, signtest and prtest: ties, text groups, small samples
display as text _n "==== S9-median"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-median" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-median step 0"
capture noisily median y, by(grp)
capture noisily gm26_save "S9-median" 0 `=_rc'
display as text _n "#### S9-median step 1"
capture noisily median y, by(gnum) medianties(drop)
capture noisily gm26_save "S9-median" 1 `=_rc'
display as text _n "#### S9-median step 2"
capture noisily median ord, by(bin)
capture noisily gm26_save "S9-median" 2 `=_rc'
display as text _n "#### S9-median step 3"
capture noisily median ord, by(bin) medianties(above)
capture noisily gm26_save "S9-median" 3 `=_rc'
display as text _n "#### S9-median step 4"
capture noisily median ord, by(bin) medianties(split)
capture noisily gm26_save "S9-median" 4 `=_rc'
display as text _n "#### S9-median step 5"
capture noisily median ord, by(bin) medianties(drop) exact
capture noisily gm26_save "S9-median" 5 `=_rc'
display as text _n "#### S9-median step 6"
capture noisily return list
capture noisily gm26_save "S9-median" 6 `=_rc'
display as text _n "#### S9-median step 7"
capture noisily median y in 1/12, by(bin) exact
capture noisily gm26_save "S9-median" 7 `=_rc'
display as text _n "#### S9-median step 8"
capture noisily median y in 1/12, by(bin)
capture noisily gm26_save "S9-median" 8 `=_rc'
display as text _n "#### S9-median step 9"
capture noisily median cnt [fw=ord], by(gnum)
capture noisily gm26_save "S9-median" 9 `=_rc'
display as text _n "#### S9-median step 10"
capture noisily median y, by(id)
capture noisily gm26_save "S9-median" 10 `=_rc'
display as text _n "#### S9-median step 11"
capture noisily median y if bin == 1, by(bin)
capture noisily gm26_save "S9-median" 11 `=_rc'
display as text _n "#### S9-median step 12"
capture noisily median y
capture noisily gm26_save "S9-median" 12 `=_rc'
display as text _n "#### S9-median step 13"
capture noisily signtest ord = 2
capture noisily gm26_save "S9-median" 13 `=_rc'
display as text _n "#### S9-median step 14"
capture noisily return list
capture noisily gm26_save "S9-median" 14 `=_rc'
display as text _n "#### S9-median step 15"
capture noisily signtest cnt = 1
capture noisily gm26_save "S9-median" 15 `=_rc'
display as text _n "#### S9-median step 16"
capture noisily signtest y = y
capture noisily gm26_save "S9-median" 16 `=_rc'
display as text _n "#### S9-median step 17"
capture noisily signtest y = y2 in 1/9
capture noisily gm26_save "S9-median" 17 `=_rc'
display as text _n "#### S9-median step 18"
capture noisily signtest y = x1 + 1
capture noisily gm26_save "S9-median" 18 `=_rc'
display as text _n "#### S9-median step 19"
capture noisily signtest y
capture noisily gm26_save "S9-median" 19 `=_rc'
display as text _n "#### S9-median step 20"
capture noisily signtest cnt = ord if gnum == 1
capture noisily gm26_save "S9-median" 20 `=_rc'
display as text _n "#### S9-median step 21"
capture noisily prtest bin == bin2, level(90)
capture noisily gm26_save "S9-median" 21 `=_rc'
display as text _n "#### S9-median step 22"
capture noisily return list
capture noisily gm26_save "S9-median" 22 `=_rc'
display as text _n "#### S9-median step 23"
capture noisily prtest bin == bin2 in 1/6
capture noisily gm26_save "S9-median" 23 `=_rc'
display as text _n "#### S9-median step 24"
capture noisily prtest bin == bin
capture noisily gm26_save "S9-median" 24 `=_rc'
display as text _n "#### S9-median step 25"
capture noisily prtest bin == ord
capture noisily gm26_save "S9-median" 25 `=_rc'

* ======================================================================
* S9-contract · contract: every option
display as text _n "==== S9-contract"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-contract" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-contract step 0"
capture noisily contract gnum bin, freq(n) cfreq(cn) percent(p) cpercent(cp)
capture noisily gm26_save "S9-contract" 0 `=_rc'
display as text _n "#### S9-contract step 1"
capture noisily list
capture noisily gm26_save "S9-contract" 1 `=_rc'
display as text _n "#### S9-contract step 2"
capture noisily describe
capture noisily gm26_save "S9-contract" 2 `=_rc'
display as text _n "#### S9-contract step 3"
capture noisily drop if n < 20
capture noisily gm26_save "S9-contract" 3 `=_rc'
display as text _n "#### S9-contract step 4"
capture noisily contract gnum, zero
capture noisily gm26_save "S9-contract" 4 `=_rc'
display as text _n "#### S9-contract step 5"
capture noisily list
capture noisily gm26_save "S9-contract" 5 `=_rc'

* ======================================================================
* S9-contract-2 · contract: weights, missing values, combinations that do not occur
display as text _n "==== S9-contract-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-contract-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-contract-2 step 0"
capture noisily replace gnum = . if id == 3
capture noisily gm26_save "S9-contract-2" 0 `=_rc'
display as text _n "#### S9-contract-2 step 1"
capture noisily contract gnum bin [fw=ord], zero
capture noisily gm26_save "S9-contract-2" 1 `=_rc'
display as text _n "#### S9-contract-2 step 2"
capture noisily list
capture noisily gm26_save "S9-contract-2" 2 `=_rc'
display as text _n "#### S9-contract-2 step 3"
capture noisily contract gnum, freq(gnum)
capture noisily gm26_save "S9-contract-2" 3 `=_rc'
display as text _n "#### S9-contract-2 step 4"
capture noisily contract gnum
capture noisily gm26_save "S9-contract-2" 4 `=_rc'
display as text _n "#### S9-contract-2 step 5"
capture noisily contract gnum, freq(n2) percent(share) format(%9.1f) nomiss float
capture noisily gm26_save "S9-contract-2" 5 `=_rc'
display as text _n "#### S9-contract-2 step 6"
capture noisily list
capture noisily gm26_save "S9-contract-2" 6 `=_rc'
display as text _n "#### S9-contract-2 step 7"
capture noisily describe
capture noisily gm26_save "S9-contract-2" 7 `=_rc'
display as text _n "#### S9-contract-2 step 8"
capture noisily contract nothere
capture noisily gm26_save "S9-contract-2" 8 `=_rc'

* ======================================================================
* S9-nlcom · nlcom and testnl: posting, degrees of freedom, several equations, errors
display as text _n "==== S9-nlcom"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-nlcom" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-nlcom step 0"
capture noisily regress y x1 x2 i.gnum
capture noisily gm26_save "S9-nlcom" 0 `=_rc'
display as text _n "#### S9-nlcom step 1"
capture noisily nlcom _b[x1]/_b[x2], level(90)
capture noisily gm26_save "S9-nlcom" 1 `=_rc'
display as text _n "#### S9-nlcom step 2"
capture noisily nlcom _b[x1]/_b[x2], df(20)
capture noisily gm26_save "S9-nlcom" 2 `=_rc'
display as text _n "#### S9-nlcom step 3"
capture noisily nlcom (a: exp(_b[x1])) (b: _b[2.gnum]/_b[3.gnum])
capture noisily gm26_save "S9-nlcom" 3 `=_rc'
display as text _n "#### S9-nlcom step 4"
capture noisily return list
capture noisily gm26_save "S9-nlcom" 4 `=_rc'
display as text _n "#### S9-nlcom step 5"
capture noisily nlcom (exp(_b[x1])) (_b[2.gnum] - _b[3.gnum])
capture noisily gm26_save "S9-nlcom" 5 `=_rc'
display as text _n "#### S9-nlcom step 6"
capture noisily nlcom _b[x1]
capture noisily gm26_save "S9-nlcom" 6 `=_rc'
display as text _n "#### S9-nlcom step 7"
capture noisily nlcom _b[x1]/0
capture noisily gm26_save "S9-nlcom" 7 `=_rc'
display as text _n "#### S9-nlcom step 8"
capture noisily nlcom _b[zz]
capture noisily gm26_save "S9-nlcom" 8 `=_rc'
display as text _n "#### S9-nlcom step 9"
capture noisily nlcom 3
capture noisily gm26_save "S9-nlcom" 9 `=_rc'
display as text _n "#### S9-nlcom step 10"
capture noisily testnl _b[x1] = _b[x2]^2
capture noisily gm26_save "S9-nlcom" 10 `=_rc'
display as text _n "#### S9-nlcom step 11"
capture noisily testnl (_b[x1] = _b[x2]^2) (_b[2.gnum] = _b[3.gnum])
capture noisily gm26_save "S9-nlcom" 11 `=_rc'
display as text _n "#### S9-nlcom step 12"
capture noisily testnl _b[x1] = _b[x2] = 0
capture noisily gm26_save "S9-nlcom" 12 `=_rc'
display as text _n "#### S9-nlcom step 13"
capture noisily return list
capture noisily gm26_save "S9-nlcom" 13 `=_rc'
display as text _n "#### S9-nlcom step 14"
capture noisily nlcom (a: exp(_b[x1])) (b: _b[2.gnum]/_b[3.gnum]), post
capture noisily gm26_save "S9-nlcom" 14 `=_rc'
display as text _n "#### S9-nlcom step 15"
capture noisily ereturn list
capture noisily gm26_save "S9-nlcom" 15 `=_rc'
display as text _n "#### S9-nlcom step 16"
capture noisily test a = b
capture noisily gm26_save "S9-nlcom" 16 `=_rc'
display as text _n "#### S9-nlcom step 17"
capture noisily lincom a - b
capture noisily gm26_save "S9-nlcom" 17 `=_rc'
display as text _n "#### S9-nlcom step 18"
capture noisily logit bin2 x1 x2, nolog
capture noisily gm26_save "S9-nlcom" 18 `=_rc'
display as text _n "#### S9-nlcom step 19"
capture noisily nlcom -_b[_cons]/_b[x1]
capture noisily gm26_save "S9-nlcom" 19 `=_rc'
display as text _n "#### S9-nlcom step 20"
capture noisily nlcom invlogit(_b[_cons] + 4*_b[x1])
capture noisily gm26_save "S9-nlcom" 20 `=_rc'
display as text _n "#### S9-nlcom step 21"
capture noisily testnl exp(_b[x1]) = 1
capture noisily gm26_save "S9-nlcom" 21 `=_rc'
display as text _n "#### S9-nlcom step 22"
capture noisily mlogit gnum x1 x2, nolog
capture noisily gm26_save "S9-nlcom" 22 `=_rc'
display as text _n "#### S9-nlcom step 23"
capture noisily nlcom [2]_b[x1]/[3]_b[x1]
capture noisily gm26_save "S9-nlcom" 23 `=_rc'
display as text _n "#### S9-nlcom step 24"
capture noisily nlcom (_b[2:x1]) (_b[3:x1])
capture noisily gm26_save "S9-nlcom" 24 `=_rc'
display as text _n "#### S9-nlcom step 25"
capture noisily testnl [2]_b[x1] = [3]_b[x1]
capture noisily gm26_save "S9-nlcom" 25 `=_rc'
display as text _n "#### S9-nlcom step 26"
capture noisily quietly margins, at(x1=(2 6)) post predict(outcome(2))
capture noisily gm26_save "S9-nlcom" 26 `=_rc'
display as text _n "#### S9-nlcom step 27"
capture noisily nlcom _b[2._at] - _b[1bn._at]
capture noisily gm26_save "S9-nlcom" 27 `=_rc'

* ======================================================================
* S9-ivprobit · ivprobit: several endogenous predictors, first stage, options and what follows
display as text _n "==== S9-ivprobit"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-ivprobit" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-ivprobit step 0"
capture noisily ivprobit bin2 x1 (x2 y = y2 prob cnt), nolog
capture noisily gm26_save "S9-ivprobit" 0 `=_rc'
display as text _n "#### S9-ivprobit step 1"
capture noisily ereturn list
capture noisily gm26_save "S9-ivprobit" 1 `=_rc'
display as text _n "#### S9-ivprobit step 2"
capture noisily estat correlation
capture noisily gm26_save "S9-ivprobit" 2 `=_rc'
display as text _n "#### S9-ivprobit step 3"
capture noisily estat covariance
capture noisily gm26_save "S9-ivprobit" 3 `=_rc'
display as text _n "#### S9-ivprobit step 4"
capture noisily estat vce
capture noisily gm26_save "S9-ivprobit" 4 `=_rc'
display as text _n "#### S9-ivprobit step 5"
capture noisily estat summarize
capture noisily gm26_save "S9-ivprobit" 5 `=_rc'
display as text _n "#### S9-ivprobit step 6"
capture noisily estat ic
capture noisily gm26_save "S9-ivprobit" 6 `=_rc'
display as text _n "#### S9-ivprobit step 7"
capture noisily test x2 y
capture noisily gm26_save "S9-ivprobit" 7 `=_rc'
display as text _n "#### S9-ivprobit step 8"
capture noisily predict double p1, pr
capture noisily gm26_save "S9-ivprobit" 8 `=_rc'
display as text _n "#### S9-ivprobit step 9"
capture noisily predict double x1b
capture noisily gm26_save "S9-ivprobit" 9 `=_rc'
display as text _n "#### S9-ivprobit step 10"
capture noisily summarize p1 x1b
capture noisily gm26_save "S9-ivprobit" 10 `=_rc'
display as text _n "#### S9-ivprobit step 11"
capture noisily margins, dydx(x1) predict(pr)
capture noisily gm26_save "S9-ivprobit" 11 `=_rc'
display as text _n "#### S9-ivprobit step 12"
capture noisily margins, dydx(x2) predict(pr)
capture noisily gm26_save "S9-ivprobit" 12 `=_rc'
display as text _n "#### S9-ivprobit step 13"
capture noisily margins, at(x1=(2 6)) predict(pr)
capture noisily gm26_save "S9-ivprobit" 13 `=_rc'
display as text _n "#### S9-ivprobit step 14"
capture noisily estat classification
capture noisily gm26_save "S9-ivprobit" 14 `=_rc'
display as text _n "#### S9-ivprobit step 15"
capture noisily lroc, nograph
capture noisily gm26_save "S9-ivprobit" 15 `=_rc'
display as text _n "#### S9-ivprobit step 16"
capture noisily ivprobit bin2 x1 (x2 y = y2 prob cnt), nolog first
capture noisily gm26_save "S9-ivprobit" 16 `=_rc'
display as text _n "#### S9-ivprobit step 17"
capture noisily ivprobit bin2 x1 (x2 = y2 prob), nolog first
capture noisily gm26_save "S9-ivprobit" 17 `=_rc'
display as text _n "#### S9-ivprobit step 18"
capture noisily ivprobit bin2 x1 (x2 = y2 prob), nolog vce(robust)
capture noisily gm26_save "S9-ivprobit" 18 `=_rc'
display as text _n "#### S9-ivprobit step 19"
capture noisily ivprobit bin2 x1 (x2 = y2 prob), nolog vce(cluster id)
capture noisily gm26_save "S9-ivprobit" 19 `=_rc'
display as text _n "#### S9-ivprobit step 20"
capture noisily ivprobit bin2 x1 i.gnum (x2 = y2 prob) [pw=w], nolog
capture noisily gm26_save "S9-ivprobit" 20 `=_rc'
display as text _n "#### S9-ivprobit step 21"
capture noisily ivprobit bin2 x1 (x2 y = y2 prob cnt), twostep
capture noisily gm26_save "S9-ivprobit" 21 `=_rc'
display as text _n "#### S9-ivprobit step 22"
capture noisily ivprobit bin2 x1 (x2 y = y2 prob cnt), twostep first
capture noisily gm26_save "S9-ivprobit" 22 `=_rc'
display as text _n "#### S9-ivprobit step 23"
capture noisily estat correlation
capture noisily gm26_save "S9-ivprobit" 23 `=_rc'
display as text _n "#### S9-ivprobit step 24"
capture noisily predict double p2, pr
capture noisily gm26_save "S9-ivprobit" 24 `=_rc'
display as text _n "#### S9-ivprobit step 25"
capture noisily predict double x2b
capture noisily gm26_save "S9-ivprobit" 25 `=_rc'
display as text _n "#### S9-ivprobit step 26"
capture noisily margins, dydx(x1)
capture noisily gm26_save "S9-ivprobit" 26 `=_rc'
display as text _n "#### S9-ivprobit step 27"
capture noisily ivprobit bin2 x1 (x2 y = y2), nolog
capture noisily gm26_save "S9-ivprobit" 27 `=_rc'
display as text _n "#### S9-ivprobit step 28"
capture noisily ivprobit bin2 (x2 = y2), nolog
capture noisily gm26_save "S9-ivprobit" 28 `=_rc'
display as text _n "#### S9-ivprobit step 29"
capture noisily ivprobit cnt x1 (x2 = y2 prob), nolog
capture noisily gm26_save "S9-ivprobit" 29 `=_rc'
display as text _n "#### S9-ivprobit step 30"
capture noisily ivprobit bin2 x1 (x1 = y2 prob), nolog
capture noisily gm26_save "S9-ivprobit" 30 `=_rc'
display as text _n "#### S9-ivprobit step 31"
capture noisily generate byte z = x1 > 6
capture noisily gm26_save "S9-ivprobit" 31 `=_rc'
display as text _n "#### S9-ivprobit step 32"
capture noisily replace z = 0 if bin2 == 0
capture noisily gm26_save "S9-ivprobit" 32 `=_rc'
display as text _n "#### S9-ivprobit step 33"
capture noisily ivprobit bin2 x1 z (x2 = y2 prob), nolog
capture noisily gm26_save "S9-ivprobit" 33 `=_rc'

* ======================================================================
* S9-ivtobit · ivtobit: several endogenous predictors, both limits, first stage, predictions
display as text _n "==== S9-ivtobit"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-ivtobit" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-ivtobit step 0"
capture noisily ivtobit y x1 (x2 y2 = prob cnt item1), ll(6) nolog
capture noisily gm26_save "S9-ivtobit" 0 `=_rc'
display as text _n "#### S9-ivtobit step 1"
capture noisily ereturn list
capture noisily gm26_save "S9-ivtobit" 1 `=_rc'
display as text _n "#### S9-ivtobit step 2"
capture noisily estat correlation
capture noisily gm26_save "S9-ivtobit" 2 `=_rc'
display as text _n "#### S9-ivtobit step 3"
capture noisily estat vce
capture noisily gm26_save "S9-ivtobit" 3 `=_rc'
display as text _n "#### S9-ivtobit step 4"
capture noisily estat summarize
capture noisily gm26_save "S9-ivtobit" 4 `=_rc'
display as text _n "#### S9-ivtobit step 5"
capture noisily ivtobit y x1 (x2 = prob item1), ll(6) nolog first
capture noisily gm26_save "S9-ivtobit" 5 `=_rc'
display as text _n "#### S9-ivtobit step 6"
capture noisily ivtobit y x1 (x2 = prob item1), ll(5) ul(9) nolog
capture noisily gm26_save "S9-ivtobit" 6 `=_rc'
display as text _n "#### S9-ivtobit step 7"
capture noisily predict double e1, e(5,9)
capture noisily gm26_save "S9-ivtobit" 7 `=_rc'
display as text _n "#### S9-ivtobit step 8"
capture noisily predict double ys, ystar(5,9)
capture noisily gm26_save "S9-ivtobit" 8 `=_rc'
display as text _n "#### S9-ivtobit step 9"
capture noisily predict double p1, pr(5,9)
capture noisily gm26_save "S9-ivtobit" 9 `=_rc'
display as text _n "#### S9-ivtobit step 10"
capture noisily summarize e1 ys p1
capture noisily gm26_save "S9-ivtobit" 10 `=_rc'
display as text _n "#### S9-ivtobit step 11"
capture noisily margins, dydx(x1) predict(ystar(5,9))
capture noisily gm26_save "S9-ivtobit" 11 `=_rc'
display as text _n "#### S9-ivtobit step 12"
capture noisily margins, dydx(x2) predict(ystar(5,9))
capture noisily gm26_save "S9-ivtobit" 12 `=_rc'
display as text _n "#### S9-ivtobit step 13"
capture noisily test x1 x2
capture noisily gm26_save "S9-ivtobit" 13 `=_rc'
display as text _n "#### S9-ivtobit step 14"
capture noisily ivtobit y x1 (x2 = prob item1), ul(9) nolog vce(robust)
capture noisily gm26_save "S9-ivtobit" 14 `=_rc'
display as text _n "#### S9-ivtobit step 15"
capture noisily ivtobit y x1 (x2 = prob item1), ul nolog vce(cluster id)
capture noisily gm26_save "S9-ivtobit" 15 `=_rc'
display as text _n "#### S9-ivtobit step 16"
capture noisily ivtobit y x1 (x2 = prob item1) [pw=w], ll(6) nolog
capture noisily gm26_save "S9-ivtobit" 16 `=_rc'
display as text _n "#### S9-ivtobit step 17"
capture noisily ivtobit y x1 (x2 y2 = prob cnt item1), ll(6) twostep
capture noisily gm26_save "S9-ivtobit" 17 `=_rc'
display as text _n "#### S9-ivtobit step 18"
capture noisily ivtobit y x1 (x2 = prob item1), ll(6) twostep first
capture noisily gm26_save "S9-ivtobit" 18 `=_rc'
display as text _n "#### S9-ivtobit step 19"
capture noisily ivtobit y x1 (x2 = prob item1), nolog
capture noisily gm26_save "S9-ivtobit" 19 `=_rc'

* ======================================================================
* S9-svy · the survey versions of the new models
display as text _n "==== S9-svy"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-svy" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-svy step 0"
capture noisily svyset psu [pw=w], strata(strata)
capture noisily gm26_save "S9-svy" 0 `=_rc'
display as text _n "#### S9-svy step 1"
capture noisily svy: truncreg y x1 x2, ll(0)
capture noisily gm26_save "S9-svy" 1 `=_rc'
display as text _n "#### S9-svy step 2"
capture noisily svy: cloglog bin2 x1 x2
capture noisily gm26_save "S9-svy" 2 `=_rc'
display as text _n "#### S9-svy step 3"
capture noisily ereturn list
capture noisily gm26_save "S9-svy" 3 `=_rc'
display as text _n "#### S9-svy step 4"
capture noisily test x1 x2
capture noisily gm26_save "S9-svy" 4 `=_rc'
display as text _n "#### S9-svy step 5"
capture noisily margins, dydx(x1)
capture noisily gm26_save "S9-svy" 5 `=_rc'
display as text _n "#### S9-svy step 6"
capture noisily svy, subpop(if gnum == 1): cloglog bin2 x1
capture noisily gm26_save "S9-svy" 6 `=_rc'
display as text _n "#### S9-svy step 7"
capture noisily svy: zip cnt x1, inflate(x2)
capture noisily gm26_save "S9-svy" 7 `=_rc'
display as text _n "#### S9-svy step 8"
capture noisily svy: zip cnt x1, inflate(x2) irr
capture noisily gm26_save "S9-svy" 8 `=_rc'
display as text _n "#### S9-svy step 9"
capture noisily svy: zinb cnt x1, inflate(x2)
capture noisily gm26_save "S9-svy" 9 `=_rc'
display as text _n "#### S9-svy step 10"
capture noisily estat vce
capture noisily gm26_save "S9-svy" 10 `=_rc'
display as text _n "#### S9-svy step 11"
capture noisily svy: ivprobit bin2 x1 (x2 = y2 prob)
capture noisily gm26_save "S9-svy" 11 `=_rc'
display as text _n "#### S9-svy step 12"
capture noisily svy: ivtobit y x1 (x2 = y2 prob), ll(6)
capture noisily gm26_save "S9-svy" 12 `=_rc'
display as text _n "#### S9-svy step 13"
capture noisily svy, subpop(bin): truncreg y x1, ll(0)
capture noisily gm26_save "S9-svy" 13 `=_rc'
display as text _n "#### S9-svy step 14"
capture noisily estat effects
capture noisily gm26_save "S9-svy" 14 `=_rc'
display as text _n "#### S9-svy step 15"
capture noisily svy: median y, by(gnum)
capture noisily gm26_save "S9-svy" 15 `=_rc'
display as text _n "#### S9-svy step 16"
capture noisily svyset id [pw=w]
capture noisily gm26_save "S9-svy" 16 `=_rc'
display as text _n "#### S9-svy step 17"
capture noisily svy: cloglog bin2 x1 x2
capture noisily gm26_save "S9-svy" 17 `=_rc'
display as text _n "#### S9-svy step 18"
capture noisily svy: melogit bin2 x1 || id:
capture noisily gm26_save "S9-svy" 18 `=_rc'
display as text _n "#### S9-svy step 19"
capture noisily svy: mixed y x1 || id:
capture noisily gm26_save "S9-svy" 19 `=_rc'

* ======================================================================
* S9-zeros · zip and zinb: links, offsets, several equations after them
display as text _n "==== S9-zeros"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-zeros" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-zeros step 0"
capture noisily zip cnt x1, inflate(x2) nolog
capture noisily gm26_save "S9-zeros" 0 `=_rc'
display as text _n "#### S9-zeros step 1"
capture noisily ereturn list
capture noisily gm26_save "S9-zeros" 1 `=_rc'
display as text _n "#### S9-zeros step 2"
capture noisily estat vce
capture noisily gm26_save "S9-zeros" 2 `=_rc'
display as text _n "#### S9-zeros step 3"
capture noisily estat vce, correlation
capture noisily gm26_save "S9-zeros" 3 `=_rc'
display as text _n "#### S9-zeros step 4"
capture noisily estat summarize
capture noisily gm26_save "S9-zeros" 4 `=_rc'
display as text _n "#### S9-zeros step 5"
capture noisily estat ic
capture noisily gm26_save "S9-zeros" 5 `=_rc'
display as text _n "#### S9-zeros step 6"
capture noisily test x1
capture noisily gm26_save "S9-zeros" 6 `=_rc'
display as text _n "#### S9-zeros step 7"
capture noisily test [inflate]x2
capture noisily gm26_save "S9-zeros" 7 `=_rc'
display as text _n "#### S9-zeros step 8"
capture noisily test [inflate]x2 [cnt]x1
capture noisily gm26_save "S9-zeros" 8 `=_rc'
display as text _n "#### S9-zeros step 9"
capture noisily lincom [inflate]x2
capture noisily gm26_save "S9-zeros" 9 `=_rc'
display as text _n "#### S9-zeros step 10"
capture noisily nlcom [inflate]_b[x2]/[cnt]_b[x1]
capture noisily gm26_save "S9-zeros" 10 `=_rc'
display as text _n "#### S9-zeros step 11"
capture noisily predict double n1
capture noisily gm26_save "S9-zeros" 11 `=_rc'
display as text _n "#### S9-zeros step 12"
capture noisily predict double p0, pr
capture noisily gm26_save "S9-zeros" 12 `=_rc'
display as text _n "#### S9-zeros step 13"
capture noisily predict double c0, pr(0)
capture noisily gm26_save "S9-zeros" 13 `=_rc'
display as text _n "#### S9-zeros step 14"
capture noisily predict double c13, pr(1,3)
capture noisily gm26_save "S9-zeros" 14 `=_rc'
display as text _n "#### S9-zeros step 15"
capture noisily predict double x1b, xb
capture noisily gm26_save "S9-zeros" 15 `=_rc'
display as text _n "#### S9-zeros step 16"
capture noisily summarize n1 p0 c0 c13 x1b
capture noisily gm26_save "S9-zeros" 16 `=_rc'
display as text _n "#### S9-zeros step 17"
capture noisily margins
capture noisily gm26_save "S9-zeros" 17 `=_rc'
display as text _n "#### S9-zeros step 18"
capture noisily margins, predict(pr)
capture noisily gm26_save "S9-zeros" 18 `=_rc'
display as text _n "#### S9-zeros step 19"
capture noisily margins, dydx(*) predict(pr(0))
capture noisily gm26_save "S9-zeros" 19 `=_rc'
display as text _n "#### S9-zeros step 20"
capture noisily margins, at(x1=(2 6))
capture noisily gm26_save "S9-zeros" 20 `=_rc'
display as text _n "#### S9-zeros step 21"
capture noisily zip, irr
capture noisily gm26_save "S9-zeros" 21 `=_rc'
display as text _n "#### S9-zeros step 22"
capture noisily zip cnt x1, inflate(x2) probit nolog
capture noisily gm26_save "S9-zeros" 22 `=_rc'
display as text _n "#### S9-zeros step 23"
capture noisily zip cnt x1, inflate(x2, offset(prob)) exposure(dur) nolog
capture noisily gm26_save "S9-zeros" 23 `=_rc'
display as text _n "#### S9-zeros step 24"
capture noisily zip cnt x1, inflate(x2) nolog noconstant
capture noisily gm26_save "S9-zeros" 24 `=_rc'
display as text _n "#### S9-zeros step 25"
capture noisily zip cnt x1 i.gnum, inflate(x2 i.gnum) nolog vce(cluster id)
capture noisily gm26_save "S9-zeros" 25 `=_rc'
display as text _n "#### S9-zeros step 26"
capture noisily zip cnt x1, inflate(x2) vuong nolog
capture noisily gm26_save "S9-zeros" 26 `=_rc'
display as text _n "#### S9-zeros step 27"
capture noisily zip cnt x1, nolog
capture noisily gm26_save "S9-zeros" 27 `=_rc'
display as text _n "#### S9-zeros step 28"
capture noisily zinb cnt x1, inflate(x2) nolog
capture noisily gm26_save "S9-zeros" 28 `=_rc'
display as text _n "#### S9-zeros step 29"
capture noisily estat vce
capture noisily gm26_save "S9-zeros" 29 `=_rc'
display as text _n "#### S9-zeros step 30"
capture noisily zinb, irr
capture noisily gm26_save "S9-zeros" 30 `=_rc'
display as text _n "#### S9-zeros step 31"
capture noisily zinb cnt x1, inflate(x2) nolog zip
capture noisily gm26_save "S9-zeros" 31 `=_rc'
display as text _n "#### S9-zeros step 32"
capture noisily zinb cnt x1, inflate(x2) probit nolog vce(robust)
capture noisily gm26_save "S9-zeros" 32 `=_rc'
display as text _n "#### S9-zeros step 33"
capture noisily generate double c2 = cnt * ord
capture noisily gm26_save "S9-zeros" 33 `=_rc'
display as text _n "#### S9-zeros step 34"
capture noisily zinb c2 x1, inflate(x2) nolog zip
capture noisily gm26_save "S9-zeros" 34 `=_rc'
display as text _n "#### S9-zeros step 35"
capture noisily estat vce
capture noisily gm26_save "S9-zeros" 35 `=_rc'
display as text _n "#### S9-zeros step 36"
capture noisily estat summarize
capture noisily gm26_save "S9-zeros" 36 `=_rc'
display as text _n "#### S9-zeros step 37"
capture noisily predict double p2, pr(0)
capture noisily gm26_save "S9-zeros" 37 `=_rc'
display as text _n "#### S9-zeros step 38"
capture noisily margins, dydx(x1)
capture noisily gm26_save "S9-zeros" 38 `=_rc'
display as text _n "#### S9-zeros step 39"
capture noisily zinb c2 x1, inflate(_cons) nolog irr
capture noisily gm26_save "S9-zeros" 39 `=_rc'

* ======================================================================
* S9-limits · truncreg and cloglog: limits, offsets, headers, predictions, perfect prediction
display as text _n "==== S9-limits"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-limits" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-limits step 0"
capture noisily truncreg y x1 x2, ll(3) nolog
capture noisily gm26_save "S9-limits" 0 `=_rc'
display as text _n "#### S9-limits step 1"
capture noisily ereturn list
capture noisily gm26_save "S9-limits" 1 `=_rc'
display as text _n "#### S9-limits step 2"
capture noisily estat vce
capture noisily gm26_save "S9-limits" 2 `=_rc'
display as text _n "#### S9-limits step 3"
capture noisily estat summarize
capture noisily gm26_save "S9-limits" 3 `=_rc'
display as text _n "#### S9-limits step 4"
capture noisily estat ic
capture noisily gm26_save "S9-limits" 4 `=_rc'
display as text _n "#### S9-limits step 5"
capture noisily truncreg y x1 x2, ll(3) ul(10) nolog
capture noisily gm26_save "S9-limits" 5 `=_rc'
display as text _n "#### S9-limits step 6"
capture noisily predict double e1, e(3,10)
capture noisily gm26_save "S9-limits" 6 `=_rc'
display as text _n "#### S9-limits step 7"
capture noisily predict double ys, ystar(3,10)
capture noisily gm26_save "S9-limits" 7 `=_rc'
display as text _n "#### S9-limits step 8"
capture noisily predict double p1, pr(3,10)
capture noisily gm26_save "S9-limits" 8 `=_rc'
display as text _n "#### S9-limits step 9"
capture noisily summarize e1 ys p1
capture noisily gm26_save "S9-limits" 9 `=_rc'
display as text _n "#### S9-limits step 10"
capture noisily margins, dydx(x1) predict(e(3,10))
capture noisily gm26_save "S9-limits" 10 `=_rc'
display as text _n "#### S9-limits step 11"
capture noisily truncreg y x1, ul(9) nolog noconstant
capture noisily gm26_save "S9-limits" 11 `=_rc'
display as text _n "#### S9-limits step 12"
capture noisily truncreg y x1, ll(3) nolog offset(x2)
capture noisily gm26_save "S9-limits" 12 `=_rc'
display as text _n "#### S9-limits step 13"
capture noisily truncreg y x1, ll(3) nolog vce(cluster id) level(90)
capture noisily gm26_save "S9-limits" 13 `=_rc'
display as text _n "#### S9-limits step 14"
capture noisily truncreg y x1, nolog
capture noisily gm26_save "S9-limits" 14 `=_rc'
display as text _n "#### S9-limits step 15"
capture noisily truncreg y x1, ll(-100) nolog
capture noisily gm26_save "S9-limits" 15 `=_rc'
display as text _n "#### S9-limits step 16"
capture noisily truncreg y x1, ll(x2) nolog
capture noisily gm26_save "S9-limits" 16 `=_rc'
display as text _n "#### S9-limits step 17"
capture noisily cloglog bin2 x1 x2, nolog
capture noisily gm26_save "S9-limits" 17 `=_rc'
display as text _n "#### S9-limits step 18"
capture noisily ereturn list
capture noisily gm26_save "S9-limits" 18 `=_rc'
display as text _n "#### S9-limits step 19"
capture noisily cloglog, eform
capture noisily gm26_save "S9-limits" 19 `=_rc'
display as text _n "#### S9-limits step 20"
capture noisily estat ic
capture noisily gm26_save "S9-limits" 20 `=_rc'
display as text _n "#### S9-limits step 21"
capture noisily estat summarize
capture noisily gm26_save "S9-limits" 21 `=_rc'
display as text _n "#### S9-limits step 22"
capture noisily estat gof
capture noisily gm26_save "S9-limits" 22 `=_rc'
display as text _n "#### S9-limits step 23"
capture noisily estat classification
capture noisily gm26_save "S9-limits" 23 `=_rc'
display as text _n "#### S9-limits step 24"
capture noisily linktest, nolog
capture noisily gm26_save "S9-limits" 24 `=_rc'
display as text _n "#### S9-limits step 25"
capture noisily predict double c1
capture noisily gm26_save "S9-limits" 25 `=_rc'
display as text _n "#### S9-limits step 26"
capture noisily predict double c2, xb
capture noisily gm26_save "S9-limits" 26 `=_rc'
display as text _n "#### S9-limits step 27"
capture noisily predict double c3, stdp
capture noisily gm26_save "S9-limits" 27 `=_rc'
display as text _n "#### S9-limits step 28"
capture noisily summarize c1 c2 c3
capture noisily gm26_save "S9-limits" 28 `=_rc'
display as text _n "#### S9-limits step 29"
capture noisily margins, dydx(*)
capture noisily gm26_save "S9-limits" 29 `=_rc'
display as text _n "#### S9-limits step 30"
capture noisily margins, at(x1=(2 6))
capture noisily gm26_save "S9-limits" 30 `=_rc'
display as text _n "#### S9-limits step 31"
capture noisily cloglog bin2 x1, nolog vce(cluster id)
capture noisily gm26_save "S9-limits" 31 `=_rc'
display as text _n "#### S9-limits step 32"
capture noisily cloglog bin2 x1, nolog offset(prob) noconstant
capture noisily gm26_save "S9-limits" 32 `=_rc'
display as text _n "#### S9-limits step 33"
capture noisily cloglog bin2 x1 [fw=ord], nolog
capture noisily gm26_save "S9-limits" 33 `=_rc'
display as text _n "#### S9-limits step 34"
capture noisily cloglog bin2 x1 [pw=w], nolog eform
capture noisily gm26_save "S9-limits" 34 `=_rc'
display as text _n "#### S9-limits step 35"
capture noisily generate byte z = x1 > 6
capture noisily gm26_save "S9-limits" 35 `=_rc'
display as text _n "#### S9-limits step 36"
capture noisily replace z = 0 if bin2 == 0
capture noisily gm26_save "S9-limits" 36 `=_rc'
display as text _n "#### S9-limits step 37"
capture noisily cloglog bin2 x1 z, nolog
capture noisily gm26_save "S9-limits" 37 `=_rc'
display as text _n "#### S9-limits step 38"
capture noisily cloglog bin2 x1 z, nolog asis
capture noisily gm26_save "S9-limits" 38 `=_rc'
display as text _n "#### S9-limits step 39"
capture noisily generate double big = 30*x2
capture noisily gm26_save "S9-limits" 39 `=_rc'
display as text _n "#### S9-limits step 40"
capture noisily glm bin2 x1, family(binomial) link(cloglog) offset(big) nolog
capture noisily gm26_save "S9-limits" 40 `=_rc'
display as text _n "#### S9-limits step 41"
capture noisily cloglog bin2 x1, offset(big) nolog
capture noisily gm26_save "S9-limits" 41 `=_rc'
display as text _n "#### S9-limits step 42"
capture noisily logit bin2 x1, offset(big) nolog
capture noisily gm26_save "S9-limits" 42 `=_rc'

* ======================================================================
* S9-weights · an expression as a weight
display as text _n "==== S9-weights"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-weights" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-weights step 0"
capture noisily regress y x1 [pw=1/prob]
capture noisily gm26_save "S9-weights" 0 `=_rc'
display as text _n "#### S9-weights step 1"
capture noisily regress y x1 [aw=2*w]
capture noisily gm26_save "S9-weights" 1 `=_rc'
display as text _n "#### S9-weights step 2"
capture noisily mean y [pw=1/prob]
capture noisily gm26_save "S9-weights" 2 `=_rc'
display as text _n "#### S9-weights step 3"
capture noisily tabulate gnum [aw=1/w]
capture noisily gm26_save "S9-weights" 3 `=_rc'
display as text _n "#### S9-weights step 4"
capture noisily summarize y [aw=1/prob]
capture noisily gm26_save "S9-weights" 4 `=_rc'
display as text _n "#### S9-weights step 5"
capture noisily logit bin2 x1 [pw=1/w], nolog
capture noisily gm26_save "S9-weights" 5 `=_rc'
display as text _n "#### S9-weights step 6"
capture noisily regress y x1 [fw=ord+1]
capture noisily gm26_save "S9-weights" 6 `=_rc'
display as text _n "#### S9-weights step 7"
capture noisily regress y x1 [pw=1/bin]
capture noisily gm26_save "S9-weights" 7 `=_rc'
display as text _n "#### S9-weights step 8"
capture noisily regress y x1 [pw=-w]
capture noisily gm26_save "S9-weights" 8 `=_rc'
display as text _n "#### S9-weights step 9"
capture noisily regress y x1 [fw=w]
capture noisily gm26_save "S9-weights" 9 `=_rc'
display as text _n "#### S9-weights step 10"
capture noisily regress y x1 [pw=grp]
capture noisily gm26_save "S9-weights" 10 `=_rc'
display as text _n "#### S9-weights step 11"
capture noisily svyset psu [pw=1/prob], strata(strata)
capture noisily gm26_save "S9-weights" 11 `=_rc'
display as text _n "#### S9-weights step 12"
capture noisily svy: mean y
capture noisily gm26_save "S9-weights" 12 `=_rc'
display as text _n "#### S9-weights step 13"
capture noisily regress y x1 [w=1/prob]
capture noisily gm26_save "S9-weights" 13 `=_rc'

* ======================================================================
* S9-names · long variable names and value labels in the new tables
display as text _n "==== S9-names"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-names" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-names step 0"
capture noisily replace y = y + mod(7*id, 11)/3
capture noisily gm26_save "S9-names" 0 `=_rc'
display as text _n "#### S9-names step 1"
capture noisily generate byte bg = y2 + mod(7*id, 11)*.6 > 10
capture noisily gm26_save "S9-names" 1 `=_rc'
display as text _n "#### S9-names step 2"
capture noisily rename x1 interest_in_politics_index
capture noisily gm26_save "S9-names" 2 `=_rc'
display as text _n "#### S9-names step 3"
capture noisily rename y approval_of_the_president_2024
capture noisily gm26_save "S9-names" 3 `=_rc'
display as text _n "#### S9-names step 4"
capture noisily rename gnum party_identification_three_way
capture noisily gm26_save "S9-names" 4 `=_rc'
display as text _n "#### S9-names step 5"
capture noisily rename bin voted_in_last_election
capture noisily gm26_save "S9-names" 5 `=_rc'
display as text _n "#### S9-names step 6"
capture noisily label define pid 1 "Democrat or leaning Democrat" 2 "Independent" 3 "Republican or leaning Republican"
capture noisily gm26_save "S9-names" 6 `=_rc'
display as text _n "#### S9-names step 7"
capture noisily label values party_identification_three_way pid
capture noisily gm26_save "S9-names" 7 `=_rc'
display as text _n "#### S9-names step 8"
capture noisily label define v 0 "Did not vote" 1 "Voted"
capture noisily gm26_save "S9-names" 8 `=_rc'
display as text _n "#### S9-names step 9"
capture noisily label values voted_in_last_election v
capture noisily gm26_save "S9-names" 9 `=_rc'
display as text _n "#### S9-names step 10"
capture noisily centile approval_of_the_president_2024 x2, centile(25 75)
capture noisily gm26_save "S9-names" 10 `=_rc'
display as text _n "#### S9-names step 11"
capture noisily sktest approval_of_the_president_2024 x2
capture noisily gm26_save "S9-names" 11 `=_rc'
display as text _n "#### S9-names step 12"
capture noisily swilk approval_of_the_president_2024 x2
capture noisily gm26_save "S9-names" 12 `=_rc'
display as text _n "#### S9-names step 13"
capture noisily sfrancia approval_of_the_president_2024 x2
capture noisily gm26_save "S9-names" 13 `=_rc'
display as text _n "#### S9-names step 14"
capture noisily median approval_of_the_president_2024, by(party_identification_three_way)
capture noisily gm26_save "S9-names" 14 `=_rc'
display as text _n "#### S9-names step 15"
capture noisily esize twosample approval_of_the_president_2024, by(voted_in_last_election)
capture noisily gm26_save "S9-names" 15 `=_rc'
display as text _n "#### S9-names step 16"
capture noisily signtest approval_of_the_president_2024 = interest_in_politics_index
capture noisily gm26_save "S9-names" 16 `=_rc'
display as text _n "#### S9-names step 17"
capture noisily prtest voted_in_last_election == bin2
capture noisily gm26_save "S9-names" 17 `=_rc'
display as text _n "#### S9-names step 18"
capture noisily mixed approval_of_the_president_2024 interest_in_politics_index i.party_identification_three_way || id:, nolog
capture noisily gm26_save "S9-names" 18 `=_rc'
display as text _n "#### S9-names step 19"
capture noisily contrast party_identification_three_way, effects
capture noisily gm26_save "S9-names" 19 `=_rc'
display as text _n "#### S9-names step 20"
capture noisily pwcompare party_identification_three_way, effects
capture noisily gm26_save "S9-names" 20 `=_rc'
display as text _n "#### S9-names step 21"
capture noisily estat sd
capture noisily gm26_save "S9-names" 21 `=_rc'
display as text _n "#### S9-names step 22"
capture noisily estat icc
capture noisily gm26_save "S9-names" 22 `=_rc'
display as text _n "#### S9-names step 23"
capture noisily melogit bg interest_in_politics_index i.party_identification_three_way || id:, nolog
capture noisily gm26_save "S9-names" 23 `=_rc'
display as text _n "#### S9-names step 24"
capture noisily contrast party_identification_three_way
capture noisily gm26_save "S9-names" 24 `=_rc'
display as text _n "#### S9-names step 25"
capture noisily zip cnt interest_in_politics_index, inflate(x2) nolog
capture noisily gm26_save "S9-names" 25 `=_rc'
display as text _n "#### S9-names step 26"
capture noisily truncreg approval_of_the_president_2024 interest_in_politics_index, ll(3) nolog
capture noisily gm26_save "S9-names" 26 `=_rc'
display as text _n "#### S9-names step 27"
capture noisily ivprobit bin2 interest_in_politics_index (approval_of_the_president_2024 = y2 prob), nolog
capture noisily gm26_save "S9-names" 27 `=_rc'
display as text _n "#### S9-names step 28"
capture noisily estat summarize
capture noisily gm26_save "S9-names" 28 `=_rc'
display as text _n "#### S9-names step 29"
capture noisily regress approval_of_the_president_2024 interest_in_politics_index i.party_identification_three_way
capture noisily gm26_save "S9-names" 29 `=_rc'
display as text _n "#### S9-names step 30"
capture noisily estat esize
capture noisily gm26_save "S9-names" 30 `=_rc'
display as text _n "#### S9-names step 31"
capture noisily nlcom (ratio_of_the_two_coefficients: _b[interest_in_politics_index]/_b[2.party_identification_three_way])
capture noisily gm26_save "S9-names" 31 `=_rc'
display as text _n "#### S9-names step 32"
capture noisily contract party_identification_three_way voted_in_last_election, percent(p)
capture noisily gm26_save "S9-names" 32 `=_rc'
display as text _n "#### S9-names step 33"
capture noisily list
capture noisily gm26_save "S9-names" 33 `=_rc'

* ======================================================================
* S9-words · what Stata says when the new commands cannot run
display as text _n "==== S9-words"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-words" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-words step 0"
capture noisily regress y x1
capture noisily gm26_save "S9-words" 0 `=_rc'
display as text _n "#### S9-words step 1"
capture noisily estat icc
capture noisily gm26_save "S9-words" 1 `=_rc'
display as text _n "#### S9-words step 2"
capture noisily estat sd
capture noisily gm26_save "S9-words" 2 `=_rc'
display as text _n "#### S9-words step 3"
capture noisily estat recovariance
capture noisily gm26_save "S9-words" 3 `=_rc'
display as text _n "#### S9-words step 4"
capture noisily lsens
capture noisily gm26_save "S9-words" 4 `=_rc'
display as text _n "#### S9-words step 5"
capture noisily nlcom
capture noisily gm26_save "S9-words" 5 `=_rc'
display as text _n "#### S9-words step 6"
capture noisily esize y
capture noisily gm26_save "S9-words" 6 `=_rc'
display as text _n "#### S9-words step 7"
capture noisily esize twosample y
capture noisily gm26_save "S9-words" 7 `=_rc'
display as text _n "#### S9-words step 8"
capture noisily esizei 1 2
capture noisily gm26_save "S9-words" 8 `=_rc'
display as text _n "#### S9-words step 9"
capture noisily median y, by(gnum bin)
capture noisily gm26_save "S9-words" 9 `=_rc'
display as text _n "#### S9-words step 10"
capture noisily sktest
capture noisily gm26_save "S9-words" 10 `=_rc'
display as text _n "#### S9-words step 11"
capture noisily contract
capture noisily gm26_save "S9-words" 11 `=_rc'
display as text _n "#### S9-words step 12"
capture noisily truncreg y
capture noisily gm26_save "S9-words" 12 `=_rc'
display as text _n "#### S9-words step 13"
capture noisily cloglog ord x1
capture noisily gm26_save "S9-words" 13 `=_rc'
display as text _n "#### S9-words step 14"
capture noisily melogit ord x1 || id:, nolog
capture noisily gm26_save "S9-words" 14 `=_rc'
display as text _n "#### S9-words step 15"
capture noisily melogit bin2 x1 || zz:, nolog
capture noisily gm26_save "S9-words" 15 `=_rc'
display as text _n "#### S9-words step 16"
capture noisily melogit bin2 x1, nolog
capture noisily gm26_save "S9-words" 16 `=_rc'
display as text _n "#### S9-words step 17"
capture noisily mixed y x1 || grp:, nolog
capture noisily gm26_save "S9-words" 17 `=_rc'
display as text _n "#### S9-words step 18"
capture noisily mixed y x1 || id: grp, nolog
capture noisily gm26_save "S9-words" 18 `=_rc'
display as text _n "#### S9-words step 19"
capture noisily mixed y x1 || id:, covariance(nothing)
capture noisily gm26_save "S9-words" 19 `=_rc'
display as text _n "#### S9-words step 20"
capture noisily mixed y x1 || id:, reml mle
capture noisily gm26_save "S9-words" 20 `=_rc'
display as text _n "#### S9-words step 21"
capture noisily predict double q, reses
capture noisily gm26_save "S9-words" 21 `=_rc'
display as text _n "#### S9-words step 22"
capture noisily prtest y == bin
capture noisily gm26_save "S9-words" 22 `=_rc'
display as text _n "#### S9-words step 23"
capture noisily clear
capture noisily gm26_save "S9-words" 23 `=_rc'
display as text _n "#### S9-words step 24"
capture noisily mixed y x1 || id:
capture noisily gm26_save "S9-words" 24 `=_rc'
display as text _n "#### S9-words step 25"
capture noisily centile y
capture noisily gm26_save "S9-words" 25 `=_rc'

* ======================================================================
* S9-fh · the weights of the Fleming-Harrington test: three failures, one by one, in twelve people
display as text _n "==== S9-fh"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-fh" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-fh step 0"
capture noisily sort dur
capture noisily gm26_save "S9-fh" 0 `=_rc'
display as text _n "#### S9-fh step 1"
capture noisily keep in 1/12
capture noisily gm26_save "S9-fh" 1 `=_rc'
display as text _n "#### S9-fh step 2"
capture noisily generate byte g = mod(_n, 2)
capture noisily gm26_save "S9-fh" 2 `=_rc'
display as text _n "#### S9-fh step 3"
capture noisily generate byte e3 = inlist(_n, 3, 6, 10)
capture noisily gm26_save "S9-fh" 3 `=_rc'
display as text _n "#### S9-fh step 4"
capture noisily stset dur, failure(e3)
capture noisily gm26_save "S9-fh" 4 `=_rc'
display as text _n "#### S9-fh step 5"
capture noisily sts list
capture noisily gm26_save "S9-fh" 5 `=_rc'
display as text _n "#### S9-fh step 6"
capture noisily sts test g, mat(u V)
capture noisily gm26_save "S9-fh" 6 `=_rc'
display as text _n "#### S9-fh step 7"
capture noisily matrix list u, format(%18.0g)
capture noisily gm26_save "S9-fh" 7 `=_rc'
display as text _n "#### S9-fh step 8"
capture noisily matrix list V, format(%18.0g)
capture noisily gm26_save "S9-fh" 8 `=_rc'
display as text _n "#### S9-fh step 9"
capture noisily sts test g, fh(0 0) mat(u V)
capture noisily gm26_save "S9-fh" 9 `=_rc'
display as text _n "#### S9-fh step 10"
capture noisily matrix list u, format(%18.0g)
capture noisily gm26_save "S9-fh" 10 `=_rc'
display as text _n "#### S9-fh step 11"
capture noisily matrix list V, format(%18.0g)
capture noisily gm26_save "S9-fh" 11 `=_rc'
display as text _n "#### S9-fh step 12"
capture noisily sts test g, fh(1 0) mat(u V)
capture noisily gm26_save "S9-fh" 12 `=_rc'
display as text _n "#### S9-fh step 13"
capture noisily matrix list u, format(%18.0g)
capture noisily gm26_save "S9-fh" 13 `=_rc'
display as text _n "#### S9-fh step 14"
capture noisily matrix list V, format(%18.0g)
capture noisily gm26_save "S9-fh" 14 `=_rc'
display as text _n "#### S9-fh step 15"
capture noisily sts test g, fh(0 1) mat(u V)
capture noisily gm26_save "S9-fh" 15 `=_rc'
display as text _n "#### S9-fh step 16"
capture noisily matrix list u, format(%18.0g)
capture noisily gm26_save "S9-fh" 16 `=_rc'
display as text _n "#### S9-fh step 17"
capture noisily matrix list V, format(%18.0g)
capture noisily gm26_save "S9-fh" 17 `=_rc'
display as text _n "#### S9-fh step 18"
capture noisily sts test g, fh(0 2) mat(u V)
capture noisily gm26_save "S9-fh" 18 `=_rc'
display as text _n "#### S9-fh step 19"
capture noisily matrix list u, format(%18.0g)
capture noisily gm26_save "S9-fh" 19 `=_rc'
display as text _n "#### S9-fh step 20"
capture noisily matrix list V, format(%18.0g)
capture noisily gm26_save "S9-fh" 20 `=_rc'
display as text _n "#### S9-fh step 21"
capture noisily sts test g, fh(0 3) mat(u V)
capture noisily gm26_save "S9-fh" 21 `=_rc'
display as text _n "#### S9-fh step 22"
capture noisily matrix list u, format(%18.0g)
capture noisily gm26_save "S9-fh" 22 `=_rc'
display as text _n "#### S9-fh step 23"
capture noisily matrix list V, format(%18.0g)
capture noisily gm26_save "S9-fh" 23 `=_rc'
display as text _n "#### S9-fh step 24"
capture noisily sts test g, fh(1 1) mat(u V)
capture noisily gm26_save "S9-fh" 24 `=_rc'
display as text _n "#### S9-fh step 25"
capture noisily matrix list u, format(%18.0g)
capture noisily gm26_save "S9-fh" 25 `=_rc'
display as text _n "#### S9-fh step 26"
capture noisily matrix list V, format(%18.0g)
capture noisily gm26_save "S9-fh" 26 `=_rc'
display as text _n "#### S9-fh step 27"
capture noisily sts test g, fh(.5 .5) mat(u V)
capture noisily gm26_save "S9-fh" 27 `=_rc'
display as text _n "#### S9-fh step 28"
capture noisily matrix list u, format(%18.0g)
capture noisily gm26_save "S9-fh" 28 `=_rc'
display as text _n "#### S9-fh step 29"
capture noisily matrix list V, format(%18.0g)
capture noisily gm26_save "S9-fh" 29 `=_rc'
display as text _n "#### S9-fh step 30"
capture noisily sts test g, peto mat(u V)
capture noisily gm26_save "S9-fh" 30 `=_rc'
display as text _n "#### S9-fh step 31"
capture noisily matrix list u, format(%18.0g)
capture noisily gm26_save "S9-fh" 31 `=_rc'
display as text _n "#### S9-fh step 32"
capture noisily matrix list V, format(%18.0g)
capture noisily gm26_save "S9-fh" 32 `=_rc'
display as text _n "#### S9-fh step 33"
capture noisily generate byte e2 = inlist(_n, 4, 9)
capture noisily gm26_save "S9-fh" 33 `=_rc'
display as text _n "#### S9-fh step 34"
capture noisily stset dur, failure(e2)
capture noisily gm26_save "S9-fh" 34 `=_rc'
display as text _n "#### S9-fh step 35"
capture noisily sts test g, fh(0 1) mat(u V)
capture noisily gm26_save "S9-fh" 35 `=_rc'
display as text _n "#### S9-fh step 36"
capture noisily matrix list u, format(%18.0g)
capture noisily gm26_save "S9-fh" 36 `=_rc'
display as text _n "#### S9-fh step 37"
capture noisily matrix list V, format(%18.0g)
capture noisily gm26_save "S9-fh" 37 `=_rc'
display as text _n "#### S9-fh step 38"
capture noisily sts test g, fh(0 3) mat(u V)
capture noisily gm26_save "S9-fh" 38 `=_rc'
display as text _n "#### S9-fh step 39"
capture noisily matrix list u, format(%18.0g)
capture noisily gm26_save "S9-fh" 39 `=_rc'
display as text _n "#### S9-fh step 40"
capture noisily matrix list V, format(%18.0g)
capture noisily gm26_save "S9-fh" 40 `=_rc'
display as text _n "#### S9-fh step 41"
capture noisily sts test g, fh(1)
capture noisily gm26_save "S9-fh" 41 `=_rc'
display as text _n "#### S9-fh step 42"
capture noisily sts test g, fh(-1 0)
capture noisily gm26_save "S9-fh" 42 `=_rc'

* ======================================================================
* S9-fh-all · the Fleming-Harrington test with all 150 people, three groups, strata and a trend
display as text _n "==== S9-fh-all"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-fh-all" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-fh-all step 0"
capture noisily stset dur, failure(event)
capture noisily gm26_save "S9-fh-all" 0 `=_rc'
display as text _n "#### S9-fh-all step 1"
capture noisily sts test gnum, fh(1 0)
capture noisily gm26_save "S9-fh-all" 1 `=_rc'
display as text _n "#### S9-fh-all step 2"
capture noisily sts test gnum, fh(0 1)
capture noisily gm26_save "S9-fh-all" 2 `=_rc'
display as text _n "#### S9-fh-all step 3"
capture noisily sts test gnum, fh(1 1)
capture noisily gm26_save "S9-fh-all" 3 `=_rc'
display as text _n "#### S9-fh-all step 4"
capture noisily return list
capture noisily gm26_save "S9-fh-all" 4 `=_rc'
display as text _n "#### S9-fh-all step 5"
capture noisily sts test bin, fh(0 1) strata(gnum)
capture noisily gm26_save "S9-fh-all" 5 `=_rc'
display as text _n "#### S9-fh-all step 6"
capture noisily sts test bin, fh(0 1) strata(gnum) detail
capture noisily gm26_save "S9-fh-all" 6 `=_rc'
display as text _n "#### S9-fh-all step 7"
capture noisily sts test bin, strata(gnum) detail
capture noisily gm26_save "S9-fh-all" 7 `=_rc'
display as text _n "#### S9-fh-all step 8"
capture noisily sts test gnum, fh(1 0) trend
capture noisily gm26_save "S9-fh-all" 8 `=_rc'

* ======================================================================
* S9-fh-stan3 · the manual's Fleming-Harrington example, with and without records per person
display as text _n "==== S9-fh-stan3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "stan3.dta" "https://www.stata-press.com/data/r19/stan3.dta"
if _rc file write gm26 "S9-fh-stan3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-fh-stan3 step 0"
capture noisily stset t1, failure(died) id(id)
capture noisily gm26_save "S9-fh-stan3" 0 `=_rc'
display as text _n "#### S9-fh-stan3 step 1"
capture noisily sts test posttran, fh(1 0)
capture noisily gm26_save "S9-fh-stan3" 1 `=_rc'
display as text _n "#### S9-fh-stan3 step 2"
capture noisily sts test posttran, fh(0 1)
capture noisily gm26_save "S9-fh-stan3" 2 `=_rc'
display as text _n "#### S9-fh-stan3 step 3"
capture noisily sts test posttran, fh(0 2)
capture noisily gm26_save "S9-fh-stan3" 3 `=_rc'
display as text _n "#### S9-fh-stan3 step 4"
capture noisily stset t1, failure(died)
capture noisily gm26_save "S9-fh-stan3" 4 `=_rc'
display as text _n "#### S9-fh-stan3 step 5"
capture noisily sts test posttran, fh(0 1)
capture noisily gm26_save "S9-fh-stan3" 5 `=_rc'
display as text _n "#### S9-fh-stan3 step 6"
capture noisily sts test posttran, fh(0 3)
capture noisily gm26_save "S9-fh-stan3" 6 `=_rc'

* ======================================================================
* S9-next-mixed3 · for the next build: mixed with three levels, crossed effects, several slopes
display as text _n "==== S9-next-mixed3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-next-mixed3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-next-mixed3 step 0"
capture noisily generate byte school = ceil(id/5)
capture noisily gm26_save "S9-next-mixed3" 0 `=_rc'
display as text _n "#### S9-next-mixed3 step 1"
capture noisily generate double yg = y + mod(7*id, 11)/3 + (mod(3*id, 7) - 3)/8*(x1 - 4)
capture noisily gm26_save "S9-next-mixed3" 1 `=_rc'
display as text _n "#### S9-next-mixed3 step 2"
capture noisily replace yg = yg + mod(2*school, 5)*.8
capture noisily gm26_save "S9-next-mixed3" 2 `=_rc'
display as text _n "#### S9-next-mixed3 step 3"
capture noisily mixed yg x1 || school: || id:, nolog
capture noisily gm26_save "S9-next-mixed3" 3 `=_rc'
display as text _n "#### S9-next-mixed3 step 4"
capture noisily estat icc
capture noisily gm26_save "S9-next-mixed3" 4 `=_rc'
display as text _n "#### S9-next-mixed3 step 5"
capture noisily estat sd
capture noisily gm26_save "S9-next-mixed3" 5 `=_rc'
display as text _n "#### S9-next-mixed3 step 6"
capture noisily estat recovariance
capture noisily gm26_save "S9-next-mixed3" 6 `=_rc'
display as text _n "#### S9-next-mixed3 step 7"
capture noisily estat recovariance, relevel(school)
capture noisily gm26_save "S9-next-mixed3" 7 `=_rc'
display as text _n "#### S9-next-mixed3 step 8"
capture noisily estat group
capture noisily gm26_save "S9-next-mixed3" 8 `=_rc'
display as text _n "#### S9-next-mixed3 step 9"
capture noisily predict double f1, fitted
capture noisily gm26_save "S9-next-mixed3" 9 `=_rc'
display as text _n "#### S9-next-mixed3 step 10"
capture noisily predict double f2, fitted relevel(school)
capture noisily gm26_save "S9-next-mixed3" 10 `=_rc'
display as text _n "#### S9-next-mixed3 step 11"
capture noisily predict double u*, reffects
capture noisily gm26_save "S9-next-mixed3" 11 `=_rc'
display as text _n "#### S9-next-mixed3 step 12"
capture noisily describe u*
capture noisily gm26_save "S9-next-mixed3" 12 `=_rc'
display as text _n "#### S9-next-mixed3 step 13"
capture noisily summarize f1 f2 u*
capture noisily gm26_save "S9-next-mixed3" 13 `=_rc'
display as text _n "#### S9-next-mixed3 step 14"
capture noisily margins, at(x1=(2 6))
capture noisily gm26_save "S9-next-mixed3" 14 `=_rc'
display as text _n "#### S9-next-mixed3 step 15"
capture noisily mixed yg x1 || id: x1 x2, nolog
capture noisily gm26_save "S9-next-mixed3" 15 `=_rc'
display as text _n "#### S9-next-mixed3 step 16"
capture noisily mixed yg x1 x2 || id: x1 x2, covariance(unstructured) nolog
capture noisily gm26_save "S9-next-mixed3" 16 `=_rc'
display as text _n "#### S9-next-mixed3 step 17"
capture noisily estat recovariance, correlation
capture noisily gm26_save "S9-next-mixed3" 17 `=_rc'
display as text _n "#### S9-next-mixed3 step 18"
capture noisily mixed yg x1 || id: x1, covariance(exchangeable) nolog
capture noisily gm26_save "S9-next-mixed3" 18 `=_rc'
display as text _n "#### S9-next-mixed3 step 19"
capture noisily mixed yg x1 || id: x1, covariance(identity) nolog
capture noisily gm26_save "S9-next-mixed3" 19 `=_rc'
display as text _n "#### S9-next-mixed3 step 20"
capture noisily mixed yg x1 || id: x1, noconstant nolog
capture noisily gm26_save "S9-next-mixed3" 20 `=_rc'
display as text _n "#### S9-next-mixed3 step 21"
capture noisily mixed yg x1 || _all: R.gnum || id:, nolog
capture noisily gm26_save "S9-next-mixed3" 21 `=_rc'
display as text _n "#### S9-next-mixed3 step 22"
capture noisily mixed yg x1 || school: x1 || id:, reml nolog
capture noisily gm26_save "S9-next-mixed3" 22 `=_rc'

* ======================================================================
* S9-next-mixed-se · for the next build: mixed with robust errors, weights, small-sample tests, related errors
display as text _n "==== S9-next-mixed-se"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-next-mixed-se" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-next-mixed-se step 0"
capture noisily generate double yg = y + mod(7*id, 11)/3 + (mod(3*id, 7) - 3)/8*(x1 - 4)
capture noisily gm26_save "S9-next-mixed-se" 0 `=_rc'
display as text _n "#### S9-next-mixed-se step 1"
capture noisily generate byte school = ceil(id/5)
capture noisily gm26_save "S9-next-mixed-se" 1 `=_rc'
display as text _n "#### S9-next-mixed-se step 2"
capture noisily mixed yg x1 i.gnum || id:, vce(robust) nolog
capture noisily gm26_save "S9-next-mixed-se" 2 `=_rc'
display as text _n "#### S9-next-mixed-se step 3"
capture noisily test 2.gnum 3.gnum
capture noisily gm26_save "S9-next-mixed-se" 3 `=_rc'
display as text _n "#### S9-next-mixed-se step 4"
capture noisily margins gnum
capture noisily gm26_save "S9-next-mixed-se" 4 `=_rc'
display as text _n "#### S9-next-mixed-se step 5"
capture noisily ereturn list
capture noisily gm26_save "S9-next-mixed-se" 5 `=_rc'
display as text _n "#### S9-next-mixed-se step 6"
capture noisily mixed yg x1 || id:, vce(cluster school) nolog
capture noisily gm26_save "S9-next-mixed-se" 6 `=_rc'
display as text _n "#### S9-next-mixed-se step 7"
capture noisily mixed yg x1 [pw=w] || id:, nolog
capture noisily gm26_save "S9-next-mixed-se" 7 `=_rc'
display as text _n "#### S9-next-mixed-se step 8"
capture noisily mixed yg x1 [pw=w] || id:, pweight(ord) pwscale(size) nolog
capture noisily gm26_save "S9-next-mixed-se" 8 `=_rc'
display as text _n "#### S9-next-mixed-se step 9"
capture noisily bysort id: egen double w2 = mean(w)
capture noisily gm26_save "S9-next-mixed-se" 9 `=_rc'
display as text _n "#### S9-next-mixed-se step 10"
capture noisily mixed yg x1 [pw=w] || id:, pweight(w2) pwscale(size) nolog
capture noisily gm26_save "S9-next-mixed-se" 10 `=_rc'
display as text _n "#### S9-next-mixed-se step 11"
capture noisily mixed yg x1 [pw=w] || id:, pweight(w2) pwscale(effective) nolog
capture noisily gm26_save "S9-next-mixed-se" 11 `=_rc'
display as text _n "#### S9-next-mixed-se step 12"
capture noisily mixed yg x1 [fw=ord] || id:, nolog
capture noisily gm26_save "S9-next-mixed-se" 12 `=_rc'
display as text _n "#### S9-next-mixed-se step 13"
capture noisily mixed yg x1 i.gnum || id:, reml dfmethod(satterthwaite) nolog
capture noisily gm26_save "S9-next-mixed-se" 13 `=_rc'
display as text _n "#### S9-next-mixed-se step 14"
capture noisily estat df
capture noisily gm26_save "S9-next-mixed-se" 14 `=_rc'
display as text _n "#### S9-next-mixed-se step 15"
capture noisily test 2.gnum 3.gnum, small
capture noisily gm26_save "S9-next-mixed-se" 15 `=_rc'
display as text _n "#### S9-next-mixed-se step 16"
capture noisily lincom 2.gnum - 3.gnum, small
capture noisily gm26_save "S9-next-mixed-se" 16 `=_rc'
display as text _n "#### S9-next-mixed-se step 17"
capture noisily contrast gnum, small
capture noisily gm26_save "S9-next-mixed-se" 17 `=_rc'
display as text _n "#### S9-next-mixed-se step 18"
capture noisily mixed, dftable(pvalue)
capture noisily gm26_save "S9-next-mixed-se" 18 `=_rc'
display as text _n "#### S9-next-mixed-se step 19"
capture noisily mixed yg x1 i.gnum || id:, reml dfmethod(kroger) nolog
capture noisily gm26_save "S9-next-mixed-se" 19 `=_rc'
display as text _n "#### S9-next-mixed-se step 20"
capture noisily mixed yg x1 i.gnum || id:, reml dfmethod(repeated) nolog
capture noisily gm26_save "S9-next-mixed-se" 20 `=_rc'
display as text _n "#### S9-next-mixed-se step 21"
capture noisily mixed yg x1 || id:, residuals(ar 1, t(time)) nolog
capture noisily gm26_save "S9-next-mixed-se" 21 `=_rc'
display as text _n "#### S9-next-mixed-se step 22"
capture noisily estat wcorrelation
capture noisily gm26_save "S9-next-mixed-se" 22 `=_rc'
display as text _n "#### S9-next-mixed-se step 23"
capture noisily mixed yg x1 || id:, residuals(independent, by(bin)) nolog
capture noisily gm26_save "S9-next-mixed-se" 23 `=_rc'
display as text _n "#### S9-next-mixed-se step 24"
capture noisily mixed yg x1 || id:, noconstant residuals(exchangeable) nolog
capture noisily gm26_save "S9-next-mixed-se" 24 `=_rc'

* ======================================================================
* S9-next-me · for the next build: melogit with robust errors and three levels, meologit, meprobit
display as text _n "==== S9-next-me"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-next-me" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-next-me step 0"
capture noisily generate byte school = ceil(id/5)
capture noisily gm26_save "S9-next-me" 0 `=_rc'
display as text _n "#### S9-next-me step 1"
capture noisily generate byte bg = y2 + mod(7*id, 11)*.6 + (mod(3*id, 7) - 3)/6*(x1 - 4) > 10
capture noisily gm26_save "S9-next-me" 1 `=_rc'
display as text _n "#### S9-next-me step 2"
capture noisily generate byte og = 1 + (y2 + mod(7*id, 11)*.6 > 8) + (y2 + mod(7*id, 11)*.6 > 11)
capture noisily gm26_save "S9-next-me" 2 `=_rc'
display as text _n "#### S9-next-me step 3"
capture noisily generate byte cg = cnt + floor(mod(7*id, 11)/2.5)
capture noisily gm26_save "S9-next-me" 3 `=_rc'
display as text _n "#### S9-next-me step 4"
capture noisily generate int ng = cg*(1 + mod(t, 3))
capture noisily gm26_save "S9-next-me" 4 `=_rc'
display as text _n "#### S9-next-me step 5"
capture noisily generate double yg = y + mod(7*id, 11)/3 + (mod(3*id, 7) - 3)/8*(x1 - 4)
capture noisily gm26_save "S9-next-me" 5 `=_rc'
display as text _n "#### S9-next-me step 6"
capture noisily generate byte b3 = y2 + mod(7*id, 11)*.3 + mod(2*school, 5)*1.5 > 11
capture noisily gm26_save "S9-next-me" 6 `=_rc'
display as text _n "#### S9-next-me step 7"
capture noisily melogit bg x1 || id:, vce(robust) nolog
capture noisily gm26_save "S9-next-me" 7 `=_rc'
display as text _n "#### S9-next-me step 8"
capture noisily melogit b3 x1 || school: || id:, nolog
capture noisily gm26_save "S9-next-me" 8 `=_rc'
display as text _n "#### S9-next-me step 9"
capture noisily estat icc
capture noisily gm26_save "S9-next-me" 9 `=_rc'
display as text _n "#### S9-next-me step 10"
capture noisily estat sd
capture noisily gm26_save "S9-next-me" 10 `=_rc'
display as text _n "#### S9-next-me step 11"
capture noisily melogit bg x1 [pw=w] || id:, nolog
capture noisily gm26_save "S9-next-me" 11 `=_rc'
display as text _n "#### S9-next-me step 12"
capture noisily meprobit bg x1 i.gnum || id:, nolog
capture noisily gm26_save "S9-next-me" 12 `=_rc'
display as text _n "#### S9-next-me step 13"
capture noisily estat icc
capture noisily gm26_save "S9-next-me" 13 `=_rc'
display as text _n "#### S9-next-me step 14"
capture noisily margins gnum
capture noisily gm26_save "S9-next-me" 14 `=_rc'
display as text _n "#### S9-next-me step 15"
capture noisily predict double p1
capture noisily gm26_save "S9-next-me" 15 `=_rc'
display as text _n "#### S9-next-me step 16"
capture noisily meologit og x1 i.gnum || id:, nolog
capture noisily gm26_save "S9-next-me" 16 `=_rc'
display as text _n "#### S9-next-me step 17"
capture noisily meologit, or
capture noisily gm26_save "S9-next-me" 17 `=_rc'
display as text _n "#### S9-next-me step 18"
capture noisily estat icc
capture noisily gm26_save "S9-next-me" 18 `=_rc'
display as text _n "#### S9-next-me step 19"
capture noisily testparm i.gnum
capture noisily gm26_save "S9-next-me" 19 `=_rc'
display as text _n "#### S9-next-me step 20"
capture noisily margins gnum, predict(outcome(2))
capture noisily gm26_save "S9-next-me" 20 `=_rc'
display as text _n "#### S9-next-me step 21"
capture noisily margins, dydx(x1)
capture noisily gm26_save "S9-next-me" 21 `=_rc'
display as text _n "#### S9-next-me step 22"
capture noisily predict double q*
capture noisily gm26_save "S9-next-me" 22 `=_rc'
display as text _n "#### S9-next-me step 23"
capture noisily describe q*
capture noisily gm26_save "S9-next-me" 23 `=_rc'
display as text _n "#### S9-next-me step 24"
capture noisily summarize p1 q*
capture noisily gm26_save "S9-next-me" 24 `=_rc'
display as text _n "#### S9-next-me step 25"
capture noisily meoprobit og x1 || id:, nolog
capture noisily gm26_save "S9-next-me" 25 `=_rc'
display as text _n "#### S9-next-me step 26"
capture noisily meglm bg x1 || id:, family(binomial) link(logit) nolog
capture noisily gm26_save "S9-next-me" 26 `=_rc'
display as text _n "#### S9-next-me step 27"
capture noisily xtset id time
capture noisily gm26_save "S9-next-me" 27 `=_rc'
display as text _n "#### S9-next-me step 28"
capture noisily xtologit og x1 i.gnum, nolog
capture noisily gm26_save "S9-next-me" 28 `=_rc'
display as text _n "#### S9-next-me step 29"
capture noisily xtologit, or
capture noisily gm26_save "S9-next-me" 29 `=_rc'
display as text _n "#### S9-next-me step 30"
capture noisily xttobit yg x1, ll(3) nolog
capture noisily gm26_save "S9-next-me" 30 `=_rc'
display as text _n "#### S9-next-me step 31"
capture noisily xtnbreg ng x1, re nolog
capture noisily gm26_save "S9-next-me" 31 `=_rc'
display as text _n "#### S9-next-me step 32"
capture noisily xtnbreg ng x1, fe nolog
capture noisily gm26_save "S9-next-me" 32 `=_rc'

* ======================================================================
* S9-next-did · for the next build: difference in differences, one date
display as text _n "==== S9-next-did"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S9-next-did" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-next-did step 0"
capture noisily generate byte policy = inlist(cid, 2, 5, 7, 11) & year >= 2008
capture noisily gm26_save "S9-next-did" 0 `=_rc'
display as text _n "#### S9-next-did step 1"
capture noisily didregress (turnout lgdp) (policy), group(cid) time(year)
capture noisily gm26_save "S9-next-did" 1 `=_rc'
display as text _n "#### S9-next-did step 2"
capture noisily ereturn list
capture noisily gm26_save "S9-next-did" 2 `=_rc'
display as text _n "#### S9-next-did step 3"
capture noisily estat ptrends
capture noisily gm26_save "S9-next-did" 3 `=_rc'
display as text _n "#### S9-next-did step 4"
capture noisily estat granger
capture noisily gm26_save "S9-next-did" 4 `=_rc'
display as text _n "#### S9-next-did step 5"
capture noisily estat summarize
capture noisily gm26_save "S9-next-did" 5 `=_rc'
display as text _n "#### S9-next-did step 6"
capture noisily didregress (turnout) (policy), group(cid) time(year)
capture noisily gm26_save "S9-next-did" 6 `=_rc'
display as text _n "#### S9-next-did step 7"
capture noisily didregress (turnout) (policy), group(cid) time(year) aequations
capture noisily gm26_save "S9-next-did" 7 `=_rc'
display as text _n "#### S9-next-did step 8"
capture noisily didregress (turnout) (policy), group(cid) time(year) nogteffects
capture noisily gm26_save "S9-next-did" 8 `=_rc'
display as text _n "#### S9-next-did step 9"
capture noisily didregress (turnout) (policy), group(cid) time(year) vce(hc2)
capture noisily gm26_save "S9-next-did" 9 `=_rc'
display as text _n "#### S9-next-did step 10"
capture noisily didregress (turnout) (policy), group(cid) time(year) aggregate(dlang)
capture noisily gm26_save "S9-next-did" 10 `=_rc'
display as text _n "#### S9-next-did step 11"
capture noisily didregress (turnout) (policy), group(cid) time(year) aggregate(standard)
capture noisily gm26_save "S9-next-did" 11 `=_rc'
display as text _n "#### S9-next-did step 12"
capture noisily xtset cid year
capture noisily gm26_save "S9-next-did" 12 `=_rc'
display as text _n "#### S9-next-did step 13"
capture noisily xtdidregress (turnout lgdp) (policy), group(cid) time(year)
capture noisily gm26_save "S9-next-did" 13 `=_rc'
display as text _n "#### S9-next-did step 14"
capture noisily estat ptrends
capture noisily gm26_save "S9-next-did" 14 `=_rc'
display as text _n "#### S9-next-did step 15"
capture noisily estat granger
capture noisily gm26_save "S9-next-did" 15 `=_rc'
display as text _n "#### S9-next-did step 16"
capture noisily xtdidregress (turnout i.region) (policy), group(cid) time(year)
capture noisily gm26_save "S9-next-did" 16 `=_rc'
display as text _n "#### S9-next-did step 17"
capture noisily didregress (turnout) (policy)
capture noisily gm26_save "S9-next-did" 17 `=_rc'
display as text _n "#### S9-next-did step 18"
capture noisily didregress (turnout) (regime), group(cid) time(year)
capture noisily gm26_save "S9-next-did" 18 `=_rc'
display as text _n "#### S9-next-did step 19"
capture noisily xtreg turnout policy lgdp i.year, fe vce(cluster cid)
capture noisily gm26_save "S9-next-did" 19 `=_rc'

* ======================================================================
* S9-next-did2 · for the next build: difference in differences, several dates
display as text _n "==== S9-next-did2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S9-next-did2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-next-did2 step 0"
capture noisily drop if inlist(cid, 4, 9, 15)
capture noisily gm26_save "S9-next-did2" 0 `=_rc'
display as text _n "#### S9-next-did2 step 1"
capture noisily generate byte policy = (inlist(cid, 2, 5) & year >= 2004) | (inlist(cid, 7, 11) & year >= 2012)
capture noisily gm26_save "S9-next-did2" 1 `=_rc'
display as text _n "#### S9-next-did2 step 2"
capture noisily xtset cid year
capture noisily gm26_save "S9-next-did2" 2 `=_rc'
display as text _n "#### S9-next-did2 step 3"
capture noisily xtdidregress (turnout) (policy), group(cid) time(year)
capture noisily gm26_save "S9-next-did2" 3 `=_rc'
display as text _n "#### S9-next-did2 step 4"
capture noisily estat bdecomp
capture noisily gm26_save "S9-next-did2" 4 `=_rc'
display as text _n "#### S9-next-did2 step 5"
capture noisily xthdidregress twfe (turnout) (policy), group(cid)
capture noisily gm26_save "S9-next-did2" 5 `=_rc'
display as text _n "#### S9-next-did2 step 6"
capture noisily estat aggregation
capture noisily gm26_save "S9-next-did2" 6 `=_rc'
display as text _n "#### S9-next-did2 step 7"
capture noisily estat aggregation, cohort
capture noisily gm26_save "S9-next-did2" 7 `=_rc'
display as text _n "#### S9-next-did2 step 8"
capture noisily xthdidregress ra (turnout lgdp) (policy), group(cid)
capture noisily gm26_save "S9-next-did2" 8 `=_rc'
display as text _n "#### S9-next-did2 step 9"
capture noisily estat ptrends
capture noisily gm26_save "S9-next-did2" 9 `=_rc'
display as text _n "#### S9-next-did2 step 10"
capture noisily estat aggregation
capture noisily gm26_save "S9-next-did2" 10 `=_rc'
display as text _n "#### S9-next-did2 step 11"
capture noisily estat aggregation, time
capture noisily gm26_save "S9-next-did2" 11 `=_rc'
display as text _n "#### S9-next-did2 step 12"
capture noisily estat aggregation, dynamic
capture noisily gm26_save "S9-next-did2" 12 `=_rc'
display as text _n "#### S9-next-did2 step 13"
capture noisily hdidregress ra (turnout) (policy), group(cid) time(year)
capture noisily gm26_save "S9-next-did2" 13 `=_rc'

* ======================================================================
* S9-next-heckman · for the next build: sample selection and two related outcomes
display as text _n "==== S9-next-heckman"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-next-heckman" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-next-heckman step 0"
capture noisily generate byte sel = x2 + .3*(y - x1) + mod(7*t, 13)/4 > 3.2
capture noisily gm26_save "S9-next-heckman" 0 `=_rc'
display as text _n "#### S9-next-heckman step 1"
capture noisily generate double ys = y if sel == 1
capture noisily gm26_save "S9-next-heckman" 1 `=_rc'
display as text _n "#### S9-next-heckman step 2"
capture noisily heckman ys x1, select(x1 x2) nolog
capture noisily gm26_save "S9-next-heckman" 2 `=_rc'
display as text _n "#### S9-next-heckman step 3"
capture noisily ereturn list
capture noisily gm26_save "S9-next-heckman" 3 `=_rc'
display as text _n "#### S9-next-heckman step 4"
capture noisily predict double yc, ycond
capture noisily gm26_save "S9-next-heckman" 4 `=_rc'
display as text _n "#### S9-next-heckman step 5"
capture noisily predict double ps, psel
capture noisily gm26_save "S9-next-heckman" 5 `=_rc'
display as text _n "#### S9-next-heckman step 6"
capture noisily predict double ml, mills
capture noisily gm26_save "S9-next-heckman" 6 `=_rc'
display as text _n "#### S9-next-heckman step 7"
capture noisily predict double xb1
capture noisily gm26_save "S9-next-heckman" 7 `=_rc'
display as text _n "#### S9-next-heckman step 8"
capture noisily summarize yc ps ml xb1
capture noisily gm26_save "S9-next-heckman" 8 `=_rc'
display as text _n "#### S9-next-heckman step 9"
capture noisily margins, dydx(x1)
capture noisily gm26_save "S9-next-heckman" 9 `=_rc'
display as text _n "#### S9-next-heckman step 10"
capture noisily margins, dydx(x1) predict(ycond)
capture noisily gm26_save "S9-next-heckman" 10 `=_rc'
display as text _n "#### S9-next-heckman step 11"
capture noisily test x1
capture noisily gm26_save "S9-next-heckman" 11 `=_rc'
display as text _n "#### S9-next-heckman step 12"
capture noisily heckman ys x1, select(x1 x2) nolog vce(robust)
capture noisily gm26_save "S9-next-heckman" 12 `=_rc'
display as text _n "#### S9-next-heckman step 13"
capture noisily heckman ys x1, select(x1 x2) nolog vce(cluster id)
capture noisily gm26_save "S9-next-heckman" 13 `=_rc'
display as text _n "#### S9-next-heckman step 14"
capture noisily heckman ys x1, select(x1 x2) twostep
capture noisily gm26_save "S9-next-heckman" 14 `=_rc'
display as text _n "#### S9-next-heckman step 15"
capture noisily heckman ys x1, select(x1 x2) twostep first
capture noisily gm26_save "S9-next-heckman" 15 `=_rc'
display as text _n "#### S9-next-heckman step 16"
capture noisily heckman y x1, select(sel = x1 x2) nolog
capture noisily gm26_save "S9-next-heckman" 16 `=_rc'
display as text _n "#### S9-next-heckman step 17"
capture noisily heckman ys x1 [pw=w], select(x1 x2) nolog
capture noisily gm26_save "S9-next-heckman" 17 `=_rc'
display as text _n "#### S9-next-heckman step 18"
capture noisily generate byte bs = y > 6.5 if sel == 1
capture noisily gm26_save "S9-next-heckman" 18 `=_rc'
display as text _n "#### S9-next-heckman step 19"
capture noisily heckprobit bs x1, select(x1 x2) nolog
capture noisily gm26_save "S9-next-heckman" 19 `=_rc'
display as text _n "#### S9-next-heckman step 20"
capture noisily biprobit bin bin2 x1 x2, nolog
capture noisily gm26_save "S9-next-heckman" 20 `=_rc'
display as text _n "#### S9-next-heckman step 21"
capture noisily predict double b11
capture noisily gm26_save "S9-next-heckman" 21 `=_rc'
display as text _n "#### S9-next-heckman step 22"
capture noisily predict double b1, pmarg1
capture noisily gm26_save "S9-next-heckman" 22 `=_rc'
display as text _n "#### S9-next-heckman step 23"
capture noisily summarize b11 b1
capture noisily gm26_save "S9-next-heckman" 23 `=_rc'
display as text _n "#### S9-next-heckman step 24"
capture noisily margins, dydx(x1)
capture noisily gm26_save "S9-next-heckman" 24 `=_rc'
display as text _n "#### S9-next-heckman step 25"
capture noisily biprobit (bin = x1) (bin2 = x1 x2), nolog
capture noisily gm26_save "S9-next-heckman" 25 `=_rc'

* ======================================================================
* S9-next-systems · for the next build: several outcomes at once
display as text _n "==== S9-next-systems"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-next-systems" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-next-systems step 0"
capture noisily sureg (y x1) (y2 x1 x2)
capture noisily gm26_save "S9-next-systems" 0 `=_rc'
display as text _n "#### S9-next-systems step 1"
capture noisily ereturn list
capture noisily gm26_save "S9-next-systems" 1 `=_rc'
display as text _n "#### S9-next-systems step 2"
capture noisily test x1
capture noisily gm26_save "S9-next-systems" 2 `=_rc'
display as text _n "#### S9-next-systems step 3"
capture noisily test [y]x1 = [y2]x1
capture noisily gm26_save "S9-next-systems" 3 `=_rc'
display as text _n "#### S9-next-systems step 4"
capture noisily predict double y1h, equation(y)
capture noisily gm26_save "S9-next-systems" 4 `=_rc'
display as text _n "#### S9-next-systems step 5"
capture noisily sureg (y x1) (y2 x1 x2), corr
capture noisily gm26_save "S9-next-systems" 5 `=_rc'
display as text _n "#### S9-next-systems step 6"
capture noisily sureg (y x1) (y2 x1 x2), small dfk
capture noisily gm26_save "S9-next-systems" 6 `=_rc'
display as text _n "#### S9-next-systems step 7"
capture noisily sureg (y x1) (y2 x1 x2), isure
capture noisily gm26_save "S9-next-systems" 7 `=_rc'
display as text _n "#### S9-next-systems step 8"
capture noisily mvreg y y2 = x1 x2
capture noisily gm26_save "S9-next-systems" 8 `=_rc'
display as text _n "#### S9-next-systems step 9"
capture noisily mvreg, corr
capture noisily gm26_save "S9-next-systems" 9 `=_rc'
display as text _n "#### S9-next-systems step 10"
capture noisily test x1
capture noisily gm26_save "S9-next-systems" 10 `=_rc'
display as text _n "#### S9-next-systems step 11"
capture noisily regress y x1 x2
capture noisily gm26_save "S9-next-systems" 11 `=_rc'
display as text _n "#### S9-next-systems step 12"
capture noisily estimates store m1
capture noisily gm26_save "S9-next-systems" 12 `=_rc'
display as text _n "#### S9-next-systems step 13"
capture noisily logit bin2 x1 x2, nolog
capture noisily gm26_save "S9-next-systems" 13 `=_rc'
display as text _n "#### S9-next-systems step 14"
capture noisily estimates store m2
capture noisily gm26_save "S9-next-systems" 14 `=_rc'
display as text _n "#### S9-next-systems step 15"
capture noisily suest m1 m2
capture noisily gm26_save "S9-next-systems" 15 `=_rc'
display as text _n "#### S9-next-systems step 16"
capture noisily test [m1_mean]x1 = [m2_bin2]x1
capture noisily gm26_save "S9-next-systems" 16 `=_rc'
display as text _n "#### S9-next-systems step 17"
capture noisily suest m1 m2, vce(cluster id)
capture noisily gm26_save "S9-next-systems" 17 `=_rc'
display as text _n "#### S9-next-systems step 18"
capture noisily manova y y2 = gnum
capture noisily gm26_save "S9-next-systems" 18 `=_rc'
display as text _n "#### S9-next-systems step 19"
capture noisily manovatest gnum
capture noisily gm26_save "S9-next-systems" 19 `=_rc'
display as text _n "#### S9-next-systems step 20"
capture noisily manova y y2 = gnum c.x1
capture noisily gm26_save "S9-next-systems" 20 `=_rc'
display as text _n "#### S9-next-systems step 21"
capture noisily hotelling y y2, by(bin)
capture noisily gm26_save "S9-next-systems" 21 `=_rc'
display as text _n "#### S9-next-systems step 22"
capture noisily hotelling x1 x2
capture noisily gm26_save "S9-next-systems" 22 `=_rc'

* ======================================================================
* S9-next-shares · for the next build: shares between 0 and 1, and outcomes known by interval
display as text _n "==== S9-next-shares"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-next-shares" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-next-shares step 0"
capture noisily fracreg logit prob x1 x2, nolog
capture noisily gm26_save "S9-next-shares" 0 `=_rc'
display as text _n "#### S9-next-shares step 1"
capture noisily fracreg, or
capture noisily gm26_save "S9-next-shares" 1 `=_rc'
display as text _n "#### S9-next-shares step 2"
capture noisily margins, dydx(*)
capture noisily gm26_save "S9-next-shares" 2 `=_rc'
display as text _n "#### S9-next-shares step 3"
capture noisily predict double f1
capture noisily gm26_save "S9-next-shares" 3 `=_rc'
display as text _n "#### S9-next-shares step 4"
capture noisily summarize f1
capture noisily gm26_save "S9-next-shares" 4 `=_rc'
display as text _n "#### S9-next-shares step 5"
capture noisily ereturn list
capture noisily gm26_save "S9-next-shares" 5 `=_rc'
display as text _n "#### S9-next-shares step 6"
capture noisily fracreg probit prob x1 x2, nolog
capture noisily gm26_save "S9-next-shares" 6 `=_rc'
display as text _n "#### S9-next-shares step 7"
capture noisily fracreg logit prob x1 x2, nolog vce(cluster id)
capture noisily gm26_save "S9-next-shares" 7 `=_rc'
display as text _n "#### S9-next-shares step 8"
capture noisily betareg prob x1 x2, nolog
capture noisily gm26_save "S9-next-shares" 8 `=_rc'
display as text _n "#### S9-next-shares step 9"
capture noisily margins, dydx(*)
capture noisily gm26_save "S9-next-shares" 9 `=_rc'
display as text _n "#### S9-next-shares step 10"
capture noisily predict double b1
capture noisily gm26_save "S9-next-shares" 10 `=_rc'
display as text _n "#### S9-next-shares step 11"
capture noisily predict double b2, cvariance
capture noisily gm26_save "S9-next-shares" 11 `=_rc'
display as text _n "#### S9-next-shares step 12"
capture noisily summarize b1 b2
capture noisily gm26_save "S9-next-shares" 12 `=_rc'
display as text _n "#### S9-next-shares step 13"
capture noisily ereturn list
capture noisily gm26_save "S9-next-shares" 13 `=_rc'
display as text _n "#### S9-next-shares step 14"
capture noisily betareg prob x1, scale(x2) nolog
capture noisily gm26_save "S9-next-shares" 14 `=_rc'
display as text _n "#### S9-next-shares step 15"
capture noisily betareg prob x1 x2, nolog vce(robust)
capture noisily gm26_save "S9-next-shares" 15 `=_rc'
display as text _n "#### S9-next-shares step 16"
capture noisily fracreg logit y x1, nolog
capture noisily gm26_save "S9-next-shares" 16 `=_rc'
display as text _n "#### S9-next-shares step 17"
capture noisily betareg bin x1, nolog
capture noisily gm26_save "S9-next-shares" 17 `=_rc'
display as text _n "#### S9-next-shares step 18"
capture noisily generate double lo = floor(y)
capture noisily gm26_save "S9-next-shares" 18 `=_rc'
display as text _n "#### S9-next-shares step 19"
capture noisily generate double hi = lo + 1
capture noisily gm26_save "S9-next-shares" 19 `=_rc'
display as text _n "#### S9-next-shares step 20"
capture noisily replace lo = . if y < 3
capture noisily gm26_save "S9-next-shares" 20 `=_rc'
display as text _n "#### S9-next-shares step 21"
capture noisily replace hi = . if y > 10
capture noisily gm26_save "S9-next-shares" 21 `=_rc'
display as text _n "#### S9-next-shares step 22"
capture noisily intreg lo hi x1 x2, nolog
capture noisily gm26_save "S9-next-shares" 22 `=_rc'
display as text _n "#### S9-next-shares step 23"
capture noisily margins, dydx(x1)
capture noisily gm26_save "S9-next-shares" 23 `=_rc'
display as text _n "#### S9-next-shares step 24"
capture noisily hetprobit bin2 x1, het(x2) nolog
capture noisily gm26_save "S9-next-shares" 24 `=_rc'
display as text _n "#### S9-next-shares step 25"
capture noisily margins, dydx(x1)
capture noisily gm26_save "S9-next-shares" 25 `=_rc'

* ======================================================================
* S9-next-agree · for the next build: agreement between coders
display as text _n "==== S9-next-agree"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-next-agree" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-next-agree step 0"
capture noisily kap bin bin2
capture noisily gm26_save "S9-next-agree" 0 `=_rc'
display as text _n "#### S9-next-agree step 1"
capture noisily return list
capture noisily gm26_save "S9-next-agree" 1 `=_rc'
display as text _n "#### S9-next-agree step 2"
capture noisily kap bin bin2, tab
capture noisily gm26_save "S9-next-agree" 2 `=_rc'
display as text _n "#### S9-next-agree step 3"
capture noisily kap ord gnum, tab
capture noisily gm26_save "S9-next-agree" 3 `=_rc'
display as text _n "#### S9-next-agree step 4"
capture noisily kap ord gnum, wgt(w)
capture noisily gm26_save "S9-next-agree" 4 `=_rc'
display as text _n "#### S9-next-agree step 5"
capture noisily kap ord gnum, wgt(w2)
capture noisily gm26_save "S9-next-agree" 5 `=_rc'
display as text _n "#### S9-next-agree step 6"
capture noisily kapwgt mine 1 \ .8 1 \ 0 .8 1 \ 0 0 .8 1
capture noisily gm26_save "S9-next-agree" 6 `=_rc'
display as text _n "#### S9-next-agree step 7"
capture noisily kap ord gnum, wgt(mine)
capture noisily gm26_save "S9-next-agree" 7 `=_rc'
display as text _n "#### S9-next-agree step 8"
capture noisily kap bin bin2 [fw=ord]
capture noisily gm26_save "S9-next-agree" 8 `=_rc'
display as text _n "#### S9-next-agree step 9"
capture noisily kap ord gnum cnt
capture noisily gm26_save "S9-next-agree" 9 `=_rc'
display as text _n "#### S9-next-agree step 10"
capture noisily kap bin bin2 bin
capture noisily gm26_save "S9-next-agree" 10 `=_rc'
display as text _n "#### S9-next-agree step 11"
capture noisily kappa cnt ord
capture noisily gm26_save "S9-next-agree" 11 `=_rc'
display as text _n "#### S9-next-agree step 12"
capture noisily icc y id
capture noisily gm26_save "S9-next-agree" 12 `=_rc'
display as text _n "#### S9-next-agree step 13"
capture noisily icc y id time
capture noisily gm26_save "S9-next-agree" 13 `=_rc'
display as text _n "#### S9-next-agree step 14"
capture noisily icc y id time, consistency
capture noisily gm26_save "S9-next-agree" 14 `=_rc'
display as text _n "#### S9-next-agree step 15"
capture noisily icc y id time, mixed
capture noisily gm26_save "S9-next-agree" 15 `=_rc'
display as text _n "#### S9-next-agree step 16"
capture noisily icc y id time, mixed absolute level(90) testvalue(.3)
capture noisily gm26_save "S9-next-agree" 16 `=_rc'
display as text _n "#### S9-next-agree step 17"
capture noisily return list
capture noisily gm26_save "S9-next-agree" 17 `=_rc'
display as text _n "#### S9-next-agree step 18"
capture noisily alpha item1 item2 item3 item4, std item
capture noisily gm26_save "S9-next-agree" 18 `=_rc'

* ======================================================================
* S9-next-choice · for the next build: choice among alternatives
display as text _n "==== S9-next-choice"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-next-choice" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-next-choice step 0"
capture noisily bysort id (x2 time): generate byte pick = _n == 1
capture noisily gm26_save "S9-next-choice" 0 `=_rc'
display as text _n "#### S9-next-choice step 1"
capture noisily bysort id: egen double income = mean(y)
capture noisily gm26_save "S9-next-choice" 1 `=_rc'
display as text _n "#### S9-next-choice step 2"
capture noisily label define alt 1 "Red" 2 "Blue" 3 "Green" 4 "Orange" 5 "None"
capture noisily gm26_save "S9-next-choice" 2 `=_rc'
display as text _n "#### S9-next-choice step 3"
capture noisily label values time alt
capture noisily gm26_save "S9-next-choice" 3 `=_rc'
display as text _n "#### S9-next-choice step 4"
capture noisily cmset id time
capture noisily gm26_save "S9-next-choice" 4 `=_rc'
display as text _n "#### S9-next-choice step 5"
capture noisily cmtab, choice(pick)
capture noisily gm26_save "S9-next-choice" 5 `=_rc'
display as text _n "#### S9-next-choice step 6"
capture noisily cmsummarize x1, choice(pick)
capture noisily gm26_save "S9-next-choice" 6 `=_rc'
display as text _n "#### S9-next-choice step 7"
capture noisily cmclogit pick x1, nolog
capture noisily gm26_save "S9-next-choice" 7 `=_rc'
display as text _n "#### S9-next-choice step 8"
capture noisily cmclogit, or
capture noisily gm26_save "S9-next-choice" 8 `=_rc'
display as text _n "#### S9-next-choice step 9"
capture noisily cmclogit pick x1, casevars(income) nolog
capture noisily gm26_save "S9-next-choice" 9 `=_rc'
display as text _n "#### S9-next-choice step 10"
capture noisily test x1
capture noisily gm26_save "S9-next-choice" 10 `=_rc'
display as text _n "#### S9-next-choice step 11"
capture noisily testparm income
capture noisily gm26_save "S9-next-choice" 11 `=_rc'
display as text _n "#### S9-next-choice step 12"
capture noisily predict double p1
capture noisily gm26_save "S9-next-choice" 12 `=_rc'
display as text _n "#### S9-next-choice step 13"
capture noisily summarize p1
capture noisily gm26_save "S9-next-choice" 13 `=_rc'
display as text _n "#### S9-next-choice step 14"
capture noisily margins
capture noisily gm26_save "S9-next-choice" 14 `=_rc'
display as text _n "#### S9-next-choice step 15"
capture noisily margins, dydx(x1)
capture noisily gm26_save "S9-next-choice" 15 `=_rc'
display as text _n "#### S9-next-choice step 16"
capture noisily margins, dydx(income)
capture noisily gm26_save "S9-next-choice" 16 `=_rc'
display as text _n "#### S9-next-choice step 17"
capture noisily cmclogit pick x1, noconstant nolog
capture noisily gm26_save "S9-next-choice" 17 `=_rc'
display as text _n "#### S9-next-choice step 18"
capture noisily cmclogit pick x1, casevars(income) basealternative(2) nolog vce(robust)
capture noisily gm26_save "S9-next-choice" 18 `=_rc'
display as text _n "#### S9-next-choice step 19"
capture noisily clogit pick x1 i.time, group(id) nolog
capture noisily gm26_save "S9-next-choice" 19 `=_rc'

* ======================================================================
* S9-next-effects · for the next build: treatment effects and mediation
display as text _n "==== S9-next-effects"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-next-effects" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-next-effects step 0"
capture noisily teffects ra (y x1 x2) (bin)
capture noisily gm26_save "S9-next-effects" 0 `=_rc'
display as text _n "#### S9-next-effects step 1"
capture noisily teffects ra (y x1 x2) (bin), atet
capture noisily gm26_save "S9-next-effects" 1 `=_rc'
display as text _n "#### S9-next-effects step 2"
capture noisily teffects ra (y x1 x2) (bin), pomeans
capture noisily gm26_save "S9-next-effects" 2 `=_rc'
display as text _n "#### S9-next-effects step 3"
capture noisily teffects ra (y x1 x2) (bin), aequations
capture noisily gm26_save "S9-next-effects" 3 `=_rc'
display as text _n "#### S9-next-effects step 4"
capture noisily teffects ipw (y) (bin x1 x2)
capture noisily gm26_save "S9-next-effects" 4 `=_rc'
display as text _n "#### S9-next-effects step 5"
capture noisily tebalance summarize
capture noisily gm26_save "S9-next-effects" 5 `=_rc'
display as text _n "#### S9-next-effects step 6"
capture noisily tebalance overid, nolog
capture noisily gm26_save "S9-next-effects" 6 `=_rc'
display as text _n "#### S9-next-effects step 7"
capture noisily teffects aipw (y x1 x2) (bin x1 x2)
capture noisily gm26_save "S9-next-effects" 7 `=_rc'
display as text _n "#### S9-next-effects step 8"
capture noisily teffects ipwra (y x1 x2) (bin x1 x2)
capture noisily gm26_save "S9-next-effects" 8 `=_rc'
display as text _n "#### S9-next-effects step 9"
capture noisily teffects nnmatch (y x1 x2) (bin)
capture noisily gm26_save "S9-next-effects" 9 `=_rc'
display as text _n "#### S9-next-effects step 10"
capture noisily teffects nnmatch (y x1 x2) (bin), biasadj(x1 x2) atet
capture noisily gm26_save "S9-next-effects" 10 `=_rc'
display as text _n "#### S9-next-effects step 11"
capture noisily tebalance summarize
capture noisily gm26_save "S9-next-effects" 11 `=_rc'
display as text _n "#### S9-next-effects step 12"
capture noisily teffects psmatch (y) (bin x1 x2)
capture noisily gm26_save "S9-next-effects" 12 `=_rc'
display as text _n "#### S9-next-effects step 13"
capture noisily tebalance summarize
capture noisily gm26_save "S9-next-effects" 13 `=_rc'
display as text _n "#### S9-next-effects step 14"
capture noisily teffects psmatch (y) (bin x1 x2), atet nneighbor(2)
capture noisily gm26_save "S9-next-effects" 14 `=_rc'
display as text _n "#### S9-next-effects step 15"
capture noisily ereturn list
capture noisily gm26_save "S9-next-effects" 15 `=_rc'
display as text _n "#### S9-next-effects step 16"
capture noisily mediate (y x1) (x2 x1) (bin)
capture noisily gm26_save "S9-next-effects" 16 `=_rc'
display as text _n "#### S9-next-effects step 17"
capture noisily estat proportion
capture noisily gm26_save "S9-next-effects" 17 `=_rc'
display as text _n "#### S9-next-effects step 18"
capture noisily sem (x2 <- x1) (y <- x1 x2), nolog
capture noisily gm26_save "S9-next-effects" 18 `=_rc'
display as text _n "#### S9-next-effects step 19"
capture noisily estat teffects
capture noisily gm26_save "S9-next-effects" 19 `=_rc'
display as text _n "#### S9-next-effects step 20"
capture noisily estat eqgof
capture noisily gm26_save "S9-next-effects" 20 `=_rc'
display as text _n "#### S9-next-effects step 21"
capture noisily estat gof, stats(all)
capture noisily gm26_save "S9-next-effects" 21 `=_rc'
display as text _n "#### S9-next-effects step 22"
capture noisily sem, standardized
capture noisily gm26_save "S9-next-effects" 22 `=_rc'

* ======================================================================
* S9-next-panel · for the next build: instruments, own lags and unit roots in panels
display as text _n "==== S9-next-panel"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S9-next-panel" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-next-panel step 0"
capture noisily xtset cid year
capture noisily gm26_save "S9-next-panel" 0 `=_rc'
display as text _n "#### S9-next-panel step 1"
capture noisily xtivreg turnout lgdp (trade = L.trade L.democ), fe
capture noisily gm26_save "S9-next-panel" 1 `=_rc'
display as text _n "#### S9-next-panel step 2"
capture noisily xtivreg turnout lgdp (trade = L.trade L.democ), fe vce(cluster cid)
capture noisily gm26_save "S9-next-panel" 2 `=_rc'
display as text _n "#### S9-next-panel step 3"
capture noisily xtivreg turnout lgdp (trade = L.trade L.democ), fe first
capture noisily gm26_save "S9-next-panel" 3 `=_rc'
display as text _n "#### S9-next-panel step 4"
capture noisily xtivreg turnout lgdp (trade = L.trade L.democ), re
capture noisily gm26_save "S9-next-panel" 4 `=_rc'
display as text _n "#### S9-next-panel step 5"
capture noisily xtabond turnout lgdp, lags(1)
capture noisily gm26_save "S9-next-panel" 5 `=_rc'
display as text _n "#### S9-next-panel step 6"
capture noisily xtabond turnout lgdp, lags(1) vce(robust) maxldep(3)
capture noisily gm26_save "S9-next-panel" 6 `=_rc'
display as text _n "#### S9-next-panel step 7"
capture noisily estat abond
capture noisily gm26_save "S9-next-panel" 7 `=_rc'
display as text _n "#### S9-next-panel step 8"
capture noisily xtabond turnout lgdp, lags(1) maxldep(3) twostep
capture noisily gm26_save "S9-next-panel" 8 `=_rc'
display as text _n "#### S9-next-panel step 9"
capture noisily estat sargan
capture noisily gm26_save "S9-next-panel" 9 `=_rc'
display as text _n "#### S9-next-panel step 10"
capture noisily areg turnout lgdp democ, absorb(cid year)
capture noisily gm26_save "S9-next-panel" 10 `=_rc'
display as text _n "#### S9-next-panel step 11"
capture noisily areg turnout lgdp democ, absorb(cid year) vce(cluster cid)
capture noisily gm26_save "S9-next-panel" 11 `=_rc'
display as text _n "#### S9-next-panel step 12"
capture noisily xtreg turnout lgdp democ, fe absorb(year) vce(cluster cid)
capture noisily gm26_save "S9-next-panel" 12 `=_rc'
display as text _n "#### S9-next-panel step 13"
capture noisily xtreg turnout lgdp democ, fe vce(dkraay 3)
capture noisily gm26_save "S9-next-panel" 13 `=_rc'
display as text _n "#### S9-next-panel step 14"
capture noisily drop if inlist(cid, 4, 9, 15)
capture noisily gm26_save "S9-next-panel" 14 `=_rc'
display as text _n "#### S9-next-panel step 15"
capture noisily xtunitroot llc turnout, lags(1)
capture noisily gm26_save "S9-next-panel" 15 `=_rc'
display as text _n "#### S9-next-panel step 16"
capture noisily xtunitroot ips turnout, lags(1)
capture noisily gm26_save "S9-next-panel" 16 `=_rc'
display as text _n "#### S9-next-panel step 17"
capture noisily xtunitroot ips turnout, lags(aic 3) trend
capture noisily gm26_save "S9-next-panel" 17 `=_rc'
display as text _n "#### S9-next-panel step 18"
capture noisily xtunitroot fisher turnout, dfuller lags(1)
capture noisily gm26_save "S9-next-panel" 18 `=_rc'
display as text _n "#### S9-next-panel step 19"
capture noisily xtunitroot ht turnout
capture noisily gm26_save "S9-next-panel" 19 `=_rc'
display as text _n "#### S9-next-panel step 20"
capture noisily xtunitroot hadri turnout
capture noisily gm26_save "S9-next-panel" 20 `=_rc'

* ======================================================================
* S9-next-survival · for the next build: competing risks, frailty, concordance, trend
display as text _n "==== S9-next-survival"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-next-survival" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-next-survival step 0"
capture noisily stset dur, failure(event)
capture noisily gm26_save "S9-next-survival" 0 `=_rc'
display as text _n "#### S9-next-survival step 1"
capture noisily stcox x1 x2, nolog
capture noisily gm26_save "S9-next-survival" 1 `=_rc'
display as text _n "#### S9-next-survival step 2"
capture noisily estat concordance
capture noisily gm26_save "S9-next-survival" 2 `=_rc'
display as text _n "#### S9-next-survival step 3"
capture noisily stcox x1, shared(id) nolog
capture noisily gm26_save "S9-next-survival" 3 `=_rc'
display as text _n "#### S9-next-survival step 4"
capture noisily streg x1, distribution(weibull) frailty(gamma) nolog
capture noisily gm26_save "S9-next-survival" 4 `=_rc'
display as text _n "#### S9-next-survival step 5"
capture noisily streg x1, distribution(weibull) frailty(invgauss) nolog
capture noisily gm26_save "S9-next-survival" 5 `=_rc'
display as text _n "#### S9-next-survival step 6"
capture noisily streg x1, distribution(weibull) shared(id) frailty(gamma) nolog
capture noisily gm26_save "S9-next-survival" 6 `=_rc'
display as text _n "#### S9-next-survival step 7"
capture noisily stir bin
capture noisily gm26_save "S9-next-survival" 7 `=_rc'
display as text _n "#### S9-next-survival step 8"
capture noisily stptime, by(gnum)
capture noisily gm26_save "S9-next-survival" 8 `=_rc'
display as text _n "#### S9-next-survival step 9"
capture noisily stptime, per(100)
capture noisily gm26_save "S9-next-survival" 9 `=_rc'
display as text _n "#### S9-next-survival step 10"
capture noisily stmh bin
capture noisily gm26_save "S9-next-survival" 10 `=_rc'
display as text _n "#### S9-next-survival step 11"
capture noisily generate byte cause = cond(event == 0, 0, cond(bin2 == 1, 2, 1))
capture noisily gm26_save "S9-next-survival" 11 `=_rc'
display as text _n "#### S9-next-survival step 12"
capture noisily stset dur, failure(cause == 1)
capture noisily gm26_save "S9-next-survival" 12 `=_rc'
display as text _n "#### S9-next-survival step 13"
capture noisily stcrreg x1 x2, compete(cause == 2) nolog
capture noisily gm26_save "S9-next-survival" 13 `=_rc'
display as text _n "#### S9-next-survival step 14"
capture noisily stcrreg, noshr
capture noisily gm26_save "S9-next-survival" 14 `=_rc'
display as text _n "#### S9-next-survival step 15"
capture noisily nptrend y, group(gnum) jterpstra
capture noisily gm26_save "S9-next-survival" 15 `=_rc'
display as text _n "#### S9-next-survival step 16"
capture noisily nptrend y, group(gnum) cuzick
capture noisily gm26_save "S9-next-survival" 16 `=_rc'
display as text _n "#### S9-next-survival step 17"
capture noisily nptrend bin, group(gnum) carmitage
capture noisily gm26_save "S9-next-survival" 17 `=_rc'
display as text _n "#### S9-next-survival step 18"
capture noisily nptrend y, group(gnum) linear
capture noisily gm26_save "S9-next-survival" 18 `=_rc'

* ======================================================================
* S9-next-steps · for the next build: models built step by step, jackknife, robust regression
display as text _n "==== S9-next-steps"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-next-steps" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-next-steps step 0"
capture noisily stepwise, pr(.2): regress y x1 x2 prob item1
capture noisily gm26_save "S9-next-steps" 0 `=_rc'
display as text _n "#### S9-next-steps step 1"
capture noisily stepwise, pe(.2): regress y x1 x2 prob item1
capture noisily gm26_save "S9-next-steps" 1 `=_rc'
display as text _n "#### S9-next-steps step 2"
capture noisily stepwise, pr(.2) pe(.1): logit bin2 x1 (x2 prob) item1, nolog
capture noisily gm26_save "S9-next-steps" 2 `=_rc'
display as text _n "#### S9-next-steps step 3"
capture noisily nestreg: regress y (x1) (x2 prob) (item1 item2)
capture noisily gm26_save "S9-next-steps" 3 `=_rc'
display as text _n "#### S9-next-steps step 4"
capture noisily nestreg, lrtable: regress y (x1) (x2 prob)
capture noisily gm26_save "S9-next-steps" 4 `=_rc'
display as text _n "#### S9-next-steps step 5"
capture noisily nestreg, quietly: logit bin2 (x1) (x2 prob)
capture noisily gm26_save "S9-next-steps" 5 `=_rc'
display as text _n "#### S9-next-steps step 6"
capture noisily jackknife, nodots: regress y x1
capture noisily gm26_save "S9-next-steps" 6 `=_rc'
display as text _n "#### S9-next-steps step 7"
capture noisily regress y x1, vce(jackknife, nodots)
capture noisily gm26_save "S9-next-steps" 7 `=_rc'
display as text _n "#### S9-next-steps step 8"
capture noisily regress y x1, vce(hc2 id)
capture noisily gm26_save "S9-next-steps" 8 `=_rc'
display as text _n "#### S9-next-steps step 9"
capture noisily logit bin2 x1, vce(jackknife, nodots) nolog
capture noisily gm26_save "S9-next-steps" 9 `=_rc'
display as text _n "#### S9-next-steps step 10"
capture noisily jackknife r(mean), nodots: summarize y
capture noisily gm26_save "S9-next-steps" 10 `=_rc'
display as text _n "#### S9-next-steps step 11"
capture noisily rreg y x1 x2, nolog
capture noisily gm26_save "S9-next-steps" 11 `=_rc'
display as text _n "#### S9-next-steps step 12"
capture noisily rreg y x1 x2, nolog genwt(rw)
capture noisily gm26_save "S9-next-steps" 12 `=_rc'
display as text _n "#### S9-next-steps step 13"
capture noisily summarize rw
capture noisily gm26_save "S9-next-steps" 13 `=_rc'
display as text _n "#### S9-next-steps step 14"
capture noisily pctile cut = y, nquantiles(4)
capture noisily gm26_save "S9-next-steps" 14 `=_rc'
display as text _n "#### S9-next-steps step 15"
capture noisily list cut in 1/4
capture noisily gm26_save "S9-next-steps" 15 `=_rc'
display as text _n "#### S9-next-steps step 16"
capture noisily _pctile y, percentiles(10 90)
capture noisily gm26_save "S9-next-steps" 16 `=_rc'
display as text _n "#### S9-next-steps step 17"
capture noisily return list
capture noisily gm26_save "S9-next-steps" 17 `=_rc'
display as text _n "#### S9-next-steps step 18"
capture noisily cumul y, generate(cy)
capture noisily gm26_save "S9-next-steps" 18 `=_rc'
display as text _n "#### S9-next-steps step 19"
capture noisily summarize cy
capture noisily gm26_save "S9-next-steps" 19 `=_rc'
display as text _n "#### S9-next-steps step 20"
capture noisily tabodds bin gnum
capture noisily gm26_save "S9-next-steps" 20 `=_rc'

* ======================================================================
* S9-next-tables · for the next build: tables for papers
display as text _n "==== S9-next-tables"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-next-tables" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-next-tables step 0"
capture noisily dtable y x1 i.gnum
capture noisily gm26_save "S9-next-tables" 0 `=_rc'
display as text _n "#### S9-next-tables step 1"
capture noisily dtable y x1 i.gnum, by(bin)
capture noisily gm26_save "S9-next-tables" 1 `=_rc'
display as text _n "#### S9-next-tables step 2"
capture noisily dtable y x1 i.gnum, by(bin, tests)
capture noisily gm26_save "S9-next-tables" 2 `=_rc'
display as text _n "#### S9-next-tables step 3"
capture noisily dtable y x1 i.gnum, by(bin, nototals) nformat(%6.1f mean sd)
capture noisily gm26_save "S9-next-tables" 3 `=_rc'
display as text _n "#### S9-next-tables step 4"
capture noisily regress y x1
capture noisily gm26_save "S9-next-tables" 4 `=_rc'
display as text _n "#### S9-next-tables step 5"
capture noisily estimates store m1
capture noisily gm26_save "S9-next-tables" 5 `=_rc'
display as text _n "#### S9-next-tables step 6"
capture noisily regress y x1 x2 i.gnum
capture noisily gm26_save "S9-next-tables" 6 `=_rc'
display as text _n "#### S9-next-tables step 7"
capture noisily estimates store m2
capture noisily gm26_save "S9-next-tables" 7 `=_rc'
display as text _n "#### S9-next-tables step 8"
capture noisily etable
capture noisily gm26_save "S9-next-tables" 8 `=_rc'
display as text _n "#### S9-next-tables step 9"
capture noisily etable, estimates(m1 m2) mstat(N) mstat(r2_a) showstars showstarsnote
capture noisily gm26_save "S9-next-tables" 9 `=_rc'
display as text _n "#### S9-next-tables step 10"
capture noisily etable, estimates(m1 m2) cstat(_r_b, nformat(%6.3f)) cstat(_r_ci) column(estimates)
capture noisily gm26_save "S9-next-tables" 10 `=_rc'
display as text _n "#### S9-next-tables step 11"
capture noisily table (gnum) (bin), statistic(mean y) statistic(sd y) nformat(%6.2f)
capture noisily gm26_save "S9-next-tables" 11 `=_rc'
display as text _n "#### S9-next-tables step 12"
capture noisily table (gnum bin), statistic(frequency) statistic(percent)
capture noisily gm26_save "S9-next-tables" 12 `=_rc'
display as text _n "#### S9-next-tables step 13"
capture noisily table (var) (bin), statistic(mean y x1) statistic(count y)
capture noisily gm26_save "S9-next-tables" 13 `=_rc'
display as text _n "#### S9-next-tables step 14"
capture noisily table, command(regress y x1) command(regress y x1 x2)
capture noisily gm26_save "S9-next-tables" 14 `=_rc'
display as text _n "#### S9-next-tables step 15"
capture noisily collect clear
capture noisily gm26_save "S9-next-tables" 15 `=_rc'
display as text _n "#### S9-next-tables step 16"
capture noisily collect: regress y x1
capture noisily gm26_save "S9-next-tables" 16 `=_rc'
display as text _n "#### S9-next-tables step 17"
capture noisily collect layout (colname) (result[_r_b _r_se])
capture noisily gm26_save "S9-next-tables" 17 `=_rc'
display as text _n "#### S9-next-tables step 18"
capture noisily collect dir
capture noisily gm26_save "S9-next-tables" 18 `=_rc'

* ======================================================================
* S9-next-margins · for the next build: contrasts of marginal effects, matrices, programs
display as text _n "==== S9-next-margins"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-next-margins" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-next-margins step 0"
capture noisily regress y c.x1##i.gnum
capture noisily gm26_save "S9-next-margins" 0 `=_rc'
display as text _n "#### S9-next-margins step 1"
capture noisily margins gnum, dydx(x1) pwcompare
capture noisily gm26_save "S9-next-margins" 1 `=_rc'
display as text _n "#### S9-next-margins step 2"
capture noisily margins r.gnum, dydx(x1)
capture noisily gm26_save "S9-next-margins" 2 `=_rc'
display as text _n "#### S9-next-margins step 3"
capture noisily margins gnum, dydx(x1) contrast
capture noisily gm26_save "S9-next-margins" 3 `=_rc'
display as text _n "#### S9-next-margins step 4"
capture noisily margins gnum, at(x1=(2 6)) contrast(atcontrast(r))
capture noisily gm26_save "S9-next-margins" 4 `=_rc'
display as text _n "#### S9-next-margins step 5"
capture noisily margins r.gnum, at(x1=(2 6))
capture noisily gm26_save "S9-next-margins" 5 `=_rc'
display as text _n "#### S9-next-margins step 6"
capture noisily margins gnum, at(x1=(2 6)) pwcompare(effects)
capture noisily gm26_save "S9-next-margins" 6 `=_rc'
display as text _n "#### S9-next-margins step 7"
capture noisily margins, dydx(gnum) at(x1=(2 6))
capture noisily gm26_save "S9-next-margins" 7 `=_rc'
display as text _n "#### S9-next-margins step 8"
capture noisily margins, eyex(x1)
capture noisily gm26_save "S9-next-margins" 8 `=_rc'
display as text _n "#### S9-next-margins step 9"
capture noisily margins, at((p25) x1) at((p75) x1)
capture noisily gm26_save "S9-next-margins" 9 `=_rc'
display as text _n "#### S9-next-margins step 10"
capture noisily logit bin2 c.x1##i.gnum, nolog
capture noisily gm26_save "S9-next-margins" 10 `=_rc'
display as text _n "#### S9-next-margins step 11"
capture noisily margins r.gnum, dydx(x1)
capture noisily gm26_save "S9-next-margins" 11 `=_rc'
display as text _n "#### S9-next-margins step 12"
capture noisily margins gnum, expression(exp(predict(xb)))
capture noisily gm26_save "S9-next-margins" 12 `=_rc'
display as text _n "#### S9-next-margins step 13"
capture noisily matrix A = (1, 2 \ 3, 4)
capture noisily gm26_save "S9-next-margins" 13 `=_rc'
display as text _n "#### S9-next-margins step 14"
capture noisily matrix list A
capture noisily gm26_save "S9-next-margins" 14 `=_rc'
display as text _n "#### S9-next-margins step 15"
capture noisily matrix B = A * A'
capture noisily gm26_save "S9-next-margins" 15 `=_rc'
display as text _n "#### S9-next-margins step 16"
capture noisily matrix list B, format(%6.2f)
capture noisily gm26_save "S9-next-margins" 16 `=_rc'
display as text _n "#### S9-next-margins step 17"
capture noisily matrix C = inv(A)
capture noisily gm26_save "S9-next-margins" 17 `=_rc'
display as text _n "#### S9-next-margins step 18"
capture noisily matrix list C
capture noisily gm26_save "S9-next-margins" 18 `=_rc'
display as text _n "#### S9-next-margins step 19"
capture noisily display el(C, 1, 1) " " det(A) " " trace(A)
capture noisily gm26_save "S9-next-margins" 19 `=_rc'
display as text _n "#### S9-next-margins step 20"
capture noisily matrix b = e(b)
capture noisily gm26_save "S9-next-margins" 20 `=_rc'
display as text _n "#### S9-next-margins step 21"
capture noisily matrix list b
capture noisily gm26_save "S9-next-margins" 21 `=_rc'
display as text _n "#### S9-next-margins step 22"
capture noisily matrix V = e(V)
capture noisily gm26_save "S9-next-margins" 22 `=_rc'
display as text _n "#### S9-next-margins step 23"
capture noisily matrix list V
capture noisily gm26_save "S9-next-margins" 23 `=_rc'
display as text _n "#### S9-next-margins step 24"
capture noisily matrix colnames A = one two
capture noisily gm26_save "S9-next-margins" 24 `=_rc'
display as text _n "#### S9-next-margins step 25"
capture noisily matrix rownames A = r1 r2
capture noisily gm26_save "S9-next-margins" 25 `=_rc'
display as text _n "#### S9-next-margins step 26"
capture noisily matrix list A
capture noisily gm26_save "S9-next-margins" 26 `=_rc'
display as text _n "#### S9-next-margins step 27"
capture noisily matrix dir
capture noisily gm26_save "S9-next-margins" 27 `=_rc'
display as text _n "#### S9-next-margins step 28"
capture noisily svmat A, names(col)
capture noisily gm26_save "S9-next-margins" 28 `=_rc'
display as text _n "#### S9-next-margins step 29"
capture noisily list one two in 1/3
capture noisily gm26_save "S9-next-margins" 29 `=_rc'
display as text _n "#### S9-next-margins step 30"
capture noisily mkmat y x1 in 1/3, matrix(D)
capture noisily gm26_save "S9-next-margins" 30 `=_rc'
display as text _n "#### S9-next-margins step 31"
capture noisily matrix list D
capture noisily gm26_save "S9-next-margins" 31 `=_rc'
display as text _n "#### S9-next-margins step 32"
capture noisily matrix accum X = x1 x2
capture noisily gm26_save "S9-next-margins" 32 `=_rc'
display as text _n "#### S9-next-margins step 33"
capture noisily scalar s = 3
capture noisily gm26_save "S9-next-margins" 33 `=_rc'
display as text _n "#### S9-next-margins step 34"
capture noisily scalar list
capture noisily gm26_save "S9-next-margins" 34 `=_rc'
display as text _n "#### S9-next-margins step 35"
capture noisily tabstat y x1, by(gnum) statistics(mean sd) save
capture noisily gm26_save "S9-next-margins" 35 `=_rc'
display as text _n "#### S9-next-margins step 36"
capture noisily return list
capture noisily gm26_save "S9-next-margins" 36 `=_rc'

* ======================================================================
* S9-next-programs · for the next build: programs, loops over levels, statsby and a little Mata
display as text _n "==== S9-next-programs"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S9-next-programs" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S9-next-programs step 0"
capture noisily do "code/S9-next-programs-0.do"
capture noisily gm26_save "S9-next-programs" 0 `=_rc'
display as text _n "#### S9-next-programs step 1"
capture noisily do "code/S9-next-programs-1.do"
capture noisily gm26_save "S9-next-programs" 1 `=_rc'
display as text _n "#### S9-next-programs step 2"
capture noisily statsby b=_b[x1] se=_se[x1], by(gnum) clear: regress y x1
capture noisily gm26_save "S9-next-programs" 2 `=_rc'
display as text _n "#### S9-next-programs step 3"
capture noisily list
capture noisily gm26_save "S9-next-programs" 3 `=_rc'
display as text _n "#### S9-next-programs step 4"
capture noisily describe
capture noisily gm26_save "S9-next-programs" 4 `=_rc'
display as text _n "#### S9-next-programs step 5"
capture noisily do "code/S9-next-programs-5.do"
capture noisily gm26_save "S9-next-programs" 5 `=_rc'

file close gm26
log close gm26
display as result _n "Done: 66 cases, 1048 commands. Please send gm26_results_part9.txt and gm26_certify_part9.log."
