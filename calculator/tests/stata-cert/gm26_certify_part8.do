* GM26 calculator — the Stata check, generated for build 2026-12-27.160 by tests/stata-cert/make-pack.mjs
* Runs this part's cases in Stata (see README.txt for what they check),
* and saves every result each command leaves in e() and r() at full precision. See README.txt.
* It creates two files in this folder: gm26_results_part8.txt and gm26_certify_part8.log. Nothing else on the computer changes.
if c(stata_version) < 19 & "`1'" != "anyway" {
    display as error "This check is for Stata 19; this is Stata " c(stata_version) ". Its layouts and some commands differ."
    display as error "Please run it in Stata 19. (To run it here all the same:  do gm26_certify_part8.do anyway )"
    exit 9
}
clear all
set more off
set linesize 80
set graphics off
capture log close gm26
log using gm26_certify_part8.log, text replace name(gm26)
capture file close gm26
file open gm26 using gm26_results_part8.txt, write text replace
file write gm26 "case" _tab "step" _tab "kind" _tab "name" _tab "hex" _tab "value" _n
file write gm26 "about" _tab "-9" _tab "stata" _tab "version" _tab "" _tab "`c(stata_version)'" _n
file write gm26 "about" _tab "-9" _tab "stata" _tab "flavor" _tab "" _tab "`c(flavor)' `c(os)' `c(born_date)'" _n
file write gm26 "about" _tab "-9" _tab "stata" _tab "run" _tab "" _tab "`c(current_date)' `c(current_time)'" _n
file write gm26 "about" _tab "-9" _tab "calculator" _tab "build" _tab "" _tab "2026-12-27.160" _n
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
* D-clonevar-1 · Stata 19 Data Management Reference Manual, [D] clonevar, Example 1: clonevar with an if qualifier
display as text _n "==== D-clonevar-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "travel.dta" "https://www.stata-press.com/data/r19/travel.dta"
if _rc file write gm26 "D-clonevar-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### D-clonevar-1 step 0"
capture noisily clonevar airtrain = mode if mode == 1 | mode == 2
gm26_save "D-clonevar-1" 0 `=_rc'
display as text _n "#### D-clonevar-1 step 1"
capture noisily describe mode airtrain
gm26_save "D-clonevar-1" 1 `=_rc'
display as text _n "#### D-clonevar-1 step 2"
capture noisily count if missing(airtrain)
gm26_save "D-clonevar-1" 2 `=_rc'
display as text _n "#### D-clonevar-1 step 3"
capture noisily tabulate airtrain
gm26_save "D-clonevar-1" 3 `=_rc'

* ======================================================================
* D-expand-1 · Stata 19 Data Management Reference Manual, [D] expand, Example 1: expand with a variable that holds the number of copies
display as text _n "==== D-expand-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "expandxmpl.dta" "https://www.stata-press.com/data/r19/expandxmpl.dta"
if _rc file write gm26 "D-expand-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### D-expand-1 step 0"
capture noisily expand n
gm26_save "D-expand-1" 0 `=_rc'
display as text _n "#### D-expand-1 step 1"
capture noisily count
gm26_save "D-expand-1" 1 `=_rc'
display as text _n "#### D-expand-1 step 2"
capture noisily list
gm26_save "D-expand-1" 2 `=_rc'
display as text _n "#### D-expand-1 step 3"
capture noisily summarize n x
gm26_save "D-expand-1" 3 `=_rc'

* ======================================================================
* R-epitab-downs-logistic · Stata 19 Base Reference Manual, [R] Epitab, Stratified case-control data, technical note: logistic with frequency weights, then with an interaction
display as text _n "==== R-epitab-downs-logistic"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "downs.dta" "https://www.stata-press.com/data/r19/downs.dta"
if _rc file write gm26 "R-epitab-downs-logistic" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-epitab-downs-logistic step 0"
capture noisily logistic case exposed age [fweight=pop]
gm26_save "R-epitab-downs-logistic" 0 `=_rc'
display as text _n "#### R-epitab-downs-logistic step 1"
capture noisily logistic case exposed age c.age#exposed [fweight=pop]
gm26_save "R-epitab-downs-logistic" 1 `=_rc'

* ======================================================================
* R-epitab-ugdp-logistic · Stata 19 Base Reference Manual, [R] Epitab, Stratified cumulative incidence data, technical note: logistic with frequency weights, two factors
display as text _n "==== R-epitab-ugdp-logistic"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "ugdp.dta" "https://www.stata-press.com/data/r19/ugdp.dta"
if _rc file write gm26 "R-epitab-ugdp-logistic" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-epitab-ugdp-logistic step 0"
capture noisily logistic case exposed age [fweight=pop]
gm26_save "R-epitab-ugdp-logistic" 0 `=_rc'

* ======================================================================
* R-estatclass-1 · Stata 19 Base Reference Manual, [R] estat classification, Example 1: classification table after logistic, lbw data
display as text _n "==== R-estatclass-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "lbw.dta" "https://www.stata-press.com/data/r19/lbw.dta"
if _rc file write gm26 "R-estatclass-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-estatclass-1 step 0"
capture noisily logistic low age lwt i.race smoke ptl ht ui
gm26_save "R-estatclass-1" 0 `=_rc'
display as text _n "#### R-estatclass-1 step 1"
capture noisily estat classification
gm26_save "R-estatclass-1" 1 `=_rc'

* ======================================================================
* R-estatgof-1 · Stata 19 Base Reference Manual, [R] estat gof, Examples 1: Pearson and Hosmer–Lemeshow tests after logistic, lbw data
display as text _n "==== R-estatgof-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "lbw.dta" "https://www.stata-press.com/data/r19/lbw.dta"
if _rc file write gm26 "R-estatgof-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-estatgof-1 step 0"
capture noisily logistic low age lwt i.race smoke ptl ht ui
gm26_save "R-estatgof-1" 0 `=_rc'
display as text _n "#### R-estatgof-1 step 1"
capture noisily estat gof
gm26_save "R-estatgof-1" 1 `=_rc'
display as text _n "#### R-estatgof-1 step 2"
capture noisily estat gof, group(10)
gm26_save "R-estatgof-1" 2 `=_rc'
display as text _n "#### R-estatgof-1 step 3"
capture noisily estat gof, group(10) table
gm26_save "R-estatgof-1" 3 `=_rc'

* ======================================================================
* R-ivregress-1 · Stata 19 Base Reference Manual, [R] ivregress, Example 1: 2SLS estimator, hsng data
display as text _n "==== R-ivregress-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "hsng.dta" "https://www.stata-press.com/data/r19/hsng.dta"
if _rc file write gm26 "R-ivregress-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ivregress-1 step 0"
capture noisily ivregress 2sls rent pcturban (hsngval = faminc i.region)
gm26_save "R-ivregress-1" 0 `=_rc'

* ======================================================================
* R-ivregress-2 · Stata 19 Base Reference Manual, [R] ivregress, Example 2: LIML estimator, hsng data
display as text _n "==== R-ivregress-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "hsng.dta" "https://www.stata-press.com/data/r19/hsng.dta"
if _rc file write gm26 "R-ivregress-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ivregress-2 step 0"
capture noisily ivregress liml rent pcturban (hsngval = faminc i.region)
gm26_save "R-ivregress-2" 0 `=_rc'

* ======================================================================
* R-ivregress-3 · Stata 19 Base Reference Manual, [R] ivregress, Example 3: GMM estimator with a robust weight matrix, hsng data
display as text _n "==== R-ivregress-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "hsng.dta" "https://www.stata-press.com/data/r19/hsng.dta"
if _rc file write gm26 "R-ivregress-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ivregress-3 step 0"
capture noisily ivregress gmm rent pcturban (hsngval = faminc i.region), wmatrix(robust)
gm26_save "R-ivregress-3" 0 `=_rc'

* ======================================================================
* R-ivregress-4 · Stata 19 Base Reference Manual, [R] ivregress, Example 4: GMM estimator with a cluster weight matrix, nlswork data
display as text _n "==== R-ivregress-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork.dta" "https://www.stata-press.com/data/r19/nlswork.dta"
if _rc file write gm26 "R-ivregress-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ivregress-4 step 0"
capture noisily ivregress gmm ln_wage age c.age#c.age birth_yr grade (tenure = union wks_work msp), wmatrix(cluster idcode)
gm26_save "R-ivregress-4" 0 `=_rc'

* ======================================================================
* R-ivregress-5 · Stata 19 Base Reference Manual, [R] ivregress postestimation, Examples 1, 2 and 5: tests of endogeneity and of the overidentifying restrictions, hsng data
display as text _n "==== R-ivregress-5"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "hsng.dta" "https://www.stata-press.com/data/r19/hsng.dta"
if _rc file write gm26 "R-ivregress-5" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ivregress-5 step 0"
capture noisily ivregress 2sls rent pcturban (hsngval = faminc i.region)
gm26_save "R-ivregress-5" 0 `=_rc'
display as text _n "#### R-ivregress-5 step 1"
capture noisily estat endogenous
gm26_save "R-ivregress-5" 1 `=_rc'
display as text _n "#### R-ivregress-5 step 2"
capture noisily estat overid
gm26_save "R-ivregress-5" 2 `=_rc'
display as text _n "#### R-ivregress-5 step 3"
capture noisily ivregress 2sls rent pcturban (hsngval = faminc i.region), vce(robust)
gm26_save "R-ivregress-5" 3 `=_rc'
display as text _n "#### R-ivregress-5 step 4"
capture noisily estat endogenous
gm26_save "R-ivregress-5" 4 `=_rc'
display as text _n "#### R-ivregress-5 step 5"
capture noisily estat overid
gm26_save "R-ivregress-5" 5 `=_rc'

* ======================================================================
* R-ivregress-6 · Stata 19 Base Reference Manual, [R] ivregress postestimation, Examples 3 and 4: first-stage statistics with one and two endogenous regressors, hsng data
display as text _n "==== R-ivregress-6"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "hsng.dta" "https://www.stata-press.com/data/r19/hsng.dta"
if _rc file write gm26 "R-ivregress-6" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ivregress-6 step 0"
capture noisily ivregress 2sls rent pcturban (hsngval = faminc i.region)
gm26_save "R-ivregress-6" 0 `=_rc'
display as text _n "#### R-ivregress-6 step 1"
capture noisily estat firststage
gm26_save "R-ivregress-6" 1 `=_rc'
display as text _n "#### R-ivregress-6 step 2"
capture noisily ivregress 2sls rent pcturban (hsngval faminc = i.region popden)
gm26_save "R-ivregress-6" 2 `=_rc'
display as text _n "#### R-ivregress-6 step 3"
capture noisily estat firststage
gm26_save "R-ivregress-6" 3 `=_rc'

* ======================================================================
* R-ivregress-7 · Stata 19 Base Reference Manual, [R] ivregress, Clusters, with and without small, hsng data: Stata results stored with the tests of the Python package linearmodels 6.1 (tests/iv/results/stata-iv-housing-results.txt)
display as text _n "==== R-ivregress-7"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "hsng.dta" "https://www.stata-press.com/data/r19/hsng.dta"
if _rc file write gm26 "R-ivregress-7" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ivregress-7 step 0"
capture noisily ivregress 2sls rent pcturban (hsngval = faminc i.region), vce(cluster division)
gm26_save "R-ivregress-7" 0 `=_rc'
display as text _n "#### R-ivregress-7 step 1"
capture noisily ivregress 2sls rent pcturban (hsngval = faminc i.region), vce(cluster division) small
gm26_save "R-ivregress-7" 1 `=_rc'
display as text _n "#### R-ivregress-7 step 2"
capture noisily ivregress liml rent pcturban (hsngval = faminc i.region), vce(cluster division)
gm26_save "R-ivregress-7" 2 `=_rc'
display as text _n "#### R-ivregress-7 step 3"
capture noisily ivregress liml rent pcturban (hsngval = faminc i.region), vce(cluster division) small
gm26_save "R-ivregress-7" 3 `=_rc'
display as text _n "#### R-ivregress-7 step 4"
capture noisily ivregress gmm rent pcturban (hsngval = faminc i.region), wmatrix(cluster division)
gm26_save "R-ivregress-7" 4 `=_rc'
display as text _n "#### R-ivregress-7 step 5"
capture noisily ivregress gmm rent pcturban (hsngval = faminc i.region), wmatrix(cluster division) small
gm26_save "R-ivregress-7" 5 `=_rc'

* ======================================================================
* R-lroc-1 · Stata 19 Base Reference Manual, [R] lroc, Example 1: ROC curve after logistic, heart data
display as text _n "==== R-lroc-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "heart.dta" "https://www.stata-press.com/data/r19/heart.dta"
if _rc file write gm26 "R-lroc-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-lroc-1 step 0"
capture noisily logistic death i.site i.hcabg i.killip i.age
gm26_save "R-lroc-1" 0 `=_rc'
display as text _n "#### R-lroc-1 step 1"
capture noisily lroc
gm26_save "R-lroc-1" 1 `=_rc'

* ======================================================================
* R-margins-contrast-1 · Stata 19 Base Reference Manual, [R] margins, contrast, Example 1: margins r.sex, and margins sex group, contrast
display as text _n "==== R-margins-contrast-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "margex.dta" "https://www.stata-press.com/data/r19/margex.dta"
if _rc file write gm26 "R-margins-contrast-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-margins-contrast-1 step 0"
capture noisily logistic outcome i.sex i.group
gm26_save "R-margins-contrast-1" 0 `=_rc'
display as text _n "#### R-margins-contrast-1 step 1"
capture noisily margins r.sex
gm26_save "R-margins-contrast-1" 1 `=_rc'
display as text _n "#### R-margins-contrast-1 step 2"
capture noisily margins sex group, contrast
gm26_save "R-margins-contrast-1" 2 `=_rc'

* ======================================================================
* R-margins-contrast-2 · Stata 19 Base Reference Manual, [R] margins, contrast, Examples 2 to 4: margins r.agegroup, with over(group), over(r.group) and contrast(overjoint)
display as text _n "==== R-margins-contrast-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "margex.dta" "https://www.stata-press.com/data/r19/margex.dta"
if _rc file write gm26 "R-margins-contrast-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-margins-contrast-2 step 0"
capture noisily logistic outcome agegroup##group
gm26_save "R-margins-contrast-2" 0 `=_rc'
display as text _n "#### R-margins-contrast-2 step 1"
capture noisily margins r.agegroup
gm26_save "R-margins-contrast-2" 1 `=_rc'
display as text _n "#### R-margins-contrast-2 step 2"
capture noisily margins r.agegroup, over(group)
gm26_save "R-margins-contrast-2" 2 `=_rc'
display as text _n "#### R-margins-contrast-2 step 3"
capture noisily margins r.agegroup, over(r.group)
gm26_save "R-margins-contrast-2" 3 `=_rc'
display as text _n "#### R-margins-contrast-2 step 4"
capture noisily margins r.agegroup, over(group) contrast(overjoint)
gm26_save "R-margins-contrast-2" 4 `=_rc'
display as text _n "#### R-margins-contrast-2 step 5"
capture noisily margins agegroup, over(r.group) contrast(effects)
gm26_save "R-margins-contrast-2" 5 `=_rc'

* ======================================================================
* R-margins-contrast-3 · Stata 19 Base Reference Manual, [R] margins, contrast, Examples 5 and 6: margins r.agegroup, at(group=(1/3)), with contrast(atjoint) and contrast(atcontrast(r))
display as text _n "==== R-margins-contrast-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "margex.dta" "https://www.stata-press.com/data/r19/margex.dta"
if _rc file write gm26 "R-margins-contrast-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-margins-contrast-3 step 0"
capture noisily logistic outcome agegroup##group
gm26_save "R-margins-contrast-3" 0 `=_rc'
display as text _n "#### R-margins-contrast-3 step 1"
capture noisily margins r.agegroup, at(group=(1/3))
gm26_save "R-margins-contrast-3" 1 `=_rc'
display as text _n "#### R-margins-contrast-3 step 2"
capture noisily margins r.agegroup, at(group=(1/3)) contrast(atjoint)
gm26_save "R-margins-contrast-3" 2 `=_rc'
display as text _n "#### R-margins-contrast-3 step 3"
capture noisily margins r.agegroup, at(group=(1/3)) contrast(atcontrast(r))
gm26_save "R-margins-contrast-3" 3 `=_rc'

* ======================================================================
* R-tobit-1 · Stata 19 Base Reference Manual, [R] tobit, Example 1: tobit with a constant censoring limit, gpa data
display as text _n "==== R-tobit-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gpa.dta" "https://www.stata-press.com/data/r19/gpa.dta"
if _rc file write gm26 "R-tobit-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-tobit-1 step 0"
capture noisily tobit gpa2 hsgpa pincome program, ll
gm26_save "R-tobit-1" 0 `=_rc'

* ======================================================================
* R-tobit-2 · Stata 19 Base Reference Manual, [R] tobit, Example 2: tobit with ll(0) and margins of the censored outcome, mroz87 data ([R] tobit postestimation, example 1, for at())
display as text _n "==== R-tobit-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "mroz87.dta" "https://www.stata-press.com/data/r19/mroz87.dta"
if _rc file write gm26 "R-tobit-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-tobit-2 step 0"
capture noisily tobit whrs75 nwinc wedyrs wexper c.wexper#c.wexper wifeage kl6 k618, ll(0)
gm26_save "R-tobit-2" 0 `=_rc'
display as text _n "#### R-tobit-2 step 1"
capture noisily margins, dydx(wedyrs) predict(ystar(0,.))
gm26_save "R-tobit-2" 1 `=_rc'
display as text _n "#### R-tobit-2 step 2"
capture noisily margins, dydx(wedyrs) predict(ystar(0,.)) at(wedyrs=(8(1)17))
gm26_save "R-tobit-2" 2 `=_rc'

* ======================================================================
* S8-fw · frequency weights in the regression commands, and what comes after them
display as text _n "==== S8-fw"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S8-fw" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S8-fw step 0"
capture noisily regress y x1 i.gnum [fw=ord]
gm26_save "S8-fw" 0 `=_rc'
display as text _n "#### S8-fw step 1"
capture noisily regress, beta
gm26_save "S8-fw" 1 `=_rc'
display as text _n "#### S8-fw step 2"
capture noisily regress
gm26_save "S8-fw" 2 `=_rc'
display as text _n "#### S8-fw step 3"
capture noisily estat ic
gm26_save "S8-fw" 3 `=_rc'
display as text _n "#### S8-fw step 4"
capture noisily estat hettest
gm26_save "S8-fw" 4 `=_rc'
display as text _n "#### S8-fw step 5"
capture noisily estat ovtest
gm26_save "S8-fw" 5 `=_rc'
display as text _n "#### S8-fw step 6"
capture noisily estat vif
gm26_save "S8-fw" 6 `=_rc'
display as text _n "#### S8-fw step 7"
capture noisily estat szroeter x1
gm26_save "S8-fw" 7 `=_rc'
display as text _n "#### S8-fw step 8"
capture noisily estat imtest
gm26_save "S8-fw" 8 `=_rc'
display as text _n "#### S8-fw step 9"
capture noisily regress y x1 x2 [fw=ord], vce(hc3)
gm26_save "S8-fw" 9 `=_rc'
display as text _n "#### S8-fw step 10"
capture noisily regress y x1 x2 [fw=ord], vce(cluster id)
gm26_save "S8-fw" 10 `=_rc'
display as text _n "#### S8-fw step 11"
capture noisily logit bin x1 [fw=cnt], or nolog
gm26_save "S8-fw" 11 `=_rc'
display as text _n "#### S8-fw step 12"
capture noisily logit
gm26_save "S8-fw" 12 `=_rc'
display as text _n "#### S8-fw step 13"
capture noisily logit, or
gm26_save "S8-fw" 13 `=_rc'
display as text _n "#### S8-fw step 14"
capture noisily estat gof
gm26_save "S8-fw" 14 `=_rc'
display as text _n "#### S8-fw step 15"
capture noisily estat classification
gm26_save "S8-fw" 15 `=_rc'
display as text _n "#### S8-fw step 16"
capture noisily logistic bin x1 [fw=cnt]
gm26_save "S8-fw" 16 `=_rc'
display as text _n "#### S8-fw step 17"
capture noisily logistic
gm26_save "S8-fw" 17 `=_rc'
display as text _n "#### S8-fw step 18"
capture noisily logistic, coef
gm26_save "S8-fw" 18 `=_rc'
display as text _n "#### S8-fw step 19"
capture noisily poisson cnt x1 [fw=ord], irr vce(robust) nolog
gm26_save "S8-fw" 19 `=_rc'
display as text _n "#### S8-fw step 20"
capture noisily poisson
gm26_save "S8-fw" 20 `=_rc'
display as text _n "#### S8-fw step 21"
capture noisily ologit ord x1 [fw=cnt], vce(cluster id) nolog
gm26_save "S8-fw" 21 `=_rc'

* ======================================================================
* S8-vif · the names estat vif gives to factor levels and interactions
display as text _n "==== S8-vif"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S8-vif" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S8-vif step 0"
capture noisily label define g 1 "Low" 2 "Middle group" 3 "A very long label here"
gm26_save "S8-vif" 0 `=_rc'
display as text _n "#### S8-vif step 1"
capture noisily label values gnum g
gm26_save "S8-vif" 1 `=_rc'
display as text _n "#### S8-vif step 2"
capture noisily regress y x1 i.gnum
gm26_save "S8-vif" 2 `=_rc'
display as text _n "#### S8-vif step 3"
capture noisily estat vif
gm26_save "S8-vif" 3 `=_rc'
display as text _n "#### S8-vif step 4"
capture noisily regress y c.x1##i.gnum
gm26_save "S8-vif" 4 `=_rc'
display as text _n "#### S8-vif step 5"
capture noisily estat vif
gm26_save "S8-vif" 5 `=_rc'
display as text _n "#### S8-vif step 6"
capture noisily regress y x1 x2 c.x1#c.x2
gm26_save "S8-vif" 6 `=_rc'
display as text _n "#### S8-vif step 7"
capture noisily estat vif
gm26_save "S8-vif" 7 `=_rc'
display as text _n "#### S8-vif step 8"
capture noisily estat vif, uncentered
gm26_save "S8-vif" 8 `=_rc'
display as text _n "#### S8-vif step 9"
capture noisily logit bin x1 x2, nolog
gm26_save "S8-vif" 9 `=_rc'
display as text _n "#### S8-vif step 10"
capture noisily estat vif
gm26_save "S8-vif" 10 `=_rc'

* ======================================================================
* S8-mlogit · mlogit: the base outcome with weights, headers, few clusters
display as text _n "==== S8-mlogit"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S8-mlogit" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S8-mlogit step 0"
capture noisily mlogit gnum x1 x2, vce(robust) nolog
gm26_save "S8-mlogit" 0 `=_rc'
display as text _n "#### S8-mlogit step 1"
capture noisily mlogit, rrr
gm26_save "S8-mlogit" 1 `=_rc'
display as text _n "#### S8-mlogit step 2"
capture noisily mlogit
gm26_save "S8-mlogit" 2 `=_rc'
display as text _n "#### S8-mlogit step 3"
capture noisily mlogit gnum x1 x2, vce(cluster id) nolog
gm26_save "S8-mlogit" 3 `=_rc'
display as text _n "#### S8-mlogit step 4"
capture noisily test x1
gm26_save "S8-mlogit" 4 `=_rc'
display as text _n "#### S8-mlogit step 5"
capture noisily test [2]x1 = [3]x1
gm26_save "S8-mlogit" 5 `=_rc'
display as text _n "#### S8-mlogit step 6"
capture noisily lincom [2]x1 - [3]x1
gm26_save "S8-mlogit" 6 `=_rc'
display as text _n "#### S8-mlogit step 7"
capture noisily margins, dydx(x1)
gm26_save "S8-mlogit" 7 `=_rc'
display as text _n "#### S8-mlogit step 8"
capture noisily margins, dydx(x1) predict(outcome(2))
gm26_save "S8-mlogit" 8 `=_rc'
display as text _n "#### S8-mlogit step 9"
capture noisily estat ic
gm26_save "S8-mlogit" 9 `=_rc'
display as text _n "#### S8-mlogit step 10"
capture noisily mlogit gnum x1 x2, vce(opg) nolog
gm26_save "S8-mlogit" 10 `=_rc'
display as text _n "#### S8-mlogit step 11"
capture noisily mlogit gnum x1 x2 y2 i.bin, vce(cluster strata) nolog
gm26_save "S8-mlogit" 11 `=_rc'
display as text _n "#### S8-mlogit step 12"
capture noisily mlogit gnum, nolog
gm26_save "S8-mlogit" 12 `=_rc'
display as text _n "#### S8-mlogit step 13"
capture noisily generate wb = cond(ord == 3, 2, 1)
gm26_save "S8-mlogit" 13 `=_rc'
display as text _n "#### S8-mlogit step 14"
capture noisily mlogit ord x1, nolog
gm26_save "S8-mlogit" 14 `=_rc'
display as text _n "#### S8-mlogit step 15"
capture noisily mlogit ord x1 [pw=wb], nolog
gm26_save "S8-mlogit" 15 `=_rc'
display as text _n "#### S8-mlogit step 16"
capture noisily mlogit ord x1 [iw=wb], nolog
gm26_save "S8-mlogit" 16 `=_rc'
display as text _n "#### S8-mlogit step 17"
capture noisily mlogit ord x1 [fw=wb], nolog
gm26_save "S8-mlogit" 17 `=_rc'
display as text _n "#### S8-mlogit step 18"
capture noisily mlogit gnum x1 [pw=w], nolog
gm26_save "S8-mlogit" 18 `=_rc'
display as text _n "#### S8-mlogit step 19"
capture noisily mlogit gnum x1 [aw=w], nolog
gm26_save "S8-mlogit" 19 `=_rc'
display as text _n "#### S8-mlogit step 20"
capture noisily estimates store m1
gm26_save "S8-mlogit" 20 `=_rc'
display as text _n "#### S8-mlogit step 21"
capture noisily estimates table m1, stats(N ll) star
gm26_save "S8-mlogit" 21 `=_rc'
display as text _n "#### S8-mlogit step 22"
capture noisily ereturn list
gm26_save "S8-mlogit" 22 `=_rc'

* ======================================================================
* S8-mlogit-svy · svy: mlogit
display as text _n "==== S8-mlogit-svy"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S8-mlogit-svy" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S8-mlogit-svy step 0"
capture noisily svyset psu [pw=w], strata(strata)
gm26_save "S8-mlogit-svy" 0 `=_rc'
display as text _n "#### S8-mlogit-svy step 1"
capture noisily svy: mlogit gnum x1 x2
gm26_save "S8-mlogit-svy" 1 `=_rc'
display as text _n "#### S8-mlogit-svy step 2"
capture noisily test x1
gm26_save "S8-mlogit-svy" 2 `=_rc'
display as text _n "#### S8-mlogit-svy step 3"
capture noisily margins, dydx(x1) predict(outcome(1))
gm26_save "S8-mlogit-svy" 3 `=_rc'
display as text _n "#### S8-mlogit-svy step 4"
capture noisily svy, subpop(bin): mlogit gnum x1 x2, rrr
gm26_save "S8-mlogit-svy" 4 `=_rc'
display as text _n "#### S8-mlogit-svy step 5"
capture noisily svy: tobit y x1 x2, ll(6)
gm26_save "S8-mlogit-svy" 5 `=_rc'

* ======================================================================
* S8-iv-head · ivregress: the header with noconstant, small and a negative R-squared; first
display as text _n "==== S8-iv-head"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S8-iv-head" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S8-iv-head step 0"
capture noisily ivregress 2sls y x1 (x2 = y2 prob i.gnum)
gm26_save "S8-iv-head" 0 `=_rc'
display as text _n "#### S8-iv-head step 1"
capture noisily ivregress 2sls y x1 (x2 = y2 prob i.gnum), small
gm26_save "S8-iv-head" 1 `=_rc'
display as text _n "#### S8-iv-head step 2"
capture noisily ivregress 2sls y x1 (x2 = y2 prob i.gnum), noconstant
gm26_save "S8-iv-head" 2 `=_rc'
display as text _n "#### S8-iv-head step 3"
capture noisily ivregress 2sls y x1 (x2 = y2 prob i.gnum), noconstant small
gm26_save "S8-iv-head" 3 `=_rc'
display as text _n "#### S8-iv-head step 4"
capture noisily ivregress liml y x1 (x2 = y2 prob i.gnum)
gm26_save "S8-iv-head" 4 `=_rc'
display as text _n "#### S8-iv-head step 5"
capture noisily ivregress liml y x1 (x2 = y2 prob i.gnum), small vce(robust)
gm26_save "S8-iv-head" 5 `=_rc'
display as text _n "#### S8-iv-head step 6"
capture noisily ivregress 2sls y x1 (x2 = y2 prob i.gnum), first
gm26_save "S8-iv-head" 6 `=_rc'
display as text _n "#### S8-iv-head step 7"
capture noisily ivregress 2sls y x1 (x2 = y2 prob i.gnum), vce(cluster id) small first
gm26_save "S8-iv-head" 7 `=_rc'
display as text _n "#### S8-iv-head step 8"
capture noisily ivregress 2sls y (x1 x2 = y2 prob t), first small
gm26_save "S8-iv-head" 8 `=_rc'
display as text _n "#### S8-iv-head step 9"
capture noisily ivregress gmm y x1 (x2 = y2 prob i.gnum)
gm26_save "S8-iv-head" 9 `=_rc'
display as text _n "#### S8-iv-head step 10"
capture noisily ivregress gmm y x1 (x2 = y2 prob i.gnum), wmatrix(cluster id) small
gm26_save "S8-iv-head" 10 `=_rc'
display as text _n "#### S8-iv-head step 11"
capture noisily ivregress gmm y x1 (x2 = y2 prob i.gnum), wmatrix(unadjusted) noconstant
gm26_save "S8-iv-head" 11 `=_rc'
display as text _n "#### S8-iv-head step 12"
capture noisily ivregress gmm y x1 (x2 = y2 prob i.gnum), wmatrix(unadjusted) vce(robust) noconstant small
gm26_save "S8-iv-head" 12 `=_rc'
display as text _n "#### S8-iv-head step 13"
capture noisily ivregress gmm y x1 (x2 = y2 prob i.gnum), vce(cluster id)
gm26_save "S8-iv-head" 13 `=_rc'
display as text _n "#### S8-iv-head step 14"
capture noisily ivregress
gm26_save "S8-iv-head" 14 `=_rc'
display as text _n "#### S8-iv-head step 15"
capture noisily ivregress, level(90)
gm26_save "S8-iv-head" 15 `=_rc'
display as text _n "#### S8-iv-head step 16"
capture noisily rename id a_long_cluster_name_here
gm26_save "S8-iv-head" 16 `=_rc'
display as text _n "#### S8-iv-head step 17"
capture noisily ivregress gmm y x1 (x2 = y2 prob i.gnum), wmatrix(cluster a_long_cluster_name_here)
gm26_save "S8-iv-head" 17 `=_rc'
display as text _n "#### S8-iv-head step 18"
capture noisily ivregress gmm y x1 (x2 = y2 prob i.gnum), wmatrix(cluster a_long_cluster_name_here) noconstant
gm26_save "S8-iv-head" 18 `=_rc'

* ======================================================================
* S8-iv-post · tests, predictions, margins and stored results after ivregress
display as text _n "==== S8-iv-post"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S8-iv-post" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S8-iv-post step 0"
capture noisily ivregress 2sls y x1 (x2 = y2 prob i.gnum)
gm26_save "S8-iv-post" 0 `=_rc'
display as text _n "#### S8-iv-post step 1"
capture noisily estat endogenous
gm26_save "S8-iv-post" 1 `=_rc'
display as text _n "#### S8-iv-post step 2"
capture noisily estat endogenous x2
gm26_save "S8-iv-post" 2 `=_rc'
display as text _n "#### S8-iv-post step 3"
capture noisily estat firststage
gm26_save "S8-iv-post" 3 `=_rc'
display as text _n "#### S8-iv-post step 4"
capture noisily estat firststage, all
gm26_save "S8-iv-post" 4 `=_rc'
display as text _n "#### S8-iv-post step 5"
capture noisily estat overid
gm26_save "S8-iv-post" 5 `=_rc'
display as text _n "#### S8-iv-post step 6"
capture noisily estat vif
gm26_save "S8-iv-post" 6 `=_rc'
display as text _n "#### S8-iv-post step 7"
capture noisily estat ic
gm26_save "S8-iv-post" 7 `=_rc'
display as text _n "#### S8-iv-post step 8"
capture noisily estat hettest
gm26_save "S8-iv-post" 8 `=_rc'
display as text _n "#### S8-iv-post step 9"
capture noisily estat summarize
gm26_save "S8-iv-post" 9 `=_rc'
display as text _n "#### S8-iv-post step 10"
capture noisily test x2
gm26_save "S8-iv-post" 10 `=_rc'
display as text _n "#### S8-iv-post step 11"
capture noisily test x1 x2
gm26_save "S8-iv-post" 11 `=_rc'
display as text _n "#### S8-iv-post step 12"
capture noisily testparm x*
gm26_save "S8-iv-post" 12 `=_rc'
display as text _n "#### S8-iv-post step 13"
capture noisily lincom x1 + x2
gm26_save "S8-iv-post" 13 `=_rc'
display as text _n "#### S8-iv-post step 14"
capture noisily nlcom _b[x1]/_b[x2]
gm26_save "S8-iv-post" 14 `=_rc'
display as text _n "#### S8-iv-post step 15"
capture noisily margins, dydx(*)
gm26_save "S8-iv-post" 15 `=_rc'
display as text _n "#### S8-iv-post step 16"
capture noisily margins, at(x2=(0 2))
gm26_save "S8-iv-post" 16 `=_rc'
display as text _n "#### S8-iv-post step 17"
capture noisily margins, dydx(x2) predict(pr(6,.))
gm26_save "S8-iv-post" 17 `=_rc'
display as text _n "#### S8-iv-post step 18"
capture noisily ereturn list
gm26_save "S8-iv-post" 18 `=_rc'
display as text _n "#### S8-iv-post step 19"
capture noisily predict a
gm26_save "S8-iv-post" 19 `=_rc'
display as text _n "#### S8-iv-post step 20"
capture noisily predict r, residuals
gm26_save "S8-iv-post" 20 `=_rc'
display as text _n "#### S8-iv-post step 21"
capture noisily predict s, stdp
gm26_save "S8-iv-post" 21 `=_rc'
display as text _n "#### S8-iv-post step 22"
capture noisily predict f, stdf
gm26_save "S8-iv-post" 22 `=_rc'
display as text _n "#### S8-iv-post step 23"
capture noisily describe a r s f
gm26_save "S8-iv-post" 23 `=_rc'
display as text _n "#### S8-iv-post step 24"
capture noisily summarize a r s f
gm26_save "S8-iv-post" 24 `=_rc'
display as text _n "#### S8-iv-post step 25"
capture noisily estimates store iv
gm26_save "S8-iv-post" 25 `=_rc'
display as text _n "#### S8-iv-post step 26"
capture noisily regress y x1 x2
gm26_save "S8-iv-post" 26 `=_rc'
display as text _n "#### S8-iv-post step 27"
capture noisily estimates store ols
gm26_save "S8-iv-post" 27 `=_rc'
display as text _n "#### S8-iv-post step 28"
capture noisily hausman iv ols
gm26_save "S8-iv-post" 28 `=_rc'
display as text _n "#### S8-iv-post step 29"
capture noisily hausman iv ols, sigmamore
gm26_save "S8-iv-post" 29 `=_rc'
display as text _n "#### S8-iv-post step 30"
capture noisily estimates table iv ols, stats(N r2 r2_a rmse) se
gm26_save "S8-iv-post" 30 `=_rc'
display as text _n "#### S8-iv-post step 31"
capture noisily ivregress 2sls y x1 (x2 = y2 prob i.gnum), small
gm26_save "S8-iv-post" 31 `=_rc'
display as text _n "#### S8-iv-post step 32"
capture noisily test x2
gm26_save "S8-iv-post" 32 `=_rc'
display as text _n "#### S8-iv-post step 33"
capture noisily margins, dydx(*)
gm26_save "S8-iv-post" 33 `=_rc'

* ======================================================================
* S8-iv-estat · estat endogenous, firststage and overid after each kind of model
display as text _n "==== S8-iv-estat"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S8-iv-estat" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S8-iv-estat step 0"
capture noisily ivregress 2sls y x1 (x2 = y2 prob i.gnum), vce(robust)
gm26_save "S8-iv-estat" 0 `=_rc'
display as text _n "#### S8-iv-estat step 1"
capture noisily estat endogenous
gm26_save "S8-iv-estat" 1 `=_rc'
display as text _n "#### S8-iv-estat step 2"
capture noisily estat firststage
gm26_save "S8-iv-estat" 2 `=_rc'
display as text _n "#### S8-iv-estat step 3"
capture noisily estat firststage, forcenonrobust
gm26_save "S8-iv-estat" 3 `=_rc'
display as text _n "#### S8-iv-estat step 4"
capture noisily estat overid
gm26_save "S8-iv-estat" 4 `=_rc'
display as text _n "#### S8-iv-estat step 5"
capture noisily ivregress 2sls y x1 (x2 = y2 prob i.gnum), vce(cluster id)
gm26_save "S8-iv-estat" 5 `=_rc'
display as text _n "#### S8-iv-estat step 6"
capture noisily estat endogenous
gm26_save "S8-iv-estat" 6 `=_rc'
display as text _n "#### S8-iv-estat step 7"
capture noisily estat firststage
gm26_save "S8-iv-estat" 7 `=_rc'
display as text _n "#### S8-iv-estat step 8"
capture noisily estat overid
gm26_save "S8-iv-estat" 8 `=_rc'
display as text _n "#### S8-iv-estat step 9"
capture noisily ivregress liml y x1 (x2 = y2 prob i.gnum)
gm26_save "S8-iv-estat" 9 `=_rc'
display as text _n "#### S8-iv-estat step 10"
capture noisily estat endogenous
gm26_save "S8-iv-estat" 10 `=_rc'
display as text _n "#### S8-iv-estat step 11"
capture noisily estat firststage
gm26_save "S8-iv-estat" 11 `=_rc'
display as text _n "#### S8-iv-estat step 12"
capture noisily estat overid
gm26_save "S8-iv-estat" 12 `=_rc'
display as text _n "#### S8-iv-estat step 13"
capture noisily ivregress liml y x1 (x2 = y2 prob i.gnum), vce(robust)
gm26_save "S8-iv-estat" 13 `=_rc'
display as text _n "#### S8-iv-estat step 14"
capture noisily estat overid
gm26_save "S8-iv-estat" 14 `=_rc'
display as text _n "#### S8-iv-estat step 15"
capture noisily ivregress gmm y x1 (x2 = y2 prob i.gnum)
gm26_save "S8-iv-estat" 15 `=_rc'
display as text _n "#### S8-iv-estat step 16"
capture noisily estat endogenous
gm26_save "S8-iv-estat" 16 `=_rc'
display as text _n "#### S8-iv-estat step 17"
capture noisily estat endogenous x2
gm26_save "S8-iv-estat" 17 `=_rc'
display as text _n "#### S8-iv-estat step 18"
capture noisily estat firststage
gm26_save "S8-iv-estat" 18 `=_rc'
display as text _n "#### S8-iv-estat step 19"
capture noisily estat overid
gm26_save "S8-iv-estat" 19 `=_rc'
display as text _n "#### S8-iv-estat step 20"
capture noisily ivregress gmm y x1 (x2 = y2 prob i.gnum), wmatrix(cluster id)
gm26_save "S8-iv-estat" 20 `=_rc'
display as text _n "#### S8-iv-estat step 21"
capture noisily estat endogenous
gm26_save "S8-iv-estat" 21 `=_rc'
display as text _n "#### S8-iv-estat step 22"
capture noisily estat firststage
gm26_save "S8-iv-estat" 22 `=_rc'
display as text _n "#### S8-iv-estat step 23"
capture noisily estat overid
gm26_save "S8-iv-estat" 23 `=_rc'
display as text _n "#### S8-iv-estat step 24"
capture noisily ivregress 2sls y x1 (x2 = y2)
gm26_save "S8-iv-estat" 24 `=_rc'
display as text _n "#### S8-iv-estat step 25"
capture noisily estat overid
gm26_save "S8-iv-estat" 25 `=_rc'
display as text _n "#### S8-iv-estat step 26"
capture noisily estat firststage
gm26_save "S8-iv-estat" 26 `=_rc'
display as text _n "#### S8-iv-estat step 27"
capture noisily ivregress 2sls y i.gnum (x1 x2 = y2 prob t cnt)
gm26_save "S8-iv-estat" 27 `=_rc'
display as text _n "#### S8-iv-estat step 28"
capture noisily estat endogenous
gm26_save "S8-iv-estat" 28 `=_rc'
display as text _n "#### S8-iv-estat step 29"
capture noisily estat endogenous x2
gm26_save "S8-iv-estat" 29 `=_rc'
display as text _n "#### S8-iv-estat step 30"
capture noisily estat firststage
gm26_save "S8-iv-estat" 30 `=_rc'
display as text _n "#### S8-iv-estat step 31"
capture noisily ivregress 2sls y i.gnum (x1 x2 = y2 prob t cnt), noconstant
gm26_save "S8-iv-estat" 31 `=_rc'
display as text _n "#### S8-iv-estat step 32"
capture noisily estat firststage
gm26_save "S8-iv-estat" 32 `=_rc'
display as text _n "#### S8-iv-estat step 33"
capture noisily estat endogenous
gm26_save "S8-iv-estat" 33 `=_rc'
display as text _n "#### S8-iv-estat step 34"
capture noisily estat overid
gm26_save "S8-iv-estat" 34 `=_rc'

* ======================================================================
* S8-iv-msg · what ivregress says about lists that cannot be right, and options the calculator does not have yet
display as text _n "==== S8-iv-msg"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S8-iv-msg" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S8-iv-msg step 0"
capture noisily ivregress 2sls y x1 (x1 = y2)
gm26_save "S8-iv-msg" 0 `=_rc'
display as text _n "#### S8-iv-msg step 1"
capture noisily ivregress 2sls y x1 (x1 x2 = y2 prob)
gm26_save "S8-iv-msg" 1 `=_rc'
display as text _n "#### S8-iv-msg step 2"
capture noisily ivregress 2sls y x1 (x2 = x1)
gm26_save "S8-iv-msg" 2 `=_rc'
display as text _n "#### S8-iv-msg step 3"
capture noisily ivregress 2sls y x1 (x2 = x2 y2)
gm26_save "S8-iv-msg" 3 `=_rc'
display as text _n "#### S8-iv-msg step 4"
capture noisily ivregress 2sls y x1 (y = y2)
gm26_save "S8-iv-msg" 4 `=_rc'
display as text _n "#### S8-iv-msg step 5"
capture noisily ivregress 2sls y (x1 x2 = y2)
gm26_save "S8-iv-msg" 5 `=_rc'
display as text _n "#### S8-iv-msg step 6"
capture noisily ivregress 2sls y x1 x2
gm26_save "S8-iv-msg" 6 `=_rc'
display as text _n "#### S8-iv-msg step 7"
capture noisily ivregress 2sls y x1 ( = y2)
gm26_save "S8-iv-msg" 7 `=_rc'
display as text _n "#### S8-iv-msg step 8"
capture noisily ivregress y x1 (x2 = y2)
gm26_save "S8-iv-msg" 8 `=_rc'
display as text _n "#### S8-iv-msg step 9"
capture noisily ivregress ols y x1 (x2 = y2)
gm26_save "S8-iv-msg" 9 `=_rc'
display as text _n "#### S8-iv-msg step 10"
capture noisily generate double y2b = 2*y2
gm26_save "S8-iv-msg" 10 `=_rc'
display as text _n "#### S8-iv-msg step 11"
capture noisily generate double x1b = 3*x1
gm26_save "S8-iv-msg" 11 `=_rc'
display as text _n "#### S8-iv-msg step 12"
capture noisily ivregress 2sls y x1 (x2 = y2 y2b)
gm26_save "S8-iv-msg" 12 `=_rc'
display as text _n "#### S8-iv-msg step 13"
capture noisily estat overid
gm26_save "S8-iv-msg" 13 `=_rc'
display as text _n "#### S8-iv-msg step 14"
capture noisily ivregress 2sls y x1 x1b (x2 = y2)
gm26_save "S8-iv-msg" 14 `=_rc'
display as text _n "#### S8-iv-msg step 15"
capture noisily ivregress 2sls y x1 (x2 x1b = y2 prob)
gm26_save "S8-iv-msg" 15 `=_rc'
display as text _n "#### S8-iv-msg step 16"
capture noisily ivregress 2sls y x1 (x2 = y2 prob i.gnum), igmm
gm26_save "S8-iv-msg" 16 `=_rc'
display as text _n "#### S8-iv-msg step 17"
capture noisily ivregress gmm y x1 (x2 = y2 prob i.gnum), igmm
gm26_save "S8-iv-msg" 17 `=_rc'
display as text _n "#### S8-iv-msg step 18"
capture noisily ivregress gmm y x1 (x2 = y2 prob i.gnum), center
gm26_save "S8-iv-msg" 18 `=_rc'
display as text _n "#### S8-iv-msg step 19"
capture noisily tsset t
gm26_save "S8-iv-msg" 19 `=_rc'
display as text _n "#### S8-iv-msg step 20"
capture noisily ivregress 2sls y x1 (x2 = y2 prob i.gnum), vce(hac nwest 2)
gm26_save "S8-iv-msg" 20 `=_rc'
display as text _n "#### S8-iv-msg step 21"
capture noisily ivregress gmm y x1 (x2 = y2 prob i.gnum), wmatrix(hac bartlett 3)
gm26_save "S8-iv-msg" 21 `=_rc'

* ======================================================================
* S8-iv-weights · weights in ivregress
display as text _n "==== S8-iv-weights"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S8-iv-weights" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S8-iv-weights step 0"
capture noisily ivregress 2sls y x1 (x2 = y2 prob) [aw=w]
gm26_save "S8-iv-weights" 0 `=_rc'
display as text _n "#### S8-iv-weights step 1"
capture noisily estat firststage
gm26_save "S8-iv-weights" 1 `=_rc'
display as text _n "#### S8-iv-weights step 2"
capture noisily estat endogenous
gm26_save "S8-iv-weights" 2 `=_rc'
display as text _n "#### S8-iv-weights step 3"
capture noisily estat endogenous, forceweights
gm26_save "S8-iv-weights" 3 `=_rc'
display as text _n "#### S8-iv-weights step 4"
capture noisily estat overid
gm26_save "S8-iv-weights" 4 `=_rc'
display as text _n "#### S8-iv-weights step 5"
capture noisily estat overid, forceweights
gm26_save "S8-iv-weights" 5 `=_rc'
display as text _n "#### S8-iv-weights step 6"
capture noisily ivregress 2sls y x1 (x2 = y2 prob) [pw=w]
gm26_save "S8-iv-weights" 6 `=_rc'
display as text _n "#### S8-iv-weights step 7"
capture noisily estat firststage
gm26_save "S8-iv-weights" 7 `=_rc'
display as text _n "#### S8-iv-weights step 8"
capture noisily estat endogenous
gm26_save "S8-iv-weights" 8 `=_rc'
display as text _n "#### S8-iv-weights step 9"
capture noisily ivregress 2sls y x1 (x2 = y2 prob) [fw=ord], small
gm26_save "S8-iv-weights" 9 `=_rc'
display as text _n "#### S8-iv-weights step 10"
capture noisily estat firststage
gm26_save "S8-iv-weights" 10 `=_rc'
display as text _n "#### S8-iv-weights step 11"
capture noisily estat endogenous
gm26_save "S8-iv-weights" 11 `=_rc'
display as text _n "#### S8-iv-weights step 12"
capture noisily estat overid
gm26_save "S8-iv-weights" 12 `=_rc'
display as text _n "#### S8-iv-weights step 13"
capture noisily ivregress 2sls y x1 (x2 = y2 prob) [iw=w]
gm26_save "S8-iv-weights" 13 `=_rc'
display as text _n "#### S8-iv-weights step 14"
capture noisily ivregress 2sls y x1 (x2 = y2 prob) [w=w]
gm26_save "S8-iv-weights" 14 `=_rc'
display as text _n "#### S8-iv-weights step 15"
capture noisily ivregress gmm y x1 (x2 = y2 prob) [aw=w]
gm26_save "S8-iv-weights" 15 `=_rc'
display as text _n "#### S8-iv-weights step 16"
capture noisily ivregress liml y x1 (x2 = y2 prob) [pw=w]
gm26_save "S8-iv-weights" 16 `=_rc'

* ======================================================================
* S8-iv-panel · ivregress with lags, clusters and a factor
display as text _n "==== S8-iv-panel"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_countries.csv" ""
if _rc file write gm26 "S8-iv-panel" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S8-iv-panel step 0"
capture noisily xtset cid year
gm26_save "S8-iv-panel" 0 `=_rc'
display as text _n "#### S8-iv-panel step 1"
capture noisily ivregress 2sls turnout lgdp (L.trade = L2.trade democ), vce(cluster cid)
gm26_save "S8-iv-panel" 1 `=_rc'
display as text _n "#### S8-iv-panel step 2"
capture noisily estat firststage
gm26_save "S8-iv-panel" 2 `=_rc'
display as text _n "#### S8-iv-panel step 3"
capture noisily test L.trade
gm26_save "S8-iv-panel" 3 `=_rc'
display as text _n "#### S8-iv-panel step 4"
capture noisily ivregress 2sls turnout lgdp i.region (trade = L.trade democ), vce(cluster cid) small
gm26_save "S8-iv-panel" 4 `=_rc'
display as text _n "#### S8-iv-panel step 5"
capture noisily estat endogenous
gm26_save "S8-iv-panel" 5 `=_rc'
display as text _n "#### S8-iv-panel step 6"
capture noisily margins region
gm26_save "S8-iv-panel" 6 `=_rc'

* ======================================================================
* S8-tobit · tobit: results, tests, predictions and margins
display as text _n "==== S8-tobit"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S8-tobit" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S8-tobit step 0"
capture noisily tobit y x1 x2, ll(6)
gm26_save "S8-tobit" 0 `=_rc'
display as text _n "#### S8-tobit step 1"
capture noisily tobit, level(90)
gm26_save "S8-tobit" 1 `=_rc'
display as text _n "#### S8-tobit step 2"
capture noisily estat ic
gm26_save "S8-tobit" 2 `=_rc'
display as text _n "#### S8-tobit step 3"
capture noisily test x1 x2
gm26_save "S8-tobit" 3 `=_rc'
display as text _n "#### S8-tobit step 4"
capture noisily lincom x1 - x2
gm26_save "S8-tobit" 4 `=_rc'
display as text _n "#### S8-tobit step 5"
capture noisily ereturn list
gm26_save "S8-tobit" 5 `=_rc'
display as text _n "#### S8-tobit step 6"
capture noisily margins, dydx(*)
gm26_save "S8-tobit" 6 `=_rc'
display as text _n "#### S8-tobit step 7"
capture noisily margins, dydx(*) predict(ystar(6,.))
gm26_save "S8-tobit" 7 `=_rc'
display as text _n "#### S8-tobit step 8"
capture noisily margins, predict(e(6,.))
gm26_save "S8-tobit" 8 `=_rc'
display as text _n "#### S8-tobit step 9"
capture noisily margins, at(x1=(2 4 6)) predict(pr(6,.))
gm26_save "S8-tobit" 9 `=_rc'
display as text _n "#### S8-tobit step 10"
capture noisily predict a
gm26_save "S8-tobit" 10 `=_rc'
display as text _n "#### S8-tobit step 11"
capture noisily predict b, ystar(6,.)
gm26_save "S8-tobit" 11 `=_rc'
display as text _n "#### S8-tobit step 12"
capture noisily predict c, e(6,.)
gm26_save "S8-tobit" 12 `=_rc'
display as text _n "#### S8-tobit step 13"
capture noisily predict d, pr(6,.)
gm26_save "S8-tobit" 13 `=_rc'
display as text _n "#### S8-tobit step 14"
capture noisily predict e1, stdp
gm26_save "S8-tobit" 14 `=_rc'
display as text _n "#### S8-tobit step 15"
capture noisily describe a b c d e1
gm26_save "S8-tobit" 15 `=_rc'
display as text _n "#### S8-tobit step 16"
capture noisily summarize a b c d e1
gm26_save "S8-tobit" 16 `=_rc'
display as text _n "#### S8-tobit step 17"
capture noisily estimates store t1
gm26_save "S8-tobit" 17 `=_rc'
display as text _n "#### S8-tobit step 18"
capture noisily tobit y x1, ll(6) nolog
gm26_save "S8-tobit" 18 `=_rc'
display as text _n "#### S8-tobit step 19"
capture noisily lrtest t1
gm26_save "S8-tobit" 19 `=_rc'
display as text _n "#### S8-tobit step 20"
capture noisily estimates table t1, stats(N ll)
gm26_save "S8-tobit" 20 `=_rc'

* ======================================================================
* S8-tobit-kinds · tobit: limits, errors, weights and headers
display as text _n "==== S8-tobit-kinds"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S8-tobit-kinds" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S8-tobit-kinds step 0"
capture noisily tobit y x1 x2, ll(5) ul(9) nolog
gm26_save "S8-tobit-kinds" 0 `=_rc'
display as text _n "#### S8-tobit-kinds step 1"
capture noisily tobit y x1 x2, ll(5) ul(9) nolog vce(robust)
gm26_save "S8-tobit-kinds" 1 `=_rc'
display as text _n "#### S8-tobit-kinds step 2"
capture noisily tobit y x1 x2, ll(5) ul(9) nolog vce(cluster id)
gm26_save "S8-tobit-kinds" 2 `=_rc'
display as text _n "#### S8-tobit-kinds step 3"
capture noisily test x1 x2
gm26_save "S8-tobit-kinds" 3 `=_rc'
display as text _n "#### S8-tobit-kinds step 4"
capture noisily tobit y x1 x2 y2 i.gnum, ll(5) nolog vce(cluster strata)
gm26_save "S8-tobit-kinds" 4 `=_rc'
display as text _n "#### S8-tobit-kinds step 5"
capture noisily tobit y x1 x2, ll(6) noconstant nolog
gm26_save "S8-tobit-kinds" 5 `=_rc'
display as text _n "#### S8-tobit-kinds step 6"
capture noisily tobit y x1 i.gnum, ll nolog
gm26_save "S8-tobit-kinds" 6 `=_rc'
display as text _n "#### S8-tobit-kinds step 7"
capture noisily tobit y x1 i.gnum, ul nolog
gm26_save "S8-tobit-kinds" 7 `=_rc'
display as text _n "#### S8-tobit-kinds step 8"
capture noisily tobit y x1, nolog
gm26_save "S8-tobit-kinds" 8 `=_rc'
display as text _n "#### S8-tobit-kinds step 9"
capture noisily tobit y, ll(6) nolog
gm26_save "S8-tobit-kinds" 9 `=_rc'
display as text _n "#### S8-tobit-kinds step 10"
capture noisily tobit y x1 [fw=ord], ll(6) nolog
gm26_save "S8-tobit-kinds" 10 `=_rc'
display as text _n "#### S8-tobit-kinds step 11"
capture noisily tobit y x1 [aw=w], ll(6) nolog
gm26_save "S8-tobit-kinds" 11 `=_rc'
display as text _n "#### S8-tobit-kinds step 12"
capture noisily tobit y x1 [pw=w], ll(6) nolog
gm26_save "S8-tobit-kinds" 12 `=_rc'
display as text _n "#### S8-tobit-kinds step 13"
capture noisily tobit y x1 [iw=w], ll(6) nolog
gm26_save "S8-tobit-kinds" 13 `=_rc'
display as text _n "#### S8-tobit-kinds step 14"
capture noisily tobit y x1 [w=w], ll(6) nolog
gm26_save "S8-tobit-kinds" 14 `=_rc'
display as text _n "#### S8-tobit-kinds step 15"
capture noisily generate lo = 4 + gnum
gm26_save "S8-tobit-kinds" 15 `=_rc'
display as text _n "#### S8-tobit-kinds step 16"
capture noisily tobit y x1, ll(lo) nolog
gm26_save "S8-tobit-kinds" 16 `=_rc'
display as text _n "#### S8-tobit-kinds step 17"
capture noisily tobit y x1, ll(200)
gm26_save "S8-tobit-kinds" 17 `=_rc'
display as text _n "#### S8-tobit-kinds step 18"
capture noisily tobit y x1, ll(8) ul(5)
gm26_save "S8-tobit-kinds" 18 `=_rc'
display as text _n "#### S8-tobit-kinds step 19"
capture noisily generate a_very_long_outcome_name = y
gm26_save "S8-tobit-kinds" 19 `=_rc'
display as text _n "#### S8-tobit-kinds step 20"
capture noisily tobit a_very_long_outcome_name x1, ll(6) nolog
gm26_save "S8-tobit-kinds" 20 `=_rc'
display as text _n "#### S8-tobit-kinds step 21"
capture noisily generate middlelongname = y
gm26_save "S8-tobit-kinds" 21 `=_rc'
display as text _n "#### S8-tobit-kinds step 22"
capture noisily tobit middlelongname x1, ll(6) nolog
gm26_save "S8-tobit-kinds" 22 `=_rc'

* ======================================================================
* S8-tobit-exact · tobit with a strict tolerance: does Stata reach the numbers of R?
display as text _n "==== S8-tobit-exact"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "mroz87.dta" "https://www.stata-press.com/data/r19/mroz87.dta"
if _rc file write gm26 "S8-tobit-exact" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S8-tobit-exact step 0"
capture noisily tobit whrs75 nwinc wedyrs wexper c.wexper#c.wexper wifeage kl6 k618, ll(0)
gm26_save "S8-tobit-exact" 0 `=_rc'
display as text _n "#### S8-tobit-exact step 1"
capture noisily tobit whrs75 nwinc wedyrs wexper c.wexper#c.wexper wifeage kl6 k618, ll(0) nrtolerance(1e-12) tolerance(1e-12) ltolerance(1e-14)
gm26_save "S8-tobit-exact" 1 `=_rc'

* ======================================================================
* S8-classify · estat classification, estat gof, lroc, lsens and roctab with graph
display as text _n "==== S8-classify"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S8-classify" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S8-classify step 0"
capture noisily logit bin2 x1 x2, nolog
gm26_save "S8-classify" 0 `=_rc'
display as text _n "#### S8-classify step 1"
capture noisily estat classification
gm26_save "S8-classify" 1 `=_rc'
display as text _n "#### S8-classify step 2"
capture noisily estat classification, cutoff(.4)
gm26_save "S8-classify" 2 `=_rc'
display as text _n "#### S8-classify step 3"
capture noisily estat classification if gnum == 1
gm26_save "S8-classify" 3 `=_rc'
display as text _n "#### S8-classify step 4"
capture noisily estat classification, all
gm26_save "S8-classify" 4 `=_rc'
display as text _n "#### S8-classify step 5"
capture noisily estat gof
gm26_save "S8-classify" 5 `=_rc'
display as text _n "#### S8-classify step 6"
capture noisily estat gof, group(8)
gm26_save "S8-classify" 6 `=_rc'
display as text _n "#### S8-classify step 7"
capture noisily estat gof, group(10) table
gm26_save "S8-classify" 7 `=_rc'
display as text _n "#### S8-classify step 8"
capture noisily lroc, nograph
gm26_save "S8-classify" 8 `=_rc'
display as text _n "#### S8-classify step 9"
capture noisily return list
gm26_save "S8-classify" 9 `=_rc'
display as text _n "#### S8-classify step 10"
capture noisily lroc
gm26_save "S8-classify" 10 `=_rc'
display as text _n "#### S8-classify step 11"
capture noisily lroc if gnum == 2, nograph
gm26_save "S8-classify" 11 `=_rc'
display as text _n "#### S8-classify step 12"
capture noisily lsens, nograph genprob(p1) gensens(s1) genspec(s2)
gm26_save "S8-classify" 12 `=_rc'
display as text _n "#### S8-classify step 13"
capture noisily list p1 s1 s2 in 1/5
gm26_save "S8-classify" 13 `=_rc'
display as text _n "#### S8-classify step 14"
capture noisily probit bin2 x1 x2, nolog
gm26_save "S8-classify" 14 `=_rc'
display as text _n "#### S8-classify step 15"
capture noisily estat classification
gm26_save "S8-classify" 15 `=_rc'
display as text _n "#### S8-classify step 16"
capture noisily estat gof, group(10)
gm26_save "S8-classify" 16 `=_rc'
display as text _n "#### S8-classify step 17"
capture noisily lroc, nograph
gm26_save "S8-classify" 17 `=_rc'
display as text _n "#### S8-classify step 18"
capture noisily logit bin2 i.gnum, nolog
gm26_save "S8-classify" 18 `=_rc'
display as text _n "#### S8-classify step 19"
capture noisily estat gof
gm26_save "S8-classify" 19 `=_rc'
display as text _n "#### S8-classify step 20"
capture noisily estat gof, group(5)
gm26_save "S8-classify" 20 `=_rc'
display as text _n "#### S8-classify step 21"
capture noisily estat classification
gm26_save "S8-classify" 21 `=_rc'
display as text _n "#### S8-classify step 22"
capture noisily lroc, nograph
gm26_save "S8-classify" 22 `=_rc'
display as text _n "#### S8-classify step 23"
capture noisily logit bin2 x1, vce(robust) nolog
gm26_save "S8-classify" 23 `=_rc'
display as text _n "#### S8-classify step 24"
capture noisily estat gof
gm26_save "S8-classify" 24 `=_rc'
display as text _n "#### S8-classify step 25"
capture noisily logistic bin2 x1 [pw=w]
gm26_save "S8-classify" 25 `=_rc'
display as text _n "#### S8-classify step 26"
capture noisily estat gof
gm26_save "S8-classify" 26 `=_rc'
display as text _n "#### S8-classify step 27"
capture noisily estat classification
gm26_save "S8-classify" 27 `=_rc'
display as text _n "#### S8-classify step 28"
capture noisily lroc, nograph
gm26_save "S8-classify" 28 `=_rc'
display as text _n "#### S8-classify step 29"
capture noisily regress y x1
gm26_save "S8-classify" 29 `=_rc'
display as text _n "#### S8-classify step 30"
capture noisily lroc
gm26_save "S8-classify" 30 `=_rc'
display as text _n "#### S8-classify step 31"
capture noisily estat classification
gm26_save "S8-classify" 31 `=_rc'
display as text _n "#### S8-classify step 32"
capture noisily estat gof
gm26_save "S8-classify" 32 `=_rc'
display as text _n "#### S8-classify step 33"
capture noisily ologit ord x1, nolog
gm26_save "S8-classify" 33 `=_rc'
display as text _n "#### S8-classify step 34"
capture noisily lroc
gm26_save "S8-classify" 34 `=_rc'
display as text _n "#### S8-classify step 35"
capture noisily roctab bin2 prob, graph
gm26_save "S8-classify" 35 `=_rc'
display as text _n "#### S8-classify step 36"
capture noisily roctab bin2 prob, graph summary
gm26_save "S8-classify" 36 `=_rc'

* ======================================================================
* S8-expand · expand and clonevar: the order and the words of the messages
display as text _n "==== S8-expand"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S8-expand" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S8-expand step 0"
capture noisily generate k = cond(_n <= 3, _n - 2, cond(_n == 4, ., cond(_n == 5, 2.6, 1)))
gm26_save "S8-expand" 0 `=_rc'
display as text _n "#### S8-expand step 1"
capture noisily expand k
gm26_save "S8-expand" 1 `=_rc'
display as text _n "#### S8-expand step 2"
capture noisily count
gm26_save "S8-expand" 2 `=_rc'
display as text _n "#### S8-expand step 3"
capture noisily expand 2 if id == 1, generate(copy)
gm26_save "S8-expand" 3 `=_rc'
display as text _n "#### S8-expand step 4"
capture noisily tabulate copy
gm26_save "S8-expand" 4 `=_rc'
display as text _n "#### S8-expand step 5"
capture noisily list id time copy if id == 1
gm26_save "S8-expand" 5 `=_rc'
display as text _n "#### S8-expand step 6"
capture noisily expand 0
gm26_save "S8-expand" 6 `=_rc'
display as text _n "#### S8-expand step 7"
capture noisily expand 1
gm26_save "S8-expand" 7 `=_rc'
display as text _n "#### S8-expand step 8"
capture noisily expand 2 in 1/3
gm26_save "S8-expand" 8 `=_rc'
display as text _n "#### S8-expand step 9"
capture noisily expand
gm26_save "S8-expand" 9 `=_rc'
display as text _n "#### S8-expand step 10"
capture noisily expand grp
gm26_save "S8-expand" 10 `=_rc'
display as text _n "#### S8-expand step 11"
capture noisily expand 2, generate(id)
gm26_save "S8-expand" 11 `=_rc'
display as text _n "#### S8-expand step 12"
capture noisily expand 2.7 in 1
gm26_save "S8-expand" 12 `=_rc'
display as text _n "#### S8-expand step 13"
capture noisily label define L 1 "one" 2 "two" 3 "three"
gm26_save "S8-expand" 13 `=_rc'
display as text _n "#### S8-expand step 14"
capture noisily label values gnum L
gm26_save "S8-expand" 14 `=_rc'
display as text _n "#### S8-expand step 15"
capture noisily label variable gnum "Group"
gm26_save "S8-expand" 15 `=_rc'
display as text _n "#### S8-expand step 16"
capture noisily format gnum %5.0f
gm26_save "S8-expand" 16 `=_rc'
display as text _n "#### S8-expand step 17"
capture noisily clonevar g2 = gnum if gnum > 1
gm26_save "S8-expand" 17 `=_rc'
display as text _n "#### S8-expand step 18"
capture noisily describe gnum g2
gm26_save "S8-expand" 18 `=_rc'
display as text _n "#### S8-expand step 19"
capture noisily clonevar g2 = gnum
gm26_save "S8-expand" 19 `=_rc'
display as text _n "#### S8-expand step 20"
capture noisily clonevar g3 g4 = gnum
gm26_save "S8-expand" 20 `=_rc'
display as text _n "#### S8-expand step 21"
capture noisily clonevar g5 gnum
gm26_save "S8-expand" 21 `=_rc'
display as text _n "#### S8-expand step 22"
capture noisily clonevar s = grp
gm26_save "S8-expand" 22 `=_rc'
display as text _n "#### S8-expand step 23"
capture noisily describe s
gm26_save "S8-expand" 23 `=_rc'
display as text _n "#### S8-expand step 24"
capture noisily clonevar
gm26_save "S8-expand" 24 `=_rc'
display as text _n "#### S8-expand step 25"
capture noisily contract gnum bin
gm26_save "S8-expand" 25 `=_rc'
display as text _n "#### S8-expand step 26"
capture noisily list
gm26_save "S8-expand" 26 `=_rc'

* ======================================================================
* S8-labels · two codes with the same label
display as text _n "==== S8-labels"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S8-labels" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S8-labels step 0"
capture noisily label define L 1 "No" 2 "Yes" 3 "No" 4 "Maybe"
gm26_save "S8-labels" 0 `=_rc'
display as text _n "#### S8-labels step 1"
capture noisily label values ord L
gm26_save "S8-labels" 1 `=_rc'
display as text _n "#### S8-labels step 2"
capture noisily tabulate ord
gm26_save "S8-labels" 2 `=_rc'
display as text _n "#### S8-labels step 3"
capture noisily tabulate ord bin
gm26_save "S8-labels" 3 `=_rc'
display as text _n "#### S8-labels step 4"
capture noisily regress y i.ord
gm26_save "S8-labels" 4 `=_rc'
display as text _n "#### S8-labels step 5"
capture noisily margins ord
gm26_save "S8-labels" 5 `=_rc'
display as text _n "#### S8-labels step 6"
capture noisily margins, dydx(ord)
gm26_save "S8-labels" 6 `=_rc'
display as text _n "#### S8-labels step 7"
capture noisily pwcompare ord, effects
gm26_save "S8-labels" 7 `=_rc'
display as text _n "#### S8-labels step 8"
capture noisily contrast ord
gm26_save "S8-labels" 8 `=_rc'
display as text _n "#### S8-labels step 9"
capture noisily test 2.ord = 3.ord
gm26_save "S8-labels" 9 `=_rc'
display as text _n "#### S8-labels step 10"
capture noisily mlogit ord x1, nolog
gm26_save "S8-labels" 10 `=_rc'
display as text _n "#### S8-labels step 11"
capture noisily mlogit ord x1, baseoutcome(3) nolog
gm26_save "S8-labels" 11 `=_rc'
display as text _n "#### S8-labels step 12"
capture noisily test [No]x1
gm26_save "S8-labels" 12 `=_rc'
display as text _n "#### S8-labels step 13"
capture noisily anova y ord
gm26_save "S8-labels" 13 `=_rc'
display as text _n "#### S8-labels step 14"
capture noisily oneway y ord, tabulate bonferroni
gm26_save "S8-labels" 14 `=_rc'
display as text _n "#### S8-labels step 15"
capture noisily tabstat y, by(ord)
gm26_save "S8-labels" 15 `=_rc'
display as text _n "#### S8-labels step 16"
capture noisily bysort ord: summarize y
gm26_save "S8-labels" 16 `=_rc'
display as text _n "#### S8-labels step 17"
capture noisily mean y, over(ord)
gm26_save "S8-labels" 17 `=_rc'
display as text _n "#### S8-labels step 18"
capture noisily kwallis y, by(ord)
gm26_save "S8-labels" 18 `=_rc'
display as text _n "#### S8-labels step 19"
capture noisily ttest y if inlist(ord, 1, 3), by(ord)
gm26_save "S8-labels" 19 `=_rc'
display as text _n "#### S8-labels step 20"
capture noisily decode ord, generate(o)
gm26_save "S8-labels" 20 `=_rc'
display as text _n "#### S8-labels step 21"
capture noisily tabulate o
gm26_save "S8-labels" 21 `=_rc'
display as text _n "#### S8-labels step 22"
capture noisily ologit ord x1, nolog
gm26_save "S8-labels" 22 `=_rc'
display as text _n "#### S8-labels step 23"
capture noisily label define B 0 "Inferior" 1 "Anterior" 2 "Inferior"
gm26_save "S8-labels" 23 `=_rc'
display as text _n "#### S8-labels step 24"
capture noisily label values bin B
gm26_save "S8-labels" 24 `=_rc'
display as text _n "#### S8-labels step 25"
capture noisily regress y i.bin
gm26_save "S8-labels" 25 `=_rc'
display as text _n "#### S8-labels step 26"
capture noisily logit bin x1, nolog
gm26_save "S8-labels" 26 `=_rc'

* ======================================================================
* S8-w · which weight [w=x] is, command by command
display as text _n "==== S8-w"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S8-w" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S8-w step 0"
capture noisily summarize y [w=w]
gm26_save "S8-w" 0 `=_rc'
display as text _n "#### S8-w step 1"
capture noisily tabulate gnum [w=cnt]
gm26_save "S8-w" 1 `=_rc'
display as text _n "#### S8-w step 2"
capture noisily tabulate gnum [w=w]
gm26_save "S8-w" 2 `=_rc'
display as text _n "#### S8-w step 3"
capture noisily tabulate gnum bin [w=cnt]
gm26_save "S8-w" 3 `=_rc'
display as text _n "#### S8-w step 4"
capture noisily tab1 gnum bin [w=cnt]
gm26_save "S8-w" 4 `=_rc'
display as text _n "#### S8-w step 5"
capture noisily mean y [w=w]
gm26_save "S8-w" 5 `=_rc'
display as text _n "#### S8-w step 6"
capture noisily total y [w=w]
gm26_save "S8-w" 6 `=_rc'
display as text _n "#### S8-w step 7"
capture noisily proportion bin [w=w]
gm26_save "S8-w" 7 `=_rc'
display as text _n "#### S8-w step 8"
capture noisily ci means y [w=w]
gm26_save "S8-w" 8 `=_rc'
display as text _n "#### S8-w step 9"
capture noisily regress y x1 [w=w]
gm26_save "S8-w" 9 `=_rc'
display as text _n "#### S8-w step 10"
capture noisily areg y x1 [w=w], absorb(gnum)
gm26_save "S8-w" 10 `=_rc'
display as text _n "#### S8-w step 11"
capture noisily anova y gnum [w=w]
gm26_save "S8-w" 11 `=_rc'
display as text _n "#### S8-w step 12"
capture noisily oneway y gnum [w=w]
gm26_save "S8-w" 12 `=_rc'
display as text _n "#### S8-w step 13"
capture noisily correlate y x1 [w=w]
gm26_save "S8-w" 13 `=_rc'
display as text _n "#### S8-w step 14"
capture noisily pwcorr y x1 [w=w]
gm26_save "S8-w" 14 `=_rc'
display as text _n "#### S8-w step 15"
capture noisily tabstat y [w=w]
gm26_save "S8-w" 15 `=_rc'
display as text _n "#### S8-w step 16"
capture noisily table gnum [w=cnt]
gm26_save "S8-w" 16 `=_rc'
display as text _n "#### S8-w step 17"
capture noisily logit bin x1 [w=cnt], nolog
gm26_save "S8-w" 17 `=_rc'
display as text _n "#### S8-w step 18"
capture noisily logit bin x1 [w=w], nolog
gm26_save "S8-w" 18 `=_rc'
display as text _n "#### S8-w step 19"
capture noisily logistic bin x1 [w=cnt]
gm26_save "S8-w" 19 `=_rc'
display as text _n "#### S8-w step 20"
capture noisily probit bin x1 [w=cnt], nolog
gm26_save "S8-w" 20 `=_rc'
display as text _n "#### S8-w step 21"
capture noisily poisson cnt x1 [w=ord], nolog
gm26_save "S8-w" 21 `=_rc'
display as text _n "#### S8-w step 22"
capture noisily nbreg cnt x1 [w=ord], nolog
gm26_save "S8-w" 22 `=_rc'
display as text _n "#### S8-w step 23"
capture noisily ologit ord x1 [w=cnt], nolog
gm26_save "S8-w" 23 `=_rc'
display as text _n "#### S8-w step 24"
capture noisily oprobit ord x1 [w=cnt], nolog
gm26_save "S8-w" 24 `=_rc'
display as text _n "#### S8-w step 25"
capture noisily mlogit gnum x1 [w=cnt], nolog
gm26_save "S8-w" 25 `=_rc'
display as text _n "#### S8-w step 26"
capture noisily glm y x1 [w=w], nolog
gm26_save "S8-w" 26 `=_rc'
display as text _n "#### S8-w step 27"
capture noisily qreg y x1 [w=w], nolog
gm26_save "S8-w" 27 `=_rc'
display as text _n "#### S8-w step 28"
capture noisily truncreg y x1 [w=w], ll(0) nolog
gm26_save "S8-w" 28 `=_rc'
display as text _n "#### S8-w step 29"
capture noisily histogram y [w=cnt]
gm26_save "S8-w" 29 `=_rc'
display as text _n "#### S8-w step 30"
capture noisily kdensity y [w=w], nograph
gm26_save "S8-w" 30 `=_rc'
display as text _n "#### S8-w step 31"
capture noisily collapse y [w=w], by(gnum)
gm26_save "S8-w" 31 `=_rc'
display as text _n "#### S8-w step 32"
capture noisily list
gm26_save "S8-w" 32 `=_rc'

* ======================================================================
* S8-w-refused · weights a command does not take
display as text _n "==== S8-w-refused"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S8-w-refused" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S8-w-refused step 0"
capture noisily logit bin x1 [aw=w]
gm26_save "S8-w-refused" 0 `=_rc'
display as text _n "#### S8-w-refused step 1"
capture noisily ologit ord x1 [aw=w]
gm26_save "S8-w-refused" 1 `=_rc'
display as text _n "#### S8-w-refused step 2"
capture noisily oprobit ord x1 [aw=w]
gm26_save "S8-w-refused" 2 `=_rc'
display as text _n "#### S8-w-refused step 3"
capture noisily nbreg cnt x1 [aw=w]
gm26_save "S8-w-refused" 3 `=_rc'
display as text _n "#### S8-w-refused step 4"
capture noisily poisson cnt x1 [aw=w]
gm26_save "S8-w-refused" 4 `=_rc'
display as text _n "#### S8-w-refused step 5"
capture noisily mlogit gnum x1 [aw=w]
gm26_save "S8-w-refused" 5 `=_rc'
display as text _n "#### S8-w-refused step 6"
capture noisily regress y x1 [fw=w]
gm26_save "S8-w-refused" 6 `=_rc'
display as text _n "#### S8-w-refused step 7"
capture noisily logit bin x1 [fw=w]
gm26_save "S8-w-refused" 7 `=_rc'
display as text _n "#### S8-w-refused step 8"
capture noisily regress y x1 [iw=w]
gm26_save "S8-w-refused" 8 `=_rc'
display as text _n "#### S8-w-refused step 9"
capture noisily regress y x1 [pw=w], vce(ols)
gm26_save "S8-w-refused" 9 `=_rc'

* ======================================================================
* S8-small · very small and very large numbers in anova, oneway and regress
display as text _n "==== S8-small"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S8-small" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S8-small step 0"
capture noisily generate double z = y/1000
gm26_save "S8-small" 0 `=_rc'
display as text _n "#### S8-small step 1"
capture noisily generate double v = y/100000
gm26_save "S8-small" 1 `=_rc'
display as text _n "#### S8-small step 2"
capture noisily generate double b = y*100000
gm26_save "S8-small" 2 `=_rc'
display as text _n "#### S8-small step 3"
capture noisily anova z gnum
gm26_save "S8-small" 3 `=_rc'
display as text _n "#### S8-small step 4"
capture noisily anova z gnum [aw=w]
gm26_save "S8-small" 4 `=_rc'
display as text _n "#### S8-small step 5"
capture noisily anova z gnum##bin
gm26_save "S8-small" 5 `=_rc'
display as text _n "#### S8-small step 6"
capture noisily oneway z gnum
gm26_save "S8-small" 6 `=_rc'
display as text _n "#### S8-small step 7"
capture noisily regress z x1
gm26_save "S8-small" 7 `=_rc'
display as text _n "#### S8-small step 8"
capture noisily anova v gnum
gm26_save "S8-small" 8 `=_rc'
display as text _n "#### S8-small step 9"
capture noisily regress v x1
gm26_save "S8-small" 9 `=_rc'
display as text _n "#### S8-small step 10"
capture noisily anova b gnum
gm26_save "S8-small" 10 `=_rc'
display as text _n "#### S8-small step 11"
capture noisily oneway b gnum
gm26_save "S8-small" 11 `=_rc'
display as text _n "#### S8-small step 12"
capture noisily regress b x1
gm26_save "S8-small" 12 `=_rc'

* ======================================================================
* S8-perfect · a base category without any success
display as text _n "==== S8-perfect"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S8-perfect" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S8-perfect step 0"
capture noisily tabulate ord bin
gm26_save "S8-perfect" 0 `=_rc'
display as text _n "#### S8-perfect step 1"
capture noisily logit bin i.ord if ord < 4, nolog
gm26_save "S8-perfect" 1 `=_rc'
display as text _n "#### S8-perfect step 2"
capture noisily logit bin x1 i.ord if ord < 4, nolog
gm26_save "S8-perfect" 2 `=_rc'
display as text _n "#### S8-perfect step 3"
capture noisily probit bin x1 i.ord if ord < 4, nolog
gm26_save "S8-perfect" 3 `=_rc'
display as text _n "#### S8-perfect step 4"
capture noisily logistic bin x1 i.ord if ord < 4
gm26_save "S8-perfect" 4 `=_rc'
display as text _n "#### S8-perfect step 5"
capture noisily logit bin x1 i.ord, nolog
gm26_save "S8-perfect" 5 `=_rc'
display as text _n "#### S8-perfect step 6"
capture noisily margins ord
gm26_save "S8-perfect" 6 `=_rc'
display as text _n "#### S8-perfect step 7"
capture noisily logit bin x1 ib3.ord if ord < 4, nolog
gm26_save "S8-perfect" 7 `=_rc'

* ======================================================================
* S8-next-mixed · for the next build: test, margins and predict after mixed
display as text _n "==== S8-next-mixed"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S8-next-mixed" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S8-next-mixed step 0"
capture noisily mixed y x1 i.gnum || id:, nolog
gm26_save "S8-next-mixed" 0 `=_rc'
display as text _n "#### S8-next-mixed step 1"
capture noisily test 2.gnum 3.gnum
gm26_save "S8-next-mixed" 1 `=_rc'
display as text _n "#### S8-next-mixed step 2"
capture noisily testparm i.gnum
gm26_save "S8-next-mixed" 2 `=_rc'
display as text _n "#### S8-next-mixed step 3"
capture noisily lincom x1 - 2.gnum
gm26_save "S8-next-mixed" 3 `=_rc'
display as text _n "#### S8-next-mixed step 4"
capture noisily margins gnum
gm26_save "S8-next-mixed" 4 `=_rc'
display as text _n "#### S8-next-mixed step 5"
capture noisily margins, dydx(x1)
gm26_save "S8-next-mixed" 5 `=_rc'
display as text _n "#### S8-next-mixed step 6"
capture noisily contrast gnum
gm26_save "S8-next-mixed" 6 `=_rc'
display as text _n "#### S8-next-mixed step 7"
capture noisily pwcompare gnum, effects
gm26_save "S8-next-mixed" 7 `=_rc'
display as text _n "#### S8-next-mixed step 8"
capture noisily estat icc
gm26_save "S8-next-mixed" 8 `=_rc'
display as text _n "#### S8-next-mixed step 9"
capture noisily estat ic
gm26_save "S8-next-mixed" 9 `=_rc'
display as text _n "#### S8-next-mixed step 10"
capture noisily estat recovariance
gm26_save "S8-next-mixed" 10 `=_rc'
display as text _n "#### S8-next-mixed step 11"
capture noisily predict double xb1
gm26_save "S8-next-mixed" 11 `=_rc'
display as text _n "#### S8-next-mixed step 12"
capture noisily predict double f1, fitted
gm26_save "S8-next-mixed" 12 `=_rc'
display as text _n "#### S8-next-mixed step 13"
capture noisily predict double u1, reffects
gm26_save "S8-next-mixed" 13 `=_rc'
display as text _n "#### S8-next-mixed step 14"
capture noisily predict double r1, residuals
gm26_save "S8-next-mixed" 14 `=_rc'
display as text _n "#### S8-next-mixed step 15"
capture noisily predict double rs1, rstandard
gm26_save "S8-next-mixed" 15 `=_rc'
display as text _n "#### S8-next-mixed step 16"
capture noisily describe xb1 f1 u1 r1 rs1
gm26_save "S8-next-mixed" 16 `=_rc'
display as text _n "#### S8-next-mixed step 17"
capture noisily summarize xb1 f1 u1 r1 rs1
gm26_save "S8-next-mixed" 17 `=_rc'
display as text _n "#### S8-next-mixed step 18"
capture noisily estimates store a
gm26_save "S8-next-mixed" 18 `=_rc'
display as text _n "#### S8-next-mixed step 19"
capture noisily mixed y x1 || id:, nolog
gm26_save "S8-next-mixed" 19 `=_rc'
display as text _n "#### S8-next-mixed step 20"
capture noisily lrtest a
gm26_save "S8-next-mixed" 20 `=_rc'
display as text _n "#### S8-next-mixed step 21"
capture noisily mixed y x1 || id: x1, covariance(unstructured) nolog
gm26_save "S8-next-mixed" 21 `=_rc'
display as text _n "#### S8-next-mixed step 22"
capture noisily estat recovariance
gm26_save "S8-next-mixed" 22 `=_rc'
display as text _n "#### S8-next-mixed step 23"
capture noisily estat icc
gm26_save "S8-next-mixed" 23 `=_rc'
display as text _n "#### S8-next-mixed step 24"
capture noisily predict double u2 u3, reffects
gm26_save "S8-next-mixed" 24 `=_rc'
display as text _n "#### S8-next-mixed step 25"
capture noisily summarize u2 u3
gm26_save "S8-next-mixed" 25 `=_rc'

* ======================================================================
* S8-next-melogit · for the next build: test, margins and predict after melogit
display as text _n "==== S8-next-melogit"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S8-next-melogit" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S8-next-melogit step 0"
capture noisily melogit bin2 x1 i.gnum || id:, nolog
gm26_save "S8-next-melogit" 0 `=_rc'
display as text _n "#### S8-next-melogit step 1"
capture noisily melogit, or
gm26_save "S8-next-melogit" 1 `=_rc'
display as text _n "#### S8-next-melogit step 2"
capture noisily testparm i.gnum
gm26_save "S8-next-melogit" 2 `=_rc'
display as text _n "#### S8-next-melogit step 3"
capture noisily lincom x1, or
gm26_save "S8-next-melogit" 3 `=_rc'
display as text _n "#### S8-next-melogit step 4"
capture noisily margins gnum
gm26_save "S8-next-melogit" 4 `=_rc'
display as text _n "#### S8-next-melogit step 5"
capture noisily margins, dydx(x1)
gm26_save "S8-next-melogit" 5 `=_rc'
display as text _n "#### S8-next-melogit step 6"
capture noisily estat icc
gm26_save "S8-next-melogit" 6 `=_rc'
display as text _n "#### S8-next-melogit step 7"
capture noisily predict double p1
gm26_save "S8-next-melogit" 7 `=_rc'
display as text _n "#### S8-next-melogit step 8"
capture noisily predict double p2, mu conditional(fixedonly)
gm26_save "S8-next-melogit" 8 `=_rc'
display as text _n "#### S8-next-melogit step 9"
capture noisily predict double e1, eta
gm26_save "S8-next-melogit" 9 `=_rc'
display as text _n "#### S8-next-melogit step 10"
capture noisily predict double u1, reffects
gm26_save "S8-next-melogit" 10 `=_rc'
display as text _n "#### S8-next-melogit step 11"
capture noisily summarize p1 p2 e1 u1
gm26_save "S8-next-melogit" 11 `=_rc'

* ======================================================================
* S8-next-tests · for the next build: tests of medians, proportions, normality and effect sizes
display as text _n "==== S8-next-tests"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S8-next-tests" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S8-next-tests step 0"
capture noisily median y, by(bin)
gm26_save "S8-next-tests" 0 `=_rc'
display as text _n "#### S8-next-tests step 1"
capture noisily median y, by(bin) exact
gm26_save "S8-next-tests" 1 `=_rc'
display as text _n "#### S8-next-tests step 2"
capture noisily median y, by(gnum)
gm26_save "S8-next-tests" 2 `=_rc'
display as text _n "#### S8-next-tests step 3"
capture noisily signtest y = y2
gm26_save "S8-next-tests" 3 `=_rc'
display as text _n "#### S8-next-tests step 4"
capture noisily signtest y = 7
gm26_save "S8-next-tests" 4 `=_rc'
display as text _n "#### S8-next-tests step 5"
capture noisily sktest y x1
gm26_save "S8-next-tests" 5 `=_rc'
display as text _n "#### S8-next-tests step 6"
capture noisily swilk y x1
gm26_save "S8-next-tests" 6 `=_rc'
display as text _n "#### S8-next-tests step 7"
capture noisily centile y, centile(10 50 90)
gm26_save "S8-next-tests" 7 `=_rc'
display as text _n "#### S8-next-tests step 8"
capture noisily prtest bin == bin2
gm26_save "S8-next-tests" 8 `=_rc'
display as text _n "#### S8-next-tests step 9"
capture noisily esize twosample y, by(bin) cohensd hedgesg
gm26_save "S8-next-tests" 9 `=_rc'
display as text _n "#### S8-next-tests step 10"
capture noisily regress y x1 i.gnum
gm26_save "S8-next-tests" 10 `=_rc'
display as text _n "#### S8-next-tests step 11"
capture noisily estat esize
gm26_save "S8-next-tests" 11 `=_rc'
display as text _n "#### S8-next-tests step 12"
capture noisily anova y gnum bin
gm26_save "S8-next-tests" 12 `=_rc'
display as text _n "#### S8-next-tests step 13"
capture noisily estat esize
gm26_save "S8-next-tests" 13 `=_rc'
display as text _n "#### S8-next-tests step 14"
capture noisily regress y x1 x2
gm26_save "S8-next-tests" 14 `=_rc'
display as text _n "#### S8-next-tests step 15"
capture noisily nlcom (ratio: _b[x1]/_b[x2]) (diff: _b[x1] - _b[x2])
gm26_save "S8-next-tests" 15 `=_rc'

* ======================================================================
* S8-next-models · for the next build: zero-inflated, truncated and instrumental models
display as text _n "==== S8-next-models"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S8-next-models" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S8-next-models step 0"
capture noisily zip cnt x1, inflate(x2) nolog
gm26_save "S8-next-models" 0 `=_rc'
display as text _n "#### S8-next-models step 1"
capture noisily zip cnt x1, inflate(x2) nolog irr
gm26_save "S8-next-models" 1 `=_rc'
display as text _n "#### S8-next-models step 2"
capture noisily zip cnt x1, inflate(x2) nolog vce(robust)
gm26_save "S8-next-models" 2 `=_rc'
display as text _n "#### S8-next-models step 3"
capture noisily zip cnt x1 [fw=ord], inflate(x2) nolog
gm26_save "S8-next-models" 3 `=_rc'
display as text _n "#### S8-next-models step 4"
capture noisily zinb cnt x1, inflate(x2) nolog vce(cluster id)
gm26_save "S8-next-models" 4 `=_rc'
display as text _n "#### S8-next-models step 5"
capture noisily truncreg y x1 x2, ll(0) nolog
gm26_save "S8-next-models" 5 `=_rc'
display as text _n "#### S8-next-models step 6"
capture noisily cloglog bin2 x1 x2, nolog
gm26_save "S8-next-models" 6 `=_rc'
display as text _n "#### S8-next-models step 7"
capture noisily ivprobit bin2 x1 (x2 = y2 prob), nolog
gm26_save "S8-next-models" 7 `=_rc'
display as text _n "#### S8-next-models step 8"
capture noisily ivprobit bin2 x1 (x2 = y2 prob), twostep
gm26_save "S8-next-models" 8 `=_rc'
display as text _n "#### S8-next-models step 9"
capture noisily ivtobit y x1 (x2 = y2 prob), ll(6) nolog
gm26_save "S8-next-models" 9 `=_rc'
display as text _n "#### S8-next-models step 10"
capture noisily ivtobit y x1 (x2 = y2 prob), ll(6) twostep
gm26_save "S8-next-models" 10 `=_rc'

file close gm26
log close gm26
display as result _n "Done: 43 cases, 518 commands. Please send gm26_results_part8.txt and gm26_certify_part8.log."
