* GM26 calculator — the Stata check, generated for build 2026-12-08.131 by tests/stata-cert/make-pack.mjs
* Runs the calculator's 262 validation cases (the Stata manuals' examples) and 5 extra cases in Stata,
* and saves every result each command leaves in e() and r() at full precision. See README.txt.
* It creates two files in this folder: gm26_results.txt and gm26_certify.log. Nothing else on the computer changes.
clear all
set more off
set linesize 80
set graphics off
capture log close gm26
log using gm26_certify_part2.log, text replace name(gm26)
capture file close gm26
file open gm26 using gm26_results_part2.txt, write text replace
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
* R-ttest-6 · Stata 19 Base Reference Manual, [R] ttest, Remarks and examples, example 6 (immediate form, one sample)
display as text _n "==== R-ttest-6"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/R-ttest-6.csv", clear asdouble varnames(1)
if _rc file write gm26 "R-ttest-6" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ttest-6 step 0"
capture noisily ttesti 24 62.6 15.8 75
gm26_save "R-ttest-6" 0 `=_rc'

* ======================================================================
* SEM-example10 · Stata 19 Structural Equation Modeling Reference Manual, [SEM] Example 10 — MIMIC model, sem (SubjSES -> s_income s_occpres s_socstat) (SubjSES <- income occpres), first output
display as text _n "==== SEM-example10"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/SEM-example10.csv", clear asdouble varnames(1)
if _rc file write gm26 "SEM-example10" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### SEM-example10 step 0"
capture noisily sem (SubjSES -> s_income s_occpres s_socstat) (SubjSES <- income occpres)
gm26_save "SEM-example10" 0 `=_rc'

* ======================================================================
* SEM-example20 · Stata 19 [SEM] Example 20 — Two-factor measurement model by group, Fitting the model with all the data (the pooled model, before group(grade))
display as text _n "==== SEM-example20"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/SEM-example20.csv", clear asdouble varnames(1)
if _rc file write gm26 "SEM-example20" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### SEM-example20 step 0"
capture noisily sem (Peer -> peerrel1 peerrel2 peerrel3 peerrel4) (Par -> parrel1 parrel2 parrel3 parrel4)
gm26_save "SEM-example20" 0 `=_rc'
display as text _n "#### SEM-example20 step 1"
capture noisily sem (Peer -> peerrel2 peerrel1@1 peerrel3 peerrel4) (Par -> parrel2 parrel1@1 parrel3 parrel4)
gm26_save "SEM-example20" 1 `=_rc'
display as text _n "#### SEM-example20 step 2"
capture noisily sem (Peer -> peerrel3 peerrel1@1 peerrel2 peerrel4) (Par -> parrel3 parrel1@1 parrel2 parrel4)
gm26_save "SEM-example20" 2 `=_rc'
display as text _n "#### SEM-example20 step 3"
capture noisily sem (Peer -> peerrel4 peerrel1@1 peerrel2 peerrel3) (Par -> parrel4 parrel1@1 parrel2 parrel3)
gm26_save "SEM-example20" 3 `=_rc'
display as text _n "#### SEM-example20 step 4"
capture noisily sem (Par -> parrel1 parrel2 parrel3 parrel4) (Peer -> peerrel1 peerrel2 peerrel3 peerrel4)
gm26_save "SEM-example20" 4 `=_rc'
display as text _n "#### SEM-example20 step 5"
capture noisily sem (Par -> parrel2 parrel1@1 parrel3 parrel4) (Peer -> peerrel1 peerrel2 peerrel3 peerrel4)
gm26_save "SEM-example20" 5 `=_rc'
display as text _n "#### SEM-example20 step 6"
capture noisily sem (Par -> parrel3 parrel1@1 parrel2 parrel4) (Peer -> peerrel1 peerrel2 peerrel3 peerrel4)
gm26_save "SEM-example20" 6 `=_rc'
display as text _n "#### SEM-example20 step 7"
capture noisily sem (Par -> parrel4 parrel1@1 parrel2 parrel3) (Peer -> peerrel1 peerrel2 peerrel3 peerrel4)
gm26_save "SEM-example20" 7 `=_rc'

* ======================================================================
* SEM-example3 · Stata 19 [SEM] Example 3 — Two-factor measurement model, and [SEM] Example 4 — Goodness-of-fit statistics, Example 3: sem (Affective -> a1 a2 a3 a4 a5) (Cognitive -> c1 c2 c3 c4 c5), first output; Example 4: estat gof, stats(all)
display as text _n "==== SEM-example3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/SEM-example3.csv", clear asdouble varnames(1)
if _rc file write gm26 "SEM-example3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### SEM-example3 step 0"
capture noisily sem (Affective -> a1 a2 a3 a4 a5) (Cognitive -> c1 c2 c3 c4 c5)
gm26_save "SEM-example3" 0 `=_rc'
display as text _n "#### SEM-example3 step 1"
capture noisily sem (Affective -> a2 a1@1 a3 a4 a5) (Cognitive -> c2 c1@1 c3 c4 c5)
gm26_save "SEM-example3" 1 `=_rc'
display as text _n "#### SEM-example3 step 2"
capture noisily sem (Affective -> a3 a1@1 a2 a4 a5) (Cognitive -> c3 c1@1 c2 c4 c5)
gm26_save "SEM-example3" 2 `=_rc'
display as text _n "#### SEM-example3 step 3"
capture noisily sem (Affective -> a4 a1@1 a2 a3 a5) (Cognitive -> c4 c1@1 c2 c3 c5)
gm26_save "SEM-example3" 3 `=_rc'
display as text _n "#### SEM-example3 step 4"
capture noisily sem (Affective -> a5 a1@1 a2 a3 a4) (Cognitive -> c5 c1@1 c2 c3 c4)
gm26_save "SEM-example3" 4 `=_rc'

* ======================================================================
* SEM-example9 · Stata 19 [SEM] Example 9 — Structural model with measurement component, Fitting the model: the first sem (without the error covariances added under Refitting the model)
display as text _n "==== SEM-example9"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily import delimited using "data/SEM-example9.csv", clear asdouble varnames(1)
if _rc file write gm26 "SEM-example9" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### SEM-example9 step 0"
capture noisily sem (anomia67 pwless67 <- Alien67) (anomia71 pwless71 <- Alien71) (Alien67 <- SES) (Alien71 <- Alien67 SES) (SES -> educ66 occstat66)
gm26_save "SEM-example9" 0 `=_rc'
display as text _n "#### SEM-example9 step 1"
capture noisily sem (anomia71 pwless71 <- Alien71) (anomia67 pwless67 <- Alien67) (Alien71 <- Alien67 SES) (Alien67 <- SES) (SES -> educ66 occstat66)
gm26_save "SEM-example9" 1 `=_rc'
display as text _n "#### SEM-example9 step 2"
capture noisily sem (pwless67 anomia67@1 <- Alien67) (anomia71 pwless71 <- Alien71) (Alien67 <- SES) (Alien71 <- Alien67 SES) (SES -> educ66 occstat66)
gm26_save "SEM-example9" 2 `=_rc'
display as text _n "#### SEM-example9 step 3"
capture noisily sem (pwless71 anomia71@1 <- Alien71) (anomia67 pwless67 <- Alien67) (Alien71 <- Alien67 SES) (Alien67 <- SES) (SES -> educ66 occstat66)
gm26_save "SEM-example9" 3 `=_rc'
display as text _n "#### SEM-example9 step 4"
capture noisily sem (SES -> educ66 occstat66) (anomia67 pwless67 <- Alien67) (anomia71 pwless71 <- Alien71) (Alien67 <- SES) (Alien71 <- Alien67 SES)
gm26_save "SEM-example9" 4 `=_rc'
display as text _n "#### SEM-example9 step 5"
capture noisily sem (SES -> occstat66 educ66@1) (anomia67 pwless67 <- Alien67) (anomia71 pwless71 <- Alien71) (Alien67 <- SES) (Alien71 <- Alien67 SES)
gm26_save "SEM-example9" 5 `=_rc'

* ======================================================================
* G-rb-1 · The robustness table's columns and the wild cluster bootstrap on the 8-state example (build .126). With Rademacher weigh
display as text _n "==== G-rb-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_states.dta" ""
if _rc file write gm26 "G-rb-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-rb-1 step 0"
capture noisily regress approval spending rural incumbent
gm26_save "G-rb-1" 0 `=_rc'
display as text _n "#### G-rb-1 step 1"
capture noisily regress approval spending rural incumbent, vce(robust)
gm26_save "G-rb-1" 1 `=_rc'
display as text _n "#### G-rb-1 step 2"
capture noisily regress approval spending rural incumbent, vce(hc2)
gm26_save "G-rb-1" 2 `=_rc'
display as text _n "#### G-rb-1 step 3"
capture noisily regress approval spending rural incumbent, vce(hc3)
gm26_save "G-rb-1" 3 `=_rc'
display as text _n "#### G-rb-1 step 4"
capture noisily regress approval spending rural incumbent, vce(cluster state)
gm26_save "G-rb-1" 4 `=_rc'
display as text _n "#### G-rb-1 step 5"
if $GM26_BT capture noisily boottest {spending} {rural} {incumbent}, reps(9999) nograph
if $GM26_BT gm26_save "G-rb-1" 5 `=_rc'
if !$GM26_BT file write gm26 "G-rb-1" _tab "5" _tab "skip" _tab "boottest" _tab "" _tab "" _n
display as text _n "#### G-rb-1 step 6"
if $GM26_BT capture noisily boottest {spending = .5}, reps(9999) nograph
if $GM26_BT gm26_save "G-rb-1" 6 `=_rc'
if !$GM26_BT file write gm26 "G-rb-1" _tab "6" _tab "skip" _tab "boottest" _tab "" _tab "" _n
display as text _n "#### G-rb-1 step 7"
if $GM26_BT capture noisily boottest spending, reps(9999) ptype(equaltail) nograph
if $GM26_BT gm26_save "G-rb-1" 7 `=_rc'
if !$GM26_BT file write gm26 "G-rb-1" _tab "7" _tab "skip" _tab "boottest" _tab "" _tab "" _n
display as text _n "#### G-rb-1 step 8"
if $GM26_BT capture noisily boottest spending, reps(99999) weighttype(webb) seed(12345) nograph
if $GM26_BT gm26_save "G-rb-1" 8 `=_rc'
if !$GM26_BT file write gm26 "G-rb-1" _tab "8" _tab "skip" _tab "boottest" _tab "" _tab "" _n
display as text _n "#### G-rb-1 step 9"
capture noisily regress approval spending rural incumbent [aw=w], vce(cluster state)
gm26_save "G-rb-1" 9 `=_rc'
display as text _n "#### G-rb-1 step 10"
if $GM26_BT capture noisily boottest spending, reps(9999) nograph
if $GM26_BT gm26_save "G-rb-1" 10 `=_rc'
if !$GM26_BT file write gm26 "G-rb-1" _tab "10" _tab "skip" _tab "boottest" _tab "" _tab "" _n
display as text _n "#### G-rb-1 step 11"
if $GM26_V18 capture noisily wildbootstrap regress approval spending rural incumbent, cluster(state) rseed(12345) reps(9999)
if $GM26_V18 gm26_save "G-rb-1" 11 `=_rc'
if !$GM26_V18 file write gm26 "G-rb-1" _tab "11" _tab "skip" _tab "stata18" _tab "" _tab "" _n

* ======================================================================
* G-rb-2 · 30 clusters of unequal size: Rademacher and Webb draws are random here (2^30 patterns), so p-values agree within simulat
display as text _n "==== G-rb-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_clusters30.dta" ""
if _rc file write gm26 "G-rb-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-rb-2 step 0"
capture noisily regress y x1 x2 x3, vce(cluster cl)
gm26_save "G-rb-2" 0 `=_rc'
display as text _n "#### G-rb-2 step 1"
if $GM26_BT capture noisily boottest {x1} {x2}, reps(99999) seed(12345) nograph
if $GM26_BT gm26_save "G-rb-2" 1 `=_rc'
if !$GM26_BT file write gm26 "G-rb-2" _tab "1" _tab "skip" _tab "boottest" _tab "" _tab "" _n
display as text _n "#### G-rb-2 step 2"
if $GM26_BT capture noisily boottest x1, reps(99999) weighttype(webb) seed(12345) nograph
if $GM26_BT gm26_save "G-rb-2" 2 `=_rc'
if !$GM26_BT file write gm26 "G-rb-2" _tab "2" _tab "skip" _tab "boottest" _tab "" _tab "" _n
display as text _n "#### G-rb-2 step 3"
if $GM26_V18 capture noisily wildbootstrap regress y x1 x2 x3, cluster(cl) rseed(12345) reps(99999)
if $GM26_V18 gm26_save "G-rb-2" 3 `=_rc'
if !$GM26_V18 file write gm26 "G-rb-2" _tab "3" _tab "skip" _tab "stata18" _tab "" _tab "" _n

file close gm26
log close gm26
display as result _n "Done: 7 cases, 37 commands. Please send gm26_results_part2.txt and gm26_certify_part2.log."
