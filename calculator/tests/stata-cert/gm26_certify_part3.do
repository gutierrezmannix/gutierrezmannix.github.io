* GM26 calculator — the Stata check, generated for build 2026-12-08.131 by tests/stata-cert/make-pack.mjs
* Runs the calculator's 262 validation cases (the Stata manuals' examples) and 5 extra cases in Stata,
* and saves every result each command leaves in e() and r() at full precision. See README.txt.
* It creates two files in this folder: gm26_results.txt and gm26_certify.log. Nothing else on the computer changes.
clear all
set more off
set linesize 80
set graphics off
capture log close gm26
log using gm26_certify_part3.log, text replace name(gm26)
capture file close gm26
file open gm26 using gm26_results_part3.txt, write text replace
file write gm26 "case" _tab "step" _tab "kind" _tab "name" _tab "hex" _tab "value" _n
file write gm26 "about" _tab "-9" _tab "stata" _tab "version" _tab "" _tab "`c(stata_version)'" _n
file write gm26 "about" _tab "-9" _tab "stata" _tab "flavor" _tab "" _tab "`c(flavor)' `c(os)' `c(born_date)'" _n
file write gm26 "about" _tab "-9" _tab "stata" _tab "run" _tab "" _tab "`c(current_date)' `c(current_time)'" _n
file write gm26 "about" _tab "-9" _tab "calculator" _tab "build" _tab "" _tab "2026-12-08.131" _n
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
* G-dg-1 · Regression diagnostics (build .130) beyond the manual's example 10: hettest's iid, fstat, varlist and rhs forms; szroete
display as text _n "==== G-dg-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "G-dg-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-dg-1 step 0"
capture noisily regress price weight foreign##c.mpg
gm26_save "G-dg-1" 0 `=_rc'
display as text _n "#### G-dg-1 step 1"
capture noisily estat hettest, iid
gm26_save "G-dg-1" 1 `=_rc'
display as text _n "#### G-dg-1 step 2"
capture noisily estat hettest, fstat
gm26_save "G-dg-1" 2 `=_rc'
display as text _n "#### G-dg-1 step 3"
capture noisily estat hettest weight mpg
gm26_save "G-dg-1" 3 `=_rc'
display as text _n "#### G-dg-1 step 4"
capture noisily estat hettest, rhs
gm26_save "G-dg-1" 4 `=_rc'
display as text _n "#### G-dg-1 step 5"
capture noisily estat szroeter, rhs
gm26_save "G-dg-1" 5 `=_rc'
display as text _n "#### G-dg-1 step 6"
capture noisily estat szroeter weight mpg, mtest(bonf)
gm26_save "G-dg-1" 6 `=_rc'
display as text _n "#### G-dg-1 step 7"
capture noisily estat ovtest, rhs
gm26_save "G-dg-1" 7 `=_rc'
display as text _n "#### G-dg-1 step 8"
capture noisily estat imtest, white
gm26_save "G-dg-1" 8 `=_rc'
display as text _n "#### G-dg-1 step 9"
capture noisily predict cd, cooksd
gm26_save "G-dg-1" 9 `=_rc'
display as text _n "#### G-dg-1 step 10"
capture noisily predict lev, leverage
gm26_save "G-dg-1" 10 `=_rc'
display as text _n "#### G-dg-1 step 11"
capture noisily predict rsta, rstandard
gm26_save "G-dg-1" 11 `=_rc'
display as text _n "#### G-dg-1 step 12"
capture noisily predict rstu, rstudent
gm26_save "G-dg-1" 12 `=_rc'
display as text _n "#### G-dg-1 step 13"
capture noisily predict dfw, dfbeta(weight)
gm26_save "G-dg-1" 13 `=_rc'
display as text _n "#### G-dg-1 step 14"
capture noisily predict dfi, dfits
gm26_save "G-dg-1" 14 `=_rc'
display as text _n "#### G-dg-1 step 15"
capture noisily predict cvr, covratio
gm26_save "G-dg-1" 15 `=_rc'
display as text _n "#### G-dg-1 step 16"
capture noisily predict wel, welsch
gm26_save "G-dg-1" 16 `=_rc'
display as text _n "#### G-dg-1 step 17"
capture noisily predict sr, stdr
gm26_save "G-dg-1" 17 `=_rc'
display as text _n "#### G-dg-1 step 18"
capture noisily summarize cd lev rsta rstu dfw dfi cvr wel sr
gm26_save "G-dg-1" 18 `=_rc'
display as text _n "#### G-dg-1 step 19"
capture noisily dfbeta
gm26_save "G-dg-1" 19 `=_rc'
display as text _n "#### G-dg-1 step 20"
capture noisily summarize _dfbeta_1 _dfbeta_2 _dfbeta_3 _dfbeta_4
gm26_save "G-dg-1" 20 `=_rc'
display as text _n "#### G-dg-1 step 21"
capture noisily linktest
gm26_save "G-dg-1" 21 `=_rc'
display as text _n "#### G-dg-1 step 22"
capture noisily estat ic
gm26_save "G-dg-1" 22 `=_rc'
display as text _n "#### G-dg-1 step 23"
capture noisily regress price weight foreign##c.mpg
gm26_save "G-dg-1" 23 `=_rc'
display as text _n "#### G-dg-1 step 24"
capture noisily estimates store full
gm26_save "G-dg-1" 24 `=_rc'
display as text _n "#### G-dg-1 step 25"
capture noisily regress price weight
gm26_save "G-dg-1" 25 `=_rc'
display as text _n "#### G-dg-1 step 26"
capture noisily estimates store small
gm26_save "G-dg-1" 26 `=_rc'
display as text _n "#### G-dg-1 step 27"
capture noisily lrtest full small
gm26_save "G-dg-1" 27 `=_rc'
display as text _n "#### G-dg-1 step 28"
capture noisily lrtest full small, stats
gm26_save "G-dg-1" 28 `=_rc'
display as text _n "#### G-dg-1 step 29"
capture noisily lrtest full
gm26_save "G-dg-1" 29 `=_rc'
display as text _n "#### G-dg-1 step 30"
capture noisily estimates dir
gm26_save "G-dg-1" 30 `=_rc'
display as text _n "#### G-dg-1 step 31"
capture noisily logit foreign weight mpg
gm26_save "G-dg-1" 31 `=_rc'
display as text _n "#### G-dg-1 step 32"
capture noisily linktest
gm26_save "G-dg-1" 32 `=_rc'

* ======================================================================
* G-dg-2 · What Stata 19 does after a robust or a weighted regression (part-3 run): after vce(robust), hettest is refused (r(498), 
display as text _n "==== G-dg-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "G-dg-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-dg-2 step 0"
capture noisily regress price weight mpg, vce(robust)
gm26_save "G-dg-2" 0 `=_rc'
display as text _n "#### G-dg-2 step 1"
capture noisily estat hettest
gm26_save "G-dg-2" 1 `=_rc'
display as text _n "#### G-dg-2 step 2"
capture noisily estat ovtest
gm26_save "G-dg-2" 2 `=_rc'
display as text _n "#### G-dg-2 step 3"
capture noisily predict cdr, cooksd
gm26_save "G-dg-2" 3 `=_rc'
display as text _n "#### G-dg-2 step 4"
capture noisily predict levr, leverage
gm26_save "G-dg-2" 4 `=_rc'
display as text _n "#### G-dg-2 step 5"
capture noisily summarize cdr levr
gm26_save "G-dg-2" 5 `=_rc'
display as text _n "#### G-dg-2 step 6"
capture noisily regress price weight mpg [aw=displacement]
gm26_save "G-dg-2" 6 `=_rc'
display as text _n "#### G-dg-2 step 7"
capture noisily estat hettest
gm26_save "G-dg-2" 7 `=_rc'
display as text _n "#### G-dg-2 step 8"
capture noisily estat ovtest
gm26_save "G-dg-2" 8 `=_rc'
display as text _n "#### G-dg-2 step 9"
capture noisily estat imtest
gm26_save "G-dg-2" 9 `=_rc'
display as text _n "#### G-dg-2 step 10"
capture noisily predict cdw, cooksd
gm26_save "G-dg-2" 10 `=_rc'
display as text _n "#### G-dg-2 step 11"
capture noisily predict levw, leverage
gm26_save "G-dg-2" 11 `=_rc'
display as text _n "#### G-dg-2 step 12"
capture noisily predict rsw, rstudent
gm26_save "G-dg-2" 12 `=_rc'
display as text _n "#### G-dg-2 step 13"
capture noisily summarize cdw levw rsw
gm26_save "G-dg-2" 13 `=_rc'

file close gm26
log close gm26
display as result _n "Done: 2 cases, 47 commands. Please send gm26_results_part3.txt and gm26_certify_part3.log."
