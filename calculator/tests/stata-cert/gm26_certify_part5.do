* GM26 calculator — the Stata check, generated for build 2026-12-22.153 by tests/stata-cert/make-pack.mjs
* Runs this part's cases in Stata (see README.txt for what they check),
* and saves every result each command leaves in e() and r() at full precision. See README.txt.
* It creates two files in this folder: gm26_results_part5.txt and gm26_certify_part5.log. Nothing else on the computer changes.
if c(stata_version) < 19 & "`1'" != "anyway" {
    display as error "This check is for Stata 19; this is Stata " c(stata_version) ". Its layouts and some commands differ."
    display as error "Please run it in Stata 19. (To run it here all the same:  do gm26_certify_part5.do anyway )"
    exit 9
}
clear all
set more off
set linesize 80
set graphics off
capture log close gm26
log using gm26_certify_part5.log, text replace name(gm26)
capture file close gm26
file open gm26 using gm26_results_part5.txt, write text replace
file write gm26 "case" _tab "step" _tab "kind" _tab "name" _tab "hex" _tab "value" _n
file write gm26 "about" _tab "-9" _tab "stata" _tab "version" _tab "" _tab "`c(stata_version)'" _n
file write gm26 "about" _tab "-9" _tab "stata" _tab "flavor" _tab "" _tab "`c(flavor)' `c(os)' `c(born_date)'" _n
file write gm26 "about" _tab "-9" _tab "stata" _tab "run" _tab "" _tab "`c(current_date)' `c(current_time)'" _n
file write gm26 "about" _tab "-9" _tab "calculator" _tab "build" _tab "" _tab "2026-12-22.153" _n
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
* R-permute-1 · Stata 19 Base Reference Manual, [R] permute, Remarks and examples, example 1 (Wilcoxon rank-sum statistic, permute2 data)
display as text _n "==== R-permute-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "permute2.dta" "https://www.stata-press.com/data/r19/permute2.dta"
if _rc file write gm26 "R-permute-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-permute-1 step 0"
capture noisily set seed 1234
gm26_save "R-permute-1" 0 `=_rc'
display as text _n "#### R-permute-1 step 1"
capture noisily permute group r(sum_obs), reps(10000) dots(100): ranksum y, by(group)
gm26_save "R-permute-1" 1 `=_rc'

* ======================================================================
* MV-clustergenerate-1 · Stata 19 Multivariate Statistics Reference Manual, [MV] cluster generate, Remarks and examples, example 1 (complete linkage on the labtech data, two groups)
display as text _n "==== MV-clustergenerate-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "labtech.dta" "https://www.stata-press.com/data/r19/labtech.dta"
if _rc file write gm26 "MV-clustergenerate-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### MV-clustergenerate-1 step 0"
capture noisily cluster completelinkage x1 x2 x3 x4, name(L2clnk)
gm26_save "MV-clustergenerate-1" 0 `=_rc'
display as text _n "#### MV-clustergenerate-1 step 1"
capture noisily cluster generate g2 = group(2), name(L2clnk)
gm26_save "MV-clustergenerate-1" 1 `=_rc'
display as text _n "#### MV-clustergenerate-1 step 2"
capture noisily by g2, sort: summarize x*
gm26_save "MV-clustergenerate-1" 2 `=_rc'
display as text _n "#### MV-clustergenerate-1 step 3"
capture noisily cluster generate g2cut = cut(200)
gm26_save "MV-clustergenerate-1" 3 `=_rc'
display as text _n "#### MV-clustergenerate-1 step 4"
capture noisily by g2cut, sort: summarize x1
gm26_save "MV-clustergenerate-1" 4 `=_rc'

* ======================================================================
* R-brier-1 · Stata 19 Base Reference Manual, [R] brier, Remarks and examples, example 1
display as text _n "==== R-brier-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "bball.dta" "https://www.stata-press.com/data/r19/bball.dta"
if _rc file write gm26 "R-brier-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-brier-1 step 0"
capture noisily brier win for, group(5)
gm26_save "R-brier-1" 0 `=_rc'

* ======================================================================
* R-lincom-1 · Stata 19 Base Reference Manual, [R] lincom, Remarks and examples, example 1
display as text _n "==== R-lincom-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "regress.dta" "https://www.stata-press.com/data/r19/regress.dta"
if _rc file write gm26 "R-lincom-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-lincom-1 step 0"
capture noisily regress y x1 x2 x3
gm26_save "R-lincom-1" 0 `=_rc'
display as text _n "#### R-lincom-1 step 1"
capture noisily lincom x2 - x1
gm26_save "R-lincom-1" 1 `=_rc'
display as text _n "#### R-lincom-1 step 2"
capture noisily lincom 3*x1 + 500*x3
gm26_save "R-lincom-1" 2 `=_rc'
display as text _n "#### R-lincom-1 step 3"
capture noisily lincom 3*_b[x1] + 500*_b[x3]
gm26_save "R-lincom-1" 3 `=_rc'

* ======================================================================
* R-lincom-2 · Stata 19 Base Reference Manual, [R] lincom, Remarks and examples, example 2: odds ratios
display as text _n "==== R-lincom-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "lbw3.dta" "https://www.stata-press.com/data/r19/lbw3.dta"
if _rc file write gm26 "R-lincom-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-lincom-2 step 0"
capture noisily logit low age lwd i.race smoke ptd ht ui
gm26_save "R-lincom-2" 0 `=_rc'
display as text _n "#### R-lincom-2 step 1"
capture noisily lincom 2.race + smoke, or
gm26_save "R-lincom-2" 1 `=_rc'
display as text _n "#### R-lincom-2 step 2"
capture noisily lincom smoke - 2.race, or
gm26_save "R-lincom-2" 2 `=_rc'
display as text _n "#### R-lincom-2 step 3"
capture noisily logistic low i.race ht ui ptd c.age##lwd smoke##lwd
gm26_save "R-lincom-2" 3 `=_rc'
display as text _n "#### R-lincom-2 step 4"
capture noisily lincom 1.smoke + 1.smoke#1.lwd
gm26_save "R-lincom-2" 4 `=_rc'
display as text _n "#### R-lincom-2 step 5"
capture noisily lincom 1.lwd + 30*1.lwd#c.age
gm26_save "R-lincom-2" 5 `=_rc'
display as text _n "#### R-lincom-2 step 6"
capture noisily lincom _b[1.lwd] + 30*_b[1.lwd#c.age]
gm26_save "R-lincom-2" 6 `=_rc'

* ======================================================================
* R-lincom-3 · Stata 19 Base Reference Manual, [R] lincom, Remarks and examples, example 3: after mlogit
display as text _n "==== R-lincom-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "sysdsn1.dta" "https://www.stata-press.com/data/r19/sysdsn1.dta"
if _rc file write gm26 "R-lincom-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-lincom-3 step 0"
capture noisily mlogit insure age male nonwhite i.site, nolog
gm26_save "R-lincom-3" 0 `=_rc'
display as text _n "#### R-lincom-3 step 1"
capture noisily lincom [Prepaid]male + [Prepaid]nonwhite
gm26_save "R-lincom-3" 1 `=_rc'
display as text _n "#### R-lincom-3 step 2"
capture noisily lincom [Prepaid]male + [Prepaid]nonwhite, rrr
gm26_save "R-lincom-3" 2 `=_rc'

* ======================================================================
* R-roctab-1 · Stata 19 Base Reference Manual, [R] roctab, Remarks and examples, examples 1 to 4
display as text _n "==== R-roctab-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "hanley.dta" "https://www.stata-press.com/data/r19/hanley.dta"
if _rc file write gm26 "R-roctab-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-roctab-1 step 0"
capture noisily roctab disease rating
gm26_save "R-roctab-1" 0 `=_rc'
display as text _n "#### R-roctab-1 step 1"
capture noisily roctab disease rating, detail
gm26_save "R-roctab-1" 1 `=_rc'
display as text _n "#### R-roctab-1 step 2"
capture noisily roctab disease rating, bamber
gm26_save "R-roctab-1" 2 `=_rc'
display as text _n "#### R-roctab-1 step 3"
capture noisily roctab disease rating, hanley binomial
gm26_save "R-roctab-1" 3 `=_rc'

* ======================================================================
* R-tnbreg-1 · Stata 19 Base Reference Manual, [R] tnbreg, Remarks and examples, example 1
display as text _n "==== R-tnbreg-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "medpar.dta" "https://www.stata-press.com/data/r19/medpar.dta"
if _rc file write gm26 "R-tnbreg-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-tnbreg-1 step 0"
capture noisily tnbreg los died hmo type2-type3, vce(cluster provnum) nolog
gm26_save "R-tnbreg-1" 0 `=_rc'

* ======================================================================
* R-tnbreg-2 · Stata 19 Base Reference Manual, [R] tnbreg, Remarks and examples, example 2: a truncation point for each observation
display as text _n "==== R-tnbreg-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "medproviders.dta" "https://www.stata-press.com/data/r19/medproviders.dta"
if _rc file write gm26 "R-tnbreg-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-tnbreg-2 step 0"
capture noisily tnbreg los died hmo type2-type3, ll(minstay) vce(cluster hospital) nolog
gm26_save "R-tnbreg-2" 0 `=_rc'

* ======================================================================
* R-tpoisson-1 · Stata 19 Base Reference Manual, [R] tpoisson, Remarks and examples, example 1
display as text _n "==== R-tpoisson-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "runshoes.dta" "https://www.stata-press.com/data/r19/runshoes.dta"
if _rc file write gm26 "R-tpoisson-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-tpoisson-1 step 0"
capture noisily tpoisson shoes rpweek mpweek male age married
gm26_save "R-tpoisson-1" 0 `=_rc'

* ======================================================================
* R-tpoisson-2 · Stata 19 Base Reference Manual, [R] tpoisson, Remarks and examples, example 2: truncated at 10
display as text _n "==== R-tpoisson-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "probe.dta" "https://www.stata-press.com/data/r19/probe.dta"
if _rc file write gm26 "R-tpoisson-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-tpoisson-2 step 0"
capture noisily tpoisson failures i.probe depth width, ll(10) nolog
gm26_save "R-tpoisson-2" 0 `=_rc'

* ======================================================================
* R-zinb-1 · Stata 19 Base Reference Manual, [R] zinb, Remarks and examples, example 1 (fitting a ZINB model)
display as text _n "==== R-zinb-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "fish.dta" "https://www.stata-press.com/data/r19/fish.dta"
if _rc file write gm26 "R-zinb-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-zinb-1 step 0"
capture noisily zinb count persons livebait, inflate(child camper)
gm26_save "R-zinb-1" 0 `=_rc'

* ======================================================================
* R-zip-1 · Stata 19 Base Reference Manual, [R] zip, Remarks and examples, example 1 (fitting a ZIP model)
display as text _n "==== R-zip-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "fish.dta" "https://www.stata-press.com/data/r19/fish.dta"
if _rc file write gm26 "R-zip-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-zip-1 step 0"
capture noisily zip count persons livebait, inflate(child camper)
gm26_save "R-zip-1" 0 `=_rc'

* ======================================================================
* S5-mod-lincom-1 · lincom after regress: a constant added, decimals and signs in the constraint line, a base level, an exponent too large t
display as text _n "==== S5-mod-lincom-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "S5-mod-lincom-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-mod-lincom-1 step 0"
capture noisily regress price mpg weight i.foreign
gm26_save "S5-mod-lincom-1" 0 `=_rc'
display as text _n "#### S5-mod-lincom-1 step 1"
capture noisily lincom mpg + 1000
gm26_save "S5-mod-lincom-1" 1 `=_rc'
display as text _n "#### S5-mod-lincom-1 step 2"
capture noisily lincom 5 + 2*mpg - 3*weight, level(90)
gm26_save "S5-mod-lincom-1" 2 `=_rc'
display as text _n "#### S5-mod-lincom-1 step 3"
capture noisily lincom weight - mpg/100
gm26_save "S5-mod-lincom-1" 3 `=_rc'
display as text _n "#### S5-mod-lincom-1 step 4"
capture noisily lincom mpg, eform
gm26_save "S5-mod-lincom-1" 4 `=_rc'
display as text _n "#### S5-mod-lincom-1 step 5"
capture noisily lincom 1.foreign, or
gm26_save "S5-mod-lincom-1" 5 `=_rc'
display as text _n "#### S5-mod-lincom-1 step 6"
capture noisily lincom 0.foreign
gm26_save "S5-mod-lincom-1" 6 `=_rc'
display as text _n "#### S5-mod-lincom-1 step 7"
capture noisily lincom mpg = 3
gm26_save "S5-mod-lincom-1" 7 `=_rc'
display as text _n "#### S5-mod-lincom-1 step 8"
capture noisily lincom mpg*weight
gm26_save "S5-mod-lincom-1" 8 `=_rc'
display as text _n "#### S5-mod-lincom-1 step 9"
capture noisily lincom nosuchvar
gm26_save "S5-mod-lincom-1" 9 `=_rc'
display as text _n "#### S5-mod-lincom-1 step 10"
capture noisily test mpg = weight/1000 + 5
gm26_save "S5-mod-lincom-1" 10 `=_rc'
display as text _n "#### S5-mod-lincom-1 step 11"
capture noisily do "code/S5-mod-lincom-1-11.do"
gm26_save "S5-mod-lincom-1" 11 `=_rc'
display as text _n "#### S5-mod-lincom-1 step 12"
capture noisily do "code/S5-mod-lincom-1-12.do"
gm26_save "S5-mod-lincom-1" 12 `=_rc'
display as text _n "#### S5-mod-lincom-1 step 13"
capture noisily do "code/S5-mod-lincom-1-13.do"
gm26_save "S5-mod-lincom-1" 13 `=_rc'

* ======================================================================
* S5-mod-lincom-2 · How test and lincom name the equation after logit, logistic and probit; lincom shows odds ratios by default after logist
display as text _n "==== S5-mod-lincom-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "lbw.dta" "https://www.stata-press.com/data/r19/lbw.dta"
if _rc file write gm26 "S5-mod-lincom-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-mod-lincom-2 step 0"
capture noisily logit low age lwt i.race smoke, nolog
gm26_save "S5-mod-lincom-2" 0 `=_rc'
display as text _n "#### S5-mod-lincom-2 step 1"
capture noisily test smoke = 2.race
gm26_save "S5-mod-lincom-2" 1 `=_rc'
display as text _n "#### S5-mod-lincom-2 step 2"
capture noisily test [low]age = .01
gm26_save "S5-mod-lincom-2" 2 `=_rc'
display as text _n "#### S5-mod-lincom-2 step 3"
capture noisily testparm i.race
gm26_save "S5-mod-lincom-2" 3 `=_rc'
display as text _n "#### S5-mod-lincom-2 step 4"
capture noisily lincom smoke + 2.race, or level(99)
gm26_save "S5-mod-lincom-2" 4 `=_rc'
display as text _n "#### S5-mod-lincom-2 step 5"
capture noisily lincom smoke + 1, or
gm26_save "S5-mod-lincom-2" 5 `=_rc'
display as text _n "#### S5-mod-lincom-2 step 6"
capture noisily logistic low age lwt i.race smoke
gm26_save "S5-mod-lincom-2" 6 `=_rc'
display as text _n "#### S5-mod-lincom-2 step 7"
capture noisily lincom smoke
gm26_save "S5-mod-lincom-2" 7 `=_rc'
display as text _n "#### S5-mod-lincom-2 step 8"
capture noisily lincom smoke, coef
gm26_save "S5-mod-lincom-2" 8 `=_rc'
display as text _n "#### S5-mod-lincom-2 step 9"
capture noisily lincom smoke + .5
gm26_save "S5-mod-lincom-2" 9 `=_rc'
display as text _n "#### S5-mod-lincom-2 step 10"
capture noisily do "code/S5-mod-lincom-2-10.do"
gm26_save "S5-mod-lincom-2" 10 `=_rc'

* ======================================================================
* S5-mod-lincom-3 · Equation names in test and lincom after poisson, nbreg (and its /lnalpha), ologit (and its cutpoints), glm and qreg.
display as text _n "==== S5-mod-lincom-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "lbw.dta" "https://www.stata-press.com/data/r19/lbw.dta"
if _rc file write gm26 "S5-mod-lincom-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-mod-lincom-3 step 0"
capture noisily do "code/S5-mod-lincom-3-0.do"
gm26_save "S5-mod-lincom-3" 0 `=_rc'
display as text _n "#### S5-mod-lincom-3 step 1"
capture noisily do "code/S5-mod-lincom-3-1.do"
gm26_save "S5-mod-lincom-3" 1 `=_rc'
display as text _n "#### S5-mod-lincom-3 step 2"
capture noisily test _b[/lnalpha] = 0
gm26_save "S5-mod-lincom-3" 2 `=_rc'
display as text _n "#### S5-mod-lincom-3 step 3"
capture noisily ologit race age smoke, nolog
gm26_save "S5-mod-lincom-3" 3 `=_rc'
display as text _n "#### S5-mod-lincom-3 step 4"
capture noisily test age smoke
gm26_save "S5-mod-lincom-3" 4 `=_rc'
display as text _n "#### S5-mod-lincom-3 step 5"
capture noisily lincom smoke, or
gm26_save "S5-mod-lincom-3" 5 `=_rc'
display as text _n "#### S5-mod-lincom-3 step 6"
capture noisily lincom _b[/cut2] - _b[/cut1]
gm26_save "S5-mod-lincom-3" 6 `=_rc'
display as text _n "#### S5-mod-lincom-3 step 7"
capture noisily do "code/S5-mod-lincom-3-7.do"
gm26_save "S5-mod-lincom-3" 7 `=_rc'
display as text _n "#### S5-mod-lincom-3 step 8"
capture noisily do "code/S5-mod-lincom-3-8.do"
gm26_save "S5-mod-lincom-3" 8 `=_rc'

* ======================================================================
* S5-mod-tpoisson-1 · tpoisson: estat ic, every predict statistic with its label, margins (also of the conditional mean), a constant-only mode
display as text _n "==== S5-mod-tpoisson-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-mod-tpoisson-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-mod-tpoisson-1 step 0"
capture noisily tpoisson cnt x1 x2 if cnt > 0
gm26_save "S5-mod-tpoisson-1" 0 `=_rc'
display as text _n "#### S5-mod-tpoisson-1 step 1"
capture noisily estat ic
gm26_save "S5-mod-tpoisson-1" 1 `=_rc'
display as text _n "#### S5-mod-tpoisson-1 step 2"
capture noisily predict n1
gm26_save "S5-mod-tpoisson-1" 2 `=_rc'
display as text _n "#### S5-mod-tpoisson-1 step 3"
capture noisily do "code/S5-mod-tpoisson-1-3.do"
gm26_save "S5-mod-tpoisson-1" 3 `=_rc'
display as text _n "#### S5-mod-tpoisson-1 step 4"
capture noisily margins, dydx(x1)
gm26_save "S5-mod-tpoisson-1" 4 `=_rc'
display as text _n "#### S5-mod-tpoisson-1 step 5"
capture noisily margins, predict(cm)
gm26_save "S5-mod-tpoisson-1" 5 `=_rc'
display as text _n "#### S5-mod-tpoisson-1 step 6"
capture noisily tpoisson cnt x1 if cnt > 0, ll(1)
gm26_save "S5-mod-tpoisson-1" 6 `=_rc'
display as text _n "#### S5-mod-tpoisson-1 step 7"
capture noisily tpoisson cnt if cnt > 0, nolog
gm26_save "S5-mod-tpoisson-1" 7 `=_rc'
display as text _n "#### S5-mod-tpoisson-1 step 8"
capture noisily tpoisson cnt x1 x2 if cnt > 0, noconstant nolog
gm26_save "S5-mod-tpoisson-1" 8 `=_rc'

* ======================================================================
* S5-mod-tpoisson-2 · tpoisson with exposure() (its LR chi2), offset(), irr, robust and clustered standard errors, a truncation point above 0 
display as text _n "==== S5-mod-tpoisson-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-mod-tpoisson-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-mod-tpoisson-2 step 0"
capture noisily tpoisson cnt x1 i.gnum if cnt > 0, exposure(dur) irr nolog
gm26_save "S5-mod-tpoisson-2" 0 `=_rc'
display as text _n "#### S5-mod-tpoisson-2 step 1"
capture noisily do "code/S5-mod-tpoisson-2-1.do"
gm26_save "S5-mod-tpoisson-2" 1 `=_rc'
display as text _n "#### S5-mod-tpoisson-2 step 2"
capture noisily tpoisson cnt x1 if cnt > 0, offset(x2) vce(robust) nolog
gm26_save "S5-mod-tpoisson-2" 2 `=_rc'
display as text _n "#### S5-mod-tpoisson-2 step 3"
capture noisily tpoisson cnt x1 x2 if cnt > 0, vce(cluster id) irr nolog
gm26_save "S5-mod-tpoisson-2" 3 `=_rc'
display as text _n "#### S5-mod-tpoisson-2 step 4"
capture noisily tpoisson cnt x1 if cnt > 2, ll(2) nolog
gm26_save "S5-mod-tpoisson-2" 4 `=_rc'
display as text _n "#### S5-mod-tpoisson-2 step 5"
capture noisily do "code/S5-mod-tpoisson-2-5.do"
gm26_save "S5-mod-tpoisson-2" 5 `=_rc'
display as text _n "#### S5-mod-tpoisson-2 step 6"
capture noisily tpoisson cnt x1 if cnt > 0 [fweight = ord], nolog
gm26_save "S5-mod-tpoisson-2" 6 `=_rc'

* ======================================================================
* S5-mod-tnbreg-1 · tnbreg on a sample with overdispersion: a large LR test of alpha, predict, irr with nolrtest, a truncation point of 5 wi
display as text _n "==== S5-mod-tnbreg-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "medpar.dta" "https://www.stata-press.com/data/r19/medpar.dta"
if _rc file write gm26 "S5-mod-tnbreg-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-mod-tnbreg-1 step 0"
capture noisily tnbreg los died hmo type2 type3
gm26_save "S5-mod-tnbreg-1" 0 `=_rc'
display as text _n "#### S5-mod-tnbreg-1 step 1"
capture noisily do "code/S5-mod-tnbreg-1-1.do"
gm26_save "S5-mod-tnbreg-1" 1 `=_rc'
display as text _n "#### S5-mod-tnbreg-1 step 2"
capture noisily tnbreg los died, irr nolrtest nolog
gm26_save "S5-mod-tnbreg-1" 2 `=_rc'
display as text _n "#### S5-mod-tnbreg-1 step 3"
capture noisily tnbreg los died hmo type2 type3 if los > 5, ll(5) vce(robust) nolog
gm26_save "S5-mod-tnbreg-1" 3 `=_rc'
display as text _n "#### S5-mod-tnbreg-1 step 4"
capture noisily lincom died + hmo, irr
gm26_save "S5-mod-tnbreg-1" 4 `=_rc'
display as text _n "#### S5-mod-tnbreg-1 step 5"
capture noisily test _b[/lnalpha] = 0
gm26_save "S5-mod-tnbreg-1" 5 `=_rc'
display as text _n "#### S5-mod-tnbreg-1 step 6"
capture noisily tnbreg los died hmo, ll(1)
gm26_save "S5-mod-tnbreg-1" 6 `=_rc'

* ======================================================================
* S5-mod-alpha0 · Models whose alpha goes to 0 (no overdispersion): what tnbreg, nbreg and zinb print for /lnalpha, alpha and the LR test.
display as text _n "==== S5-mod-alpha0"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-mod-alpha0" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-mod-alpha0 step 0"
capture noisily tnbreg cnt x1 x2 if cnt > 0, nolog
gm26_save "S5-mod-alpha0" 0 `=_rc'
display as text _n "#### S5-mod-alpha0 step 1"
capture noisily nbreg ord x1, nolog
gm26_save "S5-mod-alpha0" 1 `=_rc'
display as text _n "#### S5-mod-alpha0 step 2"
capture noisily zinb cnt x1 x2, inflate(_cons) nolog
gm26_save "S5-mod-alpha0" 2 `=_rc'
display as text _n "#### S5-mod-alpha0 step 3"
capture noisily zinb cnt x1 x2, inflate(x1) nolog
gm26_save "S5-mod-alpha0" 3 `=_rc'

* ======================================================================
* S5-mod-zip · zip with another level, without predictors, with factor variables in both equations, and the vuong option (removed from 
display as text _n "==== S5-mod-zip"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-mod-zip" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-mod-zip step 0"
capture noisily zip cnt x1 x2, inflate(x1) nolog level(90)
gm26_save "S5-mod-zip" 0 `=_rc'
display as text _n "#### S5-mod-zip step 1"
capture noisily zip cnt, inflate(x1) nolog
gm26_save "S5-mod-zip" 1 `=_rc'
display as text _n "#### S5-mod-zip step 2"
capture noisily zip cnt x1 i.gnum, inflate(i.gnum) nolog
gm26_save "S5-mod-zip" 2 `=_rc'
display as text _n "#### S5-mod-zip step 3"
capture noisily zip cnt x1 x2, inflate(x1) vuong
gm26_save "S5-mod-zip" 3 `=_rc'

* ======================================================================
* S5-mod-nocons · The header of count and binary models without a constant (Wald instead of LR, no pseudo R2), and the row of a long expos
display as text _n "==== S5-mod-nocons"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-mod-nocons" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-mod-nocons step 0"
capture noisily poisson cnt x1 x2, noconstant nolog
gm26_save "S5-mod-nocons" 0 `=_rc'
display as text _n "#### S5-mod-nocons step 1"
capture noisily nbreg cnt x1 x2, noconstant nolog
gm26_save "S5-mod-nocons" 1 `=_rc'
display as text _n "#### S5-mod-nocons step 2"
capture noisily logit bin x1 x2, noconstant nolog
gm26_save "S5-mod-nocons" 2 `=_rc'
display as text _n "#### S5-mod-nocons step 3"
capture noisily do "code/S5-mod-nocons-3.do"
gm26_save "S5-mod-nocons" 3 `=_rc'

* ======================================================================
* S5-mod-roctab-1 · roctab: the table and the detailed report, with and without value labels (one longer than the column), decimals in the c
display as text _n "==== S5-mod-roctab-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-mod-roctab-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-mod-roctab-1 step 0"
capture noisily roctab bin ord, table detail summary
gm26_save "S5-mod-roctab-1" 0 `=_rc'
display as text _n "#### S5-mod-roctab-1 step 1"
capture noisily do "code/S5-mod-roctab-1-1.do"
gm26_save "S5-mod-roctab-1" 1 `=_rc'
display as text _n "#### S5-mod-roctab-1 step 2"
capture noisily roctab bin ord, bamber level(90)
gm26_save "S5-mod-roctab-1" 2 `=_rc'
display as text _n "#### S5-mod-roctab-1 step 3"
capture noisily roctab bin prob, hanley
gm26_save "S5-mod-roctab-1" 3 `=_rc'
display as text _n "#### S5-mod-roctab-1 step 4"
capture noisily roctab bin prob, binomial level(99)
gm26_save "S5-mod-roctab-1" 4 `=_rc'
display as text _n "#### S5-mod-roctab-1 step 5"
capture noisily do "code/S5-mod-roctab-1-5.do"
gm26_save "S5-mod-roctab-1" 5 `=_rc'
display as text _n "#### S5-mod-roctab-1 step 6"
capture noisily roctab bin gnum [fweight = ord]
gm26_save "S5-mod-roctab-1" 6 `=_rc'
display as text _n "#### S5-mod-roctab-1 step 7"
capture noisily roctab ord prob
gm26_save "S5-mod-roctab-1" 7 `=_rc'
display as text _n "#### S5-mod-roctab-1 step 8"
capture noisily do "code/S5-mod-roctab-1-8.do"
gm26_save "S5-mod-roctab-1" 8 `=_rc'

* ======================================================================
* S5-mod-roctab-2 · roctab, table with variable labels: the manual shows the label of the true status (wrapped), not its name.
display as text _n "==== S5-mod-roctab-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "hanley.dta" "https://www.stata-press.com/data/r19/hanley.dta"
if _rc file write gm26 "S5-mod-roctab-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-mod-roctab-2 step 0"
capture noisily roctab disease rating, table
gm26_save "S5-mod-roctab-2" 0 `=_rc'

* ======================================================================
* S5-mod-brier · brier: ten groups and four, a forecast that never changes, forecasts of exactly 0 and 1, and values that are not probabi
display as text _n "==== S5-mod-brier"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-mod-brier" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-mod-brier step 0"
capture noisily brier bin prob
gm26_save "S5-mod-brier" 0 `=_rc'
display as text _n "#### S5-mod-brier step 1"
capture noisily brier bin prob, group(4)
gm26_save "S5-mod-brier" 1 `=_rc'
display as text _n "#### S5-mod-brier step 2"
capture noisily do "code/S5-mod-brier-2.do"
gm26_save "S5-mod-brier" 2 `=_rc'
display as text _n "#### S5-mod-brier step 3"
capture noisily do "code/S5-mod-brier-3.do"
gm26_save "S5-mod-brier" 3 `=_rc'
display as text _n "#### S5-mod-brier step 4"
capture noisily brier bin y
gm26_save "S5-mod-brier" 4 `=_rc'
display as text _n "#### S5-mod-brier step 5"
capture noisily do "code/S5-mod-brier-5.do"
gm26_save "S5-mod-brier" 5 `=_rc'

* ======================================================================
* S5-mod-mkspline-1 · mkspline (not documented since Stata 18, still working): cubic splines on 74 cars, the displayknots table, the type and 
display as text _n "==== S5-mod-mkspline-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "S5-mod-mkspline-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-mod-mkspline-1 step 0"
capture noisily do "code/S5-mod-mkspline-1-0.do"
gm26_save "S5-mod-mkspline-1" 0 `=_rc'
display as text _n "#### S5-mod-mkspline-1 step 1"
capture noisily do "code/S5-mod-mkspline-1-1.do"
gm26_save "S5-mod-mkspline-1" 1 `=_rc'
display as text _n "#### S5-mod-mkspline-1 step 2"
capture noisily do "code/S5-mod-mkspline-1-2.do"
gm26_save "S5-mod-mkspline-1" 2 `=_rc'
display as text _n "#### S5-mod-mkspline-1 step 3"
capture noisily mkspline wg = weight, cubic nknots(2)
gm26_save "S5-mod-mkspline-1" 3 `=_rc'
display as text _n "#### S5-mod-mkspline-1 step 4"
capture noisily mkspline wh = weight, cubic knots(4000 2000 3000)
gm26_save "S5-mod-mkspline-1" 4 `=_rc'
display as text _n "#### S5-mod-mkspline-1 step 5"
capture noisily mkspline wj = weight in 1/8, cubic nknots(3) displayknots
gm26_save "S5-mod-mkspline-1" 5 `=_rc'
display as text _n "#### S5-mod-mkspline-1 step 6"
capture noisily mkspline wk = rep78, cubic nknots(5)
gm26_save "S5-mod-mkspline-1" 6 `=_rc'

* ======================================================================
* S5-mod-mkspline-2 · mkspline: linear splines at given knots, in equal pieces and at percentiles, marginal, and 150 observations with decimal
display as text _n "==== S5-mod-mkspline-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-mod-mkspline-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-mod-mkspline-2 step 0"
capture noisily do "code/S5-mod-mkspline-2-0.do"
gm26_save "S5-mod-mkspline-2" 0 `=_rc'
display as text _n "#### S5-mod-mkspline-2 step 1"
capture noisily do "code/S5-mod-mkspline-2-1.do"
gm26_save "S5-mod-mkspline-2" 1 `=_rc'

* ======================================================================
* S5-mod-xtreg · xtreg: robust random effects, a random effect of zero, a factor variable that the panel absorbs, one panel with a single
display as text _n "==== S5-mod-xtreg"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-mod-xtreg" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-mod-xtreg step 0"
capture noisily xtset id time
gm26_save "S5-mod-xtreg" 0 `=_rc'
display as text _n "#### S5-mod-xtreg step 1"
capture noisily xtreg y x1 x2, re vce(robust)
gm26_save "S5-mod-xtreg" 1 `=_rc'
display as text _n "#### S5-mod-xtreg step 2"
capture noisily xtreg y x1 x2 i.gnum, re
gm26_save "S5-mod-xtreg" 2 `=_rc'
display as text _n "#### S5-mod-xtreg step 3"
capture noisily xtreg y x1 i.gnum, fe
gm26_save "S5-mod-xtreg" 3 `=_rc'
display as text _n "#### S5-mod-xtreg step 4"
capture noisily xtreg y x1 x2 if !(id == 3 & time > 1), fe vce(robust)
gm26_save "S5-mod-xtreg" 4 `=_rc'
display as text _n "#### S5-mod-xtreg step 5"
capture noisily xtreg y x1 x2 if !(id == 3 & time > 1) & !(id <= 5 & time == 2), re vce(robust)
gm26_save "S5-mod-xtreg" 5 `=_rc'
display as text _n "#### S5-mod-xtreg step 6"
capture noisily areg y x1 x2, absorb(id)
gm26_save "S5-mod-xtreg" 6 `=_rc'
display as text _n "#### S5-mod-xtreg step 7"
capture noisily areg y x1 i.gnum, absorb(time) vce(cluster id)
gm26_save "S5-mod-xtreg" 7 `=_rc'

* ======================================================================
* S5-mod-pw-1 · pwcompare after regress and pwmean with each adjustment: the headings of the method, the number of comparisons, and the 
display as text _n "==== S5-mod-pw-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-mod-pw-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-mod-pw-1 step 0"
capture noisily do "code/S5-mod-pw-1-0.do"
gm26_save "S5-mod-pw-1" 0 `=_rc'
display as text _n "#### S5-mod-pw-1 step 1"
capture noisily pwcompare gnum, mcompare(dunnett) pveffects
gm26_save "S5-mod-pw-1" 1 `=_rc'
display as text _n "#### S5-mod-pw-1 step 2"
capture noisily pwmean y, over(gnum) mcompare(tukey) cimeans
gm26_save "S5-mod-pw-1" 2 `=_rc'
display as text _n "#### S5-mod-pw-1 step 3"
capture noisily pwmean y, over(gnum) mcompare(scheffe) pveffects
gm26_save "S5-mod-pw-1" 3 `=_rc'
display as text _n "#### S5-mod-pw-1 step 4"
capture noisily pwmean y, over(gnum) mcompare(snk) pveffects
gm26_save "S5-mod-pw-1" 4 `=_rc'
display as text _n "#### S5-mod-pw-1 step 5"
capture noisily pwmean y, over(gnum) mcompare(sidak) effects sort level(90)
gm26_save "S5-mod-pw-1" 5 `=_rc'
display as text _n "#### S5-mod-pw-1 step 6"
capture noisily pwmean y, over(gnum) mcompare(dunnett) effects
gm26_save "S5-mod-pw-1" 6 `=_rc'

* ======================================================================
* S5-mod-pw-2 · pwmean with unequal groups, one of them with a single observation and a label with no observations: the notes about bala
display as text _n "==== S5-mod-pw-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-mod-pw-2.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-mod-pw-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-mod-pw-2 step 0"
capture noisily do "code/S5-mod-pw-2-0.do"
gm26_save "S5-mod-pw-2" 0 `=_rc'
display as text _n "#### S5-mod-pw-2 step 1"
capture noisily pwmean y, over(g) mcompare(tukey) effects
gm26_save "S5-mod-pw-2" 1 `=_rc'
display as text _n "#### S5-mod-pw-2 step 2"
capture noisily pwmean y, over(g) mcompare(dunnett) effects
gm26_save "S5-mod-pw-2" 2 `=_rc'
display as text _n "#### S5-mod-pw-2 step 3"
capture noisily pwmean y, over(g) mcompare(bonferroni) cimeans
gm26_save "S5-mod-pw-2" 3 `=_rc'

* ======================================================================
* S5-mod-anova · anova: a factor by covariate interaction, repeated() when subjects miss a level and with two levels only, weights, and w
display as text _n "==== S5-mod-anova"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-mod-anova" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-mod-anova step 0"
capture noisily anova y gnum##c.x1
gm26_save "S5-mod-anova" 0 `=_rc'
display as text _n "#### S5-mod-anova step 1"
capture noisily anova y gnum c.x1 c.x2
gm26_save "S5-mod-anova" 1 `=_rc'
display as text _n "#### S5-mod-anova step 2"
capture noisily anova y id time if !(id == 3 & time == 2), repeated(time)
gm26_save "S5-mod-anova" 2 `=_rc'
display as text _n "#### S5-mod-anova step 3"
capture noisily anova y id time if time <= 2, repeated(time)
gm26_save "S5-mod-anova" 3 `=_rc'
display as text _n "#### S5-mod-anova step 4"
capture noisily anova y gnum [aweight = w]
gm26_save "S5-mod-anova" 4 `=_rc'
display as text _n "#### S5-mod-anova step 5"
capture noisily do "code/S5-mod-anova-5.do"
gm26_save "S5-mod-anova" 5 `=_rc'

* ======================================================================
* S5-mod-qreg · qreg: other quantiles, a constant alone, an outcome with many ties, predict and margins after it, vce(robust), and e().
display as text _n "==== S5-mod-qreg"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "S5-mod-qreg" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-mod-qreg step 0"
capture noisily qreg price weight i.foreign, quantile(75) level(90)
gm26_save "S5-mod-qreg" 0 `=_rc'
display as text _n "#### S5-mod-qreg step 1"
capture noisily qreg price
gm26_save "S5-mod-qreg" 1 `=_rc'
display as text _n "#### S5-mod-qreg step 2"
capture noisily qreg rep78 foreign
gm26_save "S5-mod-qreg" 2 `=_rc'
display as text _n "#### S5-mod-qreg step 3"
capture noisily qreg price weight, vce(iid) nolog
gm26_save "S5-mod-qreg" 3 `=_rc'
display as text _n "#### S5-mod-qreg step 4"
capture noisily do "code/S5-mod-qreg-4.do"
gm26_save "S5-mod-qreg" 4 `=_rc'
display as text _n "#### S5-mod-qreg step 5"
capture noisily margins, at(weight=(2000 3000))
gm26_save "S5-mod-qreg" 5 `=_rc'
display as text _n "#### S5-mod-qreg step 6"
capture noisily do "code/S5-mod-qreg-6.do"
gm26_save "S5-mod-qreg" 6 `=_rc'
display as text _n "#### S5-mod-qreg step 7"
capture noisily qreg price weight, vce(robust) nolog
gm26_save "S5-mod-qreg" 7 `=_rc'

* ======================================================================
* S5-mod-mcc · mcc and mcci: zero cells, large counts, another level, weights, and the names of what they return.
display as text _n "==== S5-mod-mcc"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-mod-mcc" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-mod-mcc step 0"
capture noisily mcc bin2 bin [fweight = ord]
gm26_save "S5-mod-mcc" 0 `=_rc'
display as text _n "#### S5-mod-mcc step 1"
capture noisily mcci 0 5 0 3
gm26_save "S5-mod-mcc" 1 `=_rc'
display as text _n "#### S5-mod-mcc step 2"
capture noisily mcci 10 0 0 12
gm26_save "S5-mod-mcc" 2 `=_rc'
display as text _n "#### S5-mod-mcc step 3"
capture noisily mcci 1200 315 47 98000
gm26_save "S5-mod-mcc" 3 `=_rc'
display as text _n "#### S5-mod-mcc step 4"
capture noisily do "code/S5-mod-mcc-4.do"
gm26_save "S5-mod-mcc" 4 `=_rc'

* ======================================================================
* S5-mod-pca · pca and factor: seven components (the table wraps), blanks(), and rotations after pf, pcf and ml (the Proportion column)
display as text _n "==== S5-mod-pca"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-mod-pca" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-mod-pca step 0"
capture noisily pca y x1 x2 item1-item4
gm26_save "S5-mod-pca" 0 `=_rc'
display as text _n "#### S5-mod-pca step 1"
capture noisily pca y x1 x2 item1-item4, components(2) blanks(.3)
gm26_save "S5-mod-pca" 1 `=_rc'
display as text _n "#### S5-mod-pca step 2"
capture noisily factor y y2 x1 x2 item1-item4, factors(2)
gm26_save "S5-mod-pca" 2 `=_rc'
display as text _n "#### S5-mod-pca step 3"
capture noisily rotate
gm26_save "S5-mod-pca" 3 `=_rc'
display as text _n "#### S5-mod-pca step 4"
capture noisily rotate, promax
gm26_save "S5-mod-pca" 4 `=_rc'
display as text _n "#### S5-mod-pca step 5"
capture noisily rotate, oblimin oblique normalize
gm26_save "S5-mod-pca" 5 `=_rc'
display as text _n "#### S5-mod-pca step 6"
capture noisily factor y x1 item1-item4, pcf blanks(.3)
gm26_save "S5-mod-pca" 6 `=_rc'
display as text _n "#### S5-mod-pca step 7"
capture noisily rotate, varimax blanks(.3)
gm26_save "S5-mod-pca" 7 `=_rc'
display as text _n "#### S5-mod-pca step 8"
capture noisily factor y y2 x1 x2 item1-item4, ml factors(2) nolog
gm26_save "S5-mod-pca" 8 `=_rc'
display as text _n "#### S5-mod-pca step 9"
capture noisily factor item1-item3, ml factors(1) nolog
gm26_save "S5-mod-pca" 9 `=_rc'

* ======================================================================
* S5-mod-heywood · factor when the solution is a Heywood case: where the warning is printed and its words.
display as text _n "==== S5-mod-heywood"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-mod-heywood.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-mod-heywood" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-mod-heywood step 0"
capture noisily factor a b c, ipf factors(1)
gm26_save "S5-mod-heywood" 0 `=_rc'
display as text _n "#### S5-mod-heywood step 1"
capture noisily factor a b c, ml factors(1) nolog
gm26_save "S5-mod-heywood" 1 `=_rc'

* ======================================================================
* S5-mod-melogit · melogit and mepoisson: a random intercept whose variance is 0 (its standard error and the LR test), other integration po
display as text _n "==== S5-mod-melogit"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-mod-melogit" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-mod-melogit step 0"
capture noisily melogit bin x1 x2 || id:, nolog
gm26_save "S5-mod-melogit" 0 `=_rc'
display as text _n "#### S5-mod-melogit step 1"
capture noisily melogit bin x1 || id:, intpoints(5) nolog level(90)
gm26_save "S5-mod-melogit" 1 `=_rc'
display as text _n "#### S5-mod-melogit step 2"
capture noisily mepoisson cnt x1 i.gnum || id:, nolog
gm26_save "S5-mod-melogit" 2 `=_rc'

* ======================================================================
* S5-mod-margins · predict and margins after probit, ologit and glm: the At legend with atmeans, at() with dydx(), over(), predict(), label
display as text _n "==== S5-mod-margins"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-mod-margins" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-mod-margins step 0"
capture noisily do "code/S5-mod-margins-0.do"
gm26_save "S5-mod-margins" 0 `=_rc'
display as text _n "#### S5-mod-margins step 1"
capture noisily margins, dydx(*)
gm26_save "S5-mod-margins" 1 `=_rc'
display as text _n "#### S5-mod-margins step 2"
capture noisily margins, dydx(x1) at(x1=(2 6)) level(90)
gm26_save "S5-mod-margins" 2 `=_rc'
display as text _n "#### S5-mod-margins step 3"
capture noisily margins gnum, predict(xb) over(bin2)
gm26_save "S5-mod-margins" 3 `=_rc'
display as text _n "#### S5-mod-margins step 4"
capture noisily do "code/S5-mod-margins-4.do"
gm26_save "S5-mod-margins" 4 `=_rc'
display as text _n "#### S5-mod-margins step 5"
capture noisily margins, predict(outcome(2))
gm26_save "S5-mod-margins" 5 `=_rc'
display as text _n "#### S5-mod-margins step 6"
capture noisily do "code/S5-mod-margins-6.do"
gm26_save "S5-mod-margins" 6 `=_rc'
display as text _n "#### S5-mod-margins step 7"
capture noisily do "code/S5-mod-margins-7.do"
gm26_save "S5-mod-margins" 7 `=_rc'

* ======================================================================
* S5-mod-ereturn · What regress and nbreg leave in e(), as ereturn list prints it.
display as text _n "==== S5-mod-ereturn"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-mod-ereturn" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-mod-ereturn step 0"
capture noisily do "code/S5-mod-ereturn-0.do"
gm26_save "S5-mod-ereturn" 0 `=_rc'
display as text _n "#### S5-mod-ereturn step 1"
capture noisily do "code/S5-mod-ereturn-1.do"
gm26_save "S5-mod-ereturn" 1 `=_rc'

* ======================================================================
* S5-mod-weights · Weights: analytic, frequency and sampling weights with regress, logit, poisson, nbreg, glm and tnbreg, and what follows 
display as text _n "==== S5-mod-weights"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-mod-weights" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-mod-weights step 0"
capture noisily regress y x1 x2 [aweight = w]
gm26_save "S5-mod-weights" 0 `=_rc'
display as text _n "#### S5-mod-weights step 1"
capture noisily lincom x1 + x2
gm26_save "S5-mod-weights" 1 `=_rc'
display as text _n "#### S5-mod-weights step 2"
capture noisily logit bin x1 x2 [pweight = w], nolog
gm26_save "S5-mod-weights" 2 `=_rc'
display as text _n "#### S5-mod-weights step 3"
capture noisily poisson cnt x1 x2 [pweight = w], irr nolog
gm26_save "S5-mod-weights" 3 `=_rc'
display as text _n "#### S5-mod-weights step 4"
capture noisily nbreg cnt x1 [fweight = ord], nolog
gm26_save "S5-mod-weights" 4 `=_rc'
display as text _n "#### S5-mod-weights step 5"
capture noisily glm cnt x1 [fweight = ord], family(poisson) nolog
gm26_save "S5-mod-weights" 5 `=_rc'
display as text _n "#### S5-mod-weights step 6"
capture noisily tnbreg cnt x1 if cnt > 0 [pweight = w], nolog
gm26_save "S5-mod-weights" 6 `=_rc'

* ======================================================================
* S5-dat-1 · generate and replace: the "missing values generated", "real changes made" and "was byte now float" lines, storage types 
display as text _n "==== S5-dat-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-dat-1.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-dat-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-dat-1 step 0"
capture noisily describe
gm26_save "S5-dat-1" 0 `=_rc'
display as text _n "#### S5-dat-1 step 1"
capture noisily do "code/S5-dat-1-1.do"
gm26_save "S5-dat-1" 1 `=_rc'
display as text _n "#### S5-dat-1 step 2"
capture noisily do "code/S5-dat-1-2.do"
gm26_save "S5-dat-1" 2 `=_rc'
display as text _n "#### S5-dat-1 step 3"
capture noisily list
gm26_save "S5-dat-1" 3 `=_rc'
display as text _n "#### S5-dat-1 step 4"
capture noisily do "code/S5-dat-1-4.do"
gm26_save "S5-dat-1" 4 `=_rc'

* ======================================================================
* S5-dat-2 · Error messages and return codes of the mistakes students make: existing or unknown variables, bad names, type mismatch, 
display as text _n "==== S5-dat-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-dat-2.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-dat-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-dat-2 step 0"
capture noisily generate a = 1
gm26_save "S5-dat-2" 0 `=_rc'
display as text _n "#### S5-dat-2 step 1"
capture noisily generate x = zz + 1
gm26_save "S5-dat-2" 1 `=_rc'
display as text _n "#### S5-dat-2 step 2"
capture noisily generate t = "a" + 1
gm26_save "S5-dat-2" 2 `=_rc'
display as text _n "#### S5-dat-2 step 3"
capture noisily replace s = 1 in 1
gm26_save "S5-dat-2" 3 `=_rc'
display as text _n "#### S5-dat-2 step 4"
capture noisily count if s > 2
gm26_save "S5-dat-2" 4 `=_rc'
display as text _n "#### S5-dat-2 step 5"
capture noisily keep if a = 1
gm26_save "S5-dat-2" 5 `=_rc'
display as text _n "#### S5-dat-2 step 6"
capture noisily frobnicate a
gm26_save "S5-dat-2" 6 `=_rc'
display as text _n "#### S5-dat-2 step 7"
capture noisily summarize b, detial
gm26_save "S5-dat-2" 7 `=_rc'
display as text _n "#### S5-dat-2 step 8"
capture noisily display nosuch(3)
gm26_save "S5-dat-2" 8 `=_rc'
display as text _n "#### S5-dat-2 step 9"
capture noisily generate y = log(b
gm26_save "S5-dat-2" 9 `=_rc'
display as text _n "#### S5-dat-2 step 10"
capture noisily list a in 3/9
gm26_save "S5-dat-2" 10 `=_rc'
display as text _n "#### S5-dat-2 step 11"
capture noisily rename a b
gm26_save "S5-dat-2" 11 `=_rc'
display as text _n "#### S5-dat-2 step 12"
capture noisily encode a, generate(ea)
gm26_save "S5-dat-2" 12 `=_rc'
display as text _n "#### S5-dat-2 step 13"
capture noisily do "code/S5-dat-2-13.do"
gm26_save "S5-dat-2" 13 `=_rc'

* ======================================================================
* S5-dat-3 · keep and drop (the "observations deleted" lines), then _n, _N, x[3], x[_N], in f/3 and in -2/l on the rows that are left
display as text _n "==== S5-dat-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-dat-3.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-dat-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-dat-3 step 0"
capture noisily do "code/S5-dat-3-0.do"
gm26_save "S5-dat-3" 0 `=_rc'
display as text _n "#### S5-dat-3 step 1"
capture noisily do "code/S5-dat-3-1.do"
gm26_save "S5-dat-3" 1 `=_rc'
display as text _n "#### S5-dat-3 step 2"
capture noisily drop N
gm26_save "S5-dat-3" 2 `=_rc'
display as text _n "#### S5-dat-3 step 3"
capture noisily do "code/S5-dat-3-3.do"
gm26_save "S5-dat-3" 3 `=_rc'
display as text _n "#### S5-dat-3 step 4"
capture noisily do "code/S5-dat-3-4.do"
gm26_save "S5-dat-3" 4 `=_rc'
display as text _n "#### S5-dat-3 step 5"
capture noisily tabulate y
gm26_save "S5-dat-3" 5 `=_rc'
display as text _n "#### S5-dat-3 step 6"
capture noisily summarize y, detail
gm26_save "S5-dat-3" 6 `=_rc'
display as text _n "#### S5-dat-3 step 7"
capture noisily list y in 1
gm26_save "S5-dat-3" 7 `=_rc'

* ======================================================================
* S5-dat-4 · list with the options the calculator accepts, on the examples of [D] list: 12 variables that do not fit on a line, noobs
display as text _n "==== S5-dat-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "S5-dat-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-dat-4 step 0"
capture noisily do "code/S5-dat-4-0.do"
gm26_save "S5-dat-4" 0 `=_rc'
display as text _n "#### S5-dat-4 step 1"
capture noisily list make mpg weight displ foreign in 46/49, divider separator(2)
gm26_save "S5-dat-4" 1 `=_rc'
display as text _n "#### S5-dat-4 step 2"
capture noisily do "code/S5-dat-4-2.do"
gm26_save "S5-dat-4" 2 `=_rc'

* ======================================================================
* S5-dat-5 · list, describe and codebook with a text of 120 characters, a variable name of 25 characters, very large, very small and 
display as text _n "==== S5-dat-5"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-dat-5.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-dat-5" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-dat-5 step 0"
capture noisily describe
gm26_save "S5-dat-5" 0 `=_rc'
display as text _n "#### S5-dat-5 step 1"
capture noisily do "code/S5-dat-5-1.do"
gm26_save "S5-dat-5" 1 `=_rc'
display as text _n "#### S5-dat-5 step 2"
capture noisily do "code/S5-dat-5-2.do"
gm26_save "S5-dat-5" 2 `=_rc'

* ======================================================================
* S5-dat-6 · tabulate one-way and two-way on auto.dta: the heading with a variable label, missing, sort, nolabel, a variable with a %
display as text _n "==== S5-dat-6"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "S5-dat-6" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-dat-6 step 0"
capture noisily do "code/S5-dat-6-0.do"
gm26_save "S5-dat-6" 0 `=_rc'
display as text _n "#### S5-dat-6 step 1"
capture noisily tabulate rep78, sort
gm26_save "S5-dat-6" 1 `=_rc'
display as text _n "#### S5-dat-6 step 2"
capture noisily tabulate foreign, nolabel
gm26_save "S5-dat-6" 2 `=_rc'
display as text _n "#### S5-dat-6 step 3"
capture noisily do "code/S5-dat-6-3.do"
gm26_save "S5-dat-6" 3 `=_rc'
display as text _n "#### S5-dat-6 step 4"
capture noisily tabulate rep78 foreign, summarize(mpg)
gm26_save "S5-dat-6" 4 `=_rc'
display as text _n "#### S5-dat-6 step 5"
capture noisily tabulate rep78 foreign, chi2 exact
gm26_save "S5-dat-6" 5 `=_rc'
display as text _n "#### S5-dat-6 step 6"
capture noisily do "code/S5-dat-6-6.do"
gm26_save "S5-dat-6" 6 `=_rc'
display as text _n "#### S5-dat-6 step 7"
capture noisily do "code/S5-dat-6-7.do"
gm26_save "S5-dat-6" 7 `=_rc'

* ======================================================================
* S5-dat-7 · Frequencies of 1,000 and more (commas in tabulate, summarize, count, assert, replace, drop) on nlswork.dta, with missing
display as text _n "==== S5-dat-7"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork.dta" "https://www.stata-press.com/data/r19/nlswork.dta"
if _rc file write gm26 "S5-dat-7" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-dat-7 step 0"
capture noisily do "code/S5-dat-7-0.do"
gm26_save "S5-dat-7" 0 `=_rc'
display as text _n "#### S5-dat-7 step 1"
capture noisily assert !missing(union)
gm26_save "S5-dat-7" 1 `=_rc'
display as text _n "#### S5-dat-7 step 2"
capture noisily assert grade>=14 & !missing(grade) if collgrad==1
gm26_save "S5-dat-7" 2 `=_rc'
display as text _n "#### S5-dat-7 step 3"
capture noisily assert age>=18 & !missing(age), fast
gm26_save "S5-dat-7" 3 `=_rc'
display as text _n "#### S5-dat-7 step 4"
capture noisily do "code/S5-dat-7-4.do"
gm26_save "S5-dat-7" 4 `=_rc'

* ======================================================================
* S5-dat-8 · by and bysort: the group headings, a group with a missing value, by on data that are not sorted, in with by, and command
display as text _n "==== S5-dat-8"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "S5-dat-8" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-dat-8 step 0"
capture noisily do "code/S5-dat-8-0.do"
gm26_save "S5-dat-8" 0 `=_rc'
display as text _n "#### S5-dat-8 step 1"
capture noisily by rep78: count
gm26_save "S5-dat-8" 1 `=_rc'
display as text _n "#### S5-dat-8 step 2"
capture noisily bysort foreign rep78: count
gm26_save "S5-dat-8" 2 `=_rc'
display as text _n "#### S5-dat-8 step 3"
capture noisily by foreign: list make price in 1/2
gm26_save "S5-dat-8" 3 `=_rc'
display as text _n "#### S5-dat-8 step 4"
capture noisily by foreign: generate k = _n
gm26_save "S5-dat-8" 4 `=_rc'
display as text _n "#### S5-dat-8 step 5"
capture noisily bysort foreign (price): generate low = price[1]
gm26_save "S5-dat-8" 5 `=_rc'
display as text _n "#### S5-dat-8 step 6"
capture noisily do "code/S5-dat-8-6.do"
gm26_save "S5-dat-8" 6 `=_rc'

* ======================================================================
* S5-dat-9 · tabstat (several and single variables, by(), a by() variable with missing values, columns(statistics), format(), nototal
display as text _n "==== S5-dat-9"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "S5-dat-9" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-dat-9 step 0"
capture noisily do "code/S5-dat-9-0.do"
gm26_save "S5-dat-9" 0 `=_rc'
display as text _n "#### S5-dat-9 step 1"
capture noisily do "code/S5-dat-9-1.do"
gm26_save "S5-dat-9" 1 `=_rc'
display as text _n "#### S5-dat-9 step 2"
capture noisily do "code/S5-dat-9-2.do"
gm26_save "S5-dat-9" 2 `=_rc'
display as text _n "#### S5-dat-9 step 3"
capture noisily do "code/S5-dat-9-3.do"
gm26_save "S5-dat-9" 3 `=_rc'
display as text _n "#### S5-dat-9 step 4"
capture noisily table foreign rep78, statistic(mean mpg)
gm26_save "S5-dat-9" 4 `=_rc'
display as text _n "#### S5-dat-9 step 5"
capture noisily do "code/S5-dat-9-5.do"
gm26_save "S5-dat-9" 5 `=_rc'
display as text _n "#### S5-dat-9 step 6"
capture noisily summarize price, meanonly
gm26_save "S5-dat-9" 6 `=_rc'

* ======================================================================
* S5-dat-10 · describe (all, some, short, simple), codebook (labelled, missing values, many values, text, compact), ds, lookfor, level
display as text _n "==== S5-dat-10"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "S5-dat-10" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-dat-10 step 0"
capture noisily describe
gm26_save "S5-dat-10" 0 `=_rc'
display as text _n "#### S5-dat-10 step 1"
capture noisily do "code/S5-dat-10-1.do"
gm26_save "S5-dat-10" 1 `=_rc'
display as text _n "#### S5-dat-10 step 2"
capture noisily codebook rep78 foreign price make
gm26_save "S5-dat-10" 2 `=_rc'
display as text _n "#### S5-dat-10 step 3"
capture noisily codebook, compact
gm26_save "S5-dat-10" 3 `=_rc'
display as text _n "#### S5-dat-10 step 4"
capture noisily do "code/S5-dat-10-4.do"
gm26_save "S5-dat-10" 4 `=_rc'
display as text _n "#### S5-dat-10 step 5"
capture noisily do "code/S5-dat-10-5.do"
gm26_save "S5-dat-10" 5 `=_rc'

* ======================================================================
* S5-dat-11 · reshape long and wide on the data of [D] reshape: the full report table, variable labels after each step, reshape long /
display as text _n "==== S5-dat-11"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-dat-11.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-dat-11" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-dat-11 step 0"
capture noisily do "code/S5-dat-11-0.do"
gm26_save "S5-dat-11" 0 `=_rc'
display as text _n "#### S5-dat-11 step 1"
capture noisily do "code/S5-dat-11-1.do"
gm26_save "S5-dat-11" 1 `=_rc'
display as text _n "#### S5-dat-11 step 2"
capture noisily reshape long
gm26_save "S5-dat-11" 2 `=_rc'
display as text _n "#### S5-dat-11 step 3"
capture noisily reshape wide
gm26_save "S5-dat-11" 3 `=_rc'
display as text _n "#### S5-dat-11 step 4"
capture noisily do "code/S5-dat-11-4.do"
gm26_save "S5-dat-11" 4 `=_rc'
display as text _n "#### S5-dat-11 step 5"
capture noisily reshape wide inc, i(id) j(year)
gm26_save "S5-dat-11" 5 `=_rc'
display as text _n "#### S5-dat-11 step 6"
capture noisily do "code/S5-dat-11-6.do"
gm26_save "S5-dat-11" 6 `=_rc'

* ======================================================================
* S5-dat-12 · reshape errors (no such stub, i() does not identify the rows, no i(), j not unique within i) and reshape with a text j()
display as text _n "==== S5-dat-12"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-dat-12.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-dat-12" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-dat-12 step 0"
capture noisily reshape long nosuch, i(fam kid) j(x)
gm26_save "S5-dat-12" 0 `=_rc'
display as text _n "#### S5-dat-12 step 1"
capture noisily reshape long inc, i(fam) j(sex) string
gm26_save "S5-dat-12" 1 `=_rc'
display as text _n "#### S5-dat-12 step 2"
capture noisily reshape long inc, j(sex) string
gm26_save "S5-dat-12" 2 `=_rc'
display as text _n "#### S5-dat-12 step 3"
capture noisily do "code/S5-dat-12-3.do"
gm26_save "S5-dat-12" 3 `=_rc'
display as text _n "#### S5-dat-12 step 4"
capture noisily reshape wide score, i(fam) j(kid)
gm26_save "S5-dat-12" 4 `=_rc'

* ======================================================================
* S5-dat-13 · duplicates report, list, examples, tag and drop, with missing values, texts of different length, a varlist, no duplicate
display as text _n "==== S5-dat-13"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-dat-13.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-dat-13" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-dat-13 step 0"
capture noisily do "code/S5-dat-13-0.do"
gm26_save "S5-dat-13" 0 `=_rc'
display as text _n "#### S5-dat-13 step 1"
capture noisily do "code/S5-dat-13-1.do"
gm26_save "S5-dat-13" 1 `=_rc'
display as text _n "#### S5-dat-13 step 2"
capture noisily duplicates drop x y
gm26_save "S5-dat-13" 2 `=_rc'
display as text _n "#### S5-dat-13 step 3"
capture noisily do "code/S5-dat-13-3.do"
gm26_save "S5-dat-13" 3 `=_rc'

* ======================================================================
* S5-dat-14 · collapse with the default and with named statistics, by() with a missing value and with two variables, first and lastnm,
display as text _n "==== S5-dat-14"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "S5-dat-14" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-dat-14 step 0"
capture noisily do "code/S5-dat-14-0.do"
gm26_save "S5-dat-14" 0 `=_rc'
display as text _n "#### S5-dat-14 step 1"
capture noisily do "code/S5-dat-14-1.do"
gm26_save "S5-dat-14" 1 `=_rc'
display as text _n "#### S5-dat-14 step 2"
capture noisily do "code/S5-dat-14-2.do"
gm26_save "S5-dat-14" 2 `=_rc'
display as text _n "#### S5-dat-14 step 3"
capture noisily do "code/S5-dat-14-3.do"
gm26_save "S5-dat-14" 3 `=_rc'
display as text _n "#### S5-dat-14 step 4"
capture noisily collapse (mean) make
gm26_save "S5-dat-14" 4 `=_rc'
display as text _n "#### S5-dat-14 step 5"
capture noisily collapse (mean) price price
gm26_save "S5-dat-14" 5 `=_rc'
display as text _n "#### S5-dat-14 step 6"
capture noisily restore
gm26_save "S5-dat-14" 6 `=_rc'
display as text _n "#### S5-dat-14 step 7"
capture noisily do "code/S5-dat-14-7.do"
gm26_save "S5-dat-14" 7 `=_rc'

* ======================================================================
* S5-dat-15 · recode (labelled rules, min and max, missing, nonmissing, prefix(), rules without parentheses), encode and decode with l
display as text _n "==== S5-dat-15"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-dat-15.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-dat-15" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-dat-15 step 0"
capture noisily do "code/S5-dat-15-0.do"
gm26_save "S5-dat-15" 0 `=_rc'
display as text _n "#### S5-dat-15 step 1"
capture noisily recode x y (min/2 = 0) (missing = -1)
gm26_save "S5-dat-15" 1 `=_rc'
display as text _n "#### S5-dat-15 step 2"
capture noisily do "code/S5-dat-15-2.do"
gm26_save "S5-dat-15" 2 `=_rc'
display as text _n "#### S5-dat-15 step 3"
capture noisily recode y 99 = . 10/20 = 1 else = 2
gm26_save "S5-dat-15" 3 `=_rc'
display as text _n "#### S5-dat-15 step 4"
capture noisily recode s (1 = 2)
gm26_save "S5-dat-15" 4 `=_rc'
display as text _n "#### S5-dat-15 step 5"
capture noisily do "code/S5-dat-15-5.do"
gm26_save "S5-dat-15" 5 `=_rc'
display as text _n "#### S5-dat-15 step 6"
capture noisily do "code/S5-dat-15-6.do"
gm26_save "S5-dat-15" 6 `=_rc'

* ======================================================================
* S5-dat-16 · label define (add, modify, an existing label, an existing value), label list, dir and drop, a long variable label in tab
display as text _n "==== S5-dat-16"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-dat-16.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-dat-16" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-dat-16 step 0"
capture noisily do "code/S5-dat-16-0.do"
gm26_save "S5-dat-16" 0 `=_rc'
display as text _n "#### S5-dat-16 step 1"
capture noisily label define yn 2 "Perhaps", add
gm26_save "S5-dat-16" 1 `=_rc'
display as text _n "#### S5-dat-16 step 2"
capture noisily label define yn 1 "again"
gm26_save "S5-dat-16" 2 `=_rc'
display as text _n "#### S5-dat-16 step 3"
capture noisily do "code/S5-dat-16-3.do"
gm26_save "S5-dat-16" 3 `=_rc'
display as text _n "#### S5-dat-16 step 4"
capture noisily label drop yn
gm26_save "S5-dat-16" 4 `=_rc'
display as text _n "#### S5-dat-16 step 5"
capture noisily do "code/S5-dat-16-5.do"
gm26_save "S5-dat-16" 5 `=_rc'
display as text _n "#### S5-dat-16 step 6"
capture noisily rename score y_new
gm26_save "S5-dat-16" 6 `=_rc'

* ======================================================================
* S5-dat-17 · mvdecode with several codes, a name of more than 12 characters, a text variable, a code that does not occur, codes turne
display as text _n "==== S5-dat-17"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-dat-17.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-dat-17" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-dat-17 step 0"
capture noisily mvdecode income averylongvariablename twelve_chars s, mv(99 999)
gm26_save "S5-dat-17" 0 `=_rc'
display as text _n "#### S5-dat-17 step 1"
capture noisily mvdecode income, mv(98=.a)
gm26_save "S5-dat-17" 1 `=_rc'
display as text _n "#### S5-dat-17 step 2"
capture noisily do "code/S5-dat-17-2.do"
gm26_save "S5-dat-17" 2 `=_rc'
display as text _n "#### S5-dat-17 step 3"
capture noisily mvencode income averylongvariablename, mv(-9)
gm26_save "S5-dat-17" 3 `=_rc'
display as text _n "#### S5-dat-17 step 4"
capture noisily mvdecode _all, mv(-9)
gm26_save "S5-dat-17" 4 `=_rc'
display as text _n "#### S5-dat-17 step 5"
capture noisily mvencode _all, mv(1)
gm26_save "S5-dat-17" 5 `=_rc'

* ======================================================================
* S5-dat-18 · assert (true, false, rc0, fast, null, no observations, _N, subscripts, by) and isid (one and several variables, missing 
display as text _n "==== S5-dat-18"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-dat-18.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-dat-18" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-dat-18 step 0"
capture noisily do "code/S5-dat-18-0.do"
gm26_save "S5-dat-18" 0 `=_rc'
display as text _n "#### S5-dat-18 step 1"
capture noisily assert y > 4
gm26_save "S5-dat-18" 1 `=_rc'
display as text _n "#### S5-dat-18 step 2"
capture noisily assert y < 9
gm26_save "S5-dat-18" 2 `=_rc'
display as text _n "#### S5-dat-18 step 3"
capture noisily assert y > 4 if y > 100, null
gm26_save "S5-dat-18" 3 `=_rc'
display as text _n "#### S5-dat-18 step 4"
capture noisily assert y[1] == 2
gm26_save "S5-dat-18" 4 `=_rc'
display as text _n "#### S5-dat-18 step 5"
capture noisily by g, sort: assert _N == 2
gm26_save "S5-dat-18" 5 `=_rc'
display as text _n "#### S5-dat-18 step 6"
capture noisily bysort g (y): assert y > y[_n-1] if _n > 1
gm26_save "S5-dat-18" 6 `=_rc'
display as text _n "#### S5-dat-18 step 7"
capture noisily isid id
gm26_save "S5-dat-18" 7 `=_rc'
display as text _n "#### S5-dat-18 step 8"
capture noisily isid id k
gm26_save "S5-dat-18" 8 `=_rc'
display as text _n "#### S5-dat-18 step 9"
capture noisily isid z
gm26_save "S5-dat-18" 9 `=_rc'
display as text _n "#### S5-dat-18 step 10"
capture noisily isid g id
gm26_save "S5-dat-18" 10 `=_rc'

* ======================================================================
* S5-dat-19 · destring (nonnumeric characters, ignore(), force, percent, already numeric) and tostring (with and without format()): me
display as text _n "==== S5-dat-19"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-dat-19.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-dat-19" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-dat-19 step 0"
capture noisily destring a, generate(a1)
gm26_save "S5-dat-19" 0 `=_rc'
display as text _n "#### S5-dat-19 step 1"
capture noisily destring d, generate(d2) percent
gm26_save "S5-dat-19" 1 `=_rc'
display as text _n "#### S5-dat-19 step 2"
capture noisily do "code/S5-dat-19-2.do"
gm26_save "S5-dat-19" 2 `=_rc'
display as text _n "#### S5-dat-19 step 3"
capture noisily destring c, replace
gm26_save "S5-dat-19" 3 `=_rc'
display as text _n "#### S5-dat-19 step 4"
capture noisily do "code/S5-dat-19-4.do"
gm26_save "S5-dat-19" 4 `=_rc'

* ======================================================================
* S5-dat-20 · xtile (labels, ties, missing values) and egen: values, storage types, variable labels and missing-value lines of mean, s
display as text _n "==== S5-dat-20"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "S5-dat-20" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-dat-20 step 0"
capture noisily do "code/S5-dat-20-0.do"
gm26_save "S5-dat-20" 0 `=_rc'
display as text _n "#### S5-dat-20 step 1"
capture noisily do "code/S5-dat-20-1.do"
gm26_save "S5-dat-20" 1 `=_rc'
display as text _n "#### S5-dat-20 step 2"
capture noisily do "code/S5-dat-20-2.do"
gm26_save "S5-dat-20" 2 `=_rc'
display as text _n "#### S5-dat-20 step 3"
capture noisily egen rmis = rowmiss(rep78 make)
gm26_save "S5-dat-20" 3 `=_rc'
display as text _n "#### S5-dat-20 step 4"
capture noisily do "code/S5-dat-20-4.do"
gm26_save "S5-dat-20" 4 `=_rc'
display as text _n "#### S5-dat-20 step 5"
capture noisily do "code/S5-dat-20-5.do"
gm26_save "S5-dat-20" 5 `=_rc'

* ======================================================================
* S5-dat-21 · Date functions in generate (date, daily, monthly, clock, mdy, ym, yq, quarter, wofd, hofd, dofm, yofd), impossible dates
display as text _n "==== S5-dat-21"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-dat-21.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-dat-21" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-dat-21 step 0"
capture noisily do "code/S5-dat-21-0.do"
gm26_save "S5-dat-21" 0 `=_rc'
display as text _n "#### S5-dat-21 step 1"
capture noisily do "code/S5-dat-21-1.do"
gm26_save "S5-dat-21" 1 `=_rc'
display as text _n "#### S5-dat-21 step 2"
capture noisily do "code/S5-dat-21-2.do"
gm26_save "S5-dat-21" 2 `=_rc'
display as text _n "#### S5-dat-21 step 3"
capture noisily do "code/S5-dat-21-3.do"
gm26_save "S5-dat-21" 3 `=_rc'
display as text _n "#### S5-dat-21 step 4"
capture noisily do "code/S5-dat-21-4.do"
gm26_save "S5-dat-21" 4 `=_rc'
display as text _n "#### S5-dat-21 step 5"
capture noisily tabstat d1, statistics(min max) format(%td)
gm26_save "S5-dat-21" 5 `=_rc'

* ======================================================================
* S5-dat-22 · Date functions and date formats in display, with the last week of a year, leap years, two-digit years and dates written 
display as text _n "==== S5-dat-22"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
clear
display as text _n "#### S5-dat-22 step 0"
capture noisily display %td 21929
gm26_save "S5-dat-22" 0 `=_rc'
display as text _n "#### S5-dat-22 step 1"
capture noisily do "code/S5-dat-22-1.do"
gm26_save "S5-dat-22" 1 `=_rc'
display as text _n "#### S5-dat-22 step 2"
capture noisily do "code/S5-dat-22-2.do"
gm26_save "S5-dat-22" 2 `=_rc'

* ======================================================================
* S5-dat-23 · String functions in generate, replace and if (length, case, substr, strpos, subinstr, word, trim, real, string, regular 
display as text _n "==== S5-dat-23"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-dat-23.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-dat-23" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-dat-23 step 0"
capture noisily do "code/S5-dat-23-0.do"
gm26_save "S5-dat-23" 0 `=_rc'
display as text _n "#### S5-dat-23 step 1"
capture noisily do "code/S5-dat-23-1.do"
gm26_save "S5-dat-23" 1 `=_rc'
display as text _n "#### S5-dat-23 step 2"
capture noisily do "code/S5-dat-23-2.do"
gm26_save "S5-dat-23" 2 `=_rc'
display as text _n "#### S5-dat-23 step 3"
capture noisily do "code/S5-dat-23-3.do"
gm26_save "S5-dat-23" 3 `=_rc'
display as text _n "#### S5-dat-23 step 4"
capture noisily generate bad = name * 2
gm26_save "S5-dat-23" 4 `=_rc'
display as text _n "#### S5-dat-23 step 5"
capture noisily do "code/S5-dat-23-5.do"
gm26_save "S5-dat-23" 5 `=_rc'

* ======================================================================
* S5-dat-24 · display of 27 numbers (thirds, large, small, very large, very small, negative, missing) without a format and with %8.0g,
display as text _n "==== S5-dat-24"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
clear
display as text _n "#### S5-dat-24 step 0"
capture noisily do "code/S5-dat-24-0.do"
gm26_save "S5-dat-24" 0 `=_rc'
display as text _n "#### S5-dat-24 step 1"
capture noisily do "code/S5-dat-24-1.do"
gm26_save "S5-dat-24" 1 `=_rc'
display as text _n "#### S5-dat-24 step 2"
capture noisily do "code/S5-dat-24-2.do"
gm26_save "S5-dat-24" 2 `=_rc'
display as text _n "#### S5-dat-24 step 3"
capture noisily do "code/S5-dat-24-3.do"
gm26_save "S5-dat-24" 3 `=_rc'
display as text _n "#### S5-dat-24 step 4"
capture noisily do "code/S5-dat-24-4.do"
gm26_save "S5-dat-24" 4 `=_rc'

* ======================================================================
* S5-dat-25 · display: precedence, comparisons, rounding of negative numbers, functions with missing arguments, several items with _n,
display as text _n "==== S5-dat-25"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
clear
display as text _n "#### S5-dat-25 step 0"
capture noisily do "code/S5-dat-25-0.do"
gm26_save "S5-dat-25" 0 `=_rc'
display as text _n "#### S5-dat-25 step 1"
capture noisily display missing(.) " " missing(3) " " inrange(5, 1, 10) " " inlist(3, 1, 2, 3)
gm26_save "S5-dat-25" 1 `=_rc'
display as text _n "#### S5-dat-25 step 2"
capture noisily display 1 "abc" 2 _n "next line"
gm26_save "S5-dat-25" 2 `=_rc'
display as text _n "#### S5-dat-25 step 3"
capture noisily display "a b", 5
gm26_save "S5-dat-25" 3 `=_rc'
display as text _n "#### S5-dat-25 step 4"
capture noisily display .a
gm26_save "S5-dat-25" 4 `=_rc'

* ======================================================================
* S5-dat-26 · Distribution functions to 12 decimals: normal, t, chi-squared and F (with noninteger df), their inverses, tukeyprob() an
display as text _n "==== S5-dat-26"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
clear
display as text _n "#### S5-dat-26 step 0"
capture noisily do "code/S5-dat-26-0.do"
gm26_save "S5-dat-26" 0 `=_rc'
display as text _n "#### S5-dat-26 step 1"
capture noisily do "code/S5-dat-26-1.do"
gm26_save "S5-dat-26" 1 `=_rc'
display as text _n "#### S5-dat-26 step 2"
capture noisily do "code/S5-dat-26-2.do"
gm26_save "S5-dat-26" 2 `=_rc'

* ======================================================================
* S5-dat-27 · return list and ereturn list (names, order, digits), and r(), e(), _b[], _se[], scalars and x[1] in generate, if and dis
display as text _n "==== S5-dat-27"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "S5-dat-27" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-dat-27 step 0"
capture noisily do "code/S5-dat-27-0.do"
gm26_save "S5-dat-27" 0 `=_rc'
display as text _n "#### S5-dat-27 step 1"
capture noisily do "code/S5-dat-27-1.do"
gm26_save "S5-dat-27" 1 `=_rc'
display as text _n "#### S5-dat-27 step 2"
capture noisily do "code/S5-dat-27-2.do"
gm26_save "S5-dat-27" 2 `=_rc'
display as text _n "#### S5-dat-27 step 3"
capture noisily do "code/S5-dat-27-3.do"
gm26_save "S5-dat-27" 3 `=_rc'
display as text _n "#### S5-dat-27 step 4"
capture noisily do "code/S5-dat-27-4.do"
gm26_save "S5-dat-27" 4 `=_rc'
display as text _n "#### S5-dat-27 step 5"
capture noisily do "code/S5-dat-27-5.do"
gm26_save "S5-dat-27" 5 `=_rc'
display as text _n "#### S5-dat-27 step 6"
capture noisily do "code/S5-dat-27-6.do"
gm26_save "S5-dat-27" 6 `=_rc'
display as text _n "#### S5-dat-27 step 7"
capture noisily display _b[nosuch]
gm26_save "S5-dat-27" 7 `=_rc'
display as text _n "#### S5-dat-27 step 8"
capture noisily generate gap = price - price[_n-1]
gm26_save "S5-dat-27" 8 `=_rc'

* ======================================================================
* S5-dat-28 · Missing values in conditions and tables: x > # with missing values, x == . against .a and .b, x < ., tabulate and codebo
display as text _n "==== S5-dat-28"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-dat-28.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-dat-28" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-dat-28 step 0"
capture noisily do "code/S5-dat-28-0.do"
gm26_save "S5-dat-28" 0 `=_rc'
display as text _n "#### S5-dat-28 step 1"
capture noisily do "code/S5-dat-28-1.do"
gm26_save "S5-dat-28" 1 `=_rc'
display as text _n "#### S5-dat-28 step 2"
capture noisily do "code/S5-dat-28-2.do"
gm26_save "S5-dat-28" 2 `=_rc'

* ======================================================================
* S5-dat-29 · A labelled variable with . and .a in a Stata dataset (the example of [D] codebook): codebook (Unique mv codes, Missing .
display as text _n "==== S5-dat-29"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "educ3.dta" "https://www.stata-press.com/data/r19/educ3.dta"
if _rc file write gm26 "S5-dat-29" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-dat-29 step 0"
capture noisily codebook fips division
gm26_save "S5-dat-29" 0 `=_rc'
display as text _n "#### S5-dat-29 step 1"
capture noisily do "code/S5-dat-29-1.do"
gm26_save "S5-dat-29" 1 `=_rc'

* ======================================================================
* S5-dat-30 · Macros, loops, quietly, capture, scalars and if/else as do-files: how the results print inside loops, a local that holds
display as text _n "==== S5-dat-30"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "S5-dat-30" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-dat-30 step 0"
capture noisily do "code/S5-dat-30-0.do"
gm26_save "S5-dat-30" 0 `=_rc'
display as text _n "#### S5-dat-30 step 1"
capture noisily do "code/S5-dat-30-1.do"
gm26_save "S5-dat-30" 1 `=_rc'
display as text _n "#### S5-dat-30 step 2"
capture noisily do "code/S5-dat-30-2.do"
gm26_save "S5-dat-30" 2 `=_rc'
display as text _n "#### S5-dat-30 step 3"
capture noisily do "code/S5-dat-30-3.do"
gm26_save "S5-dat-30" 3 `=_rc'
display as text _n "#### S5-dat-30 step 4"
capture noisily do "code/S5-dat-30-4.do"
gm26_save "S5-dat-30" 4 `=_rc'
display as text _n "#### S5-dat-30 step 5"
capture noisily do "code/S5-dat-30-5.do"
gm26_save "S5-dat-30" 5 `=_rc'

* ======================================================================
* S5-pow-onemean · power onemean: numbers wider than 9 columns (a large N, large means), the smallest N, a lower one-sided test, beta() (is
display as text _n "==== S5-pow-onemean"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
clear
display as text _n "#### S5-pow-onemean step 0"
capture noisily power onemean 0 0.001
gm26_save "S5-pow-onemean" 0 `=_rc'
display as text _n "#### S5-pow-onemean step 1"
capture noisily power onemean 0 0.02, nfractional
gm26_save "S5-pow-onemean" 1 `=_rc'
display as text _n "#### S5-pow-onemean step 2"
capture noisily power onemean 123456.789 123556.789, sd(1234.5)
gm26_save "S5-pow-onemean" 2 `=_rc'
display as text _n "#### S5-pow-onemean step 3"
capture noisily power onemean 0 10
gm26_save "S5-pow-onemean" 3 `=_rc'
display as text _n "#### S5-pow-onemean step 4"
capture noisily power onemean 0 10, knownsd
gm26_save "S5-pow-onemean" 4 `=_rc'
display as text _n "#### S5-pow-onemean step 5"
capture noisily power onemean 0 5, n(2)
gm26_save "S5-pow-onemean" 5 `=_rc'
display as text _n "#### S5-pow-onemean step 6"
capture noisily power onemean 5 3, sd(2) onesided
gm26_save "S5-pow-onemean" 6 `=_rc'
display as text _n "#### S5-pow-onemean step 7"
capture noisily power onemean 0 0.5, beta(0.1)
gm26_save "S5-pow-onemean" 7 `=_rc'
display as text _n "#### S5-pow-onemean step 8"
capture noisily power onemean 0 0.5, log
gm26_save "S5-pow-onemean" 8 `=_rc'
display as text _n "#### S5-pow-onemean step 9"
capture noisily power onemean 0 0.5, n(30.5) nfractional
gm26_save "S5-pow-onemean" 9 `=_rc'
display as text _n "#### S5-pow-onemean step 10"
capture noisily power onemean 0 0.5, n(30.5)
gm26_save "S5-pow-onemean" 10 `=_rc'

* ======================================================================
* S5-pow-twomeans · power twomeans: "Actual sample sizes" when n() or nratio() does not split into whole groups, nfractional, unequal known 
display as text _n "==== S5-pow-twomeans"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
clear
display as text _n "#### S5-pow-twomeans step 0"
capture noisily power twomeans 0 1, n(51)
gm26_save "S5-pow-twomeans" 0 `=_rc'
display as text _n "#### S5-pow-twomeans step 1"
capture noisily power twomeans 0 1, n(51) nfractional
gm26_save "S5-pow-twomeans" 1 `=_rc'
display as text _n "#### S5-pow-twomeans step 2"
capture noisily power twomeans 0 1, n(50) nratio(2)
gm26_save "S5-pow-twomeans" 2 `=_rc'
display as text _n "#### S5-pow-twomeans step 3"
capture noisily power twomeans 0 1, n1(25) nratio(1.3)
gm26_save "S5-pow-twomeans" 3 `=_rc'
display as text _n "#### S5-pow-twomeans step 4"
capture noisily power twomeans 0 1, nratio(0.5) nfractional
gm26_save "S5-pow-twomeans" 4 `=_rc'
display as text _n "#### S5-pow-twomeans step 5"
capture noisily power twomeans 0 1, sd1(1) sd2(3) knownsds nratio(2)
gm26_save "S5-pow-twomeans" 5 `=_rc'
display as text _n "#### S5-pow-twomeans step 6"
capture noisily power twomeans 0 0.0005, knownsds
gm26_save "S5-pow-twomeans" 6 `=_rc'
display as text _n "#### S5-pow-twomeans step 7"
capture noisily power twomeans 0 1, compute(N2) n1(20)
gm26_save "S5-pow-twomeans" 7 `=_rc'
display as text _n "#### S5-pow-twomeans step 8"
capture noisily power twomeans 0 1, compute(N2) n1(3)
gm26_save "S5-pow-twomeans" 8 `=_rc'

* ======================================================================
* S5-pow-props · power oneproportion, twoproportions and onecorrelation: the labels of the ratio(), rrisk() and rdiff() rows and of delta
display as text _n "==== S5-pow-props"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
clear
display as text _n "#### S5-pow-props step 0"
capture noisily power oneproportion 0.3 0.5, test(wald) continuity
gm26_save "S5-pow-props" 0 `=_rc'
display as text _n "#### S5-pow-props step 1"
capture noisily power oneproportion 0.3, diff(0.2) n(40) test(wald)
gm26_save "S5-pow-props" 1 `=_rc'
display as text _n "#### S5-pow-props step 2"
capture noisily power twoproportions 0.2 0.35, continuity
gm26_save "S5-pow-props" 2 `=_rc'
display as text _n "#### S5-pow-props step 3"
capture noisily power twoproportions 0.2, ratio(1.5)
gm26_save "S5-pow-props" 3 `=_rc'
display as text _n "#### S5-pow-props step 4"
capture noisily power twoproportions 0.2, rrisk(1.5)
gm26_save "S5-pow-props" 4 `=_rc'
display as text _n "#### S5-pow-props step 5"
capture noisily power twoproportions 0.2, rdiff(0.1)
gm26_save "S5-pow-props" 5 `=_rc'
display as text _n "#### S5-pow-props step 6"
capture noisily power twoproportions 0.2, oratio(2) n(200)
gm26_save "S5-pow-props" 6 `=_rc'
display as text _n "#### S5-pow-props step 7"
capture noisily power twoproportions 0.2 0.3, effect(rrisk) n(101)
gm26_save "S5-pow-props" 7 `=_rc'
display as text _n "#### S5-pow-props step 8"
capture noisily power twoproportions 0.2 0.3, effect(rdiff) onesided nratio(1.7)
gm26_save "S5-pow-props" 8 `=_rc'
display as text _n "#### S5-pow-props step 9"
capture noisily power onecorrelation 0.3, diff(-0.2) n(40)
gm26_save "S5-pow-props" 9 `=_rc'
display as text _n "#### S5-pow-props step 10"
capture noisily power onecorrelation 0 0.95
gm26_save "S5-pow-props" 10 `=_rc'

* ======================================================================
* S5-pow-paired · power pairedmeans in its two-column layout (sd1() and sd2(), sd(), means wider than 9 columns, a null difference with kn
display as text _n "==== S5-pow-paired"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
clear
display as text _n "#### S5-pow-paired step 0"
capture noisily power pairedmeans 10 12, corr(0.5) sd1(2) sd2(4)
gm26_save "S5-pow-paired" 0 `=_rc'
display as text _n "#### S5-pow-paired step 1"
capture noisily power pairedmeans, altdiff(2) corr(0.5) sd(4)
gm26_save "S5-pow-paired" 1 `=_rc'
display as text _n "#### S5-pow-paired step 2"
capture noisily power pairedmeans 123456.5 123556.5, corr(0.5) sd(1234.5)
gm26_save "S5-pow-paired" 2 `=_rc'
display as text _n "#### S5-pow-paired step 3"
capture noisily power pairedmeans 10 12, sddiff(3) nulldiff(1) onesided knownsd
gm26_save "S5-pow-paired" 3 `=_rc'
display as text _n "#### S5-pow-paired step 4"
capture noisily power oneway 5 6 7 8, varerror(9) n(50)
gm26_save "S5-pow-paired" 4 `=_rc'
display as text _n "#### S5-pow-paired step 5"
capture noisily power oneway 5 6 7 8, varerror(9) nfractional
gm26_save "S5-pow-paired" 5 `=_rc'
display as text _n "#### S5-pow-paired step 6"
capture noisily power oneway 1 2 3 4 5 6 7 8 9 10 11 12, varerror(50)
gm26_save "S5-pow-paired" 6 `=_rc'
display as text _n "#### S5-pow-paired step 7"
capture noisily power oneway, ngroups(3) varmeans(0.0625)
gm26_save "S5-pow-paired" 7 `=_rc'

* ======================================================================
* S5-pow-ciwidth · ciwidth onemean: the title of a one-sided interval (the manual prints "Student's t upper CI"), onesided as a synonym of 
display as text _n "==== S5-pow-ciwidth"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
clear
display as text _n "#### S5-pow-ciwidth step 0"
capture noisily ciwidth onemean, width(1) probwidth(0.9) upper
gm26_save "S5-pow-ciwidth" 0 `=_rc'
display as text _n "#### S5-pow-ciwidth step 1"
capture noisily ciwidth onemean, width(1) probwidth(0.9) lower
gm26_save "S5-pow-ciwidth" 1 `=_rc'
display as text _n "#### S5-pow-ciwidth step 2"
capture noisily ciwidth onemean, width(1) knownsd upper nfractional
gm26_save "S5-pow-ciwidth" 2 `=_rc'
display as text _n "#### S5-pow-ciwidth step 3"
capture noisily ciwidth onemean, width(1) probwidth(0.9) onesided
gm26_save "S5-pow-ciwidth" 3 `=_rc'
display as text _n "#### S5-pow-ciwidth step 4"
capture noisily ciwidth onemean, width(1) probwidth(0.9) alpha(0.1)
gm26_save "S5-pow-ciwidth" 4 `=_rc'
display as text _n "#### S5-pow-ciwidth step 5"
capture noisily ciwidth onemean, n(24) probwidth(0.9) sd(123456)
gm26_save "S5-pow-ciwidth" 5 `=_rc'
display as text _n "#### S5-pow-ciwidth step 6"
capture noisily ciwidth onemean, width(1)
gm26_save "S5-pow-ciwidth" 6 `=_rc'

* ======================================================================
* S5-pow-errors · What Stata says for common mistakes in power (each line is meant to give an error, except perhaps power(0.04)): no diffe
display as text _n "==== S5-pow-errors"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
clear
display as text _n "#### S5-pow-errors step 0"
capture noisily power onemean 0 0
gm26_save "S5-pow-errors" 0 `=_rc'
display as text _n "#### S5-pow-errors step 1"
capture noisily power onemean 0
gm26_save "S5-pow-errors" 1 `=_rc'
display as text _n "#### S5-pow-errors step 2"
capture noisily power onemean 0 0.5, power(80)
gm26_save "S5-pow-errors" 2 `=_rc'
display as text _n "#### S5-pow-errors step 3"
capture noisily power onemean 0 0.5, alpha(5)
gm26_save "S5-pow-errors" 3 `=_rc'
display as text _n "#### S5-pow-errors step 4"
capture noisily power onemean 0 0.5, power(0.04)
gm26_save "S5-pow-errors" 4 `=_rc'
display as text _n "#### S5-pow-errors step 5"
capture noisily power onemean 0 0.5, sd(-1)
gm26_save "S5-pow-errors" 5 `=_rc'
display as text _n "#### S5-pow-errors step 6"
capture noisily power onemean 0 0.5, n(1)
gm26_save "S5-pow-errors" 6 `=_rc'
display as text _n "#### S5-pow-errors step 7"
capture noisily power twomeans 0 1, sd1(1)
gm26_save "S5-pow-errors" 7 `=_rc'
display as text _n "#### S5-pow-errors step 8"
capture noisily power pairedmeans 0 1
gm26_save "S5-pow-errors" 8 `=_rc'
display as text _n "#### S5-pow-errors step 9"
capture noisily power oneproportion 0.5 1.2
gm26_save "S5-pow-errors" 9 `=_rc'
display as text _n "#### S5-pow-errors step 10"
capture noisily power onecorrelation 0 1
gm26_save "S5-pow-errors" 10 `=_rc'
display as text _n "#### S5-pow-errors step 11"
capture noisily power oneway 5 5 5
gm26_save "S5-pow-errors" 11 `=_rc'

* ======================================================================
* S5-pow-beyond · What the calculator says it does not do, kept because each takes no time and shows the layout: a list of values (the tab
display as text _n "==== S5-pow-beyond"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
clear
display as text _n "#### S5-pow-beyond step 0"
capture noisily power twomeans 0 0.5, n(50 100 1500)
gm26_save "S5-pow-beyond" 0 `=_rc'
display as text _n "#### S5-pow-beyond step 1"
capture noisily power twomeans 0, n(100) power(0.8)
gm26_save "S5-pow-beyond" 1 `=_rc'
display as text _n "#### S5-pow-beyond step 2"
capture noisily power twoproportions 0.2 0.35, test(lrchi2)
gm26_save "S5-pow-beyond" 2 `=_rc'
display as text _n "#### S5-pow-beyond step 3"
capture noisily power twoproportions 0.2 0.5, test(fisher) n(80)
gm26_save "S5-pow-beyond" 3 `=_rc'
display as text _n "#### S5-pow-beyond step 4"
capture noisily power oneproportion 0.3 0.5, n(40) test(binomial)
gm26_save "S5-pow-beyond" 4 `=_rc'
display as text _n "#### S5-pow-beyond step 5"
capture noisily power oneway 5 6 7, varerror(9) contrast(1 0 -1)
gm26_save "S5-pow-beyond" 5 `=_rc'

* ======================================================================
* S5-pow-split · splitsample: the sample sizes and the show table are fixed (only which rows are drawn is random); values(), ratios, a lo
display as text _n "==== S5-pow-split"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages_mi.csv" ""
if _rc file write gm26 "S5-pow-split" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-pow-split step 0"
capture noisily splitsample in 1/101, generate(s1) rseed(1729) show
gm26_save "S5-pow-split" 0 `=_rc'
display as text _n "#### S5-pow-split step 1"
capture noisily splitsample, generate(s2) nsplit(7) rseed(1729) show
gm26_save "S5-pow-split" 1 `=_rc'
display as text _n "#### S5-pow-split step 2"
capture noisily splitsample, generate(a_long_sample_name) split(0.8 0.2) values(0 100) rseed(1729) show
gm26_save "S5-pow-split" 2 `=_rc'
display as text _n "#### S5-pow-split step 3"
capture noisily splitsample, generate(s2, replace) split(1 1 2) rseed(1729) show percent
gm26_save "S5-pow-split" 3 `=_rc'
display as text _n "#### S5-pow-split step 4"
capture noisily splitsample y x1 grp, generate(s3) rseed(1729) show
gm26_save "S5-pow-split" 4 `=_rc'
display as text _n "#### S5-pow-split step 5"
capture noisily splitsample, generate(s5) balance(grp bin) rseed(1729) show
gm26_save "S5-pow-split" 5 `=_rc'
display as text _n "#### S5-pow-split step 6"
capture noisily splitsample, generate(s1)
gm26_save "S5-pow-split" 6 `=_rc'
display as text _n "#### S5-pow-split step 7"
capture noisily splitsample, generate(s9) values(2 1)
gm26_save "S5-pow-split" 7 `=_rc'
display as text _n "#### S5-pow-split step 8"
capture noisily splitsample, generate(s9) percent
gm26_save "S5-pow-split" 8 `=_rc'

* ======================================================================
* S5-pow-markout · mark and markout: a marker for the rows with nothing missing; a string variable in the list (rule 6 of [P] mark: no row 
display as text _n "==== S5-pow-markout"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages_mi.csv" ""
if _rc file write gm26 "S5-pow-markout" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-pow-markout step 0"
capture noisily do "code/S5-pow-markout-0.do"
gm26_save "S5-pow-markout" 0 `=_rc'
display as text _n "#### S5-pow-markout step 1"
capture noisily markout ok1 y x1
gm26_save "S5-pow-markout" 1 `=_rc'
display as text _n "#### S5-pow-markout step 2"
capture noisily markout ok2 y grp
gm26_save "S5-pow-markout" 2 `=_rc'
display as text _n "#### S5-pow-markout step 3"
capture noisily markout ok3 y grp, strok
gm26_save "S5-pow-markout" 3 `=_rc'
display as text _n "#### S5-pow-markout step 4"
capture noisily summarize ok1 ok2 ok3
gm26_save "S5-pow-markout" 4 `=_rc'
display as text _n "#### S5-pow-markout step 5"
capture noisily mark ok4 if x2 > 0
gm26_save "S5-pow-markout" 5 `=_rc'
display as text _n "#### S5-pow-markout step 6"
capture noisily count if ok4
gm26_save "S5-pow-markout" 6 `=_rc'

* ======================================================================
* S5-pow-lasso · lasso linear. The first lassocoef is meant to fail (no estimation results yet). Then: the iteration log, nolog, the head
display as text _n "==== S5-pow-lasso"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-pow-lasso" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-pow-lasso step 0"
capture noisily lassocoef
gm26_save "S5-pow-lasso" 0 `=_rc'
display as text _n "#### S5-pow-lasso step 1"
capture noisily lasso linear y x1 x2 item1 item2 item3 item4 cnt i.gnum, rseed(1729)
gm26_save "S5-pow-lasso" 1 `=_rc'
display as text _n "#### S5-pow-lasso step 2"
capture noisily lassocoef
gm26_save "S5-pow-lasso" 2 `=_rc'
display as text _n "#### S5-pow-lasso step 3"
capture noisily lassocoef, display(coef)
gm26_save "S5-pow-lasso" 3 `=_rc'
display as text _n "#### S5-pow-lasso step 4"
capture noisily lassocoef, display(coef, postselection) nolegend
gm26_save "S5-pow-lasso" 4 `=_rc'
display as text _n "#### S5-pow-lasso step 5"
capture noisily lassocoef, display(coef, penalized) sort(coef, standardized)
gm26_save "S5-pow-lasso" 5 `=_rc'
display as text _n "#### S5-pow-lasso step 6"
capture noisily lassogof
gm26_save "S5-pow-lasso" 6 `=_rc'
display as text _n "#### S5-pow-lasso step 7"
capture noisily lassogof, over(grp2)
gm26_save "S5-pow-lasso" 7 `=_rc'
display as text _n "#### S5-pow-lasso step 8"
capture noisily lassoknots
gm26_save "S5-pow-lasso" 8 `=_rc'
display as text _n "#### S5-pow-lasso step 9"
capture noisily lasso linear y x1, nolog rseed(1729)
gm26_save "S5-pow-lasso" 9 `=_rc'

* ======================================================================
* S5-pow-lassofix · lasso linear on two strong predictors, which cross-validation always keeps: the postselection coefficients and the fit a
display as text _n "==== S5-pow-lassofix"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-pow-lassofix" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-pow-lassofix step 0"
capture noisily lasso linear y x1 x2, rseed(1729)
gm26_save "S5-pow-lassofix" 0 `=_rc'
display as text _n "#### S5-pow-lassofix step 1"
capture noisily lassocoef, display(coef, postselection)
gm26_save "S5-pow-lassofix" 1 `=_rc'
display as text _n "#### S5-pow-lassofix step 2"
capture noisily lassogof, over(bin) postselection
gm26_save "S5-pow-lassofix" 2 `=_rc'
display as text _n "#### S5-pow-lassofix step 3"
capture noisily lasso linear y x1 x2 if time <= 3, rseed(1729)
gm26_save "S5-pow-lassofix" 3 `=_rc'
display as text _n "#### S5-pow-lassofix step 4"
capture noisily lassogof, postselection
gm26_save "S5-pow-lassofix" 4 `=_rc'

* ======================================================================
* S5-pow-logit · lasso logit and elasticnet: the deviance columns, lassocoef with eform, ridge (alpha(0): how the first lambda is chosen)
display as text _n "==== S5-pow-logit"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-pow-logit" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-pow-logit step 0"
capture noisily lasso logit bin x1 x2 item1 item2 item3 item4, rseed(1729)
gm26_save "S5-pow-logit" 0 `=_rc'
display as text _n "#### S5-pow-logit step 1"
capture noisily lassocoef, display(coef, postselection eform)
gm26_save "S5-pow-logit" 1 `=_rc'
display as text _n "#### S5-pow-logit step 2"
capture noisily lassogof, over(gnum)
gm26_save "S5-pow-logit" 2 `=_rc'
display as text _n "#### S5-pow-logit step 3"
capture noisily elasticnet linear y x1 x2 item1 item2, alpha(0) rseed(1729)
gm26_save "S5-pow-logit" 3 `=_rc'
display as text _n "#### S5-pow-logit step 4"
capture noisily elasticnet linear y x1 x2 item1 item2, nolog rseed(1729)
gm26_save "S5-pow-logit" 4 `=_rc'

* ======================================================================
* S5-pow-mi · mi set, register, impute chained and estimate, with the messages for steps in the wrong order. The counts and the summar
display as text _n "==== S5-pow-mi"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages_mi.csv" ""
if _rc file write gm26 "S5-pow-mi" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-pow-mi step 0"
capture noisily mi estimate: regress y x1 x2
gm26_save "S5-pow-mi" 0 `=_rc'
display as text _n "#### S5-pow-mi step 1"
capture noisily mi set wide
gm26_save "S5-pow-mi" 1 `=_rc'
display as text _n "#### S5-pow-mi step 2"
capture noisily mi set mlong
gm26_save "S5-pow-mi" 2 `=_rc'
display as text _n "#### S5-pow-mi step 3"
capture noisily mi register imputed y x1
gm26_save "S5-pow-mi" 3 `=_rc'
display as text _n "#### S5-pow-mi step 4"
capture noisily mi register regular y
gm26_save "S5-pow-mi" 4 `=_rc'
display as text _n "#### S5-pow-mi step 5"
capture noisily mi estimate: regress y x1 x2
gm26_save "S5-pow-mi" 5 `=_rc'
display as text _n "#### S5-pow-mi step 6"
capture noisily mi impute chained (pmm, knn(5)) x2 = bin, add(5) rseed(1729)
gm26_save "S5-pow-mi" 6 `=_rc'
display as text _n "#### S5-pow-mi step 7"
capture noisily mi impute chained (pmm, knn(5)) x1 y = x2 bin, add(5) burnin(10) rseed(1729)
gm26_save "S5-pow-mi" 7 `=_rc'
display as text _n "#### S5-pow-mi step 8"
capture noisily mi estimate: regress y x1 x2
gm26_save "S5-pow-mi" 8 `=_rc'
display as text _n "#### S5-pow-mi step 9"
capture noisily mi estimate, level(90): logit bin y x1
gm26_save "S5-pow-mi" 9 `=_rc'
display as text _n "#### S5-pow-mi step 10"
capture noisily mi describe
gm26_save "S5-pow-mi" 10 `=_rc'
display as text _n "#### S5-pow-mi step 11"
capture noisily mi impute regress x1 x2 bin, replace rseed(1729)
gm26_save "S5-pow-mi" 11 `=_rc'

* ======================================================================
* S5-pow-mi2 · mi impute chained with a method for each kind of variable (pmm, logit, mlogit), factor variables in the conditional mode
display as text _n "==== S5-pow-mi2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages_mi.csv" ""
if _rc file write gm26 "S5-pow-mi2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-pow-mi2 step 0"
capture noisily do "code/S5-pow-mi2-0.do"
gm26_save "S5-pow-mi2" 0 `=_rc'
display as text _n "#### S5-pow-mi2 step 1"
capture noisily mi impute chained (pmm, knn(5)) y a_covariate_with_a_long_name (logit) bin (mlogit) gnum = x2, add(3) burnin(5) rseed(1729)
gm26_save "S5-pow-mi2" 1 `=_rc'
display as text _n "#### S5-pow-mi2 step 2"
capture noisily mi estimate: regress y a_covariate_with_a_long_name i.bin i.gnum x2
gm26_save "S5-pow-mi2" 2 `=_rc'

* ======================================================================
* S5-pow-mifix · Multiple imputation without random variation: v has one value in each group g, so predictive mean matching on i.g can on
display as text _n "==== S5-pow-mifix"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-pow-mifix.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-pow-mifix" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-pow-mifix step 0"
capture noisily do "code/S5-pow-mifix-0.do"
gm26_save "S5-pow-mifix" 0 `=_rc'
display as text _n "#### S5-pow-mifix step 1"
capture noisily mi impute chained (pmm, knn(5)) v = y b i.g, add(3) burnin(5) rseed(1729)
gm26_save "S5-pow-mifix" 1 `=_rc'
display as text _n "#### S5-pow-mifix step 2"
capture noisily mi estimate: regress y v
gm26_save "S5-pow-mifix" 2 `=_rc'
display as text _n "#### S5-pow-mifix step 3"
capture noisily mi estimate: logit b v
gm26_save "S5-pow-mifix" 3 `=_rc'

* ======================================================================
* S5-pow-cluster · cluster linkage, generate and kmeans on three clear groups that are not in order: what is printed without name() ("clust
display as text _n "==== S5-pow-cluster"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-pow-cluster.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-pow-cluster" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-pow-cluster step 0"
capture noisily cluster generate g = groups(2)
gm26_save "S5-pow-cluster" 0 `=_rc'
display as text _n "#### S5-pow-cluster step 1"
capture noisily cluster wardslinkage a b
gm26_save "S5-pow-cluster" 1 `=_rc'
display as text _n "#### S5-pow-cluster step 2"
capture noisily cluster generate gw = groups(3)
gm26_save "S5-pow-cluster" 2 `=_rc'
display as text _n "#### S5-pow-cluster step 3"
capture noisily cluster averagelinkage a b, name(avg)
gm26_save "S5-pow-cluster" 3 `=_rc'
display as text _n "#### S5-pow-cluster step 4"
capture noisily cluster generate ga = groups(2), name(avg)
gm26_save "S5-pow-cluster" 4 `=_rc'
display as text _n "#### S5-pow-cluster step 5"
capture noisily cluster generate gc = cut(5)
gm26_save "S5-pow-cluster" 5 `=_rc'
display as text _n "#### S5-pow-cluster step 6"
capture noisily list id a b gw ga gc
gm26_save "S5-pow-cluster" 6 `=_rc'
display as text _n "#### S5-pow-cluster step 7"
capture noisily cluster generate gs = groups(2/4)
gm26_save "S5-pow-cluster" 7 `=_rc'
display as text _n "#### S5-pow-cluster step 8"
capture noisily list id _clus_1_id _clus_1_ord _clus_1_hgt
gm26_save "S5-pow-cluster" 8 `=_rc'
display as text _n "#### S5-pow-cluster step 9"
capture noisily cluster kmeans a b, k(3) start(firstk) name(km)
gm26_save "S5-pow-cluster" 9 `=_rc'
display as text _n "#### S5-pow-cluster step 10"
capture noisily list id km
gm26_save "S5-pow-cluster" 10 `=_rc'
display as text _n "#### S5-pow-cluster step 11"
capture noisily cluster generate g9 = groups(9), name(avg)
gm26_save "S5-pow-cluster" 11 `=_rc'
display as text _n "#### S5-pow-cluster step 12"
capture noisily cluster wardslinkage a b, name(avg)
gm26_save "S5-pow-cluster" 12 `=_rc'

* ======================================================================
* S5-pow-ties · cluster generate when merges tie: ties(error), the default, then ties(more) and ties(fewer).
display as text _n "==== S5-pow-ties"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-pow-ties.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-pow-ties" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-pow-ties step 0"
capture noisily cluster singlelinkage x, name(t)
gm26_save "S5-pow-ties" 0 `=_rc'
display as text _n "#### S5-pow-ties step 1"
capture noisily cluster generate g4 = groups(4), name(t)
gm26_save "S5-pow-ties" 1 `=_rc'
display as text _n "#### S5-pow-ties step 2"
capture noisily cluster generate g4m = groups(4), name(t) ties(more)
gm26_save "S5-pow-ties" 2 `=_rc'
display as text _n "#### S5-pow-ties step 3"
capture noisily cluster generate g4f = groups(4), name(t) ties(fewer)
gm26_save "S5-pow-ties" 3 `=_rc'
display as text _n "#### S5-pow-ties step 4"
capture noisily list
gm26_save "S5-pow-ties" 4 `=_rc'

* ======================================================================
* S5-pow-permfix · permute on two groups that do not overlap: about 1 shuffle in 2.7 million can equal the data, so c, p and the intervals 
display as text _n "==== S5-pow-permfix"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-pow-permfix.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-pow-permfix" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-pow-permfix step 0"
capture noisily permute g r(t), reps(50) rseed(1): ttest y, by(g)
gm26_save "S5-pow-permfix" 0 `=_rc'
display as text _n "#### S5-pow-permfix step 1"
capture noisily permute g diff=(r(mu_1)-r(mu_2)) a_long_statistic=r(t), reps(100) rseed(1) nowarning: ttest y, by(g)
gm26_save "S5-pow-permfix" 1 `=_rc'
display as text _n "#### S5-pow-permfix step 2"
capture noisily permute g r(sum_obs), reps(200) rseed(1) nowarning dots(10): ranksum y, by(g)
gm26_save "S5-pow-permfix" 2 `=_rc'
display as text _n "#### S5-pow-permfix step 3"
capture noisily permute g r(t), reps(50) rseed(1) nowarning nodots level(90): ttest y, by(g)
gm26_save "S5-pow-permfix" 3 `=_rc'
display as text _n "#### S5-pow-permfix step 4"
capture noisily permute g r(t), reps(50) seed(1) nowarning nodots: ttest y, by(g)
gm26_save "S5-pow-permfix" 4 `=_rc'

* ======================================================================
* S5-pow-permute · permute with random p-values and whether left is still an option (it is not in Stata 19's syntax).
display as text _n "==== S5-pow-permute"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "permute2.dta" "https://www.stata-press.com/data/r19/permute2.dta"
if _rc file write gm26 "S5-pow-permute" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-pow-permute step 0"
capture noisily permute group r(sum_obs), reps(400) dots(10) rseed(1234): ranksum y, by(group)
gm26_save "S5-pow-permute" 0 `=_rc'
display as text _n "#### S5-pow-permute step 1"
capture noisily permute group r(t), reps(200) rseed(1) nodots nowarning left: ttest y, by(group)
gm26_save "S5-pow-permute" 1 `=_rc'

* ======================================================================
* S5-pow-boot · bootstrap and estat bootstrap: whether seed() still works besides rseed() (the two should then agree), the default numbe
display as text _n "==== S5-pow-boot"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "S5-pow-boot" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-pow-boot step 0"
capture noisily bootstrap r(mean), reps(100) seed(1729): summarize mpg
gm26_save "S5-pow-boot" 0 `=_rc'
display as text _n "#### S5-pow-boot step 1"
capture noisily bootstrap r(mean), reps(100) rseed(1729): summarize mpg
gm26_save "S5-pow-boot" 1 `=_rc'
display as text _n "#### S5-pow-boot step 2"
capture noisily estat bootstrap
gm26_save "S5-pow-boot" 2 `=_rc'
display as text _n "#### S5-pow-boot step 3"
capture noisily estat bootstrap, all
gm26_save "S5-pow-boot" 3 `=_rc'
display as text _n "#### S5-pow-boot step 4"
capture noisily estat bootstrap, bca
gm26_save "S5-pow-boot" 4 `=_rc'
display as text _n "#### S5-pow-boot step 5"
capture noisily bootstrap m=r(mean), reps(100) rseed(1729) nodots nowarn bca level(90): summarize mpg
gm26_save "S5-pow-boot" 5 `=_rc'
display as text _n "#### S5-pow-boot step 6"
capture noisily estat bootstrap, all
gm26_save "S5-pow-boot" 6 `=_rc'
display as text _n "#### S5-pow-boot step 7"
capture noisily bootstrap r(sd), rseed(1729): summarize mpg
gm26_save "S5-pow-boot" 7 `=_rc'
display as text _n "#### S5-pow-boot step 8"
capture noisily bootstrap r(mean) r(sd), reps(20) rseed(1729) nowarn: summarize mpg
gm26_save "S5-pow-boot" 8 `=_rc'

* ======================================================================
* S5-pow-hist · Which bar a value on a bar's edge counts in (mpg has 15, 20, 25, 30 and 35), and the note histogram prints under the com
display as text _n "==== S5-pow-hist"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "S5-pow-hist" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-pow-hist step 0"
capture noisily twoway__histogram_gen mpg, width(5) start(10) frequency generate(h x)
gm26_save "S5-pow-hist" 0 `=_rc'
display as text _n "#### S5-pow-hist step 1"
capture noisily list h x if !missing(h)
gm26_save "S5-pow-hist" 1 `=_rc'
display as text _n "#### S5-pow-hist step 2"
capture noisily twoway__histogram_gen mpg, generate(h2 x2) display
gm26_save "S5-pow-hist" 2 `=_rc'
display as text _n "#### S5-pow-hist step 3"
capture noisily list h2 x2 if !missing(h2)
gm26_save "S5-pow-hist" 3 `=_rc'
display as text _n "#### S5-pow-hist step 4"
capture noisily histogram mpg
gm26_save "S5-pow-hist" 4 `=_rc'
display as text _n "#### S5-pow-hist step 5"
capture noisily histogram price, bins(7) percent
gm26_save "S5-pow-hist" 5 `=_rc'
display as text _n "#### S5-pow-hist step 6"
capture noisily histogram gear_ratio, width(0.25) start(2) normal
gm26_save "S5-pow-hist" 6 `=_rc'
display as text _n "#### S5-pow-hist step 7"
capture noisily histogram rep78, discrete fraction
gm26_save "S5-pow-hist" 7 `=_rc'
display as text _n "#### S5-pow-hist step 8"
capture noisily histogram mpg, bin(5) width(2)
gm26_save "S5-pow-hist" 8 `=_rc'
display as text _n "#### S5-pow-hist step 9"
capture noisily histogram mpg, start(20)
gm26_save "S5-pow-hist" 9 `=_rc'
display as text _n "#### S5-pow-hist step 10"
capture noisily histogram make
gm26_save "S5-pow-hist" 10 `=_rc'

* ======================================================================
* S5-pow-histdec · Values on the edges of bars 0.1 and 0.3 wide, where the edges are not exact in binary: the counts in each bar.
display as text _n "==== S5-pow-histdec"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-pow-histdec.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-pow-histdec" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-pow-histdec step 0"
capture noisily twoway__histogram_gen x, width(0.1) start(0) frequency generate(h x1)
gm26_save "S5-pow-histdec" 0 `=_rc'
display as text _n "#### S5-pow-histdec step 1"
capture noisily list h x1 if !missing(h)
gm26_save "S5-pow-histdec" 1 `=_rc'
display as text _n "#### S5-pow-histdec step 2"
capture noisily twoway__histogram_gen x, width(0.3) start(0) frequency generate(h3 x3)
gm26_save "S5-pow-histdec" 2 `=_rc'
display as text _n "#### S5-pow-histdec step 3"
capture noisily list h3 x3 if !missing(h3)
gm26_save "S5-pow-histdec" 3 `=_rc'

* ======================================================================
* S5-pow-smooth · The points behind kdensity and lowess: the first and last x and density by default, then with n(), another kernel and bw
display as text _n "==== S5-pow-smooth"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "S5-pow-smooth" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-pow-smooth step 0"
capture noisily kdensity weight, generate(kx kd) nograph
gm26_save "S5-pow-smooth" 0 `=_rc'
display as text _n "#### S5-pow-smooth step 1"
capture noisily list kx kd in 1/3
gm26_save "S5-pow-smooth" 1 `=_rc'
display as text _n "#### S5-pow-smooth step 2"
capture noisily list kx kd in 48/50
gm26_save "S5-pow-smooth" 2 `=_rc'
display as text _n "#### S5-pow-smooth step 3"
capture noisily kdensity weight, generate(gx gd) n(10) kernel(gaussian) bwidth(200) nograph
gm26_save "S5-pow-smooth" 3 `=_rc'
display as text _n "#### S5-pow-smooth step 4"
capture noisily list gx gd in 1/10
gm26_save "S5-pow-smooth" 4 `=_rc'
display as text _n "#### S5-pow-smooth step 5"
capture noisily lowess mpg weight, generate(low1) nograph
gm26_save "S5-pow-smooth" 5 `=_rc'
display as text _n "#### S5-pow-smooth step 6"
capture noisily lowess mpg weight, generate(low2) bwidth(0.3) nograph
gm26_save "S5-pow-smooth" 6 `=_rc'
display as text _n "#### S5-pow-smooth step 7"
capture noisily lowess mpg weight, generate(low3) mean noweight nograph
gm26_save "S5-pow-smooth" 7 `=_rc'
display as text _n "#### S5-pow-smooth step 8"
capture noisily list mpg weight low1 low2 low3 in 1/8
gm26_save "S5-pow-smooth" 8 `=_rc'

* ======================================================================
* S5-pow-acpac · The numbers behind ac and pac, by regression and by the Yule-Walker equations. The file comes with its tsset setting, as
display as text _n "==== S5-pow-acpac"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "air2.dta" "https://www.stata-press.com/data/r19/air2.dta"
if _rc file write gm26 "S5-pow-acpac" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-pow-acpac step 0"
capture noisily tsset
gm26_save "S5-pow-acpac" 0 `=_rc'
display as text _n "#### S5-pow-acpac step 1"
capture noisily tsset t
gm26_save "S5-pow-acpac" 1 `=_rc'
display as text _n "#### S5-pow-acpac step 2"
capture noisily ac air, lags(12) generate(a1)
gm26_save "S5-pow-acpac" 2 `=_rc'
display as text _n "#### S5-pow-acpac step 3"
capture noisily pac air, lags(12) generate(p1)
gm26_save "S5-pow-acpac" 3 `=_rc'
display as text _n "#### S5-pow-acpac step 4"
capture noisily pac air, lags(12) yw generate(p2)
gm26_save "S5-pow-acpac" 4 `=_rc'
display as text _n "#### S5-pow-acpac step 5"
capture noisily list a1 p1 p2 in 1/13
gm26_save "S5-pow-acpac" 5 `=_rc'
display as text _n "#### S5-pow-acpac step 6"
capture noisily corrgram air, lags(12) yw
gm26_save "S5-pow-acpac" 6 `=_rc'

* ======================================================================
* S5-ts-tsset · tsset: its messages (nothing set, a string, a time that is not a whole number, repeated times, a zero delta(), an unknow
display as text _n "==== S5-ts-tsset"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-tsset.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-tsset" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-tsset step 0"
capture noisily tsset
gm26_save "S5-ts-tsset" 0 `=_rc'
display as text _n "#### S5-ts-tsset step 1"
capture noisily tsset s
gm26_save "S5-ts-tsset" 1 `=_rc'
display as text _n "#### S5-ts-tsset step 2"
capture noisily tsset half
gm26_save "S5-ts-tsset" 2 `=_rc'
display as text _n "#### S5-ts-tsset step 3"
capture noisily tsset m
gm26_save "S5-ts-tsset" 3 `=_rc'
display as text _n "#### S5-ts-tsset step 4"
capture noisily tsset t, delta(0)
gm26_save "S5-ts-tsset" 4 `=_rc'
display as text _n "#### S5-ts-tsset step 5"
capture noisily tsset t, bogus
gm26_save "S5-ts-tsset" 5 `=_rc'
display as text _n "#### S5-ts-tsset step 6"
capture noisily tsset a_very_long_time_variable_name_x
gm26_save "S5-ts-tsset" 6 `=_rc'

* ======================================================================
* S5-ts-units · tsset with date formats: days that are 7 apart, without and with delta() written in four ways (one week on daily dates s
display as text _n "==== S5-ts-units"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-units.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-units" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-units step 0"
capture noisily do "code/S5-ts-units-0.do"
gm26_save "S5-ts-units" 0 `=_rc'
display as text _n "#### S5-ts-units step 1"
capture noisily do "code/S5-ts-units-1.do"
gm26_save "S5-ts-units" 1 `=_rc'
display as text _n "#### S5-ts-units step 2"
capture noisily tsset d, delta((3+4))
gm26_save "S5-ts-units" 2 `=_rc'
display as text _n "#### S5-ts-units step 3"
capture noisily tsset d, delta(1 week)
gm26_save "S5-ts-units" 3 `=_rc'
display as text _n "#### S5-ts-units step 4"
capture noisily generate w = _n
gm26_save "S5-ts-units" 4 `=_rc'
display as text _n "#### S5-ts-units step 5"
capture noisily tsset w, weekly
gm26_save "S5-ts-units" 5 `=_rc'
display as text _n "#### S5-ts-units step 6"
capture noisily tsset w, halfyearly
gm26_save "S5-ts-units" 6 `=_rc'
display as text _n "#### S5-ts-units step 7"
capture noisily tsset w, yearly
gm26_save "S5-ts-units" 7 `=_rc'
display as text _n "#### S5-ts-units step 8"
capture noisily tsset w, generic
gm26_save "S5-ts-units" 8 `=_rc'
display as text _n "#### S5-ts-units step 9"
capture noisily tsset w, format(%tm)
gm26_save "S5-ts-units" 9 `=_rc'
display as text _n "#### S5-ts-units step 10"
capture noisily describe w
gm26_save "S5-ts-units" 10 `=_rc'
display as text _n "#### S5-ts-units step 11"
capture noisily do "code/S5-ts-units-11.do"
gm26_save "S5-ts-units" 11 `=_rc'

* ======================================================================
* S5-ts-gap · A missing time value and one gap ("but with a gap"); xtset with that variable alone (it is then the panel variable); tsf
display as text _n "==== S5-ts-gap"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-gap.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-gap" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-gap step 0"
capture noisily tsset t
gm26_save "S5-ts-gap" 0 `=_rc'
display as text _n "#### S5-ts-gap step 1"
capture noisily do "code/S5-ts-gap-1.do"
gm26_save "S5-ts-gap" 1 `=_rc'
display as text _n "#### S5-ts-gap step 2"
capture noisily do "code/S5-ts-gap-2.do"
gm26_save "S5-ts-gap" 2 `=_rc'
display as text _n "#### S5-ts-gap step 3"
capture noisily do "code/S5-ts-gap-3.do"
gm26_save "S5-ts-gap" 3 `=_rc'

* ======================================================================
* S5-ts-clock · Clock times: tsset with delta(1 hour), as in [TS] tsset, example 6, on made-up hourly prices with one hour missing; the 
display as text _n "==== S5-ts-clock"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-clock.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-clock" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-clock step 0"
capture noisily do "code/S5-ts-clock-0.do"
gm26_save "S5-ts-clock" 0 `=_rc'
display as text _n "#### S5-ts-clock step 1"
capture noisily do "code/S5-ts-clock-1.do"
gm26_save "S5-ts-clock" 1 `=_rc'
display as text _n "#### S5-ts-clock step 2"
capture noisily tsset tc, delta(1 hour)
gm26_save "S5-ts-clock" 2 `=_rc'
display as text _n "#### S5-ts-clock step 3"
capture noisily do "code/S5-ts-clock-3.do"
gm26_save "S5-ts-clock" 3 `=_rc'

* ======================================================================
* S5-ts-xtset · xtset: nothing set, a string panel variable, the panel variable alone, a panel that is unbalanced (one panel has one row
display as text _n "==== S5-ts-xtset"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-xtset.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-xtset" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-xtset step 0"
capture noisily xtset
gm26_save "S5-ts-xtset" 0 `=_rc'
display as text _n "#### S5-ts-xtset step 1"
capture noisily xtset place year
gm26_save "S5-ts-xtset" 1 `=_rc'
display as text _n "#### S5-ts-xtset step 2"
capture noisily xtset id
gm26_save "S5-ts-xtset" 2 `=_rc'
display as text _n "#### S5-ts-xtset step 3"
capture noisily xtset id year
gm26_save "S5-ts-xtset" 3 `=_rc'
display as text _n "#### S5-ts-xtset step 4"
capture noisily xtset
gm26_save "S5-ts-xtset" 4 `=_rc'
display as text _n "#### S5-ts-xtset step 5"
capture noisily do "code/S5-ts-xtset-5.do"
gm26_save "S5-ts-xtset" 5 `=_rc'
display as text _n "#### S5-ts-xtset step 6"
capture noisily do "code/S5-ts-xtset-6.do"
gm26_save "S5-ts-xtset" 6 `=_rc'
display as text _n "#### S5-ts-xtset step 7"
capture noisily do "code/S5-ts-xtset-7.do"
gm26_save "S5-ts-xtset" 7 `=_rc'

* ======================================================================
* S5-ts-ops · L. F. D. S. and their combinations in generate, replace, count and conditions, on 12 years with two gaps; L0.; list, sum
display as text _n "==== S5-ts-ops"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-ops.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-ops" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-ops step 0"
capture noisily do "code/S5-ts-ops-0.do"
gm26_save "S5-ts-ops" 0 `=_rc'
display as text _n "#### S5-ts-ops step 1"
capture noisily generate p = 100*(y/L.y-1) if L.y != 0
gm26_save "S5-ts-ops" 1 `=_rc'
display as text _n "#### S5-ts-ops step 2"
capture noisily generate e = L0.y
gm26_save "S5-ts-ops" 2 `=_rc'
display as text _n "#### S5-ts-ops step 3"
capture noisily list yr y a b c f g h k p
gm26_save "S5-ts-ops" 3 `=_rc'
display as text _n "#### S5-ts-ops step 4"
capture noisily list yr y L.y D.y
gm26_save "S5-ts-ops" 4 `=_rc'
display as text _n "#### S5-ts-ops step 5"
capture noisily summarize y L.y D.y
gm26_save "S5-ts-ops" 5 `=_rc'
display as text _n "#### S5-ts-ops step 6"
capture noisily correlate y L.y
gm26_save "S5-ts-ops" 6 `=_rc'
display as text _n "#### S5-ts-ops step 7"
capture noisily count if D.y > 0
gm26_save "S5-ts-ops" 7 `=_rc'
display as text _n "#### S5-ts-ops step 8"
capture noisily replace p = . if L.y == 2.1
gm26_save "S5-ts-ops" 8 `=_rc'
display as text _n "#### S5-ts-ops step 9"
capture noisily do "code/S5-ts-ops-9.do"
gm26_save "S5-ts-ops" 9 `=_rc'
display as text _n "#### S5-ts-ops step 10"
capture noisily do "code/S5-ts-ops-10.do"
gm26_save "S5-ts-ops" 10 `=_rc'

* ======================================================================
* S5-ts-opsreg · Operators in models: the blocks with --. L1. L2. F1. LD. S4., two variables in brackets, a long name, a condition with a
display as text _n "==== S5-ts-opsreg"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-opsreg.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-opsreg" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-opsreg step 0"
capture noisily do "code/S5-ts-opsreg-0.do"
gm26_save "S5-ts-opsreg" 0 `=_rc'
display as text _n "#### S5-ts-opsreg step 1"
capture noisily regress y L(0/2).x
gm26_save "S5-ts-opsreg" 1 `=_rc'
display as text _n "#### S5-ts-opsreg step 2"
capture noisily test L.x L2.x
gm26_save "S5-ts-opsreg" 2 `=_rc'
display as text _n "#### S5-ts-opsreg step 3"
capture noisily estat dwatson
gm26_save "S5-ts-opsreg" 3 `=_rc'
display as text _n "#### S5-ts-opsreg step 4"
capture noisily estat durbinalt
gm26_save "S5-ts-opsreg" 4 `=_rc'
display as text _n "#### S5-ts-opsreg step 5"
capture noisily estat bgodfrey, lags(1/2)
gm26_save "S5-ts-opsreg" 5 `=_rc'
display as text _n "#### S5-ts-opsreg step 6"
capture noisily regress y L(1/2).(y x) z
gm26_save "S5-ts-opsreg" 6 `=_rc'
display as text _n "#### S5-ts-opsreg step 7"
capture noisily test L1.x L2.x
gm26_save "S5-ts-opsreg" 7 `=_rc'
display as text _n "#### S5-ts-opsreg step 8"
capture noisily regress gdp_per_capita_total L.gdp_per_capita_total LD.gdp_per_capita_total S4.x
gm26_save "S5-ts-opsreg" 8 `=_rc'
display as text _n "#### S5-ts-opsreg step 9"
capture noisily regress D.y LD.y L2D.y F.x
gm26_save "S5-ts-opsreg" 9 `=_rc'
display as text _n "#### S5-ts-opsreg step 10"
capture noisily regress y x if L.y > 4 & !missing(L.y)
gm26_save "S5-ts-opsreg" 10 `=_rc'
display as text _n "#### S5-ts-opsreg step 11"
capture noisily regress y L59.x
gm26_save "S5-ts-opsreg" 11 `=_rc'

* ======================================================================
* S5-ts-newey · newey on 12 years with two gaps: the message without force (also for lag(0)), then lag(0) to lag(3) with force (no longe
display as text _n "==== S5-ts-newey"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-newey.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-newey" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-newey step 0"
capture noisily tsset yr
gm26_save "S5-ts-newey" 0 `=_rc'
display as text _n "#### S5-ts-newey step 1"
capture noisily newey y x, lag(1)
gm26_save "S5-ts-newey" 1 `=_rc'
display as text _n "#### S5-ts-newey step 2"
capture noisily newey y x, lag(0)
gm26_save "S5-ts-newey" 2 `=_rc'
display as text _n "#### S5-ts-newey step 3"
capture noisily newey y x, lag(0) force
gm26_save "S5-ts-newey" 3 `=_rc'
display as text _n "#### S5-ts-newey step 4"
capture noisily newey y x, lag(1) force
gm26_save "S5-ts-newey" 4 `=_rc'
display as text _n "#### S5-ts-newey step 5"
capture noisily newey y x, lag(2) force
gm26_save "S5-ts-newey" 5 `=_rc'
display as text _n "#### S5-ts-newey step 6"
capture noisily newey y x, lag(3) force
gm26_save "S5-ts-newey" 6 `=_rc'
display as text _n "#### S5-ts-newey step 7"
capture noisily newey y L.y x, lag(1) force
gm26_save "S5-ts-newey" 7 `=_rc'
display as text _n "#### S5-ts-newey step 8"
capture noisily newey y x if inrange(yr, 2006, 2010), lag(2)
gm26_save "S5-ts-newey" 8 `=_rc'
display as text _n "#### S5-ts-newey step 9"
capture noisily newey y x, force
gm26_save "S5-ts-newey" 9 `=_rc'
display as text _n "#### S5-ts-newey step 10"
capture noisily newey y x z, lag(1) force noconstant level(90)
gm26_save "S5-ts-newey" 10 `=_rc'
display as text _n "#### S5-ts-newey step 11"
capture noisily newey y, lag(1) force
gm26_save "S5-ts-newey" 11 `=_rc'
display as text _n "#### S5-ts-newey step 12"
capture noisily newey y x [aw=w], lag(1) force
gm26_save "S5-ts-newey" 12 `=_rc'

* ======================================================================
* S5-ts-newey2 · newey on 60 quarters with no gap: lag(0) with a long name, lag(3) with a lag and a factor, then test and estat dwatson a
display as text _n "==== S5-ts-newey2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-newey2.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-newey2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-newey2 step 0"
capture noisily do "code/S5-ts-newey2-0.do"
gm26_save "S5-ts-newey2" 0 `=_rc'
display as text _n "#### S5-ts-newey2 step 1"
capture noisily newey gdp_per_capita_total x z, lag(0)
gm26_save "S5-ts-newey2" 1 `=_rc'
display as text _n "#### S5-ts-newey2 step 2"
capture noisily newey y L.y i.season, lag(3)
gm26_save "S5-ts-newey2" 2 `=_rc'
display as text _n "#### S5-ts-newey2 step 3"
capture noisily test 2.season 3.season 4.season
gm26_save "S5-ts-newey2" 3 `=_rc'
display as text _n "#### S5-ts-newey2 step 4"
capture noisily estat dwatson
gm26_save "S5-ts-newey2" 4 `=_rc'

* ======================================================================
* S5-ts-newey3 · newey on panel data (30 ids x 5 times) after xtset, without and with force.
display as text _n "==== S5-ts-newey3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-ts-newey3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-newey3 step 0"
capture noisily xtset id time
gm26_save "S5-ts-newey3" 0 `=_rc'
display as text _n "#### S5-ts-newey3 step 1"
capture noisily newey y x1, lag(1)
gm26_save "S5-ts-newey3" 1 `=_rc'
display as text _n "#### S5-ts-newey3 step 2"
capture noisily newey y x1, lag(1) force
gm26_save "S5-ts-newey3" 2 `=_rc'

* ======================================================================
* S5-ts-gapcmds · prais, dfuller, corrgram, arima and var on 12 years with two gaps (the calculator refuses prais, corrgram and arima ther
display as text _n "==== S5-ts-gapcmds"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-gapcmds.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-gapcmds" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-gapcmds step 0"
capture noisily tsset yr
gm26_save "S5-ts-gapcmds" 0 `=_rc'
display as text _n "#### S5-ts-gapcmds step 1"
capture noisily prais y x, nolog
gm26_save "S5-ts-gapcmds" 1 `=_rc'
display as text _n "#### S5-ts-gapcmds step 2"
capture noisily prais y x if inrange(yr, 2006, 2010), nolog
gm26_save "S5-ts-gapcmds" 2 `=_rc'
display as text _n "#### S5-ts-gapcmds step 3"
capture noisily dfuller y
gm26_save "S5-ts-gapcmds" 3 `=_rc'
display as text _n "#### S5-ts-gapcmds step 4"
capture noisily dfuller y, lags(1)
gm26_save "S5-ts-gapcmds" 4 `=_rc'
display as text _n "#### S5-ts-gapcmds step 5"
capture noisily dfuller y, lags(4)
gm26_save "S5-ts-gapcmds" 5 `=_rc'
display as text _n "#### S5-ts-gapcmds step 6"
capture noisily corrgram y
gm26_save "S5-ts-gapcmds" 6 `=_rc'
display as text _n "#### S5-ts-gapcmds step 7"
capture noisily arima y x, ar(1) nolog
gm26_save "S5-ts-gapcmds" 7 `=_rc'
display as text _n "#### S5-ts-gapcmds step 8"
capture noisily var y x, lags(1)
gm26_save "S5-ts-gapcmds" 8 `=_rc'

* ======================================================================
* S5-ts-roots · dfuller and corrgram beyond part 4: four lags with a trend and the table for a long name, no constant with its table, dr
display as text _n "==== S5-ts-roots"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-roots.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-roots" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-roots step 0"
capture noisily do "code/S5-ts-roots-0.do"
gm26_save "S5-ts-roots" 0 `=_rc'
display as text _n "#### S5-ts-roots step 1"
capture noisily dfuller gdp_per_capita_total, lags(4) trend regress
gm26_save "S5-ts-roots" 1 `=_rc'
display as text _n "#### S5-ts-roots step 2"
capture noisily dfuller y, lags(1) noconstant regress
gm26_save "S5-ts-roots" 2 `=_rc'
display as text _n "#### S5-ts-roots step 3"
capture noisily dfuller y, lags(2) drift regress
gm26_save "S5-ts-roots" 3 `=_rc'
display as text _n "#### S5-ts-roots step 4"
capture noisily dfuller D.gdp_per_capita_total if q > 190
gm26_save "S5-ts-roots" 4 `=_rc'
display as text _n "#### S5-ts-roots step 5"
capture noisily corrgram y
gm26_save "S5-ts-roots" 5 `=_rc'
display as text _n "#### S5-ts-roots step 6"
capture noisily do "code/S5-ts-roots-6.do"
gm26_save "S5-ts-roots" 6 `=_rc'

* ======================================================================
* S5-ts-arima · prais, arima and var beyond part 4, on 60 quarters: prais with a long name, with an operator and level(90), without a co
display as text _n "==== S5-ts-arima"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-arima.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-arima" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-arima step 0"
capture noisily do "code/S5-ts-arima-0.do"
gm26_save "S5-ts-arima" 0 `=_rc'
display as text _n "#### S5-ts-arima step 1"
capture noisily prais gdp_per_capita_total x z
gm26_save "S5-ts-arima" 1 `=_rc'
display as text _n "#### S5-ts-arima step 2"
capture noisily prais y L.x, corc level(90) nolog
gm26_save "S5-ts-arima" 2 `=_rc'
display as text _n "#### S5-ts-arima step 3"
capture noisily prais y x, noconstant nolog
gm26_save "S5-ts-arima" 3 `=_rc'
display as text _n "#### S5-ts-arima step 4"
capture noisily arima y, ar(1 4) nolog
gm26_save "S5-ts-arima" 4 `=_rc'
display as text _n "#### S5-ts-arima step 5"
capture noisily arima D.y, ma(1) noconstant nolog
gm26_save "S5-ts-arima" 5 `=_rc'
display as text _n "#### S5-ts-arima step 6"
capture noisily arima y x, ma(1/2) vce(oim) level(90) nolog
gm26_save "S5-ts-arima" 6 `=_rc'
display as text _n "#### S5-ts-arima step 7"
capture noisily var y x, lags(1 3)
gm26_save "S5-ts-arima" 7 `=_rc'
display as text _n "#### S5-ts-arima step 8"
capture noisily var y x z, lags(1) noconstant
gm26_save "S5-ts-arima" 8 `=_rc'
display as text _n "#### S5-ts-arima step 9"
capture noisily var y x, lags(1) exog(L.z)
gm26_save "S5-ts-arima" 9 `=_rc'
display as text _n "#### S5-ts-arima step 10"
capture noisily var D.y D.x, lags(1/2) level(90)
gm26_save "S5-ts-arima" 10 `=_rc'
display as text _n "#### S5-ts-arima step 11"
capture noisily var x gdp_per_capita_total, lags(1)
gm26_save "S5-ts-arima" 11 `=_rc'

* ======================================================================
* S5-ts-tab-year · The Time series tab's own code, exactly as it logs it (made-up data): yearly, an event with last year's value (AR1); the
display as text _n "==== S5-ts-tab-year"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-tab-year.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-tab-year" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-tab-year step 0"
capture noisily do "code/S5-ts-tab-year-0.do"
gm26_save "S5-ts-tab-year" 0 `=_rc'
display as text _n "#### S5-ts-tab-year step 1"
capture noisily do "code/S5-ts-tab-year-1.do"
gm26_save "S5-ts-tab-year" 1 `=_rc'

* ======================================================================
* S5-ts-tab-yeargap · The Time series tab's own code, exactly as it logs it (made-up data): yearly with three years missing: "Fit with the gap
display as text _n "==== S5-ts-tab-yeargap"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-tab-yeargap.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-tab-yeargap" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-tab-yeargap step 0"
capture noisily do "code/S5-ts-tab-yeargap-0.do"
gm26_save "S5-ts-tab-yeargap" 0 `=_rc'
display as text _n "#### S5-ts-tab-yeargap step 1"
capture noisily do "code/S5-ts-tab-yeargap-1.do"
gm26_save "S5-ts-tab-yeargap" 1 `=_rc'
display as text _n "#### S5-ts-tab-yeargap step 2"
capture noisily summarize
gm26_save "S5-ts-tab-yeargap" 2 `=_rc'

* ======================================================================
* S5-ts-tab-fill · The Time series tab's own code, exactly as it logs it (made-up data): the same three missing years filled with a value t
display as text _n "==== S5-ts-tab-fill"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-tab-fill.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-tab-fill" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-tab-fill step 0"
capture noisily do "code/S5-ts-tab-fill-0.do"
gm26_save "S5-ts-tab-fill" 0 `=_rc'

* ======================================================================
* S5-ts-tab-quarter · The Time series tab's own code, exactly as it logs it (made-up data): quarters written as text (2015q1), a level shift; 
display as text _n "==== S5-ts-tab-quarter"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-tab-quarter.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-tab-quarter" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-tab-quarter step 0"
capture noisily do "code/S5-ts-tab-quarter-0.do"
gm26_save "S5-ts-tab-quarter" 0 `=_rc'
display as text _n "#### S5-ts-tab-quarter step 1"
capture noisily do "code/S5-ts-tab-quarter-1.do"
gm26_save "S5-ts-tab-quarter" 1 `=_rc'

* ======================================================================
* S5-ts-tab-month · The Time series tab's own code, exactly as it logs it (made-up data): months written as text (2018-01), with an event. I
display as text _n "==== S5-ts-tab-month"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-tab-month.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-tab-month" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-tab-month step 0"
capture noisily do "code/S5-ts-tab-month-0.do"
gm26_save "S5-ts-tab-month" 0 `=_rc'

* ======================================================================
* S5-ts-tab-week · The Time series tab's own code, exactly as it logs it (made-up data): weekly dates written as text (Thursdays), a change
display as text _n "==== S5-ts-tab-week"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-tab-week.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-tab-week" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-tab-week step 0"
capture noisily do "code/S5-ts-tab-week-0.do"
gm26_save "S5-ts-tab-week" 0 `=_rc'

* ======================================================================
* S5-ts-tab-day · The Time series tab's own code, exactly as it logs it (made-up data): daily dates written as text, with an event.
display as text _n "==== S5-ts-tab-day"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-tab-day.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-tab-day" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-tab-day step 0"
capture noisily do "code/S5-ts-tab-day-0.do"
gm26_save "S5-ts-tab-day" 0 `=_rc'

* ======================================================================
* S5-ts-tab-survey · The Time series tab's own code, exactly as it logs it (made-up data): a survey with one row per respondent and two waves
display as text _n "==== S5-ts-tab-survey"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-tab-survey.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-tab-survey" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-tab-survey step 0"
capture noisily do "code/S5-ts-tab-survey-0.do"
gm26_save "S5-ts-tab-survey" 0 `=_rc'
display as text _n "#### S5-ts-tab-survey step 1"
capture noisily do "code/S5-ts-tab-survey-1.do"
gm26_save "S5-ts-tab-survey" 1 `=_rc'
display as text _n "#### S5-ts-tab-survey step 2"
capture noisily do "code/S5-ts-tab-survey-2.do"
gm26_save "S5-ts-tab-survey" 2 `=_rc'
display as text _n "#### S5-ts-tab-survey step 3"
capture noisily do "code/S5-ts-tab-survey-3.do"
gm26_save "S5-ts-tab-survey" 3 `=_rc'

* ======================================================================
* S5-ts-tab-panel · The Time series tab's own code, exactly as it logs it (made-up data): four states over 14 years: pooled with standard er
display as text _n "==== S5-ts-tab-panel"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-tab-panel.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-tab-panel" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-tab-panel step 0"
capture noisily do "code/S5-ts-tab-panel-0.do"
gm26_save "S5-ts-tab-panel" 0 `=_rc'
display as text _n "#### S5-ts-tab-panel step 1"
capture noisily do "code/S5-ts-tab-panel-1.do"
gm26_save "S5-ts-tab-panel" 1 `=_rc'

* ======================================================================
* S5-ts-chart-time · Charts > Timeline: the code it prints, with one line added (list, before restore) so that the collapsed numbers show: we
display as text _n "==== S5-ts-chart-time"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-chart-time.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-chart-time" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-chart-time step 0"
capture noisily do "code/S5-ts-chart-time-0.do"
gm26_save "S5-ts-chart-time" 0 `=_rc'
display as text _n "#### S5-ts-chart-time step 1"
capture noisily do "code/S5-ts-chart-time-1.do"
gm26_save "S5-ts-chart-time" 1 `=_rc'

* ======================================================================
* S5-ts-chart-answers · Charts > Timeline, the same: the % giving one answer by month, weighted; lines by region (encode, xtset, xtline); one pa
display as text _n "==== S5-ts-chart-answers"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-chart-answers.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-chart-answers" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-chart-answers step 0"
capture noisily do "code/S5-ts-chart-answers-0.do"
gm26_save "S5-ts-chart-answers" 0 `=_rc'
display as text _n "#### S5-ts-chart-answers step 1"
capture noisily do "code/S5-ts-chart-answers-1.do"
gm26_save "S5-ts-chart-answers" 1 `=_rc'
display as text _n "#### S5-ts-chart-answers step 2"
capture noisily do "code/S5-ts-chart-answers-2.do"
gm26_save "S5-ts-chart-answers" 2 `=_rc'
display as text _n "#### S5-ts-chart-answers step 3"
capture noisily do "code/S5-ts-chart-answers-3.do"
gm26_save "S5-ts-chart-answers" 3 `=_rc'

* ======================================================================
* S5-ts-codes · mvdecode's lines (a string variable, a name longer than 12 characters, one change, a variable with no such code, .a with
display as text _n "==== S5-ts-codes"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-codes.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-codes" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-codes step 0"
capture noisily mvdecode wave q_agree a_variable_name_longer_than_12 id n, mv(999)
gm26_save "S5-ts-codes" 0 `=_rc'
display as text _n "#### S5-ts-codes step 1"
capture noisily mvdecode a_variable_name_longer_than_12 if id == 5, mv(98=.a)
gm26_save "S5-ts-codes" 1 `=_rc'
display as text _n "#### S5-ts-codes step 2"
capture noisily assert q_agree == 1
gm26_save "S5-ts-codes" 2 `=_rc'
display as text _n "#### S5-ts-codes step 3"
capture noisily assert q_agree == 1, rc0
gm26_save "S5-ts-codes" 3 `=_rc'
display as text _n "#### S5-ts-codes step 4"
capture noisily assert q_agree == 1, fast
gm26_save "S5-ts-codes" 4 `=_rc'
display as text _n "#### S5-ts-codes step 5"
capture noisily assert q_agree == 1 if id > 100 & !missing(id)
gm26_save "S5-ts-codes" 5 `=_rc'
display as text _n "#### S5-ts-codes step 6"
capture noisily assert q_agree == 1 if id > 100 & !missing(id), null
gm26_save "S5-ts-codes" 6 `=_rc'
display as text _n "#### S5-ts-codes step 7"
capture noisily isid id
gm26_save "S5-ts-codes" 7 `=_rc'
display as text _n "#### S5-ts-codes step 8"
capture noisily isid id, missok
gm26_save "S5-ts-codes" 8 `=_rc'
display as text _n "#### S5-ts-codes step 9"
capture noisily isid wave
gm26_save "S5-ts-codes" 9 `=_rc'
display as text _n "#### S5-ts-codes step 10"
capture noisily isid wave n
gm26_save "S5-ts-codes" 10 `=_rc'
display as text _n "#### S5-ts-codes step 11"
capture noisily do "code/S5-ts-codes-11.do"
gm26_save "S5-ts-codes" 11 `=_rc'
display as text _n "#### S5-ts-codes step 12"
capture noisily list id wave tc d wk mo
gm26_save "S5-ts-codes" 12 `=_rc'

* ======================================================================
* S5-ts-surv · Kaplan–Meier and the log-rank test on 14 made-up patients (ties, decimals, a value-labelled group, a group that ends wit
display as text _n "==== S5-ts-surv"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-surv.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-surv" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-surv step 0"
capture noisily sts list
gm26_save "S5-ts-surv" 0 `=_rc'
display as text _n "#### S5-ts-surv step 1"
capture noisily do "code/S5-ts-surv-1.do"
gm26_save "S5-ts-surv" 1 `=_rc'
display as text _n "#### S5-ts-surv step 2"
capture noisily sts list
gm26_save "S5-ts-surv" 2 `=_rc'
display as text _n "#### S5-ts-surv step 3"
capture noisily sts list, by(arm)
gm26_save "S5-ts-surv" 3 `=_rc'
display as text _n "#### S5-ts-surv step 4"
capture noisily sts list, risktable(2 4 6 20) by(arm)
gm26_save "S5-ts-surv" 4 `=_rc'
display as text _n "#### S5-ts-surv step 5"
capture noisily sts list, by(arm) compare
gm26_save "S5-ts-surv" 5 `=_rc'
display as text _n "#### S5-ts-surv step 6"
capture noisily sts list, at(2 4 6)
gm26_save "S5-ts-surv" 6 `=_rc'
display as text _n "#### S5-ts-surv step 7"
capture noisily sts list, failure
gm26_save "S5-ts-surv" 7 `=_rc'
display as text _n "#### S5-ts-surv step 8"
capture noisily sts test arm
gm26_save "S5-ts-surv" 8 `=_rc'
display as text _n "#### S5-ts-surv step 9"
capture noisily stset t, failure(d) id(id)
gm26_save "S5-ts-surv" 9 `=_rc'
display as text _n "#### S5-ts-surv step 10"
capture noisily stset
gm26_save "S5-ts-surv" 10 `=_rc'
display as text _n "#### S5-ts-surv step 11"
capture noisily stset t
gm26_save "S5-ts-surv" 11 `=_rc'
display as text _n "#### S5-ts-surv step 12"
capture noisily stset big, failure(d==1)
gm26_save "S5-ts-surv" 12 `=_rc'
display as text _n "#### S5-ts-surv step 13"
capture noisily sts list, by(arm)
gm26_save "S5-ts-surv" 13 `=_rc'

* ======================================================================
* S5-ts-cox · stcox on the same data: a factor with value labels, Breslow and Efron with tied failures, nohr and its replay, level(90)
display as text _n "==== S5-ts-cox"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-cox.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-cox" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-cox step 0"
capture noisily do "code/S5-ts-cox-0.do"
gm26_save "S5-ts-cox" 0 `=_rc'
display as text _n "#### S5-ts-cox step 1"
capture noisily stcox x i.arm, nolog
gm26_save "S5-ts-cox" 1 `=_rc'
display as text _n "#### S5-ts-cox step 2"
capture noisily estat phtest, detail
gm26_save "S5-ts-cox" 2 `=_rc'
display as text _n "#### S5-ts-cox step 3"
capture noisily stcox x arm, efron nolog
gm26_save "S5-ts-cox" 3 `=_rc'
display as text _n "#### S5-ts-cox step 4"
capture noisily stcox, nohr
gm26_save "S5-ts-cox" 4 `=_rc'
display as text _n "#### S5-ts-cox step 5"
capture noisily stcox x, level(90) nolog
gm26_save "S5-ts-cox" 5 `=_rc'
display as text _n "#### S5-ts-cox step 6"
capture noisily stcox x if arm == 1, nolog
gm26_save "S5-ts-cox" 6 `=_rc'
display as text _n "#### S5-ts-cox step 7"
capture noisily stcox x arm, vce(robust) nolog
gm26_save "S5-ts-cox" 7 `=_rc'
display as text _n "#### S5-ts-cox step 8"
capture noisily do "code/S5-ts-cox-8.do"
gm26_save "S5-ts-cox" 8 `=_rc'

* ======================================================================
* S5-ts-exclude · stset with records it leaves out (a time of 0, a missing time) and one with a missing event (kept, as censored): its not
display as text _n "==== S5-ts-exclude"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-exclude.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-exclude" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-exclude step 0"
capture noisily stset t, failure(d)
gm26_save "S5-ts-exclude" 0 `=_rc'
display as text _n "#### S5-ts-exclude step 1"
capture noisily sts list
gm26_save "S5-ts-exclude" 1 `=_rc'
display as text _n "#### S5-ts-exclude step 2"
capture noisily stcox x, nolog
gm26_save "S5-ts-exclude" 2 `=_rc'
display as text _n "#### S5-ts-exclude step 3"
capture noisily streg x, distribution(exponential) nolog
gm26_save "S5-ts-exclude" 3 `=_rc'
display as text _n "#### S5-ts-exclude step 4"
capture noisily stset t
gm26_save "S5-ts-exclude" 4 `=_rc'
display as text _n "#### S5-ts-exclude step 5"
capture noisily stset t if id < 15, failure(d)
gm26_save "S5-ts-exclude" 5 `=_rc'

* ======================================================================
* S5-ts-streg · streg with each distribution, in both metrics (time, nohr), its replay, a factor with value labels, the distribution it 
display as text _n "==== S5-ts-streg"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-ts-streg.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-ts-streg" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-ts-streg step 0"
capture noisily do "code/S5-ts-streg-0.do"
gm26_save "S5-ts-streg" 0 `=_rc'
display as text _n "#### S5-ts-streg step 1"
capture noisily streg x arm, distribution(exponential) nolog
gm26_save "S5-ts-streg" 1 `=_rc'
display as text _n "#### S5-ts-streg step 2"
capture noisily streg x arm, distribution(exponential) time nolog
gm26_save "S5-ts-streg" 2 `=_rc'
display as text _n "#### S5-ts-streg step 3"
capture noisily streg x arm, distribution(weibull) nolog
gm26_save "S5-ts-streg" 3 `=_rc'
display as text _n "#### S5-ts-streg step 4"
capture noisily streg, nohr
gm26_save "S5-ts-streg" 4 `=_rc'
display as text _n "#### S5-ts-streg step 5"
capture noisily streg x arm, distribution(weibull) time nolog
gm26_save "S5-ts-streg" 5 `=_rc'
display as text _n "#### S5-ts-streg step 6"
capture noisily streg x i.arm, distribution(lognormal) nolog
gm26_save "S5-ts-streg" 6 `=_rc'
display as text _n "#### S5-ts-streg step 7"
capture noisily streg x arm, distribution(loglogistic) nolog
gm26_save "S5-ts-streg" 7 `=_rc'
display as text _n "#### S5-ts-streg step 8"
capture noisily streg x, nolog
gm26_save "S5-ts-streg" 8 `=_rc'
display as text _n "#### S5-ts-streg step 9"
capture noisily streg x arm, distribution(gompertz) nolog
gm26_save "S5-ts-streg" 9 `=_rc'

* ======================================================================
* S5-tab-uni-1 · Univariate tab, a number: as it opens, at 90%, with a weight, and with a weight at 99% (summarize, detail with ci means 
display as text _n "==== S5-tab-uni-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-uni-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-uni-1 step 0"
capture noisily do "code/S5-tab-uni-1-0.do"
gm26_save "S5-tab-uni-1" 0 `=_rc'
display as text _n "#### S5-tab-uni-1 step 1"
capture noisily ci means y, level(90)
gm26_save "S5-tab-uni-1" 1 `=_rc'
display as text _n "#### S5-tab-uni-1 step 2"
capture noisily do "code/S5-tab-uni-1-2.do"
gm26_save "S5-tab-uni-1" 2 `=_rc'
display as text _n "#### S5-tab-uni-1 step 3"
capture noisily mean y [pw=w], level(99)
gm26_save "S5-tab-uni-1" 3 `=_rc'

* ======================================================================
* S5-tab-uni-2 · Univariate tab with the IF bar x1 >= 4, without and with a weight, as the page writes it since build .153.
display as text _n "==== S5-tab-uni-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-uni-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-uni-2 step 0"
capture noisily do "code/S5-tab-uni-2-0.do"
gm26_save "S5-tab-uni-2" 0 `=_rc'
display as text _n "#### S5-tab-uni-2 step 1"
capture noisily do "code/S5-tab-uni-2-1.do"
gm26_save "S5-tab-uni-2" 1 `=_rc'

* ======================================================================
* S5-tab-uni-3 · Univariate tab, categories: one-way tables with a weight and with a condition on text, and the cross-tab opened from the
display as text _n "==== S5-tab-uni-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-uni-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-uni-3 step 0"
capture noisily tabulate grp [aw=w]
gm26_save "S5-tab-uni-3" 0 `=_rc'
display as text _n "#### S5-tab-uni-3 step 1"
capture noisily tabulate grp2 if inlist(grp, "A", "B")
gm26_save "S5-tab-uni-3" 1 `=_rc'
display as text _n "#### S5-tab-uni-3 step 2"
capture noisily tabulate grp grp2, column chi2
gm26_save "S5-tab-uni-3" 2 `=_rc'

* ======================================================================
* S5-tab-two-1 · Bivariate tab: two numbers (pwcorr) and cross-tabs. Step 1 is what the page writes with a weight, tabulate [aw=], column
display as text _n "==== S5-tab-two-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-two-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-two-1 step 0"
capture noisily pwcorr x1 y [aw=w], sig obs
gm26_save "S5-tab-two-1" 0 `=_rc'
display as text _n "#### S5-tab-two-1 step 1"
capture noisily tabulate bin grp [aw=w], column chi2
gm26_save "S5-tab-two-1" 1 `=_rc'
display as text _n "#### S5-tab-two-1 step 2"
capture noisily tabulate bin grp if x1 >= 4 & !missing(x1), column chi2
gm26_save "S5-tab-two-1" 2 `=_rc'
display as text _n "#### S5-tab-two-1 step 3"
capture noisily tabulate bin grp [aw=w], column
gm26_save "S5-tab-two-1" 3 `=_rc'
display as text _n "#### S5-tab-two-1 step 4"
capture noisily do "code/S5-tab-two-1-4.do"
gm26_save "S5-tab-two-1" 4 `=_rc'

* ======================================================================
* S5-tab-two-2 · Bivariate tab: a number by groups: Welch t-test, its weighted version (encode, then regress with pweights), oneway as th
display as text _n "==== S5-tab-two-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-two-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-two-2 step 0"
capture noisily ttest y, by(grp2) unequal
gm26_save "S5-tab-two-2" 0 `=_rc'
display as text _n "#### S5-tab-two-2 step 1"
capture noisily do "code/S5-tab-two-2-1.do"
gm26_save "S5-tab-two-2" 1 `=_rc'
display as text _n "#### S5-tab-two-2 step 2"
capture noisily oneway y grp2
gm26_save "S5-tab-two-2" 2 `=_rc'
display as text _n "#### S5-tab-two-2 step 3"
capture noisily oneway y grp [aw=w]
gm26_save "S5-tab-two-2" 3 `=_rc'
display as text _n "#### S5-tab-two-2 step 4"
capture noisily oneway y gnum if x1 >= 4 & !missing(x1)
gm26_save "S5-tab-two-2" 4 `=_rc'
display as text _n "#### S5-tab-two-2 step 5"
capture noisily oneway y grp2_n
gm26_save "S5-tab-two-2" 5 `=_rc'
display as text _n "#### S5-tab-two-2 step 6"
capture noisily do "code/S5-tab-two-2-6.do"
gm26_save "S5-tab-two-2" 6 `=_rc'

* ======================================================================
* S5-tab-two-3 · Bivariate tab, a 2 x 2 table with few cases: the page adds exact to column chi2 (the two Fisher lines and the key).
display as text _n "==== S5-tab-two-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-tab-two-3.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-tab-two-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-two-3 step 0"
capture noisily tabulate vote side, column chi2 exact
gm26_save "S5-tab-two-3" 0 `=_rc'

* ======================================================================
* S5-tab-tt-1 · Compare means, every design with data: two groups at 90%, two of three groups (text and number) with unequal variances, 
display as text _n "==== S5-tab-tt-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-tt-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-tt-1 step 0"
capture noisily ttest y, by(grp2) level(90)
gm26_save "S5-tab-tt-1" 0 `=_rc'
display as text _n "#### S5-tab-tt-1 step 1"
capture noisily ttest y if inlist(grp, "A", "C"), by(grp) unequal
gm26_save "S5-tab-tt-1" 1 `=_rc'
display as text _n "#### S5-tab-tt-1 step 2"
capture noisily ttest y if inlist(gnum, 1, 3), by(gnum) unequal
gm26_save "S5-tab-tt-1" 2 `=_rc'
display as text _n "#### S5-tab-tt-1 step 3"
capture noisily ttest y if x1 >= 4 & !missing(x1) & inlist(grp, "A", "B"), by(grp) unequal
gm26_save "S5-tab-tt-1" 3 `=_rc'
display as text _n "#### S5-tab-tt-1 step 4"
capture noisily ttest y == y2, level(99)
gm26_save "S5-tab-tt-1" 4 `=_rc'
display as text _n "#### S5-tab-tt-1 step 5"
capture noisily ttest y == 5.5
gm26_save "S5-tab-tt-1" 5 `=_rc'
display as text _n "#### S5-tab-tt-1 step 6"
capture noisily ttest y == 5 if grp == "A"
gm26_save "S5-tab-tt-1" 6 `=_rc'

* ======================================================================
* S5-tab-tt-2 · Compare means from summary numbers: ttesti with unequal variances, equal at 90%, one sample of 1,250 (a comma in Obs) an
display as text _n "==== S5-tab-tt-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-tt-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-tt-2 step 0"
capture noisily ttesti 25 10.2 3.1 30 8.7 2.5, unequal
gm26_save "S5-tab-tt-2" 0 `=_rc'
display as text _n "#### S5-tab-tt-2 step 1"
capture noisily ttesti 25 10.2 3.1 30 8.7 2.5, level(90)
gm26_save "S5-tab-tt-2" 1 `=_rc'
display as text _n "#### S5-tab-tt-2 step 2"
capture noisily ttesti 1250 10.2 3.1 9
gm26_save "S5-tab-tt-2" 2 `=_rc'
display as text _n "#### S5-tab-tt-2 step 3"
capture noisily ttesti 20 1.3 2.2 0, level(99)
gm26_save "S5-tab-tt-2" 3 `=_rc'

* ======================================================================
* S5-tab-cor-1 · Correlation matrix, Pearson, with blanks in y and x1: pairwise (sig obs), pairwise with a weight, listwise with a condit
display as text _n "==== S5-tab-cor-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages_mi.csv" ""
if _rc file write gm26 "S5-tab-cor-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-cor-1 step 0"
capture noisily pwcorr y x1 x2 cnt, sig obs
gm26_save "S5-tab-cor-1" 0 `=_rc'
display as text _n "#### S5-tab-cor-1 step 1"
capture noisily pwcorr y x1 x2 cnt [aw=w], sig obs
gm26_save "S5-tab-cor-1" 1 `=_rc'
display as text _n "#### S5-tab-cor-1 step 2"
capture noisily correlate y x1 x2 if x1 >= 4 & !missing(x1)
gm26_save "S5-tab-cor-1" 2 `=_rc'
display as text _n "#### S5-tab-cor-1 step 3"
capture noisily correlate y x1 x2 cnt [aw=w]
gm26_save "S5-tab-cor-1" 3 `=_rc'

* ======================================================================
* S5-tab-cor-2 · Correlation matrix, Spearman, with blanks in y and x1: the pairwise and the listwise tables with rho, p and obs (the key
display as text _n "==== S5-tab-cor-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages_mi.csv" ""
if _rc file write gm26 "S5-tab-cor-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-cor-2 step 0"
capture noisily spearman y x1 x2 cnt, stats(rho p obs) pw
gm26_save "S5-tab-cor-2" 0 `=_rc'
display as text _n "#### S5-tab-cor-2 step 1"
capture noisily spearman y x1 x2 if x1 >= 4 & !missing(x1), stats(rho p obs)
gm26_save "S5-tab-cor-2" 1 `=_rc'

* ======================================================================
* S5-tab-cor-3 · Correlation matrix, weighted Spearman: the page works it out as the weighted correlation of the ranks; listwise (egen ra
display as text _n "==== S5-tab-cor-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages_mi.csv" ""
if _rc file write gm26 "S5-tab-cor-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-cor-3 step 0"
capture noisily do "code/S5-tab-cor-3-0.do"
gm26_save "S5-tab-cor-3" 0 `=_rc'
display as text _n "#### S5-tab-cor-3 step 1"
capture noisily do "code/S5-tab-cor-3-1.do"
gm26_save "S5-tab-cor-3" 1 `=_rc'

* ======================================================================
* S5-tab-reg-1 · Regression page, OLS: with a weight, with a condition on text and an open range, standardized betas, level(90).
display as text _n "==== S5-tab-reg-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-reg-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-reg-1 step 0"
capture noisily regress y x1 x2 [aw=w]
gm26_save "S5-tab-reg-1" 0 `=_rc'
display as text _n "#### S5-tab-reg-1 step 1"
capture noisily regress y x1 x2 if inlist(grp, "A", "C") & x2 >= 0 & !missing(x2)
gm26_save "S5-tab-reg-1" 1 `=_rc'
display as text _n "#### S5-tab-reg-1 step 2"
capture noisily regress y x1 x2, beta
gm26_save "S5-tab-reg-1" 2 `=_rc'
display as text _n "#### S5-tab-reg-1 step 3"
capture noisily regress y x1 x2, level(90)
gm26_save "S5-tab-reg-1" 3 `=_rc'

* ======================================================================
* S5-tab-reg-2 · Regression page, OLS with groups and interactions: text encoded first and a collinear number as i.gnum; number by group 
display as text _n "==== S5-tab-reg-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-reg-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-reg-2 step 0"
capture noisily do "code/S5-tab-reg-2-0.do"
gm26_save "S5-tab-reg-2" 0 `=_rc'
display as text _n "#### S5-tab-reg-2 step 1"
capture noisily do "code/S5-tab-reg-2-1.do"
gm26_save "S5-tab-reg-2" 1 `=_rc'
display as text _n "#### S5-tab-reg-2 step 2"
capture noisily regress y x1 x2 c.x1#c.x2
gm26_save "S5-tab-reg-2" 2 `=_rc'
display as text _n "#### S5-tab-reg-2 step 3"
capture noisily do "code/S5-tab-reg-2-3.do"
gm26_save "S5-tab-reg-2" 3 `=_rc'

* ======================================================================
* S5-tab-reg-3 · Regression page, OLS standard errors: weighted robust, HC2, HC3, clustered by text (three clusters), and betas with robu
display as text _n "==== S5-tab-reg-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-reg-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-reg-3 step 0"
capture noisily regress y x1 x2 [pw=w], vce(robust)
gm26_save "S5-tab-reg-3" 0 `=_rc'
display as text _n "#### S5-tab-reg-3 step 1"
capture noisily regress y x1 x2, vce(hc2)
gm26_save "S5-tab-reg-3" 1 `=_rc'
display as text _n "#### S5-tab-reg-3 step 2"
capture noisily regress y x1 x2, vce(hc3)
gm26_save "S5-tab-reg-3" 2 `=_rc'
display as text _n "#### S5-tab-reg-3 step 3"
capture noisily regress y x1 x2, vce(cluster grp)
gm26_save "S5-tab-reg-3" 3 `=_rc'
display as text _n "#### S5-tab-reg-3 step 4"
capture noisily do "code/S5-tab-reg-3-4.do"
gm26_save "S5-tab-reg-3" 4 `=_rc'

* ======================================================================
* S5-tab-reg-3b · Regression page, combinations the page writes and the manual rules out: vce(hc3) with pweights, beta with vce(cluster), 
display as text _n "==== S5-tab-reg-3b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-reg-3b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-reg-3b step 0"
capture noisily regress y x1 x2 [pw=w], vce(hc3)
gm26_save "S5-tab-reg-3b" 0 `=_rc'
display as text _n "#### S5-tab-reg-3b step 1"
capture noisily regress y x1 x2, beta vce(cluster id)
gm26_save "S5-tab-reg-3b" 1 `=_rc'
display as text _n "#### S5-tab-reg-3b step 2"
capture noisily do "code/S5-tab-reg-3b-2.do"
gm26_save "S5-tab-reg-3b" 2 `=_rc'

* ======================================================================
* S5-tab-reg-4 · Regression page, survey design: svyset (its report) and svy: regress, a subpopulation with a group, persons as PSUs (_n)
display as text _n "==== S5-tab-reg-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-reg-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-reg-4 step 0"
capture noisily do "code/S5-tab-reg-4-0.do"
gm26_save "S5-tab-reg-4" 0 `=_rc'
display as text _n "#### S5-tab-reg-4 step 1"
capture noisily do "code/S5-tab-reg-4-1.do"
gm26_save "S5-tab-reg-4" 1 `=_rc'
display as text _n "#### S5-tab-reg-4 step 2"
capture noisily do "code/S5-tab-reg-4-2.do"
gm26_save "S5-tab-reg-4" 2 `=_rc'
display as text _n "#### S5-tab-reg-4 step 3"
capture noisily do "code/S5-tab-reg-4-3.do"
gm26_save "S5-tab-reg-4" 3 `=_rc'
display as text _n "#### S5-tab-reg-4 step 4"
capture noisily do "code/S5-tab-reg-4-4.do"
gm26_save "S5-tab-reg-4" 4 `=_rc'
display as text _n "#### S5-tab-reg-4 step 5"
capture noisily do "code/S5-tab-reg-4-5.do"
gm26_save "S5-tab-reg-4" 5 `=_rc'
display as text _n "#### S5-tab-reg-4 step 6"
capture noisily do "code/S5-tab-reg-4-6.do"
gm26_save "S5-tab-reg-4" 6 `=_rc'

* ======================================================================
* S5-tab-reg-5 · Regression page, logit: odds ratios with a group, a text outcome made 0/1 first with the other answer modelled, iweights
display as text _n "==== S5-tab-reg-5"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-reg-5" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-reg-5 step 0"
capture noisily do "code/S5-tab-reg-5-0.do"
gm26_save "S5-tab-reg-5" 0 `=_rc'
display as text _n "#### S5-tab-reg-5 step 1"
capture noisily do "code/S5-tab-reg-5-1.do"
gm26_save "S5-tab-reg-5" 1 `=_rc'
display as text _n "#### S5-tab-reg-5 step 2"
capture noisily logit bin x1 x2 [iw=w]
gm26_save "S5-tab-reg-5" 2 `=_rc'

* ======================================================================
* S5-tab-reg-6 · Regression page, ordered logit and Poisson: odds ratios with robust errors and a group, iweights, irr with clustered err
display as text _n "==== S5-tab-reg-6"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-reg-6" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-reg-6 step 0"
capture noisily do "code/S5-tab-reg-6-0.do"
gm26_save "S5-tab-reg-6" 0 `=_rc'
display as text _n "#### S5-tab-reg-6 step 1"
capture noisily ologit ord x1 x2 [iw=w]
gm26_save "S5-tab-reg-6" 1 `=_rc'
display as text _n "#### S5-tab-reg-6 step 2"
capture noisily do "code/S5-tab-reg-6-2.do"
gm26_save "S5-tab-reg-6" 2 `=_rc'
display as text _n "#### S5-tab-reg-6 step 3"
capture noisily poisson cnt x1 x2 [iw=w]
gm26_save "S5-tab-reg-6" 3 `=_rc'

* ======================================================================
* S5-tab-mg-1 · Regression page, Predictions (linear): margins at a list of values, by a group, over a group; marginsplot with the optio
display as text _n "==== S5-tab-mg-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-mg-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-mg-1 step 0"
capture noisily do "code/S5-tab-mg-1-0.do"
gm26_save "S5-tab-mg-1" 0 `=_rc'
display as text _n "#### S5-tab-mg-1 step 1"
capture noisily do "code/S5-tab-mg-1-1.do"
gm26_save "S5-tab-mg-1" 1 `=_rc'
display as text _n "#### S5-tab-mg-1 step 2"
capture noisily do "code/S5-tab-mg-1-2.do"
gm26_save "S5-tab-mg-1" 2 `=_rc'

* ======================================================================
* S5-tab-mg-2 · Regression page, Predictions (linear): at the means with two lists of percentiles (15 at() blocks), below zero, and in a
display as text _n "==== S5-tab-mg-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-mg-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-mg-2 step 0"
capture noisily do "code/S5-tab-mg-2-0.do"
gm26_save "S5-tab-mg-2" 0 `=_rc'
display as text _n "#### S5-tab-mg-2 step 1"
capture noisily do "code/S5-tab-mg-2-1.do"
gm26_save "S5-tab-mg-2" 1 `=_rc'
display as text _n "#### S5-tab-mg-2 step 2"
capture noisily do "code/S5-tab-mg-2-2.do"
gm26_save "S5-tab-mg-2" 2 `=_rc'
display as text _n "#### S5-tab-mg-2 step 3"
capture noisily margins, subpop(if x1 >= 4 & !missing(x1)) at(x1=(4(2)8))
gm26_save "S5-tab-mg-2" 3 `=_rc'

* ======================================================================
* S5-tab-mg-3 · Regression page, Predictions for logit (by a group; a text outcome), ordered logit (one outcome) and Poisson (two groups
display as text _n "==== S5-tab-mg-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-mg-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-mg-3 step 0"
capture noisily do "code/S5-tab-mg-3-0.do"
gm26_save "S5-tab-mg-3" 0 `=_rc'
display as text _n "#### S5-tab-mg-3 step 1"
capture noisily do "code/S5-tab-mg-3-1.do"
gm26_save "S5-tab-mg-3" 1 `=_rc'
display as text _n "#### S5-tab-mg-3 step 2"
capture noisily do "code/S5-tab-mg-3-2.do"
gm26_save "S5-tab-mg-3" 2 `=_rc'
display as text _n "#### S5-tab-mg-3 step 3"
capture noisily do "code/S5-tab-mg-3-3.do"
gm26_save "S5-tab-mg-3" 3 `=_rc'

* ======================================================================
* S5-tab-mg-4 · Regression page, Predictions: a plot title that holds double quotes, in compound quotes as the page writes it since buil
display as text _n "==== S5-tab-mg-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-mg-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-mg-4 step 0"
capture noisily do "code/S5-tab-mg-4-0.do"
gm26_save "S5-tab-mg-4" 0 `=_rc'

* ======================================================================
* S5-tab-rob-1 · Regression page, Robustness table without groups (the user-written boottest line is left out): the same model with each 
display as text _n "==== S5-tab-rob-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-rob-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-rob-1 step 0"
capture noisily do "code/S5-tab-rob-1-0.do"
gm26_save "S5-tab-rob-1" 0 `=_rc'
display as text _n "#### S5-tab-rob-1 step 1"
capture noisily do "code/S5-tab-rob-1-1.do"
gm26_save "S5-tab-rob-1" 1 `=_rc'
display as text _n "#### S5-tab-rob-1 step 2"
capture noisily do "code/S5-tab-rob-1-2.do"
gm26_save "S5-tab-rob-1" 2 `=_rc'

* ======================================================================
* S5-tab-rob-2 · Regression page, Robustness table with a text group, as the page writes it since build .153 (capture drop before each en
display as text _n "==== S5-tab-rob-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-rob-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-rob-2 step 0"
capture noisily do "code/S5-tab-rob-2-0.do"
gm26_save "S5-tab-rob-2" 0 `=_rc'

* ======================================================================
* S5-tab-inf-1 · Regression page, Influence › Copy Stata, after its model: cooksd, leverage, rstudent and dfbeta predictions (their messa
display as text _n "==== S5-tab-inf-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-inf-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-inf-1 step 0"
capture noisily do "code/S5-tab-inf-1-0.do"
gm26_save "S5-tab-inf-1" 0 `=_rc'
display as text _n "#### S5-tab-inf-1 step 1"
capture noisily regress y x1 x2 if cooksd <= 4/150
gm26_save "S5-tab-inf-1" 1 `=_rc'
display as text _n "#### S5-tab-inf-1 step 2"
capture noisily summarize cooksd lev rstu dfb
gm26_save "S5-tab-inf-1" 2 `=_rc'

* ======================================================================
* S5-tab-sem-1 · SEM page: one factor and a path between two factors (one marker that is not first), with estat gof, stats(all).
display as text _n "==== S5-tab-sem-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-sem-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-sem-1 step 0"
capture noisily do "code/S5-tab-sem-1-0.do"
gm26_save "S5-tab-sem-1" 0 `=_rc'
display as text _n "#### S5-tab-sem-1 step 1"
capture noisily do "code/S5-tab-sem-1-1.do"
gm26_save "S5-tab-sem-1" 1 `=_rc'

* ======================================================================
* S5-tab-sem-2 · SEM page: maximum likelihood with missing values (the copied code asks for standardized), ADF, and a covariance fixed at
display as text _n "==== S5-tab-sem-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-sem-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-sem-2 step 0"
capture noisily do "code/S5-tab-sem-2-0.do"
gm26_save "S5-tab-sem-2" 0 `=_rc'
display as text _n "#### S5-tab-sem-2 step 1"
capture noisily do "code/S5-tab-sem-2-1.do"
gm26_save "S5-tab-sem-2" 1 `=_rc'
display as text _n "#### S5-tab-sem-2 step 2"
capture noisily do "code/S5-tab-sem-2-2.do"
gm26_save "S5-tab-sem-2" 2 `=_rc'

* ======================================================================
* S5-tab-sem-3 · SEM page on data with blanks: method(mlmv) uses the rows with blanks (is SRMR reported?); ML drops them (the note on obs
display as text _n "==== S5-tab-sem-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages_mi.csv" ""
if _rc file write gm26 "S5-tab-sem-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-sem-3 step 0"
capture noisily do "code/S5-tab-sem-3-0.do"
gm26_save "S5-tab-sem-3" 0 `=_rc'
display as text _n "#### S5-tab-sem-3 step 1"
capture noisily sem (F -> y@1 y2 x1)
gm26_save "S5-tab-sem-3" 1 `=_rc'

* ======================================================================
* S5-tab-ob-1 · Break down by groups, one group variable: mean (with tabstat for one variable, whose statistics go across, and the one-c
display as text _n "==== S5-tab-ob-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-ob-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-ob-1 step 0"
capture noisily do "code/S5-tab-ob-1-0.do"
gm26_save "S5-tab-ob-1" 0 `=_rc'
display as text _n "#### S5-tab-ob-1 step 1"
capture noisily do "code/S5-tab-ob-1-1.do"
gm26_save "S5-tab-ob-1" 1 `=_rc'
display as text _n "#### S5-tab-ob-1 step 2"
capture noisily do "code/S5-tab-ob-1-2.do"
gm26_save "S5-tab-ob-1" 2 `=_rc'
display as text _n "#### S5-tab-ob-1 step 3"
capture noisily table time grp, statistic(percent, across(grp))
gm26_save "S5-tab-ob-1" 3 `=_rc'

* ======================================================================
* S5-tab-ob-2 · Break down by groups, two group variables: percent (mean of 0/1), sum, median, a mean with a condition, and the three-wa
display as text _n "==== S5-tab-ob-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-ob-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-ob-2 step 0"
capture noisily do "code/S5-tab-ob-2-0.do"
gm26_save "S5-tab-ob-2" 0 `=_rc'
display as text _n "#### S5-tab-ob-2 step 1"
capture noisily do "code/S5-tab-ob-2-1.do"
gm26_save "S5-tab-ob-2" 1 `=_rc'
display as text _n "#### S5-tab-ob-2 step 2"
capture noisily do "code/S5-tab-ob-2-2.do"
gm26_save "S5-tab-ob-2" 2 `=_rc'
display as text _n "#### S5-tab-ob-2 step 3"
capture noisily do "code/S5-tab-ob-2-3.do"
gm26_save "S5-tab-ob-2" 3 `=_rc'
display as text _n "#### S5-tab-ob-2 step 4"
capture noisily table time grp grp2, statistic(percent, across(grp))
gm26_save "S5-tab-ob-2" 4 `=_rc'

* ======================================================================
* S5-tab-ob-3 · Break down by groups with a weight: aweights for means and medians, pweights for shares and totals.
display as text _n "==== S5-tab-ob-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-ob-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-ob-3 step 0"
capture noisily do "code/S5-tab-ob-3-0.do"
gm26_save "S5-tab-ob-3" 0 `=_rc'
display as text _n "#### S5-tab-ob-3 step 1"
capture noisily do "code/S5-tab-ob-3-1.do"
gm26_save "S5-tab-ob-3" 1 `=_rc'
display as text _n "#### S5-tab-ob-3 step 2"
capture noisily table grp grp2 [pw=w], statistic(total y) statistic(count y)
gm26_save "S5-tab-ob-3" 2 `=_rc'
display as text _n "#### S5-tab-ob-3 step 3"
capture noisily do "code/S5-tab-ob-3-3.do"
gm26_save "S5-tab-ob-3" 3 `=_rc'
display as text _n "#### S5-tab-ob-3 step 4"
capture noisily table time grp [pw=w], statistic(percent, across(grp))
gm26_save "S5-tab-ob-3" 4 `=_rc'

* ======================================================================
* S5-tab-ob-4 · Break down by groups, statistics the page writes in a doubtful way: statistic(frequency y) for the weighted population (
display as text _n "==== S5-tab-ob-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-ob-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-ob-4 step 0"
capture noisily table grp grp2 [pw=w], statistic(frequency y) statistic(count y)
gm26_save "S5-tab-ob-4" 0 `=_rc'
display as text _n "#### S5-tab-ob-4 step 1"
capture noisily do "code/S5-tab-ob-4-1.do"
gm26_save "S5-tab-ob-4" 1 `=_rc'
display as text _n "#### S5-tab-ob-4 step 2"
capture noisily table grp grp2 [pw=w], statistic(sumw) statistic(count y)
gm26_save "S5-tab-ob-4" 2 `=_rc'
display as text _n "#### S5-tab-ob-4 step 3"
capture noisily table grp, statistic(count y)
gm26_save "S5-tab-ob-4" 3 `=_rc'

* ======================================================================
* S5-tab-pr-1 · Predict tab, a yes/no outcome with a text and a number as categories: pooling, fvset base frequent, splitsample, logit, 
display as text _n "==== S5-tab-pr-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-pr-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-pr-1 step 0"
capture noisily do "code/S5-tab-pr-1-0.do"
gm26_save "S5-tab-pr-1" 0 `=_rc'

* ======================================================================
* S5-tab-pr-2 · Predict tab, a number: a split by time with a weight (iweights in lasso linear), and a random split balanced on fifths.
display as text _n "==== S5-tab-pr-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-pr-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-pr-2 step 0"
capture noisily do "code/S5-tab-pr-2-0.do"
gm26_save "S5-tab-pr-2" 0 `=_rc'
display as text _n "#### S5-tab-pr-2 step 1"
capture noisily do "code/S5-tab-pr-2-1.do"
gm26_save "S5-tab-pr-2" 1 `=_rc'

* ======================================================================
* S5-tab-pr-3 · Predict tab, a held-out group and a subgroup, with models Stata does not have (only the logit is run); no random numbers
display as text _n "==== S5-tab-pr-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-pr-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-pr-3 step 0"
capture noisily do "code/S5-tab-pr-3-0.do"
gm26_save "S5-tab-pr-3" 0 `=_rc'

* ======================================================================
* S5-tab-ed-1 · Edit data, Create it and Change values: generate with 0, all missing, a formula with one missing result and empty text; 
display as text _n "==== S5-tab-ed-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-ed-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-ed-1 step 0"
capture noisily generate hi = 0
gm26_save "S5-tab-ed-1" 0 `=_rc'
display as text _n "#### S5-tab-ed-1 step 1"
capture noisily replace hi = 1 if x1 > 5 & !missing(x1) & grp == "A"
gm26_save "S5-tab-ed-1" 1 `=_rc'
display as text _n "#### S5-tab-ed-1 step 2"
capture noisily replace hi = . if x2 != 0.894 & !missing(x2) & ord <= 1
gm26_save "S5-tab-ed-1" 2 `=_rc'
display as text _n "#### S5-tab-ed-1 step 3"
capture noisily do "code/S5-tab-ed-1-3.do"
gm26_save "S5-tab-ed-1" 3 `=_rc'
display as text _n "#### S5-tab-ed-1 step 4"
capture noisily generate str word = ""
gm26_save "S5-tab-ed-1" 4 `=_rc'
display as text _n "#### S5-tab-ed-1 step 5"
capture noisily replace word = "low side" if x1 < 4
gm26_save "S5-tab-ed-1" 5 `=_rc'
display as text _n "#### S5-tab-ed-1 step 6"
capture noisily do "code/S5-tab-ed-1-6.do"
gm26_save "S5-tab-ed-1" 6 `=_rc'
display as text _n "#### S5-tab-ed-1 step 7"
capture noisily do "code/S5-tab-ed-1-7.do"
gm26_save "S5-tab-ed-1" 7 `=_rc'
display as text _n "#### S5-tab-ed-1 step 8"
capture noisily describe hi blank ratio word x1z
gm26_save "S5-tab-ed-1" 8 `=_rc'

* ======================================================================
* S5-tab-ed-2 · Edit data, Its values: value labels and recode in place, labels removed and a code made missing, text changed; then the 
display as text _n "==== S5-tab-ed-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-ed-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-ed-2 step 0"
capture noisily do "code/S5-tab-ed-2-0.do"
gm26_save "S5-tab-ed-2" 0 `=_rc'
display as text _n "#### S5-tab-ed-2 step 1"
capture noisily tabulate ord
gm26_save "S5-tab-ed-2" 1 `=_rc'
display as text _n "#### S5-tab-ed-2 step 2"
capture noisily do "code/S5-tab-ed-2-2.do"
gm26_save "S5-tab-ed-2" 2 `=_rc'
display as text _n "#### S5-tab-ed-2 step 3"
capture noisily tabulate cnt, missing
gm26_save "S5-tab-ed-2" 3 `=_rc'

* ======================================================================
* S5-tab-ed-3 · Edit data, Groups from a number and Copy and recode: quartiles with labels that hold parentheses, a median split, own ra
display as text _n "==== S5-tab-ed-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-ed-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-ed-3 step 0"
capture noisily recode x1 (-0.999/3.813=1 "Q1 (lowest)") (3.813/5.232=2 "Q2") (5.232/6.659=3 "Q3") (6.659/9.152=4 "Q4 (highest)") (else=.), gen(x1_q4)
gm26_save "S5-tab-ed-3" 0 `=_rc'
display as text _n "#### S5-tab-ed-3 step 1"
capture noisily recode x2 (-1.658/0.943=1 "Low") (0.943/4.193=2 "High") (else=.), gen(x2_hl)
gm26_save "S5-tab-ed-3" 1 `=_rc'
display as text _n "#### S5-tab-ed-3 step 2"
capture noisily recode y (0/4=0) (4/8=1) (else=.), gen(yband)
gm26_save "S5-tab-ed-3" 2 `=_rc'
display as text _n "#### S5-tab-ed-3 step 3"
capture noisily recode ord (1 = 1 "Low") (3 = 2 "Mid") (4 = 3 "High") (else = .), gen(ord3)
gm26_save "S5-tab-ed-3" 3 `=_rc'
display as text _n "#### S5-tab-ed-3 step 4"
capture noisily do "code/S5-tab-ed-3-4.do"
gm26_save "S5-tab-ed-3" 4 `=_rc'
display as text _n "#### S5-tab-ed-3 step 5"
capture noisily tabulate x1_q4
gm26_save "S5-tab-ed-3" 5 `=_rc'
display as text _n "#### S5-tab-ed-3 step 6"
capture noisily tabulate x2_hl
gm26_save "S5-tab-ed-3" 6 `=_rc'
display as text _n "#### S5-tab-ed-3 step 7"
capture noisily describe x2_hl yband ord3 grpAB
gm26_save "S5-tab-ed-3" 7 `=_rc'

* ======================================================================
* S5-tab-ed-4 · Edit data, Scale from several questions: alpha as is, alpha with a reversed item and the item table, and the two scales 
display as text _n "==== S5-tab-ed-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-ed-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-ed-4 step 0"
capture noisily do "code/S5-tab-ed-4-0.do"
gm26_save "S5-tab-ed-4" 0 `=_rc'
display as text _n "#### S5-tab-ed-4 step 1"
capture noisily do "code/S5-tab-ed-4-1.do"
gm26_save "S5-tab-ed-4" 1 `=_rc'
display as text _n "#### S5-tab-ed-4 step 2"
capture noisily summarize sc sc2
gm26_save "S5-tab-ed-4" 2 `=_rc'

* ======================================================================
* S5-tab-ed-5 · Edit data and Rows: describe a variable, rename, number to text and back, delete, add rows, and the conditions as Stata 
display as text _n "==== S5-tab-ed-5"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-ed-5" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-ed-5 step 0"
capture noisily do "code/S5-tab-ed-5-0.do"
gm26_save "S5-tab-ed-5" 0 `=_rc'
display as text _n "#### S5-tab-ed-5 step 1"
capture noisily tostring gnum, replace
gm26_save "S5-tab-ed-5" 1 `=_rc'
display as text _n "#### S5-tab-ed-5 step 2"
capture noisily destring gnum, replace force
gm26_save "S5-tab-ed-5" 2 `=_rc'
display as text _n "#### S5-tab-ed-5 step 3"
capture noisily set obs 153
gm26_save "S5-tab-ed-5" 3 `=_rc'
display as text _n "#### S5-tab-ed-5 step 4"
capture noisily keep if x1 > 4 & !missing(x1)
gm26_save "S5-tab-ed-5" 4 `=_rc'
display as text _n "#### S5-tab-ed-5 step 5"
capture noisily keep if grp != "A" & !missing(grp)
gm26_save "S5-tab-ed-5" 5 `=_rc'

* ======================================================================
* S5-tab-set-1 · Settings the page logs: the survey design and svyset typed alone (it reports, and must keep the design), codes read as m
display as text _n "==== S5-tab-set-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-set-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-set-1 step 0"
capture noisily svyset psu [pw=w], strata(strata)
gm26_save "S5-tab-set-1" 0 `=_rc'
display as text _n "#### S5-tab-set-1 step 1"
capture noisily svyset
gm26_save "S5-tab-set-1" 1 `=_rc'
display as text _n "#### S5-tab-set-1 step 2"
capture noisily svy: mean y
gm26_save "S5-tab-set-1" 2 `=_rc'
display as text _n "#### S5-tab-set-1 step 3"
capture noisily set level 90
gm26_save "S5-tab-set-1" 3 `=_rc'
display as text _n "#### S5-tab-set-1 step 4"
capture noisily regress y x1
gm26_save "S5-tab-set-1" 4 `=_rc'
display as text _n "#### S5-tab-set-1 step 5"
capture noisily mean y [pw=w]
gm26_save "S5-tab-set-1" 5 `=_rc'
display as text _n "#### S5-tab-set-1 step 6"
capture noisily svyset, clear
gm26_save "S5-tab-set-1" 6 `=_rc'
display as text _n "#### S5-tab-set-1 step 7"
capture noisily mvdecode _all, mv(4 5)
gm26_save "S5-tab-set-1" 7 `=_rc'

* ======================================================================
* S5-tab-set-2 · Settings: codes read as missing typed with a word (9, 99, NA): the page writes mvdecode _all, mv(9 99 NA), and NA is not
display as text _n "==== S5-tab-set-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-tab-set-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-set-2 step 0"
capture noisily mvdecode _all, mv(9 99 NA)
gm26_save "S5-tab-set-2" 0 `=_rc'

* ======================================================================
* S5-tab-nm-1 · Regression page with names and codes Stata refuses: a text group whose name has 31 letters (the page writes a 33-letter 
display as text _n "==== S5-tab-nm-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-tab-nm-1.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-tab-nm-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-nm-1 step 0"
capture noisily do "code/S5-tab-nm-1-0.do"
gm26_save "S5-tab-nm-1" 0 `=_rc'
display as text _n "#### S5-tab-nm-1 step 1"
capture noisily regress y x i.half
gm26_save "S5-tab-nm-1" 1 `=_rc'
display as text _n "#### S5-tab-nm-1 step 2"
capture noisily regress y x i.neg
gm26_save "S5-tab-nm-1" 2 `=_rc'
display as text _n "#### S5-tab-nm-1 step 3"
capture noisily do "code/S5-tab-nm-1-3.do"
gm26_save "S5-tab-nm-1" 3 `=_rc'
display as text _n "#### S5-tab-nm-1 step 4"
capture noisily do "code/S5-tab-nm-1-4.do"
gm26_save "S5-tab-nm-1" 4 `=_rc'
display as text _n "#### S5-tab-nm-1 step 5"
capture noisily do "code/S5-tab-nm-1-5.do"
gm26_save "S5-tab-nm-1" 5 `=_rc'

* ======================================================================
* S5-tab-nm-2 · Variable names Stata cannot take in a CSV file (a space, a number, a hyphen, a word Stata keeps, capital letters, an acc
display as text _n "==== S5-tab-nm-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-tab-nm-2.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-tab-nm-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-nm-2 step 0"
capture noisily describe, simple
gm26_save "S5-tab-nm-2" 0 `=_rc'
display as text _n "#### S5-tab-nm-2 step 1"
capture noisily do "code/S5-tab-nm-2-1.do"
gm26_save "S5-tab-nm-2" 1 `=_rc'
display as text _n "#### S5-tab-nm-2 step 2"
capture noisily summarize Y
gm26_save "S5-tab-nm-2" 2 `=_rc'
display as text _n "#### S5-tab-nm-2 step 3"
capture noisily summarize my-var
gm26_save "S5-tab-nm-2" 3 `=_rc'
display as text _n "#### S5-tab-nm-2 step 4"
capture noisily do "code/S5-tab-nm-2-4.do"
gm26_save "S5-tab-nm-2" 4 `=_rc'

* ======================================================================
* S5-tab-nm-3 · A subgroup with ten text values: the page writes inlist() with 11 arguments; the manual allows 10 for text. The first st
display as text _n "==== S5-tab-nm-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-tab-nm-3.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-tab-nm-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-nm-3 step 0"
capture noisily summarize y if inlist(city, "c00", "c01", "c02", "c03", "c04", "c05", "c06", "c07", "c08")
gm26_save "S5-tab-nm-3" 0 `=_rc'
display as text _n "#### S5-tab-nm-3 step 1"
capture noisily summarize y if inlist(city, "c00", "c01", "c02", "c03", "c04", "c05", "c06", "c07", "c08", "c09")
gm26_save "S5-tab-nm-3" 1 `=_rc'
display as text _n "#### S5-tab-nm-3 step 2"
capture noisily summarize y if (inlist(city, "c00", "c01", "c02", "c03", "c04", "c05", "c06", "c07", "c08") | inlist(city, "c09"))
gm26_save "S5-tab-nm-3" 2 `=_rc'

* ======================================================================
* S5-tab-sm-1 · Small and awkward groups: one group with a single case, one with only blanks, values near 1e9 and 1e-7, and a constant: 
display as text _n "==== S5-tab-sm-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-tab-sm-1.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-tab-sm-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-sm-1 step 0"
capture noisily summarize y big tiny same
gm26_save "S5-tab-sm-1" 0 `=_rc'
display as text _n "#### S5-tab-sm-1 step 1"
capture noisily summarize big, detail
gm26_save "S5-tab-sm-1" 1 `=_rc'
display as text _n "#### S5-tab-sm-1 step 2"
capture noisily do "code/S5-tab-sm-1-2.do"
gm26_save "S5-tab-sm-1" 2 `=_rc'
display as text _n "#### S5-tab-sm-1 step 3"
capture noisily oneway y g, tabulate
gm26_save "S5-tab-sm-1" 3 `=_rc'
display as text _n "#### S5-tab-sm-1 step 4"
capture noisily tabstat y, by(g) statistics(sd n)
gm26_save "S5-tab-sm-1" 4 `=_rc'
display as text _n "#### S5-tab-sm-1 step 5"
capture noisily table g h, statistic(sd y) statistic(count y)
gm26_save "S5-tab-sm-1" 5 `=_rc'
display as text _n "#### S5-tab-sm-1 step 6"
capture noisily pwcorr y big tiny same, sig obs
gm26_save "S5-tab-sm-1" 6 `=_rc'
display as text _n "#### S5-tab-sm-1 step 7"
capture noisily spearman y tiny same, stats(rho p obs) pw
gm26_save "S5-tab-sm-1" 7 `=_rc'
display as text _n "#### S5-tab-sm-1 step 8"
capture noisily do "code/S5-tab-sm-1-8.do"
gm26_save "S5-tab-sm-1" 8 `=_rc'

* ======================================================================
* S5-tab-lb-1 · Value labels on codes that are not 1, 2, 3 (one of them long): tables, a t-test on two labelled groups by their codes, a
display as text _n "==== S5-tab-lb-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/S5-tab-lb-1.csv", clear asdouble varnames(1)
if _rc file write gm26 "S5-tab-lb-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-tab-lb-1 step 0"
capture noisily do "code/S5-tab-lb-1-0.do"
gm26_save "S5-tab-lb-1" 0 `=_rc'
display as text _n "#### S5-tab-lb-1 step 1"
capture noisily tabulate region
gm26_save "S5-tab-lb-1" 1 `=_rc'
display as text _n "#### S5-tab-lb-1 step 2"
capture noisily tabulate reply region, column chi2
gm26_save "S5-tab-lb-1" 2 `=_rc'
display as text _n "#### S5-tab-lb-1 step 3"
capture noisily ttest score if inlist(region, 1, 3), by(region) unequal
gm26_save "S5-tab-lb-1" 3 `=_rc'
display as text _n "#### S5-tab-lb-1 step 4"
capture noisily regress score i.region
gm26_save "S5-tab-lb-1" 4 `=_rc'
display as text _n "#### S5-tab-lb-1 step 5"
capture noisily margins region
gm26_save "S5-tab-lb-1" 5 `=_rc'
display as text _n "#### S5-tab-lb-1 step 6"
capture noisily table region, statistic(mean score) statistic(count score)
gm26_save "S5-tab-lb-1" 6 `=_rc'
display as text _n "#### S5-tab-lb-1 step 7"
capture noisily tabstat score, by(region) statistics(mean n)
gm26_save "S5-tab-lb-1" 7 `=_rc'

* ======================================================================
* S5-new-oneway · build .153: oneway's comparison tables: value labels longer than 8 letters, a group of one, more groups than fit one pan
display as text _n "==== S5-new-oneway"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto2.dta" "https://www.stata-press.com/data/r19/auto2.dta"
if _rc file write gm26 "S5-new-oneway" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-new-oneway step 0"
capture noisily oneway mpg rep78, bonferroni
gm26_save "S5-new-oneway" 0 `=_rc'
display as text _n "#### S5-new-oneway step 1"
capture noisily oneway mpg rep78, noanova scheffe
gm26_save "S5-new-oneway" 1 `=_rc'
display as text _n "#### S5-new-oneway step 2"
capture noisily oneway price foreign, tabulate sidak
gm26_save "S5-new-oneway" 2 `=_rc'
display as text _n "#### S5-new-oneway step 3"
capture noisily oneway mpg headroom, noanova bonferroni
gm26_save "S5-new-oneway" 3 `=_rc'
display as text _n "#### S5-new-oneway step 4"
capture noisily oneway mpg rep78 if foreign == 1, bonferroni tabulate
gm26_save "S5-new-oneway" 4 `=_rc'
display as text _n "#### S5-new-oneway step 5"
capture noisily oneway mpg make in 1/10, bonferroni
gm26_save "S5-new-oneway" 5 `=_rc'

* ======================================================================
* S5-new-pwc · build .153: pwcompare: one-line and three-line labels, margins, groups, robust standard errors, after anova with two fac
display as text _n "==== S5-new-pwc"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "yield.dta" "https://www.stata-press.com/data/r19/yield.dta"
if _rc file write gm26 "S5-new-pwc" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-new-pwc step 0"
capture noisily regress yield i.fertilizer i.irrigation
gm26_save "S5-new-pwc" 0 `=_rc'
display as text _n "#### S5-new-pwc step 1"
capture noisily pwcompare fertilizer
gm26_save "S5-new-pwc" 1 `=_rc'
display as text _n "#### S5-new-pwc step 2"
capture noisily pwcompare fertilizer, mcompare(bonferroni)
gm26_save "S5-new-pwc" 2 `=_rc'
display as text _n "#### S5-new-pwc step 3"
capture noisily pwcompare fertilizer, pveffects mcompare(tukey)
gm26_save "S5-new-pwc" 3 `=_rc'
display as text _n "#### S5-new-pwc step 4"
capture noisily pwcompare fertilizer, cimargins effects sort
gm26_save "S5-new-pwc" 4 `=_rc'
display as text _n "#### S5-new-pwc step 5"
capture noisily pwcompare fertilizer, groups mcompare(tukey)
gm26_save "S5-new-pwc" 5 `=_rc'
display as text _n "#### S5-new-pwc step 6"
capture noisily pwcompare irrigation, effects level(90)
gm26_save "S5-new-pwc" 6 `=_rc'
display as text _n "#### S5-new-pwc step 7"
capture noisily anova yield fertilizer##irrigation
gm26_save "S5-new-pwc" 7 `=_rc'
display as text _n "#### S5-new-pwc step 8"
capture noisily pwcompare fertilizer, effects mcompare(scheffe)
gm26_save "S5-new-pwc" 8 `=_rc'
display as text _n "#### S5-new-pwc step 9"
capture noisily pwcompare fertilizer#irrigation, mcompare(sidak)
gm26_save "S5-new-pwc" 9 `=_rc'
display as text _n "#### S5-new-pwc step 10"
capture noisily pwmean yield, over(b3.fertilizer) mcompare(dunnett) pveffects
gm26_save "S5-new-pwc" 10 `=_rc'
display as text _n "#### S5-new-pwc step 11"
capture noisily pwmean yield, over(fertilizer) cimeans
gm26_save "S5-new-pwc" 11 `=_rc'
display as text _n "#### S5-new-pwc step 12"
capture noisily regress yield i.fertilizer, vce(robust)
gm26_save "S5-new-pwc" 12 `=_rc'
display as text _n "#### S5-new-pwc step 13"
capture noisily pwcompare fertilizer, effects
gm26_save "S5-new-pwc" 13 `=_rc'
display as text _n "#### S5-new-pwc step 14"
capture noisily generate byte hi = yield > 45
gm26_save "S5-new-pwc" 14 `=_rc'
display as text _n "#### S5-new-pwc step 15"
capture noisily logit hi i.fertilizer
gm26_save "S5-new-pwc" 15 `=_rc'
display as text _n "#### S5-new-pwc step 16"
capture noisily pwcompare fertilizer, effects
gm26_save "S5-new-pwc" 16 `=_rc'

* ======================================================================
* S5-new-areg · build .153: areg: factor variables, robust and clustered errors, analytic weights, a predictor constant within the group
display as text _n "==== S5-new-areg"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto2.dta" "https://www.stata-press.com/data/r19/auto2.dta"
if _rc file write gm26 "S5-new-areg" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-new-areg step 0"
capture noisily areg mpg weight gear_ratio, absorb(rep78)
gm26_save "S5-new-areg" 0 `=_rc'
display as text _n "#### S5-new-areg step 1"
capture noisily predict double a_xb
gm26_save "S5-new-areg" 1 `=_rc'
display as text _n "#### S5-new-areg step 2"
capture noisily predict double a_xbd, xbd
gm26_save "S5-new-areg" 2 `=_rc'
display as text _n "#### S5-new-areg step 3"
capture noisily predict double a_d, d
gm26_save "S5-new-areg" 3 `=_rc'
display as text _n "#### S5-new-areg step 4"
capture noisily predict double a_r, residuals
gm26_save "S5-new-areg" 4 `=_rc'
display as text _n "#### S5-new-areg step 5"
capture noisily predict double a_dr, dresiduals
gm26_save "S5-new-areg" 5 `=_rc'
display as text _n "#### S5-new-areg step 6"
capture noisily list make a_xb a_xbd a_d a_r a_dr in 1/6
gm26_save "S5-new-areg" 6 `=_rc'
display as text _n "#### S5-new-areg step 7"
capture noisily test weight gear_ratio
gm26_save "S5-new-areg" 7 `=_rc'
display as text _n "#### S5-new-areg step 8"
capture noisily margins, dydx(weight)
gm26_save "S5-new-areg" 8 `=_rc'
display as text _n "#### S5-new-areg step 9"
capture noisily areg price weight i.foreign, absorb(rep78) vce(robust)
gm26_save "S5-new-areg" 9 `=_rc'
display as text _n "#### S5-new-areg step 10"
capture noisily areg price weight mpg, absorb(foreign) vce(cluster rep78)
gm26_save "S5-new-areg" 10 `=_rc'
display as text _n "#### S5-new-areg step 11"
capture noisily areg price weight foreign turn [aw=length], absorb(foreign)
gm26_save "S5-new-areg" 11 `=_rc'
display as text _n "#### S5-new-areg step 12"
capture noisily areg price c.weight##i.foreign, absorb(headroom)
gm26_save "S5-new-areg" 12 `=_rc'
display as text _n "#### S5-new-areg step 13"
capture noisily estat ic
gm26_save "S5-new-areg" 13 `=_rc'

* ======================================================================
* S5-new-anova · build .153: anova with covariates and their interactions, unbalanced groups, and what may follow it
display as text _n "==== S5-new-anova"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-new-anova" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-new-anova step 0"
capture noisily encode grp, generate(g)
gm26_save "S5-new-anova" 0 `=_rc'
display as text _n "#### S5-new-anova step 1"
capture noisily encode grp2, generate(h)
gm26_save "S5-new-anova" 1 `=_rc'
display as text _n "#### S5-new-anova step 2"
capture noisily anova y g##c.x1
gm26_save "S5-new-anova" 2 `=_rc'
display as text _n "#### S5-new-anova step 3"
capture noisily anova y g##h c.x1
gm26_save "S5-new-anova" 3 `=_rc'
display as text _n "#### S5-new-anova step 4"
capture noisily anova y g h c.x1 h#c.x1 c.x2 if x1 > 4
gm26_save "S5-new-anova" 4 `=_rc'
display as text _n "#### S5-new-anova step 5"
capture noisily predict double an_xb
gm26_save "S5-new-anova" 5 `=_rc'
display as text _n "#### S5-new-anova step 6"
capture noisily margins g
gm26_save "S5-new-anova" 6 `=_rc'
display as text _n "#### S5-new-anova step 7"
capture noisily pwcompare h, effects
gm26_save "S5-new-anova" 7 `=_rc'
display as text _n "#### S5-new-anova step 8"
capture noisily anova y g c.x1 c.x1#c.x1
gm26_save "S5-new-anova" 8 `=_rc'
display as text _n "#### S5-new-anova step 9"
capture noisily test g
gm26_save "S5-new-anova" 9 `=_rc'
display as text _n "#### S5-new-anova step 10"
capture noisily regress
gm26_save "S5-new-anova" 10 `=_rc'

* ======================================================================
* S5-new-zinb · build .153: zinb and zip with factor variables and interactions in both equations
display as text _n "==== S5-new-zinb"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "S5-new-zinb" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### S5-new-zinb step 0"
capture noisily encode grp, generate(g)
gm26_save "S5-new-zinb" 0 `=_rc'
display as text _n "#### S5-new-zinb step 1"
capture noisily zip cnt x1 i.g, inflate(x1 i.g)
gm26_save "S5-new-zinb" 1 `=_rc'
display as text _n "#### S5-new-zinb step 2"
capture noisily zinb cnt c.x1##i.gnum, inflate(_cons)
gm26_save "S5-new-zinb" 2 `=_rc'
display as text _n "#### S5-new-zinb step 3"
capture noisily zip cnt i.bin2, inflate(i.bin2 x1) level(90)
gm26_save "S5-new-zinb" 3 `=_rc'

* ======================================================================
* P-summary_t1 · Tests ▾ One-sample t-test from summaries (as it opens)
display as text _n "==== P-summary_t1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-summary_t1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-summary_t1 step 0"
capture noisily do "code/P-summary_t1-0.do"
gm26_save "P-summary_t1" 0 `=_rc'

* ======================================================================
* P-summary_t2 · Tests ▾ Independent t-test from summaries (as it opens)
display as text _n "==== P-summary_t2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-summary_t2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-summary_t2 step 0"
capture noisily do "code/P-summary_t2-0.do"
gm26_save "P-summary_t2" 0 `=_rc'

* ======================================================================
* P-summary_tp · Tests ▾ Paired t-test from difference summaries (as it opens)
display as text _n "==== P-summary_tp"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-summary_tp" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-summary_tp step 0"
capture noisily do "code/P-summary_tp-0.do"
gm26_save "P-summary_tp" 0 `=_rc'

* ======================================================================
* P-prop1 · Tests ▾ One-proportion score test (as it opens)
display as text _n "==== P-prop1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-prop1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-prop1 step 0"
capture noisily do "code/P-prop1-0.do"
gm26_save "P-prop1" 0 `=_rc'

* ======================================================================
* P-prop1-1 · Tests ▾ One-proportion score test (null=0.3)
display as text _n "==== P-prop1-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-prop1-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-prop1-1 step 0"
capture noisily do "code/P-prop1-1-0.do"
gm26_save "P-prop1-1" 0 `=_rc'

* ======================================================================
* P-prop2 · Tests ▾ Two-proportion score test (as it opens)
display as text _n "==== P-prop2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-prop2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-prop2 step 0"
capture noisily do "code/P-prop2-0.do"
gm26_save "P-prop2" 0 `=_rc'

* ======================================================================
* P-binomial · Tests ▾ Exact binomial test (as it opens)
display as text _n "==== P-binomial"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-binomial" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-binomial step 0"
capture noisily do "code/P-binomial-0.do"
gm26_save "P-binomial" 0 `=_rc'

* ======================================================================
* P-binomial-1 · Tests ▾ Exact binomial test (null=0.3)
display as text _n "==== P-binomial-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-binomial-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-binomial-1 step 0"
capture noisily do "code/P-binomial-1-0.do"
gm26_save "P-binomial-1" 0 `=_rc'

* ======================================================================
* P-gof · Tests ▾ Chi-square goodness of fit (as it opens)
display as text _n "==== P-gof"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-gof" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-gof step 0"
capture noisily do "code/P-gof-0.do"
gm26_save "P-gof" 0 `=_rc'

* ======================================================================
* P-gof-1 · Tests ▾ Chi-square goodness of fit (expected=0.2, 0.3, 0.5)
display as text _n "==== P-gof-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-gof-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-gof-1 step 0"
capture noisily do "code/P-gof-1-0.do"
gm26_save "P-gof-1" 0 `=_rc'

* ======================================================================
* P-gof-2 · Tests ▾ Chi-square goodness of fit (numeric groups)
display as text _n "==== P-gof-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-gof-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-gof-2 step 0"
capture noisily do "code/P-gof-2-0.do"
gm26_save "P-gof-2" 0 `=_rc'

* ======================================================================
* P-fisher · Tests ▾ Fisher exact test (as it opens)
display as text _n "==== P-fisher"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-fisher" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-fisher step 0"
capture noisily do "code/P-fisher-0.do"
gm26_save "P-fisher" 0 `=_rc'

* ======================================================================
* P-mcnemar · Tests ▾ McNemar paired binary test (as it opens)
display as text _n "==== P-mcnemar"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-mcnemar" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-mcnemar step 0"
capture noisily do "code/P-mcnemar-0.do"
gm26_save "P-mcnemar" 0 `=_rc'

* ======================================================================
* P-mcnemar_exact · Tests ▾ Exact McNemar test (as it opens)
display as text _n "==== P-mcnemar_exact"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-mcnemar_exact" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-mcnemar_exact step 0"
capture noisily do "code/P-mcnemar_exact-0.do"
gm26_save "P-mcnemar_exact" 0 `=_rc'

* ======================================================================
* P-mannwhitney · Tests ▾ Mann–Whitney / Wilcoxon rank-sum (as it opens)
display as text _n "==== P-mannwhitney"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-mannwhitney" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-mannwhitney step 0"
capture noisily do "code/P-mannwhitney-0.do"
gm26_save "P-mannwhitney" 0 `=_rc'

* ======================================================================
* P-mannwhitney-1 · Tests ▾ Mann–Whitney / Wilcoxon rank-sum (subgroup x1 >= 4)
display as text _n "==== P-mannwhitney-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-mannwhitney-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-mannwhitney-1 step 0"
capture noisily do "code/P-mannwhitney-1-0.do"
gm26_save "P-mannwhitney-1" 0 `=_rc'

* ======================================================================
* P-signedrank · Tests ▾ Wilcoxon signed-rank (as it opens)
display as text _n "==== P-signedrank"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-signedrank" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-signedrank step 0"
capture noisily do "code/P-signedrank-0.do"
gm26_save "P-signedrank" 0 `=_rc'

* ======================================================================
* P-kruskal · Tests ▾ Kruskal–Wallis (as it opens)
display as text _n "==== P-kruskal"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-kruskal" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-kruskal step 0"
capture noisily do "code/P-kruskal-0.do"
gm26_save "P-kruskal" 0 `=_rc'

* ======================================================================
* P-kruskal-1 · Tests ▾ Kruskal–Wallis (numeric groups)
display as text _n "==== P-kruskal-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-kruskal-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-kruskal-1 step 0"
capture noisily do "code/P-kruskal-1-0.do"
gm26_save "P-kruskal-1" 0 `=_rc'

* ======================================================================
* P-kruskal-2 · Tests ▾ Kruskal–Wallis (subgroup x1 >= 4)
display as text _n "==== P-kruskal-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-kruskal-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-kruskal-2 step 0"
capture noisily do "code/P-kruskal-2-0.do"
gm26_save "P-kruskal-2" 0 `=_rc'

* ======================================================================
* P-friedman · Tests ▾ Friedman repeated-rank test (as it opens)
display as text _n "==== P-friedman"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-friedman" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-friedman step 0"
capture noisily do "code/P-friedman-0.do"
gm26_save "P-friedman" 0 `=_rc'

* ======================================================================
* P-friedman-1 · Tests ▾ Friedman repeated-rank test (subgroup x1 >= 4)
display as text _n "==== P-friedman-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-friedman-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-friedman-1 step 0"
capture noisily do "code/P-friedman-1-0.do"
gm26_save "P-friedman-1" 0 `=_rc'

* ======================================================================
* P-welch_anova · Tests ▾ Welch one-way ANOVA (as it opens)
display as text _n "==== P-welch_anova"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-welch_anova" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-welch_anova step 0"
capture noisily do "code/P-welch_anova-0.do"
gm26_save "P-welch_anova" 0 `=_rc'

* ======================================================================
* P-welch_anova-1 · Tests ▾ Welch one-way ANOVA (numeric groups)
display as text _n "==== P-welch_anova-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-welch_anova-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-welch_anova-1 step 0"
capture noisily do "code/P-welch_anova-1-0.do"
gm26_save "P-welch_anova-1" 0 `=_rc'

* ======================================================================
* P-welch_anova-2 · Tests ▾ Welch one-way ANOVA (subgroup x1 >= 4)
display as text _n "==== P-welch_anova-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-welch_anova-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-welch_anova-2 step 0"
capture noisily do "code/P-welch_anova-2-0.do"
gm26_save "P-welch_anova-2" 0 `=_rc'

* ======================================================================
* P-factorial · Tests ▾ Factorial ANOVA (as it opens)
display as text _n "==== P-factorial"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-factorial" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-factorial step 0"
capture noisily do "code/P-factorial-0.do"
gm26_save "P-factorial" 0 `=_rc'

* ======================================================================
* P-factorial-1 · Tests ▾ Factorial ANOVA (ss=III)
display as text _n "==== P-factorial-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-factorial-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-factorial-1 step 0"
capture noisily do "code/P-factorial-1-0.do"
gm26_save "P-factorial-1" 0 `=_rc'

* ======================================================================
* P-factorial-2 · Tests ▾ Factorial ANOVA (interactions=false)
display as text _n "==== P-factorial-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-factorial-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-factorial-2 step 0"
capture noisily do "code/P-factorial-2-0.do"
gm26_save "P-factorial-2" 0 `=_rc'

* ======================================================================
* P-factorial-3 · Tests ▾ Factorial ANOVA (subgroup x1 >= 4)
display as text _n "==== P-factorial-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-factorial-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-factorial-3 step 0"
capture noisily do "code/P-factorial-3-0.do"
gm26_save "P-factorial-3" 0 `=_rc'

* ======================================================================
* P-ancova · Tests ▾ ANCOVA (as it opens)
display as text _n "==== P-ancova"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-ancova" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-ancova step 0"
capture noisily do "code/P-ancova-0.do"
gm26_save "P-ancova" 0 `=_rc'

* ======================================================================
* P-ancova-1 · Tests ▾ ANCOVA (ss=III)
display as text _n "==== P-ancova-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-ancova-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-ancova-1 step 0"
capture noisily do "code/P-ancova-1-0.do"
gm26_save "P-ancova-1" 0 `=_rc'

* ======================================================================
* P-ancova-2 · Tests ▾ ANCOVA (interactions=true)
display as text _n "==== P-ancova-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-ancova-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-ancova-2 step 0"
capture noisily do "code/P-ancova-2-0.do"
gm26_save "P-ancova-2" 0 `=_rc'

* ======================================================================
* P-ancova-3 · Tests ▾ ANCOVA (numeric groups)
display as text _n "==== P-ancova-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-ancova-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-ancova-3 step 0"
capture noisily do "code/P-ancova-3-0.do"
gm26_save "P-ancova-3" 0 `=_rc'

* ======================================================================
* P-repeated · Tests ▾ Repeated-measures ANOVA (as it opens)
display as text _n "==== P-repeated"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-repeated" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-repeated step 0"
capture noisily do "code/P-repeated-0.do"
gm26_save "P-repeated" 0 `=_rc'

* ======================================================================
* P-repeated-1 · Tests ▾ Repeated-measures ANOVA (subgroup x1 >= 4)
display as text _n "==== P-repeated-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-repeated-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-repeated-1 step 0"
capture noisily do "code/P-repeated-1-0.do"
gm26_save "P-repeated-1" 0 `=_rc'

* ======================================================================
* P-tukey · Tests ▾ Tukey comparisons (as it opens)
display as text _n "==== P-tukey"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-tukey" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-tukey step 0"
capture noisily do "code/P-tukey-0.do"
gm26_save "P-tukey" 0 `=_rc'

* ======================================================================
* P-tukey-1 · Tests ▾ Tukey comparisons (numeric groups)
display as text _n "==== P-tukey-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-tukey-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-tukey-1 step 0"
capture noisily do "code/P-tukey-1-0.do"
gm26_save "P-tukey-1" 0 `=_rc'

* ======================================================================
* P-gameshowell · Tests ▾ Games–Howell comparisons (as it opens)
display as text _n "==== P-gameshowell"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-gameshowell" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-gameshowell step 0"
capture noisily do "code/P-gameshowell-0.do"
gm26_save "P-gameshowell" 0 `=_rc'

* ======================================================================
* P-gameshowell-1 · Tests ▾ Games–Howell comparisons (numeric groups)
display as text _n "==== P-gameshowell-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-gameshowell-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-gameshowell-1 step 0"
capture noisily do "code/P-gameshowell-1-0.do"
gm26_save "P-gameshowell-1" 0 `=_rc'

* ======================================================================
* P-gameshowell-2 · Tests ▾ Games–Howell comparisons (subgroup x1 >= 4)
display as text _n "==== P-gameshowell-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-gameshowell-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-gameshowell-2 step 0"
capture noisily do "code/P-gameshowell-2-0.do"
gm26_save "P-gameshowell-2" 0 `=_rc'

* ======================================================================
* P-dunnett · Tests ▾ Dunnett comparisons (as it opens)
display as text _n "==== P-dunnett"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-dunnett" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-dunnett step 0"
capture noisily do "code/P-dunnett-0.do"
gm26_save "P-dunnett" 0 `=_rc'

* ======================================================================
* P-dunnett-1 · Tests ▾ Dunnett comparisons (reference=B)
display as text _n "==== P-dunnett-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-dunnett-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-dunnett-1 step 0"
capture noisily do "code/P-dunnett-1-0.do"
gm26_save "P-dunnett-1" 0 `=_rc'

* ======================================================================
* P-dunnett-2 · Tests ▾ Dunnett comparisons (numeric groups)
display as text _n "==== P-dunnett-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-dunnett-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-dunnett-2 step 0"
capture noisily do "code/P-dunnett-2-0.do"
gm26_save "P-dunnett-2" 0 `=_rc'

* ======================================================================
* P-contrasts · Tests ▾ Planned contrasts (as it opens)
display as text _n "==== P-contrasts"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-contrasts" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-contrasts step 0"
capture noisily do "code/P-contrasts-0.do"
gm26_save "P-contrasts" 0 `=_rc'

* ======================================================================
* P-contrasts-1 · Tests ▾ Planned contrasts (adjust=bonferroni)
display as text _n "==== P-contrasts-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-contrasts-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-contrasts-1 step 0"
capture noisily do "code/P-contrasts-1-0.do"
gm26_save "P-contrasts-1" 0 `=_rc'

* ======================================================================
* P-contrasts-2 · Tests ▾ Planned contrasts (adjust=BH)
display as text _n "==== P-contrasts-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-contrasts-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-contrasts-2 step 0"
capture noisily do "code/P-contrasts-2-0.do"
gm26_save "P-contrasts-2" 0 `=_rc'

* ======================================================================
* P-contrasts-3 · Tests ▾ Planned contrasts (adjust=BY)
display as text _n "==== P-contrasts-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-contrasts-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-contrasts-3 step 0"
capture noisily do "code/P-contrasts-3-0.do"
gm26_save "P-contrasts-3" 0 `=_rc'

* ======================================================================
* P-contrasts-4 · Tests ▾ Planned contrasts (adjust=hochberg)
display as text _n "==== P-contrasts-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-contrasts-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-contrasts-4 step 0"
capture noisily do "code/P-contrasts-4-0.do"
gm26_save "P-contrasts-4" 0 `=_rc'

* ======================================================================
* P-contrasts-5 · Tests ▾ Planned contrasts (adjust=hommel)
display as text _n "==== P-contrasts-5"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-contrasts-5" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-contrasts-5 step 0"
capture noisily do "code/P-contrasts-5-0.do"
gm26_save "P-contrasts-5" 0 `=_rc'

* ======================================================================
* P-contrasts-6 · Tests ▾ Planned contrasts (adjust=none)
display as text _n "==== P-contrasts-6"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-contrasts-6" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-contrasts-6 step 0"
capture noisily do "code/P-contrasts-6-0.do"
gm26_save "P-contrasts-6" 0 `=_rc'

* ======================================================================
* P-contrasts-7 · Tests ▾ Planned contrasts (numeric groups)
display as text _n "==== P-contrasts-7"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-contrasts-7" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-contrasts-7 step 0"
capture noisily do "code/P-contrasts-7-0.do"
gm26_save "P-contrasts-7" 0 `=_rc'

* ======================================================================
* P-contrasts-8 · Tests ▾ Planned contrasts (subgroup x1 >= 4)
display as text _n "==== P-contrasts-8"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-contrasts-8" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-contrasts-8 step 0"
capture noisily do "code/P-contrasts-8-0.do"
gm26_save "P-contrasts-8" 0 `=_rc'

* ======================================================================
* P-pairwise · Tests ▾ Adjusted pairwise comparisons (as it opens)
display as text _n "==== P-pairwise"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-pairwise" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-pairwise step 0"
capture noisily do "code/P-pairwise-0.do"
gm26_save "P-pairwise" 0 `=_rc'

* ======================================================================
* P-pairwise-1 · Tests ▾ Adjusted pairwise comparisons (adjust=bonferroni)
display as text _n "==== P-pairwise-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-pairwise-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-pairwise-1 step 0"
capture noisily do "code/P-pairwise-1-0.do"
gm26_save "P-pairwise-1" 0 `=_rc'

* ======================================================================
* P-pairwise-2 · Tests ▾ Adjusted pairwise comparisons (adjust=BH)
display as text _n "==== P-pairwise-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-pairwise-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-pairwise-2 step 0"
capture noisily do "code/P-pairwise-2-0.do"
gm26_save "P-pairwise-2" 0 `=_rc'

* ======================================================================
* P-pairwise-3 · Tests ▾ Adjusted pairwise comparisons (adjust=BY)
display as text _n "==== P-pairwise-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-pairwise-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-pairwise-3 step 0"
capture noisily do "code/P-pairwise-3-0.do"
gm26_save "P-pairwise-3" 0 `=_rc'

* ======================================================================
* P-pairwise-4 · Tests ▾ Adjusted pairwise comparisons (adjust=hochberg)
display as text _n "==== P-pairwise-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-pairwise-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-pairwise-4 step 0"
capture noisily do "code/P-pairwise-4-0.do"
gm26_save "P-pairwise-4" 0 `=_rc'

* ======================================================================
* P-pairwise-5 · Tests ▾ Adjusted pairwise comparisons (adjust=hommel)
display as text _n "==== P-pairwise-5"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-pairwise-5" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-pairwise-5 step 0"
capture noisily do "code/P-pairwise-5-0.do"
gm26_save "P-pairwise-5" 0 `=_rc'

* ======================================================================
* P-pairwise-6 · Tests ▾ Adjusted pairwise comparisons (adjust=none)
display as text _n "==== P-pairwise-6"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-pairwise-6" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-pairwise-6 step 0"
capture noisily do "code/P-pairwise-6-0.do"
gm26_save "P-pairwise-6" 0 `=_rc'

* ======================================================================
* P-pairwise-7 · Tests ▾ Adjusted pairwise comparisons (rank=true)
display as text _n "==== P-pairwise-7"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-pairwise-7" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-pairwise-7 step 0"
capture noisily do "code/P-pairwise-7-0.do"
gm26_save "P-pairwise-7" 0 `=_rc'

* ======================================================================
* P-pairwise-8 · Tests ▾ Adjusted pairwise comparisons (rank=true adjust=BH)
display as text _n "==== P-pairwise-8"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-pairwise-8" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-pairwise-8 step 0"
capture noisily do "code/P-pairwise-8-0.do"
gm26_save "P-pairwise-8" 0 `=_rc'

* ======================================================================
* P-pairwise-9 · Tests ▾ Adjusted pairwise comparisons (numeric groups)
display as text _n "==== P-pairwise-9"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-pairwise-9" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-pairwise-9 step 0"
capture noisily do "code/P-pairwise-9-0.do"
gm26_save "P-pairwise-9" 0 `=_rc'

* ======================================================================
* P-pairwise-10 · Tests ▾ Adjusted pairwise comparisons (subgroup x1 >= 4)
display as text _n "==== P-pairwise-10"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-pairwise-10" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-pairwise-10 step 0"
capture noisily do "code/P-pairwise-10-0.do"
gm26_save "P-pairwise-10" 0 `=_rc'

* ======================================================================
* P-multinomial · Tests ▾ Multinomial logistic (as it opens)
display as text _n "==== P-multinomial"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-multinomial" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-multinomial step 0"
capture noisily do "code/P-multinomial-0.do"
gm26_save "P-multinomial" 0 `=_rc'

* ======================================================================
* P-multinomial-1 · Tests ▾ Multinomial logistic (a predictor with groups)
display as text _n "==== P-multinomial-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-multinomial-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-multinomial-1 step 0"
capture noisily do "code/P-multinomial-1-0.do"
gm26_save "P-multinomial-1" 0 `=_rc'

* ======================================================================
* P-probit · Tests ▾ Binary probit (as it opens)
display as text _n "==== P-probit"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-probit" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-probit step 0"
capture noisily do "code/P-probit-0.do"
gm26_save "P-probit" 0 `=_rc'

* ======================================================================
* P-probit-1 · Tests ▾ Binary probit (a predictor with groups)
display as text _n "==== P-probit-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-probit-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-probit-1 step 0"
capture noisily do "code/P-probit-1-0.do"
gm26_save "P-probit-1" 0 `=_rc'

* ======================================================================
* P-probit-2 · Tests ▾ Binary probit (subgroup x1 >= 4)
display as text _n "==== P-probit-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-probit-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-probit-2 step 0"
capture noisily do "code/P-probit-2-0.do"
gm26_save "P-probit-2" 0 `=_rc'

* ======================================================================
* P-negbin · Tests ▾ Negative-binomial (as it opens)
display as text _n "==== P-negbin"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-negbin" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-negbin step 0"
capture noisily do "code/P-negbin-0.do"
gm26_save "P-negbin" 0 `=_rc'

* ======================================================================
* P-negbin-1 · Tests ▾ Negative-binomial (a predictor with groups)
display as text _n "==== P-negbin-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-negbin-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-negbin-1 step 0"
capture noisily do "code/P-negbin-1-0.do"
gm26_save "P-negbin-1" 0 `=_rc'

* ======================================================================
* P-hurdle · Tests ▾ Hurdle count model (as it opens)
display as text _n "==== P-hurdle"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-hurdle" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-hurdle step 0"
capture noisily do "code/P-hurdle-0.do"
gm26_save "P-hurdle" 0 `=_rc'

* ======================================================================
* P-hurdle-1 · Tests ▾ Hurdle count model (countFamily=poisson)
display as text _n "==== P-hurdle-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-hurdle-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-hurdle-1 step 0"
capture noisily do "code/P-hurdle-1-0.do"
gm26_save "P-hurdle-1" 0 `=_rc'

* ======================================================================
* P-hurdle-2 · Tests ▾ Hurdle count model (a predictor with groups)
display as text _n "==== P-hurdle-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-hurdle-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-hurdle-2 step 0"
capture noisily do "code/P-hurdle-2-0.do"
gm26_save "P-hurdle-2" 0 `=_rc'

* ======================================================================
* P-hurdle-3 · Tests ▾ Hurdle count model (subgroup x1 >= 4)
display as text _n "==== P-hurdle-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-hurdle-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-hurdle-3 step 0"
capture noisily do "code/P-hurdle-3-0.do"
gm26_save "P-hurdle-3" 0 `=_rc'

* ======================================================================
* P-zeroinfl · Tests ▾ Zero-inflated count model (as it opens)
display as text _n "==== P-zeroinfl"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-zeroinfl" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-zeroinfl step 0"
capture noisily do "code/P-zeroinfl-0.do"
gm26_save "P-zeroinfl" 0 `=_rc'

* ======================================================================
* P-zeroinfl-1 · Tests ▾ Zero-inflated count model (countFamily=poisson)
display as text _n "==== P-zeroinfl-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-zeroinfl-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-zeroinfl-1 step 0"
capture noisily do "code/P-zeroinfl-1-0.do"
gm26_save "P-zeroinfl-1" 0 `=_rc'

* ======================================================================
* P-zeroinfl-2 · Tests ▾ Zero-inflated count model (a predictor with groups)
display as text _n "==== P-zeroinfl-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-zeroinfl-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-zeroinfl-2 step 0"
capture noisily do "code/P-zeroinfl-2-0.do"
gm26_save "P-zeroinfl-2" 0 `=_rc'

* ======================================================================
* P-robustreg · Tests ▾ Robust linear regression (as it opens)
display as text _n "==== P-robustreg"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-robustreg" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-robustreg step 0"
capture noisily do "code/P-robustreg-0.do"
gm26_save "P-robustreg" 0 `=_rc'

* ======================================================================
* P-robustreg-1 · Tests ▾ Robust linear regression (a predictor with groups)
display as text _n "==== P-robustreg-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-robustreg-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-robustreg-1 step 0"
capture noisily do "code/P-robustreg-1-0.do"
gm26_save "P-robustreg-1" 0 `=_rc'

* ======================================================================
* P-robustreg-2 · Tests ▾ Robust linear regression (subgroup x1 >= 4)
display as text _n "==== P-robustreg-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-robustreg-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-robustreg-2 step 0"
capture noisily do "code/P-robustreg-2-0.do"
gm26_save "P-robustreg-2" 0 `=_rc'

* ======================================================================
* P-quantile · Tests ▾ Quantile regression (as it opens)
display as text _n "==== P-quantile"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-quantile" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-quantile step 0"
capture noisily do "code/P-quantile-0.do"
gm26_save "P-quantile" 0 `=_rc'

* ======================================================================
* P-quantile-1 · Tests ▾ Quantile regression (tau=0.25)
display as text _n "==== P-quantile-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-quantile-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-quantile-1 step 0"
capture noisily do "code/P-quantile-1-0.do"
gm26_save "P-quantile-1" 0 `=_rc'

* ======================================================================
* P-quantile-2 · Tests ▾ Quantile regression (a predictor with groups)
display as text _n "==== P-quantile-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-quantile-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-quantile-2 step 0"
capture noisily do "code/P-quantile-2-0.do"
gm26_save "P-quantile-2" 0 `=_rc'

* ======================================================================
* P-spline · Tests ▾ Natural-spline regression (as it opens)
display as text _n "==== P-spline"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-spline" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-spline step 0"
capture noisily do "code/P-spline-0.do"
gm26_save "P-spline" 0 `=_rc'

* ======================================================================
* P-spline-1 · Tests ▾ Natural-spline regression (df=3)
display as text _n "==== P-spline-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-spline-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-spline-1 step 0"
capture noisily do "code/P-spline-1-0.do"
gm26_save "P-spline-1" 0 `=_rc'

* ======================================================================
* P-spline-2 · Tests ▾ Natural-spline regression (df=5)
display as text _n "==== P-spline-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-spline-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-spline-2 step 0"
capture noisily do "code/P-spline-2-0.do"
gm26_save "P-spline-2" 0 `=_rc'

* ======================================================================
* P-spline-3 · Tests ▾ Natural-spline regression (a predictor with groups)
display as text _n "==== P-spline-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-spline-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-spline-3 step 0"
capture noisily do "code/P-spline-3-0.do"
gm26_save "P-spline-3" 0 `=_rc'

* ======================================================================
* P-spline-4 · Tests ▾ Natural-spline regression (subgroup x1 >= 4)
display as text _n "==== P-spline-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-spline-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-spline-4 step 0"
capture noisily do "code/P-spline-4-0.do"
gm26_save "P-spline-4" 0 `=_rc'

* ======================================================================
* P-mixed · Tests ▾ Linear mixed-effects model (as it opens)
display as text _n "==== P-mixed"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-mixed" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-mixed step 0"
capture noisily do "code/P-mixed-0.do"
gm26_save "P-mixed" 0 `=_rc'

* ======================================================================
* P-mixed-1 · Tests ▾ Linear mixed-effects model (reml=false)
display as text _n "==== P-mixed-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-mixed-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-mixed-1 step 0"
capture noisily do "code/P-mixed-1-0.do"
gm26_save "P-mixed-1" 0 `=_rc'

* ======================================================================
* P-mixed-2 · Tests ▾ Linear mixed-effects model (randomSlope=x1)
display as text _n "==== P-mixed-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-mixed-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-mixed-2 step 0"
capture noisily do "code/P-mixed-2-0.do"
gm26_save "P-mixed-2" 0 `=_rc'

* ======================================================================
* P-mixed-3 · Tests ▾ Linear mixed-effects model (a predictor with groups)
display as text _n "==== P-mixed-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-mixed-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-mixed-3 step 0"
capture noisily do "code/P-mixed-3-0.do"
gm26_save "P-mixed-3" 0 `=_rc'

* ======================================================================
* P-mixed-4 · Tests ▾ Linear mixed-effects model (subgroup x1 >= 4)
display as text _n "==== P-mixed-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-mixed-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-mixed-4 step 0"
capture noisily do "code/P-mixed-4-0.do"
gm26_save "P-mixed-4" 0 `=_rc'

* ======================================================================
* P-glmm · Tests ▾ Generalized mixed-effects model (as it opens)
display as text _n "==== P-glmm"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-glmm" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-glmm step 0"
capture noisily do "code/P-glmm-0.do"
gm26_save "P-glmm" 0 `=_rc'

* ======================================================================
* P-glmm-1 · Tests ▾ Generalized mixed-effects model (family=poisson)
display as text _n "==== P-glmm-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-glmm-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-glmm-1 step 0"
capture noisily do "code/P-glmm-1-0.do"
gm26_save "P-glmm-1" 0 `=_rc'

* ======================================================================
* P-glmm-2 · Tests ▾ Generalized mixed-effects model (a predictor with groups)
display as text _n "==== P-glmm-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-glmm-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-glmm-2 step 0"
capture noisily do "code/P-glmm-2-0.do"
gm26_save "P-glmm-2" 0 `=_rc'

* ======================================================================
* P-panel_fe · Tests ▾ Panel fixed effects (as it opens)
display as text _n "==== P-panel_fe"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-panel_fe" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-panel_fe step 0"
capture noisily do "code/P-panel_fe-0.do"
gm26_save "P-panel_fe" 0 `=_rc'

* ======================================================================
* P-panel_fe-1 · Tests ▾ Panel fixed effects (effects=time)
display as text _n "==== P-panel_fe-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-panel_fe-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-panel_fe-1 step 0"
capture noisily do "code/P-panel_fe-1-0.do"
gm26_save "P-panel_fe-1" 0 `=_rc'

* ======================================================================
* P-panel_fe-2 · Tests ▾ Panel fixed effects (effects=twoways)
display as text _n "==== P-panel_fe-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-panel_fe-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-panel_fe-2 step 0"
capture noisily do "code/P-panel_fe-2-0.do"
gm26_save "P-panel_fe-2" 0 `=_rc'

* ======================================================================
* P-panel_fe-3 · Tests ▾ Panel fixed effects (a predictor with groups)
display as text _n "==== P-panel_fe-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-panel_fe-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-panel_fe-3 step 0"
capture noisily do "code/P-panel_fe-3-0.do"
gm26_save "P-panel_fe-3" 0 `=_rc'

* ======================================================================
* P-panel_re · Tests ▾ Panel random effects (as it opens)
display as text _n "==== P-panel_re"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-panel_re" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-panel_re step 0"
capture noisily do "code/P-panel_re-0.do"
gm26_save "P-panel_re" 0 `=_rc'

* ======================================================================
* P-panel_re-1 · Tests ▾ Panel random effects (effects=twoways)
display as text _n "==== P-panel_re-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-panel_re-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-panel_re-1 step 0"
capture noisily do "code/P-panel_re-1-0.do"
gm26_save "P-panel_re-1" 0 `=_rc'

* ======================================================================
* P-panel_re-2 · Tests ▾ Panel random effects (a predictor with groups)
display as text _n "==== P-panel_re-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-panel_re-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-panel_re-2 step 0"
capture noisily do "code/P-panel_re-2-0.do"
gm26_save "P-panel_re-2" 0 `=_rc'

* ======================================================================
* P-km · Tests ▾ Kaplan–Meier and log-rank (as it opens)
display as text _n "==== P-km"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-km" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-km step 0"
capture noisily do "code/P-km-0.do"
gm26_save "P-km" 0 `=_rc'

* ======================================================================
* P-cox · Tests ▾ Cox proportional hazards (as it opens)
display as text _n "==== P-cox"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-cox" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-cox step 0"
capture noisily do "code/P-cox-0.do"
gm26_save "P-cox" 0 `=_rc'

* ======================================================================
* P-cox-1 · Tests ▾ Cox proportional hazards (a predictor with groups)
display as text _n "==== P-cox-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-cox-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-cox-1 step 0"
capture noisily do "code/P-cox-1-0.do"
gm26_save "P-cox-1" 0 `=_rc'

* ======================================================================
* P-survreg · Tests ▾ Parametric survival regression (as it opens)
display as text _n "==== P-survreg"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-survreg" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-survreg step 0"
capture noisily do "code/P-survreg-0.do"
gm26_save "P-survreg" 0 `=_rc'

* ======================================================================
* P-survreg-1 · Tests ▾ Parametric survival regression (distribution=exponential)
display as text _n "==== P-survreg-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-survreg-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-survreg-1 step 0"
capture noisily do "code/P-survreg-1-0.do"
gm26_save "P-survreg-1" 0 `=_rc'

* ======================================================================
* P-survreg-2 · Tests ▾ Parametric survival regression (distribution=lognormal)
display as text _n "==== P-survreg-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-survreg-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-survreg-2 step 0"
capture noisily do "code/P-survreg-2-0.do"
gm26_save "P-survreg-2" 0 `=_rc'

* ======================================================================
* P-survreg-3 · Tests ▾ Parametric survival regression (distribution=loglogistic)
display as text _n "==== P-survreg-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-survreg-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-survreg-3 step 0"
capture noisily do "code/P-survreg-3-0.do"
gm26_save "P-survreg-3" 0 `=_rc'

* ======================================================================
* P-survreg-4 · Tests ▾ Parametric survival regression (a predictor with groups)
display as text _n "==== P-survreg-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-survreg-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-survreg-4 step 0"
capture noisily do "code/P-survreg-4-0.do"
gm26_save "P-survreg-4" 0 `=_rc'

* ======================================================================
* P-pca · Tests ▾ Principal components analysis (as it opens)
display as text _n "==== P-pca"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-pca" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-pca step 0"
capture noisily do "code/P-pca-0.do"
gm26_save "P-pca" 0 `=_rc'

* ======================================================================
* P-pca-1 · Tests ▾ Principal components analysis (standardize=false)
display as text _n "==== P-pca-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-pca-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-pca-1 step 0"
capture noisily do "code/P-pca-1-0.do"
gm26_save "P-pca-1" 0 `=_rc'

* ======================================================================
* P-efa · Tests ▾ Exploratory factor analysis (as it opens)
display as text _n "==== P-efa"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-efa" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-efa step 0"
capture noisily do "code/P-efa-0.do"
gm26_save "P-efa" 0 `=_rc'

* ======================================================================
* P-efa-1 · Tests ▾ Exploratory factor analysis (rotation=varimax)
display as text _n "==== P-efa-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-efa-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-efa-1 step 0"
capture noisily do "code/P-efa-1-0.do"
gm26_save "P-efa-1" 0 `=_rc'

* ======================================================================
* P-efa-2 · Tests ▾ Exploratory factor analysis (rotation=promax)
display as text _n "==== P-efa-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-efa-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-efa-2 step 0"
capture noisily do "code/P-efa-2-0.do"
gm26_save "P-efa-2" 0 `=_rc'

* ======================================================================
* P-efa-3 · Tests ▾ Exploratory factor analysis (rotation=none)
display as text _n "==== P-efa-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-efa-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-efa-3 step 0"
capture noisily do "code/P-efa-3-0.do"
gm26_save "P-efa-3" 0 `=_rc'

* ======================================================================
* P-efa-4 · Tests ▾ Exploratory factor analysis (factorMethod=ml)
display as text _n "==== P-efa-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-efa-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-efa-4 step 0"
capture noisily do "code/P-efa-4-0.do"
gm26_save "P-efa-4" 0 `=_rc'

* ======================================================================
* P-efa-5 · Tests ▾ Exploratory factor analysis (factorMethod=pa)
display as text _n "==== P-efa-5"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-efa-5" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-efa-5 step 0"
capture noisily do "code/P-efa-5-0.do"
gm26_save "P-efa-5" 0 `=_rc'

* ======================================================================
* P-efa-6 · Tests ▾ Exploratory factor analysis (nfactors=1)
display as text _n "==== P-efa-6"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-efa-6" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-efa-6 step 0"
capture noisily do "code/P-efa-6-0.do"
gm26_save "P-efa-6" 0 `=_rc'

* ======================================================================
* P-bootstrap · Tests ▾ Bootstrap confidence interval (as it opens)
display as text _n "==== P-bootstrap"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-bootstrap" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-bootstrap step 0"
capture noisily do "code/P-bootstrap-0.do"
gm26_save "P-bootstrap" 0 `=_rc'

* ======================================================================
* P-bootstrap-1 · Tests ▾ Bootstrap confidence interval (statistic=median repetitions=200)
display as text _n "==== P-bootstrap-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-bootstrap-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-bootstrap-1 step 0"
capture noisily do "code/P-bootstrap-1-0.do"
gm26_save "P-bootstrap-1" 0 `=_rc'

* ======================================================================
* P-bootstrap-2 · Tests ▾ Bootstrap confidence interval (statistic=sd repetitions=200)
display as text _n "==== P-bootstrap-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-bootstrap-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-bootstrap-2 step 0"
capture noisily do "code/P-bootstrap-2-0.do"
gm26_save "P-bootstrap-2" 0 `=_rc'

* ======================================================================
* P-permutation · Tests ▾ Permutation location test (as it opens)
display as text _n "==== P-permutation"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-permutation" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-permutation step 0"
capture noisily do "code/P-permutation-0.do"
gm26_save "P-permutation" 0 `=_rc'

* ======================================================================
* P-power_t · Tests ▾ Power / sample size: means (as it opens)
display as text _n "==== P-power_t"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-power_t" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-power_t step 0"
capture noisily do "code/P-power_t-0.do"
gm26_save "P-power_t" 0 `=_rc'

* ======================================================================
* P-power_t-1 · Tests ▾ Power / sample size: means (design=one.sample)
display as text _n "==== P-power_t-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-power_t-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-power_t-1 step 0"
capture noisily do "code/P-power_t-1-0.do"
gm26_save "P-power_t-1" 0 `=_rc'

* ======================================================================
* P-power_t-2 · Tests ▾ Power / sample size: means (design=paired)
display as text _n "==== P-power_t-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-power_t-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-power_t-2 step 0"
capture noisily do "code/P-power_t-2-0.do"
gm26_save "P-power_t-2" 0 `=_rc'

* ======================================================================
* P-power_t-3 · Tests ▾ Power / sample size: means (sample=50)
display as text _n "==== P-power_t-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-power_t-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-power_t-3 step 0"
capture noisily do "code/P-power_t-3-0.do"
gm26_save "P-power_t-3" 0 `=_rc'

* ======================================================================
* P-power_t-4 · Tests ▾ Power / sample size: means (sample=50 design=one.sample)
display as text _n "==== P-power_t-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-power_t-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-power_t-4 step 0"
capture noisily do "code/P-power_t-4-0.do"
gm26_save "P-power_t-4" 0 `=_rc'

* ======================================================================
* P-power_prop · Tests ▾ Power / sample size: proportions (as it opens)
display as text _n "==== P-power_prop"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-power_prop" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-power_prop step 0"
capture noisily do "code/P-power_prop-0.do"
gm26_save "P-power_prop" 0 `=_rc'

* ======================================================================
* P-power_prop-1 · Tests ▾ Power / sample size: proportions (sample=100)
display as text _n "==== P-power_prop-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-power_prop-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-power_prop-1 step 0"
capture noisily do "code/P-power_prop-1-0.do"
gm26_save "P-power_prop-1" 0 `=_rc'

* ======================================================================
* P-power_prop-2 · Tests ▾ Power / sample size: proportions (design=one.sample)
display as text _n "==== P-power_prop-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-power_prop-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-power_prop-2 step 0"
capture noisily do "code/P-power_prop-2-0.do"
gm26_save "P-power_prop-2" 0 `=_rc'

* ======================================================================
* P-power_prop-3 · Tests ▾ Power / sample size: proportions (design=one.sample sample=100)
display as text _n "==== P-power_prop-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-power_prop-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-power_prop-3 step 0"
capture noisily do "code/P-power_prop-3-0.do"
gm26_save "P-power_prop-3" 0 `=_rc'

* ======================================================================
* P-power_corr · Tests ▾ Power / sample size: correlation (as it opens)
display as text _n "==== P-power_corr"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-power_corr" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-power_corr step 0"
capture noisily do "code/P-power_corr-0.do"
gm26_save "P-power_corr" 0 `=_rc'

* ======================================================================
* P-power_corr-1 · Tests ▾ Power / sample size: correlation (sample=50)
display as text _n "==== P-power_corr-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-power_corr-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-power_corr-1 step 0"
capture noisily do "code/P-power_corr-1-0.do"
gm26_save "P-power_corr-1" 0 `=_rc'

* ======================================================================
* P-power_anova · Tests ▾ Power / sample size: ANOVA (as it opens)
display as text _n "==== P-power_anova"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-power_anova" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-power_anova step 0"
capture noisily do "code/P-power_anova-0.do"
gm26_save "P-power_anova" 0 `=_rc'

* ======================================================================
* P-power_anova-1 · Tests ▾ Power / sample size: ANOVA (sample=30)
display as text _n "==== P-power_anova-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-power_anova-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-power_anova-1 step 0"
capture noisily do "code/P-power_anova-1-0.do"
gm26_save "P-power_anova-1" 0 `=_rc'

* ======================================================================
* P-power_anova-2 · Tests ▾ Power / sample size: ANOVA (groups=4)
display as text _n "==== P-power_anova-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-power_anova-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-power_anova-2 step 0"
capture noisily do "code/P-power_anova-2-0.do"
gm26_save "P-power_anova-2" 0 `=_rc'

* ======================================================================
* P-precision · Tests ▾ Sample size for precision (as it opens)
display as text _n "==== P-precision"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-precision" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-precision step 0"
capture noisily do "code/P-precision-0.do"
gm26_save "P-precision" 0 `=_rc'

* ======================================================================
* P-precision-1 · Tests ▾ Sample size for precision (target=mean)
display as text _n "==== P-precision-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-precision-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-precision-1 step 0"
capture noisily do "code/P-precision-1-0.do"
gm26_save "P-precision-1" 0 `=_rc'

* ======================================================================
* P-precision-2 · Tests ▾ Sample size for precision (population=10000 designEffect=1.5 responseRate=0.6)
display as text _n "==== P-precision-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-precision-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-precision-2 step 0"
capture noisily do "code/P-precision-2-0.do"
gm26_save "P-precision-2" 0 `=_rc'

* ======================================================================
* P-survey_desc · Tests ▾ Survey descriptive estimates (as it opens)
display as text _n "==== P-survey_desc"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-survey_desc" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-survey_desc step 0"
capture noisily do "code/P-survey_desc-0.do"
gm26_save "P-survey_desc" 0 `=_rc'

* ======================================================================
* P-survey_desc-1 · Tests ▾ Survey descriptive estimates (surveyStat=total)
display as text _n "==== P-survey_desc-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-survey_desc-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-survey_desc-1 step 0"
capture noisily do "code/P-survey_desc-1-0.do"
gm26_save "P-survey_desc-1" 0 `=_rc'

* ======================================================================
* P-survey_test · Tests ▾ Survey-adjusted comparisons (as it opens)
display as text _n "==== P-survey_test"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-survey_test" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-survey_test step 0"
capture noisily do "code/P-survey_test-0.do"
gm26_save "P-survey_test" 0 `=_rc'

* ======================================================================
* P-survey_test-1 · Tests ▾ Survey-adjusted comparisons (surveyTest=categorical)
display as text _n "==== P-survey_test-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-survey_test-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-survey_test-1 step 0"
capture noisily do "code/P-survey_test-1-0.do"
gm26_save "P-survey_test-1" 0 `=_rc'

* ======================================================================
* P-impute · Tests ▾ Multiple imputation / pooled regression (as it opens)
display as text _n "==== P-impute"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages_mi.csv" ""
if _rc file write gm26 "P-impute" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-impute step 0"
capture noisily do "code/P-impute-0.do"
gm26_save "P-impute" 0 `=_rc'

* ======================================================================
* P-impute-1 · Tests ▾ Multiple imputation / pooled regression (family=binomial imputations=5)
display as text _n "==== P-impute-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages_mi.csv" ""
if _rc file write gm26 "P-impute-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-impute-1 step 0"
capture noisily do "code/P-impute-1-0.do"
gm26_save "P-impute-1" 0 `=_rc'

* ======================================================================
* P-missing · Tests ▾ Missing-data patterns (as it opens)
display as text _n "==== P-missing"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-missing" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-missing step 0"
capture noisily do "code/P-missing-0.do"
gm26_save "P-missing" 0 `=_rc'

* ======================================================================
* P-ridge · Tests ▾ Ridge regression (as it opens)
display as text _n "==== P-ridge"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-ridge" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-ridge step 0"
capture noisily do "code/P-ridge-0.do"
gm26_save "P-ridge" 0 `=_rc'

* ======================================================================
* P-ridge-1 · Tests ▾ Ridge regression (family=binomial)
display as text _n "==== P-ridge-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-ridge-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-ridge-1 step 0"
capture noisily do "code/P-ridge-1-0.do"
gm26_save "P-ridge-1" 0 `=_rc'

* ======================================================================
* P-lasso · Tests ▾ Lasso regression (as it opens)
display as text _n "==== P-lasso"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-lasso" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-lasso step 0"
capture noisily do "code/P-lasso-0.do"
gm26_save "P-lasso" 0 `=_rc'

* ======================================================================
* P-lasso-1 · Tests ▾ Lasso regression (family=binomial)
display as text _n "==== P-lasso-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-lasso-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-lasso-1 step 0"
capture noisily do "code/P-lasso-1-0.do"
gm26_save "P-lasso-1" 0 `=_rc'

* ======================================================================
* P-lasso-2 · Tests ▾ Lasso regression (subgroup x1 >= 4)
display as text _n "==== P-lasso-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-lasso-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-lasso-2 step 0"
capture noisily do "code/P-lasso-2-0.do"
gm26_save "P-lasso-2" 0 `=_rc'

* ======================================================================
* P-elastic · Tests ▾ Elastic net (as it opens)
display as text _n "==== P-elastic"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-elastic" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-elastic step 0"
capture noisily do "code/P-elastic-0.do"
gm26_save "P-elastic" 0 `=_rc'

* ======================================================================
* P-elastic-1 · Tests ▾ Elastic net (family=binomial)
display as text _n "==== P-elastic-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-elastic-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-elastic-1 step 0"
capture noisily do "code/P-elastic-1-0.do"
gm26_save "P-elastic-1" 0 `=_rc'

* ======================================================================
* P-classification · Tests ▾ Classification evaluation (as it opens)
display as text _n "==== P-classification"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-classification" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-classification step 0"
capture noisily do "code/P-classification-0.do"
gm26_save "P-classification" 0 `=_rc'

* ======================================================================
* P-classification-1 · Tests ▾ Classification evaluation (threshold=0.3)
display as text _n "==== P-classification-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-classification-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-classification-1 step 0"
capture noisily do "code/P-classification-1-0.do"
gm26_save "P-classification-1" 0 `=_rc'

* ======================================================================
* P-classification-2 · Tests ▾ Classification evaluation (subgroup x1 >= 4)
display as text _n "==== P-classification-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-classification-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-classification-2 step 0"
capture noisily do "code/P-classification-2-0.do"
gm26_save "P-classification-2" 0 `=_rc'

* ======================================================================
* P-kmeans · Tests ▾ K-means clustering (as it opens)
display as text _n "==== P-kmeans"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-kmeans" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-kmeans step 0"
capture noisily do "code/P-kmeans-0.do"
gm26_save "P-kmeans" 0 `=_rc'

* ======================================================================
* P-kmeans-1 · Tests ▾ K-means clustering (standardize=false)
display as text _n "==== P-kmeans-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-kmeans-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-kmeans-1 step 0"
capture noisily do "code/P-kmeans-1-0.do"
gm26_save "P-kmeans-1" 0 `=_rc'

* ======================================================================
* P-kmeans-2 · Tests ▾ K-means clustering (clusters=4)
display as text _n "==== P-kmeans-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-kmeans-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-kmeans-2 step 0"
capture noisily do "code/P-kmeans-2-0.do"
gm26_save "P-kmeans-2" 0 `=_rc'

* ======================================================================
* P-hierarchical · Tests ▾ Hierarchical clustering (as it opens)
display as text _n "==== P-hierarchical"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-hierarchical" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-hierarchical step 0"
capture noisily do "code/P-hierarchical-0.do"
gm26_save "P-hierarchical" 0 `=_rc'

* ======================================================================
* P-hierarchical-1 · Tests ▾ Hierarchical clustering (linkage=complete)
display as text _n "==== P-hierarchical-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-hierarchical-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-hierarchical-1 step 0"
capture noisily do "code/P-hierarchical-1-0.do"
gm26_save "P-hierarchical-1" 0 `=_rc'

* ======================================================================
* P-hierarchical-2 · Tests ▾ Hierarchical clustering (linkage=average)
display as text _n "==== P-hierarchical-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-hierarchical-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-hierarchical-2 step 0"
capture noisily do "code/P-hierarchical-2-0.do"
gm26_save "P-hierarchical-2" 0 `=_rc'

* ======================================================================
* P-hierarchical-3 · Tests ▾ Hierarchical clustering (linkage=single)
display as text _n "==== P-hierarchical-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-hierarchical-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-hierarchical-3 step 0"
capture noisily do "code/P-hierarchical-3-0.do"
gm26_save "P-hierarchical-3" 0 `=_rc'

* ======================================================================
* P-hierarchical-4 · Tests ▾ Hierarchical clustering (standardize=false)
display as text _n "==== P-hierarchical-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-hierarchical-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-hierarchical-4 step 0"
capture noisily do "code/P-hierarchical-4-0.do"
gm26_save "P-hierarchical-4" 0 `=_rc'

* ======================================================================
* P-long · Tests ▾ Reshape wide to long (as it opens)
display as text _n "==== P-long"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-long" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-long step 0"
capture noisily do "code/P-long-0.do"
gm26_save "P-long" 0 `=_rc'

* ======================================================================
* P-wide · Tests ▾ Reshape long to wide (as it opens)
display as text _n "==== P-wide"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-wide" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-wide step 0"
capture noisily do "code/P-wide-0.do"
gm26_save "P-wide" 0 `=_rc'

* ======================================================================
* P-duplicates · Tests ▾ Identify duplicate keys (as it opens)
display as text _n "==== P-duplicates"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "P-duplicates" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### P-duplicates step 0"
capture noisily do "code/P-duplicates-0.do"
gm26_save "P-duplicates" 0 `=_rc'

* ======================================================================
* G-bar · Charts: bar {"x":"grp"}
display as text _n "==== G-bar"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-bar" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-bar step 0"
capture noisily do "code/G-bar-0.do"
gm26_save "G-bar" 0 `=_rc'

* ======================================================================
* G-bar-1 · Charts: bar {"x":"grp","stat":"percent"}
display as text _n "==== G-bar-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-bar-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-bar-1 step 0"
capture noisily do "code/G-bar-1-0.do"
gm26_save "G-bar-1" 0 `=_rc'

* ======================================================================
* G-bar-2 · Charts: bar {"x":"grp","y":"y","stat":"mean"}
display as text _n "==== G-bar-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-bar-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-bar-2 step 0"
capture noisily do "code/G-bar-2-0.do"
gm26_save "G-bar-2" 0 `=_rc'

* ======================================================================
* G-groupbar · Charts: groupbar {"x":"grp","y":"grp2"}
display as text _n "==== G-groupbar"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-groupbar" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-groupbar step 0"
capture noisily do "code/G-groupbar-0.do"
gm26_save "G-groupbar" 0 `=_rc'

* ======================================================================
* G-stackcount · Charts: stackcount {"x":"grp","y":"grp2"}
display as text _n "==== G-stackcount"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-stackcount" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-stackcount step 0"
capture noisily do "code/G-stackcount-0.do"
gm26_save "G-stackcount" 0 `=_rc'

* ======================================================================
* G-stack · Charts: stack {"x":"grp","y":"grp2"}
display as text _n "==== G-stack"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-stack" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-stack step 0"
capture noisily do "code/G-stack-0.do"
gm26_save "G-stack" 0 `=_rc'

* ======================================================================
* G-likert · Charts: likert {"y":"ord","x":"grp2"}
display as text _n "==== G-likert"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-likert" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-likert step 0"
capture noisily do "code/G-likert-0.do"
gm26_save "G-likert" 0 `=_rc'

* ======================================================================
* G-pie · Charts: pie {"x":"grp"}
display as text _n "==== G-pie"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-pie" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-pie step 0"
capture noisily do "code/G-pie-0.do"
gm26_save "G-pie" 0 `=_rc'

* ======================================================================
* G-donut · Charts: donut {"x":"grp"}
display as text _n "==== G-donut"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-donut" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-donut step 0"
capture noisily do "code/G-donut-0.do"
gm26_save "G-donut" 0 `=_rc'

* ======================================================================
* G-hist · Charts: hist {"x":"y"}
display as text _n "==== G-hist"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-hist" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-hist step 0"
capture noisily do "code/G-hist-0.do"
gm26_save "G-hist" 0 `=_rc'

* ======================================================================
* G-density · Charts: density {"x":"y"}
display as text _n "==== G-density"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-density" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-density step 0"
capture noisily do "code/G-density-0.do"
gm26_save "G-density" 0 `=_rc'

* ======================================================================
* G-box · Charts: box {"x":"y","y":"y"}
display as text _n "==== G-box"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-box" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-box step 0"
capture noisily do "code/G-box-0.do"
gm26_save "G-box" 0 `=_rc'

* ======================================================================
* G-gbox · Charts: gbox {"x":"grp","y":"y"}
display as text _n "==== G-gbox"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-gbox" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-gbox step 0"
capture noisily do "code/G-gbox-0.do"
gm26_save "G-gbox" 0 `=_rc'

* ======================================================================
* G-scatterplain · Charts: scatterplain {"x":"x1","y":"y"}
display as text _n "==== G-scatterplain"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-scatterplain" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-scatterplain step 0"
capture noisily do "code/G-scatterplain-0.do"
gm26_save "G-scatterplain" 0 `=_rc'

* ======================================================================
* G-scatter · Charts: scatter {"x":"x1","y":"y"}
display as text _n "==== G-scatter"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-scatter" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-scatter step 0"
capture noisily do "code/G-scatter-0.do"
gm26_save "G-scatter" 0 `=_rc'

* ======================================================================
* G-smooth · Charts: smooth {"x":"x1","y":"y"}
display as text _n "==== G-smooth"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-smooth" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-smooth step 0"
capture noisily do "code/G-smooth-0.do"
gm26_save "G-smooth" 0 `=_rc'

* ======================================================================
* G-matrix · Charts: matrix {"vars":["y","x1","x2"]}
display as text _n "==== G-matrix"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-matrix" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-matrix step 0"
capture noisily do "code/G-matrix-0.do"
gm26_save "G-matrix" 0 `=_rc'

* ======================================================================
* G-mean · Charts: mean {"x":"grp","y":"y"}
display as text _n "==== G-mean"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-mean" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-mean step 0"
capture noisily do "code/G-mean-0.do"
gm26_save "G-mean" 0 `=_rc'

* ======================================================================
* G-proportion · Charts: proportion {"x":"grp","y":"bin"}
display as text _n "==== G-proportion"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-proportion" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-proportion step 0"
capture noisily do "code/G-proportion-0.do"
gm26_save "G-proportion" 0 `=_rc'

* ======================================================================
* G-survival · Charts: survival {"x":"dur","y":"event","group":"grp2"}
display as text _n "==== G-survival"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-survival" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-survival step 0"
capture noisily do "code/G-survival-0.do"
gm26_save "G-survival" 0 `=_rc'

* ======================================================================
* G-dot · Charts: dot {"x":"grp"}
display as text _n "==== G-dot"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-dot" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-dot step 0"
capture noisily do "code/G-dot-0.do"
gm26_save "G-dot" 0 `=_rc'

* ======================================================================
* G-paired · Charts: paired {"x":"y","y":"y2"}
display as text _n "==== G-paired"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-paired" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-paired step 0"
capture noisily do "code/G-paired-0.do"
gm26_save "G-paired" 0 `=_rc'

* ======================================================================
* G-slope · Charts: slope {"x":"grp","lo":"y","y":"y2"}
display as text _n "==== G-slope"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-slope" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-slope step 0"
capture noisily do "code/G-slope-0.do"
gm26_save "G-slope" 0 `=_rc'

* ======================================================================
* G-dumbbell · Charts: dumbbell {"x":"grp","lo":"y","y":"y2"}
display as text _n "==== G-dumbbell"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-dumbbell" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-dumbbell step 0"
capture noisily do "code/G-dumbbell-0.do"
gm26_save "G-dumbbell" 0 `=_rc'

* ======================================================================
* G-qnorm · Charts: qnorm {"x":"y"}
display as text _n "==== G-qnorm"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-qnorm" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-qnorm step 0"
capture noisily do "code/G-qnorm-0.do"
gm26_save "G-qnorm" 0 `=_rc'

* ======================================================================
* G-pnorm · Charts: pnorm {"x":"y"}
display as text _n "==== G-pnorm"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-pnorm" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-pnorm step 0"
capture noisily do "code/G-pnorm-0.do"
gm26_save "G-pnorm" 0 `=_rc'

* ======================================================================
* G-ac · Charts: ac {"x":"y"}
display as text _n "==== G-ac"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-ac" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-ac step 0"
capture noisily do "code/G-ac-0.do"
gm26_save "G-ac" 0 `=_rc'

* ======================================================================
* G-pac · Charts: pac {"x":"y","yw":true}
display as text _n "==== G-pac"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-pac" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-pac step 0"
capture noisily do "code/G-pac-0.do"
gm26_save "G-pac" 0 `=_rc'

* ======================================================================
* G-line · Charts: line {"x":"t","y":"y","group":"grp"}
display as text _n "==== G-line"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-line" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-line step 0"
capture noisily do "code/G-line-0.do"
gm26_save "G-line" 0 `=_rc'

* ======================================================================
* G-area · Charts: area {"x":"t","y":"y"}
display as text _n "==== G-area"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-area" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-area step 0"
capture noisily do "code/G-area-0.do"
gm26_save "G-area" 0 `=_rc'

* ======================================================================
* G-panel · Charts: panel {"x":"time","y":"y","group":"id"}
display as text _n "==== G-panel"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_pages.csv" ""
if _rc file write gm26 "G-panel" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-panel step 0"
capture noisily do "code/G-panel-0.do"
gm26_save "G-panel" 0 `=_rc'

file close gm26
log close gm26
display as result _n "Done: 374 cases, 1183 commands. Please send gm26_results_part5.txt and gm26_certify_part5.log."
