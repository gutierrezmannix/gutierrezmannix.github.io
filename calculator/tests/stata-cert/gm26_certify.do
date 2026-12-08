* GM26 calculator — the Stata check, generated for build 2026-12-08.131 by tests/stata-cert/make-pack.mjs
* Runs the calculator's 262 validation cases (the Stata manuals' examples) and 5 extra cases in Stata,
* and saves every result each command leaves in e() and r() at full precision. See README.txt.
* It creates two files in this folder: gm26_results.txt and gm26_certify.log. Nothing else on the computer changes.
clear all
set more off
set linesize 80
set graphics off
capture log close gm26
log using gm26_certify.log, text replace name(gm26)
capture file close gm26
file open gm26 using gm26_results.txt, write text replace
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
* R-anova-1 · Stata 19 Base Reference Manual, [R] anova, Remarks and examples, example 1 (one-way ANOVA)
display as text _n "==== R-anova-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "apple.dta" "https://www.stata-press.com/data/r19/apple.dta"
if _rc file write gm26 "R-anova-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-anova-1 step 0"
capture noisily anova weight treatment
gm26_save "R-anova-1" 0 `=_rc'

* ======================================================================
* R-anova-10 · Stata 19 Base Reference Manual, [R] anova, Remarks and examples, example 10 (interaction of continuous and categorical variables)
display as text _n "==== R-anova-10"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "census2.dta" "https://www.stata-press.com/data/r19/census2.dta"
if _rc file write gm26 "R-anova-10" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-anova-10 step 0"
capture noisily anova drate region c.age region#c.age
gm26_save "R-anova-10" 0 `=_rc'
display as text _n "#### R-anova-10 step 1"
capture noisily quietly summarize age
gm26_save "R-anova-10" 1 `=_rc'
display as text _n "#### R-anova-10 step 2"
capture noisily generate mage = age - r(mean)
gm26_save "R-anova-10" 2 `=_rc'
display as text _n "#### R-anova-10 step 3"
capture noisily anova drate region c.mage region#c.mage
gm26_save "R-anova-10" 3 `=_rc'

* ======================================================================
* R-anova-11 · Stata 19 Base Reference Manual, [R] anova, Remarks and examples, example 11 (simple nested ANOVA)
display as text _n "==== R-anova-11"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "machine.dta" "https://www.stata-press.com/data/r19/machine.dta"
if _rc file write gm26 "R-anova-11" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-anova-11 step 0"
capture noisily anova output machine / operator|machine /
gm26_save "R-anova-11" 0 `=_rc'

* ======================================================================
* R-anova-12 · Stata 19 Base Reference Manual, [R] anova, Remarks and examples, example 12 (ANOVA with multiple levels of nesting)
display as text _n "==== R-anova-12"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "sewage.dta" "https://www.stata-press.com/data/r19/sewage.dta"
if _rc file write gm26 "R-anova-12" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-anova-12 step 0"
capture noisily anova particulate s / m|s / f|m|s / w|f|m|s /, dropemptycells
gm26_save "R-anova-12" 0 `=_rc'

* ======================================================================
* R-anova-13 · Stata 19 Base Reference Manual, [R] anova, Remarks and examples, example 13 (split-plot ANOVA)
display as text _n "==== R-anova-13"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "reading.dta" "https://www.stata-press.com/data/r19/reading.dta"
if _rc file write gm26 "R-anova-13" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-anova-13 step 0"
capture noisily anova score prog / class|prog skill prog#skill / class#skill|prog / group|class#skill|prog /, dropemptycells
gm26_save "R-anova-13" 0 `=_rc'

* ======================================================================
* R-anova-14 · Stata 19 Base Reference Manual, [R] anova, Remarks and examples, example 14 (Latin-square ANOVA)
display as text _n "==== R-anova-14"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "latinsq.dta" "https://www.stata-press.com/data/r19/latinsq.dta"
if _rc file write gm26 "R-anova-14" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-anova-14 step 0"
capture noisily pkshape row row c1-c5, order(beacd daebc ebcda acdeb cdbae)
gm26_save "R-anova-14" 0 `=_rc'
display as text _n "#### R-anova-14 step 1"
capture noisily anova outcome sequence period treat
gm26_save "R-anova-14" 1 `=_rc'

* ======================================================================
* R-anova-15 · Stata 19 Base Reference Manual, [R] anova, Remarks and examples, example 15 (repeated-measures ANOVA)
display as text _n "==== R-anova-15"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "t43.dta" "https://www.stata-press.com/data/r19/t43.dta"
if _rc file write gm26 "R-anova-15" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-anova-15 step 0"
capture noisily anova score person drug, repeated(drug)
gm26_save "R-anova-15" 0 `=_rc'

* ======================================================================
* R-anova-16 · Stata 19 Base Reference Manual, [R] anova, Remarks and examples, example 16 (repeated-measures ANOVA with nesting)
display as text _n "==== R-anova-16"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "t77.dta" "https://www.stata-press.com/data/r19/t77.dta"
if _rc file write gm26 "R-anova-16" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-anova-16 step 0"
capture noisily anova score calib / subject|calib shape calib#shape, repeated(shape)
gm26_save "R-anova-16" 0 `=_rc'

* ======================================================================
* R-anova-17 · Stata 19 Base Reference Manual, [R] anova, Remarks and examples, example 17 (repeated-measures ANOVA with two repeated variables)
display as text _n "==== R-anova-17"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "t713.dta" "https://www.stata-press.com/data/r19/t713.dta"
if _rc file write gm26 "R-anova-17" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-anova-17 step 0"
capture noisily anova score noise / subject|noise period noise#period / period#subject|noise dial noise#dial / dial#subject|noise period#dial noise#period#dial, repeated(period dial)
gm26_save "R-anova-17" 0 `=_rc'

* ======================================================================
* R-anova-2 · Stata 19 Base Reference Manual, [R] anova, Remarks and examples, example 2 (regression table from a one-way ANOVA)
display as text _n "==== R-anova-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "apple.dta" "https://www.stata-press.com/data/r19/apple.dta"
if _rc file write gm26 "R-anova-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-anova-2 step 0"
capture noisily anova weight treatment
gm26_save "R-anova-2" 0 `=_rc'
display as text _n "#### R-anova-2 step 1"
capture noisily regress, baselevels
gm26_save "R-anova-2" 1 `=_rc'

* ======================================================================
* R-anova-3 · Stata 19 Base Reference Manual, [R] anova, Remarks and examples, example 3 (ANOVA replay)
display as text _n "==== R-anova-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "apple.dta" "https://www.stata-press.com/data/r19/apple.dta"
if _rc file write gm26 "R-anova-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-anova-3 step 0"
capture noisily anova weight treatment
gm26_save "R-anova-3" 0 `=_rc'
display as text _n "#### R-anova-3 step 1"
capture noisily anova
gm26_save "R-anova-3" 1 `=_rc'

* ======================================================================
* R-anova-4 · Stata 19 Base Reference Manual, [R] anova, Remarks and examples, example 4 (two-way factorial ANOVA, unbalanced)
display as text _n "==== R-anova-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "systolic.dta" "https://www.stata-press.com/data/r19/systolic.dta"
if _rc file write gm26 "R-anova-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-anova-4 step 0"
capture noisily anova systolic drug disease drug#disease
gm26_save "R-anova-4" 0 `=_rc'

* ======================================================================
* R-anova-4b · Stata 19 Base Reference Manual, [R] anova, Remarks and examples, example 4 (table of means; margins after anova)
display as text _n "==== R-anova-4b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "systolic.dta" "https://www.stata-press.com/data/r19/systolic.dta"
if _rc file write gm26 "R-anova-4b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-anova-4b step 0"
capture noisily anova systolic drug disease drug#disease
gm26_save "R-anova-4b" 0 `=_rc'
display as text _n "#### R-anova-4b step 1"
capture noisily table drug disease, statistic(mean systolic) nformat(%8.2f)
gm26_save "R-anova-4b" 1 `=_rc'
display as text _n "#### R-anova-4b step 2"
capture noisily margins drug, asbalanced
gm26_save "R-anova-4b" 2 `=_rc'
display as text _n "#### R-anova-4b step 3"
capture noisily margins drug
gm26_save "R-anova-4b" 3 `=_rc'

* ======================================================================
* R-anova-5 · Stata 19 Base Reference Manual, [R] anova, Remarks and examples, example 5 (ANOVA with missing cells)
display as text _n "==== R-anova-5"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "systolic.dta" "https://www.stata-press.com/data/r19/systolic.dta"
if _rc file write gm26 "R-anova-5" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-anova-5 step 0"
capture noisily anova systolic drug##disease if !(drug==1 & disease==1)
gm26_save "R-anova-5" 0 `=_rc'

* ======================================================================
* R-anova-6 · Stata 19 Base Reference Manual, [R] anova, Remarks and examples, example 6 (sequential sums of squares)
display as text _n "==== R-anova-6"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "systolic.dta" "https://www.stata-press.com/data/r19/systolic.dta"
if _rc file write gm26 "R-anova-6" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-anova-6 step 0"
capture noisily anova systolic disease drug disease#drug, sequential
gm26_save "R-anova-6" 0 `=_rc'

* ======================================================================
* R-anova-7 · Stata 19 Base Reference Manual, [R] anova, Remarks and examples, example 7 (three-way factorial ANOVA)
display as text _n "==== R-anova-7"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "manuf.dta" "https://www.stata-press.com/data/r19/manuf.dta"
if _rc file write gm26 "R-anova-7" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-anova-7 step 0"
capture noisily anova yield temp chem temp#chem meth temp#meth chem#meth temp#chem#meth
gm26_save "R-anova-7" 0 `=_rc'
display as text _n "#### R-anova-7 step 1"
capture noisily anova yield temp##chem##meth
gm26_save "R-anova-7" 1 `=_rc'

* ======================================================================
* R-anova-8 · Stata 19 Base Reference Manual, [R] anova, Remarks and examples, example 8 (frequency-weighted tables and summary of grouped data)
display as text _n "==== R-anova-8"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "byssin.dta" "https://www.stata-press.com/data/r19/byssin.dta"
if _rc file write gm26 "R-anova-8" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-anova-8 step 0"
capture noisily tabulate smokes race [fw=pop]
gm26_save "R-anova-8" 0 `=_rc'
display as text _n "#### R-anova-8 step 1"
capture noisily tabulate workplace [fw=pop]
gm26_save "R-anova-8" 1 `=_rc'
display as text _n "#### R-anova-8 step 2"
capture noisily summarize prob [fw=pop]
gm26_save "R-anova-8" 2 `=_rc'

* ======================================================================
* R-anova-8b · Stata 19 Base Reference Manual, [R] anova, Remarks and examples, example 8 (table of means, weighted three-way ANOVA, margins)
display as text _n "==== R-anova-8b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "byssin.dta" "https://www.stata-press.com/data/r19/byssin.dta"
if _rc file write gm26 "R-anova-8b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-anova-8b step 0"
capture noisily table (workplace) (race smokes) [fw=pop], statistic(mean prob) nototals
gm26_save "R-anova-8b" 0 `=_rc'
display as text _n "#### R-anova-8b step 1"
capture noisily anova prob workplace smokes race workplace#smokes workplace#race smokes#race workplace#smokes#race [aweight=pop]
gm26_save "R-anova-8b" 1 `=_rc'
display as text _n "#### R-anova-8b step 2"
capture noisily margins workplace#smokes workplace smokes
gm26_save "R-anova-8b" 2 `=_rc'

* ======================================================================
* R-anova-9 · Stata 19 Base Reference Manual, [R] anova, Remarks and examples, example 9 (ANCOVA: summarize; age categorical; age continuous)
display as text _n "==== R-anova-9"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "census2.dta" "https://www.stata-press.com/data/r19/census2.dta"
if _rc file write gm26 "R-anova-9" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-anova-9 step 0"
capture noisily summarize drate age region
gm26_save "R-anova-9" 0 `=_rc'
display as text _n "#### R-anova-9 step 1"
capture noisily anova drate region age
gm26_save "R-anova-9" 1 `=_rc'
display as text _n "#### R-anova-9 step 2"
capture noisily anova drate region c.age
gm26_save "R-anova-9" 2 `=_rc'

* ======================================================================
* R-anova-9b · Stata 19 Base Reference Manual, [R] anova, Remarks and examples, example 9 (tabulate summarize; regress replays; age entered twice)
display as text _n "==== R-anova-9b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "census2.dta" "https://www.stata-press.com/data/r19/census2.dta"
if _rc file write gm26 "R-anova-9b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-anova-9b step 0"
capture noisily tabulate region, summarize(drate)
gm26_save "R-anova-9b" 0 `=_rc'
display as text _n "#### R-anova-9b step 1"
capture noisily anova drate region age
gm26_save "R-anova-9b" 1 `=_rc'
display as text _n "#### R-anova-9b step 2"
capture noisily regress, baselevels
gm26_save "R-anova-9b" 2 `=_rc'
display as text _n "#### R-anova-9b step 3"
capture noisily anova drate region c.age
gm26_save "R-anova-9b" 3 `=_rc'
display as text _n "#### R-anova-9b step 4"
capture noisily regress, baselevels
gm26_save "R-anova-9b" 4 `=_rc'
display as text _n "#### R-anova-9b step 5"
capture noisily anova drate region c.age age
gm26_save "R-anova-9b" 5 `=_rc'

* ======================================================================
* R-bitest-1 · Stata 19 Base Reference Manual, [R] bitest, Remarks and examples, example 1 (bitest)
display as text _n "==== R-bitest-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "quick.dta" "https://www.stata-press.com/data/r19/quick.dta"
if _rc file write gm26 "R-bitest-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-bitest-1 step 0"
capture noisily bitest quick == 0.3
gm26_save "R-bitest-1" 0 `=_rc'

* ======================================================================
* R-bitest-1b · Stata 19 Base Reference Manual, [R] bitest, Remarks and examples, example 1, technical note (bitest with detail)
display as text _n "==== R-bitest-1b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "quick.dta" "https://www.stata-press.com/data/r19/quick.dta"
if _rc file write gm26 "R-bitest-1b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-bitest-1b step 0"
capture noisily bitest quick == 0.3, detail
gm26_save "R-bitest-1b" 0 `=_rc'

* ======================================================================
* R-bitest-2 · Stata 19 Base Reference Manual, [R] bitest, Remarks and examples, example 2 (bitesti)
display as text _n "==== R-bitest-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
clear
display as text _n "#### R-bitest-2 step 0"
capture noisily bitesti 2500000 36 .00001
gm26_save "R-bitest-2" 0 `=_rc'

* ======================================================================
* R-ci-1 · Stata 19 Base Reference Manual, [R] ci, Remarks and examples, example 1 (normal-based confidence intervals; level(99))
display as text _n "==== R-ci-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-ci-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ci-1 step 0"
capture noisily ci means mpg price
gm26_save "R-ci-1" 0 `=_rc'
display as text _n "#### R-ci-1 step 1"
capture noisily ci means mpg price, level(99)
gm26_save "R-ci-1" 1 `=_rc'

* ======================================================================
* R-ci-10 · Stata 19 Base Reference Manual, [R] ci, Remarks and examples, example 10 (Bonett interval, nonnormal data)
display as text _n "==== R-ci-10"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "peas_tdist.dta" "https://www.stata-press.com/data/r19/peas_tdist.dta"
if _rc file write gm26 "R-ci-10" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ci-10 step 0"
capture noisily ci variances weight, sd
gm26_save "R-ci-10" 0 `=_rc'
display as text _n "#### R-ci-10 step 1"
capture noisily ci variances weight, sd bonett
gm26_save "R-ci-10" 1 `=_rc'

* ======================================================================
* R-ci-11 · Stata 19 Base Reference Manual, [R] ci, Remarks and examples, example 11 (cii means)
display as text _n "==== R-ci-11"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
clear
display as text _n "#### R-ci-11 step 0"
capture noisily cii means 166 19509 4379
gm26_save "R-ci-11" 0 `=_rc'
display as text _n "#### R-ci-11 step 1"
capture noisily cii means 256 22557 5003
gm26_save "R-ci-11" 1 `=_rc'

* ======================================================================
* R-ci-12 · Stata 19 Base Reference Manual, [R] ci, Remarks and examples, example 12 (cii means, poisson)
display as text _n "==== R-ci-12"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
clear
display as text _n "#### R-ci-12 step 0"
capture noisily cii means 1 27, poisson
gm26_save "R-ci-12" 0 `=_rc'

* ======================================================================
* R-ci-13 · Stata 19 Base Reference Manual, [R] ci, Remarks and examples, example 13 (cii proportions, level(99))
display as text _n "==== R-ci-13"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
clear
display as text _n "#### R-ci-13 step 0"
capture noisily cii proportions 10 1, level(99)
gm26_save "R-ci-13" 0 `=_rc'

* ======================================================================
* R-ci-14 · Stata 19 Base Reference Manual, [R] ci, Remarks and examples, example 14 (cii variances)
display as text _n "==== R-ci-14"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
clear
display as text _n "#### R-ci-14 step 0"
capture noisily cii variances 15 0.5
gm26_save "R-ci-14" 0 `=_rc'

* ======================================================================
* R-ci-15 · Stata 19 Base Reference Manual, [R] ci, Remarks and examples, example 15 (cii variances, sd)
display as text _n "==== R-ci-15"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
clear
display as text _n "#### R-ci-15 step 0"
capture noisily cii variances 10 0.56, sd
gm26_save "R-ci-15" 0 `=_rc'

* ======================================================================
* R-ci-16 · Stata 19 Base Reference Manual, [R] ci, Remarks and examples, example 16 (cii variances, sd bonett with kurtosis)
display as text _n "==== R-ci-16"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
clear
display as text _n "#### R-ci-16 step 0"
capture noisily cii variances 10 0.56 5, sd bonett
gm26_save "R-ci-16" 0 `=_rc'

* ======================================================================
* R-ci-2 · Stata 19 Base Reference Manual, [R] ci, Remarks and examples, example 2 (the by prefix, total)
display as text _n "==== R-ci-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-ci-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ci-2 step 0"
capture noisily by foreign: ci means mpg, total
gm26_save "R-ci-2" 0 `=_rc'

* ======================================================================
* R-ci-3 · Stata 19 Base Reference Manual, [R] ci, Remarks and examples, example 3 (controlling the format)
display as text _n "==== R-ci-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-ci-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ci-3 step 0"
capture noisily format mpg %9.2f
gm26_save "R-ci-3" 0 `=_rc'
display as text _n "#### R-ci-3 step 1"
capture noisily ci means mpg
gm26_save "R-ci-3" 1 `=_rc'

* ======================================================================
* R-ci-4 · Stata 19 Base Reference Manual, [R] ci, Remarks and examples, example 4 (Poisson confidence intervals)
display as text _n "==== R-ci-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "petri.dta" "https://www.stata-press.com/data/r19/petri.dta"
if _rc file write gm26 "R-ci-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ci-4 step 0"
capture noisily ci means count, poisson
gm26_save "R-ci-4" 0 `=_rc'

* ======================================================================
* R-ci-5 · Stata 19 Base Reference Manual, [R] ci, Remarks and examples, example 5 (option exposure())
display as text _n "==== R-ci-5"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "petri.dta" "https://www.stata-press.com/data/r19/petri.dta"
if _rc file write gm26 "R-ci-5" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ci-5 step 0"
capture noisily ci means count, exposure(area)
gm26_save "R-ci-5" 0 `=_rc'

* ======================================================================
* R-ci-5b · Stata 19 Base Reference Manual, [R] ci, Remarks and examples, example 5, technical note (Poisson interval with zero count)
display as text _n "==== R-ci-5b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "petrinone.dta" "https://www.stata-press.com/data/r19/petrinone.dta"
if _rc file write gm26 "R-ci-5b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ci-5b step 0"
capture noisily ci means count, poisson
gm26_save "R-ci-5b" 0 `=_rc'

* ======================================================================
* R-ci-6 · Stata 19 Base Reference Manual, [R] ci, Remarks and examples, example 6 (exact binomial Clopper-Pearson interval)
display as text _n "==== R-ci-6"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "promo.dta" "https://www.stata-press.com/data/r19/promo.dta"
if _rc file write gm26 "R-ci-6" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ci-6 step 0"
capture noisily ci proportions promoted
gm26_save "R-ci-6" 0 `=_rc'

* ======================================================================
* R-ci-7 · Stata 19 Base Reference Manual, [R] ci, Remarks and examples, example 7 (Wilson, Agresti-Coull, Jeffreys intervals)
display as text _n "==== R-ci-7"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "promo.dta" "https://www.stata-press.com/data/r19/promo.dta"
if _rc file write gm26 "R-ci-7" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ci-7 step 0"
capture noisily ci proportions promoted, wilson
gm26_save "R-ci-7" 0 `=_rc'
display as text _n "#### R-ci-7 step 1"
capture noisily ci proportions promoted, agresti
gm26_save "R-ci-7" 1 `=_rc'
display as text _n "#### R-ci-7 step 2"
capture noisily ci proportions promoted, jeffreys
gm26_save "R-ci-7" 2 `=_rc'

* ======================================================================
* R-ci-7b · Stata 19 Base Reference Manual, [R] ci, Remarks and examples, example 7, technical note (no successes: one-sided interval)
display as text _n "==== R-ci-7b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "promonone.dta" "https://www.stata-press.com/data/r19/promonone.dta"
if _rc file write gm26 "R-ci-7b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ci-7b step 0"
capture noisily ci proportions promoted
gm26_save "R-ci-7b" 0 `=_rc'

* ======================================================================
* R-ci-7c · Stata 19 Base Reference Manual, [R] ci, Remarks and examples, example 7, technical note (non-binary variables are skipped)
display as text _n "==== R-ci-7c"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-ci-7c" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ci-7c step 0"
capture noisily ci proportions mpg foreign
gm26_save "R-ci-7c" 0 `=_rc'

* ======================================================================
* R-ci-8 · Stata 19 Base Reference Manual, [R] ci, Remarks and examples, example 8 (normal-based intervals for a variance and a standard deviation)
display as text _n "==== R-ci-8"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "peas_normdist.dta" "https://www.stata-press.com/data/r19/peas_normdist.dta"
if _rc file write gm26 "R-ci-8" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ci-8 step 0"
capture noisily ci variances weight
gm26_save "R-ci-8" 0 `=_rc'
display as text _n "#### R-ci-8 step 1"
capture noisily ci variances weight, sd
gm26_save "R-ci-8" 1 `=_rc'

* ======================================================================
* R-ci-9 · Stata 19 Base Reference Manual, [R] ci, Remarks and examples, example 9 (Bonett interval, normal data)
display as text _n "==== R-ci-9"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "peas_normdist.dta" "https://www.stata-press.com/data/r19/peas_normdist.dta"
if _rc file write gm26 "R-ci-9" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ci-9 step 0"
capture noisily ci variances weight, sd bonett
gm26_save "R-ci-9" 0 `=_rc'

* ======================================================================
* R-correlate-1 · Stata 19 Base Reference Manual, [R] correlate, Remarks and examples, example 1 (correlate with a varlist)
display as text _n "==== R-correlate-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "census13.dta" "https://www.stata-press.com/data/r19/census13.dta"
if _rc file write gm26 "R-correlate-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-correlate-1 step 0"
capture noisily correlate mrgrate dvcrate medage
gm26_save "R-correlate-1" 0 `=_rc'

* ======================================================================
* R-correlate-1b · Stata 19 Base Reference Manual, [R] correlate, Remarks and examples, example 1 (correlate with no varlist: all variables)
display as text _n "==== R-correlate-1b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "census13.dta" "https://www.stata-press.com/data/r19/census13.dta"
if _rc file write gm26 "R-correlate-1b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-correlate-1b step 0"
capture noisily correlate
gm26_save "R-correlate-1b" 0 `=_rc'

* ======================================================================
* R-correlate-2 · Stata 19 Base Reference Manual, [R] correlate, Remarks and examples, example 2 (population-weighted correlations)
display as text _n "==== R-correlate-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "census13.dta" "https://www.stata-press.com/data/r19/census13.dta"
if _rc file write gm26 "R-correlate-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-correlate-2 step 0"
capture noisily correlate mrgrate dvcrate medage [w=pop]
gm26_save "R-correlate-2" 0 `=_rc'

* ======================================================================
* R-correlate-3 · Stata 19 Base Reference Manual, [R] correlate, Remarks and examples, example 3 (covariance matrix)
display as text _n "==== R-correlate-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "census13.dta" "https://www.stata-press.com/data/r19/census13.dta"
if _rc file write gm26 "R-correlate-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-correlate-3 step 0"
capture noisily correlate mrgrate dvcrate medage, covariance
gm26_save "R-correlate-3" 0 `=_rc'

* ======================================================================
* R-correlate-4 · Stata 19 Base Reference Manual, [R] correlate, Remarks and examples, example 4 (pwcorr with obs and sig)
display as text _n "==== R-correlate-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto1.dta" "https://www.stata-press.com/data/r19/auto1.dta"
if _rc file write gm26 "R-correlate-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-correlate-4 step 0"
capture noisily pwcorr mpg price rep78 foreign, obs sig
gm26_save "R-correlate-4" 0 `=_rc'

* ======================================================================
* R-correlate-4b · Stata 19 Base Reference Manual, [R] correlate, Remarks and examples, example 4 (pwcorr with print(.05) star(.01), and print(.05) bonferroni)
display as text _n "==== R-correlate-4b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto1.dta" "https://www.stata-press.com/data/r19/auto1.dta"
if _rc file write gm26 "R-correlate-4b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-correlate-4b step 0"
capture noisily pwcorr mpg price headroom rear_seat trunk rep78 foreign, print(.05) star(.01)
gm26_save "R-correlate-4b" 0 `=_rc'
display as text _n "#### R-correlate-4b step 1"
capture noisily pwcorr mpg price headroom rear_seat trunk rep78 foreign, print(.05) bon
gm26_save "R-correlate-4b" 1 `=_rc'

* ======================================================================
* R-kwallis-1 · Stata 19 Base Reference Manual, [R] kwallis, Remarks and examples, example 1
display as text _n "==== R-kwallis-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "census.dta" "https://www.stata-press.com/data/r19/census.dta"
if _rc file write gm26 "R-kwallis-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-kwallis-1 step 0"
capture noisily kwallis medage, by(region)
gm26_save "R-kwallis-1" 0 `=_rc'

* ======================================================================
* R-mean-1 · Stata 19 Base Reference Manual, [R] mean, Remarks and examples, example 1 (means of two variables)
display as text _n "==== R-mean-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "fuel.dta" "https://www.stata-press.com/data/r19/fuel.dta"
if _rc file write gm26 "R-mean-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-mean-1 step 0"
capture noisily mean mpg1 mpg2
gm26_save "R-mean-1" 0 `=_rc'

* ======================================================================
* R-mean-1b · Stata 19 Base Reference Manual, [R] mean, Remarks and examples, example 1 (test after mean) and example 2 (e(V))
display as text _n "==== R-mean-1b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "fuel.dta" "https://www.stata-press.com/data/r19/fuel.dta"
if _rc file write gm26 "R-mean-1b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-mean-1b step 0"
capture noisily mean mpg1 mpg2
gm26_save "R-mean-1b" 0 `=_rc'
display as text _n "#### R-mean-1b step 1"
capture noisily test mpg1 = mpg2
gm26_save "R-mean-1b" 1 `=_rc'
display as text _n "#### R-mean-1b step 2"
capture noisily matrix list e(V)
gm26_save "R-mean-1b" 2 `=_rc'

* ======================================================================
* R-mean-2 · Stata 19 Base Reference Manual, [R] mean, Remarks and examples, example 2 (stacked data, mean over(), test)
display as text _n "==== R-mean-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "fuel.dta" "https://www.stata-press.com/data/r19/fuel.dta"
if _rc file write gm26 "R-mean-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-mean-2 step 0"
capture noisily stack mpg1 mpg2, into(mpg) clear
gm26_save "R-mean-2" 0 `=_rc'
display as text _n "#### R-mean-2 step 1"
capture noisily rename _stack trt
gm26_save "R-mean-2" 1 `=_rc'
display as text _n "#### R-mean-2 step 2"
capture noisily label define trt_lab 1 "without" 2 "with"
gm26_save "R-mean-2" 2 `=_rc'
display as text _n "#### R-mean-2 step 3"
capture noisily label values trt trt_lab
gm26_save "R-mean-2" 3 `=_rc'
display as text _n "#### R-mean-2 step 4"
capture noisily label var trt "Fuel treatment"
gm26_save "R-mean-2" 4 `=_rc'
display as text _n "#### R-mean-2 step 5"
capture noisily mean mpg, over(trt)
gm26_save "R-mean-2" 5 `=_rc'
display as text _n "#### R-mean-2 step 6"
capture noisily test mpg@1.trt = mpg@2.trt
gm26_save "R-mean-2" 6 `=_rc'

* ======================================================================
* R-mean-3 · Stata 19 Base Reference Manual, [R] mean, Remarks and examples, example 3 (standardized means)
display as text _n "==== R-mean-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "hbp.dta" "https://www.stata-press.com/data/r19/hbp.dta"
if _rc file write gm26 "R-mean-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-mean-3 step 0"
capture noisily egen strata = group(age race sex) if inlist(year, 1990, 1992)
gm26_save "R-mean-3" 0 `=_rc'
display as text _n "#### R-mean-3 step 1"
capture noisily by strata, sort: gen stdw = _N
gm26_save "R-mean-3" 1 `=_rc'
display as text _n "#### R-mean-3 step 2"
capture noisily mean hbp, over(city year) stdize(strata) stdweight(stdw)
gm26_save "R-mean-3" 2 `=_rc'
display as text _n "#### R-mean-3 step 3"
capture noisily mean hbp, over(city year) stdize(strata) stdweight(stdw) nostdrescale
gm26_save "R-mean-3" 3 `=_rc'

* ======================================================================
* R-mean-4 · Stata 19 Base Reference Manual, [R] mean, Remarks and examples, example 4 (means over groups)
display as text _n "==== R-mean-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nhanes2.dta" "https://www.stata-press.com/data/r19/nhanes2.dta"
if _rc file write gm26 "R-mean-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-mean-4 step 0"
capture noisily mean bpsystol, over(agegrp)
gm26_save "R-mean-4" 0 `=_rc'
display as text _n "#### R-mean-4 step 1"
capture noisily mean bpsystol, over(agegrp sex)
gm26_save "R-mean-4" 1 `=_rc'

* ======================================================================
* R-oneway-1 · Stata 19 Base Reference Manual, [R] oneway, Remarks and examples, example 1
display as text _n "==== R-oneway-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "apple.dta" "https://www.stata-press.com/data/r19/apple.dta"
if _rc file write gm26 "R-oneway-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-oneway-1 step 0"
capture noisily oneway weight treatment
gm26_save "R-oneway-1" 0 `=_rc'

* ======================================================================
* R-oneway-2 · Stata 19 Base Reference Manual, [R] oneway, Remarks and examples, example 2 (tabulate option: observed means)
display as text _n "==== R-oneway-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "apple.dta" "https://www.stata-press.com/data/r19/apple.dta"
if _rc file write gm26 "R-oneway-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-oneway-2 step 0"
capture noisily oneway weight treatment, tabulate
gm26_save "R-oneway-2" 0 `=_rc'

* ======================================================================
* R-oneway-3 · Stata 19 Base Reference Manual, [R] oneway, Remarks and examples, example 3 (Bonferroni multiple-comparison test)
display as text _n "==== R-oneway-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "apple.dta" "https://www.stata-press.com/data/r19/apple.dta"
if _rc file write gm26 "R-oneway-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-oneway-3 step 0"
capture noisily oneway weight treatment, bonferroni
gm26_save "R-oneway-3" 0 `=_rc'

* ======================================================================
* R-oneway-4 · Stata 19 Base Reference Manual, [R] oneway, Remarks and examples, example 4 (Scheffé multiple-comparison test, noanova)
display as text _n "==== R-oneway-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "apple.dta" "https://www.stata-press.com/data/r19/apple.dta"
if _rc file write gm26 "R-oneway-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-oneway-4 step 0"
capture noisily oneway weight treatment, noanova scheffe
gm26_save "R-oneway-4" 0 `=_rc'

* ======================================================================
* R-oneway-5 · Stata 19 Base Reference Manual, [R] oneway, Remarks and examples, example 5 (Šidák multiple-comparison test, noanova)
display as text _n "==== R-oneway-5"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "apple.dta" "https://www.stata-press.com/data/r19/apple.dta"
if _rc file write gm26 "R-oneway-5" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-oneway-5 step 0"
capture noisily oneway weight treatment, noanova sidak
gm26_save "R-oneway-5" 0 `=_rc'

* ======================================================================
* R-oneway-6 · Stata 19 Base Reference Manual, [R] oneway, Remarks and examples, example 6 (weighted data, tabulate)
display as text _n "==== R-oneway-6"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "census8.dta" "https://www.stata-press.com/data/r19/census8.dta"
if _rc file write gm26 "R-oneway-6" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-oneway-6 step 0"
capture noisily oneway drate region [w=pop], tabulate
gm26_save "R-oneway-6" 0 `=_rc'

* ======================================================================
* R-proportion-1 · Stata 19 Base Reference Manual, [R] proportion, Remarks and examples, example 1
display as text _n "==== R-proportion-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto2.dta" "https://www.stata-press.com/data/r19/auto2.dta"
if _rc file write gm26 "R-proportion-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-proportion-1 step 0"
capture noisily proportion rep78
gm26_save "R-proportion-1" 0 `=_rc'

* ======================================================================
* R-proportion-2 · Stata 19 Base Reference Manual, [R] proportion, Remarks and examples, example 2 (over groups; percent)
display as text _n "==== R-proportion-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto2.dta" "https://www.stata-press.com/data/r19/auto2.dta"
if _rc file write gm26 "R-proportion-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-proportion-2 step 0"
capture noisily proportion rep78, over(foreign)
gm26_save "R-proportion-2" 0 `=_rc'
display as text _n "#### R-proportion-2 step 1"
capture noisily proportion rep78, over(foreign) percent
gm26_save "R-proportion-2" 1 `=_rc'

* ======================================================================
* R-proportion-3 · Stata 19 Base Reference Manual, [R] proportion, Remarks and examples, example 3 (proportions of an interaction, percent)
display as text _n "==== R-proportion-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto2.dta" "https://www.stata-press.com/data/r19/auto2.dta"
if _rc file write gm26 "R-proportion-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-proportion-3 step 0"
capture noisily proportion rep78#foreign, percent
gm26_save "R-proportion-3" 0 `=_rc'

* ======================================================================
* R-prtest-1 · Stata 19 Base Reference Manual, [R] prtest, Remarks and examples, example 1 (one-sample test of proportion)
display as text _n "==== R-prtest-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-prtest-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-prtest-1 step 0"
capture noisily prtest foreign == 0.4
gm26_save "R-prtest-1" 0 `=_rc'

* ======================================================================
* R-prtest-2 · Stata 19 Base Reference Manual, [R] prtest, Remarks and examples, example 2 (two-sample test of proportions, two variables)
display as text _n "==== R-prtest-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "cure.dta" "https://www.stata-press.com/data/r19/cure.dta"
if _rc file write gm26 "R-prtest-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-prtest-2 step 0"
capture noisily prtest cure1 == cure2
gm26_save "R-prtest-2" 0 `=_rc'

* ======================================================================
* R-prtest-3 · Stata 19 Base Reference Manual, [R] prtest, Remarks and examples, example 3 (one-sample test of proportion, adjusting for clusters)
display as text _n "==== R-prtest-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "infection.dta" "https://www.stata-press.com/data/r19/infection.dta"
if _rc file write gm26 "R-prtest-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-prtest-3 step 0"
capture noisily prtest infect == 0.6, cluster(subject) rho(0.2)
gm26_save "R-prtest-3" 0 `=_rc'

* ======================================================================
* R-prtest-4 · Stata 19 Base Reference Manual, [R] prtest, Remarks and examples, example 4 (two-sample test of proportions using groups, adjusting for clusters)
display as text _n "==== R-prtest-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "pneumoniacrt.dta" "https://www.stata-press.com/data/r19/pneumoniacrt.dta"
if _rc file write gm26 "R-prtest-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-prtest-4 step 0"
capture noisily prtest pneumonia, by(vaccine) cluster(cluster) rho(0.02)
gm26_save "R-prtest-4" 0 `=_rc'

* ======================================================================
* R-prtest-5 · Stata 19 Base Reference Manual, [R] prtest, Remarks and examples, example 5 (immediate form, one sample)
display as text _n "==== R-prtest-5"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
clear
display as text _n "#### R-prtest-5 step 0"
capture noisily prtesti 50 0.52 0.70
gm26_save "R-prtest-5" 0 `=_rc'

* ======================================================================
* R-prtest-6 · Stata 19 Base Reference Manual, [R] prtest, Remarks and examples, example 6 (immediate form, two samples)
display as text _n "==== R-prtest-6"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
clear
display as text _n "#### R-prtest-6 step 0"
capture noisily prtesti 30 0.4 45 0.67
gm26_save "R-prtest-6" 0 `=_rc'

* ======================================================================
* R-ranksum-1 · Stata 19 Base Reference Manual, [R] ranksum, Remarks and examples, example 1 (Wilcoxon rank-sum test)
display as text _n "==== R-ranksum-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "fuel2.dta" "https://www.stata-press.com/data/r19/fuel2.dta"
if _rc file write gm26 "R-ranksum-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ranksum-1 step 0"
capture noisily ranksum mpg, by(treat)
gm26_save "R-ranksum-1" 0 `=_rc'

* ======================================================================
* R-ranksum-1b · Stata 19 Base Reference Manual, [R] ranksum, Remarks and examples, example 1 (exact p-value, printed by default for n <= 200)
display as text _n "==== R-ranksum-1b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "fuel2.dta" "https://www.stata-press.com/data/r19/fuel2.dta"
if _rc file write gm26 "R-ranksum-1b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ranksum-1b step 0"
capture noisily ranksum mpg, by(treat)
gm26_save "R-ranksum-1b" 0 `=_rc'

* ======================================================================
* R-ranksum-1c · Stata 19 Base Reference Manual, [R] ranksum, Remarks and examples, example 1 (median test)
display as text _n "==== R-ranksum-1c"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "fuel2.dta" "https://www.stata-press.com/data/r19/fuel2.dta"
if _rc file write gm26 "R-ranksum-1c" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ranksum-1c step 0"
capture noisily median mpg, by(treat) exact
gm26_save "R-ranksum-1c" 0 `=_rc'

* ======================================================================
* R-signrank-1 · Stata 19 Base Reference Manual, [R] signrank, Remarks and examples, example 1 (signrank)
display as text _n "==== R-signrank-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "fuel.dta" "https://www.stata-press.com/data/r19/fuel.dta"
if _rc file write gm26 "R-signrank-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-signrank-1 step 0"
capture noisily signrank mpg1 = mpg2
gm26_save "R-signrank-1" 0 `=_rc'

* ======================================================================
* R-signrank-1b · Stata 19 Base Reference Manual, [R] signrank, Remarks and examples, example 1 (exact p-value, printed by default for n <= 200)
display as text _n "==== R-signrank-1b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "fuel.dta" "https://www.stata-press.com/data/r19/fuel.dta"
if _rc file write gm26 "R-signrank-1b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-signrank-1b step 0"
capture noisily signrank mpg1 = mpg2
gm26_save "R-signrank-1b" 0 `=_rc'

* ======================================================================
* R-signrank-2 · Stata 19 Base Reference Manual, [R] signrank, Remarks and examples, example 2 (signtest)
display as text _n "==== R-signrank-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "fuel.dta" "https://www.stata-press.com/data/r19/fuel.dta"
if _rc file write gm26 "R-signrank-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-signrank-2 step 0"
capture noisily signtest mpg1 = mpg2
gm26_save "R-signrank-2" 0 `=_rc'

* ======================================================================
* R-summarize-1 · Stata 19 Base Reference Manual, [R] summarize, Remarks and examples, example 1 (summarize; all variables with separator(4))
display as text _n "==== R-summarize-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto2.dta" "https://www.stata-press.com/data/r19/auto2.dta"
if _rc file write gm26 "R-summarize-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-summarize-1 step 0"
capture noisily summarize mpg
gm26_save "R-summarize-1" 0 `=_rc'
display as text _n "#### R-summarize-1 step 1"
capture noisily summarize, separator(4)
gm26_save "R-summarize-1" 1 `=_rc'

* ======================================================================
* R-summarize-2 · Stata 19 Base Reference Manual, [R] summarize, Remarks and examples, example 2 (detail)
display as text _n "==== R-summarize-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto2.dta" "https://www.stata-press.com/data/r19/auto2.dta"
if _rc file write gm26 "R-summarize-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-summarize-2 step 0"
capture noisily summarize mpg, detail
gm26_save "R-summarize-2" 0 `=_rc'

* ======================================================================
* R-summarize-3 · Stata 19 Base Reference Manual, [R] summarize, Remarks and examples, example 3 (the by prefix, with and without detail)
display as text _n "==== R-summarize-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto2.dta" "https://www.stata-press.com/data/r19/auto2.dta"
if _rc file write gm26 "R-summarize-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-summarize-3 step 0"
capture noisily by foreign: summarize mpg weight
gm26_save "R-summarize-3" 0 `=_rc'
display as text _n "#### R-summarize-3 step 1"
capture noisily by foreign: summarize mpg, detail
gm26_save "R-summarize-3" 1 `=_rc'

* ======================================================================
* R-summarize-3b · Stata 19 Base Reference Manual, [R] summarize, Remarks and examples, example 3, technical note (format option)
display as text _n "==== R-summarize-3b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto2.dta" "https://www.stata-press.com/data/r19/auto2.dta"
if _rc file write gm26 "R-summarize-3b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-summarize-3b step 0"
capture noisily summarize price weight
gm26_save "R-summarize-3b" 0 `=_rc'
display as text _n "#### R-summarize-3b step 1"
capture noisily format price weight %9.2fc
gm26_save "R-summarize-3b" 1 `=_rc'
display as text _n "#### R-summarize-3b step 2"
capture noisily summarize price weight, format
gm26_save "R-summarize-3b" 2 `=_rc'

* ======================================================================
* R-summarize-4 · Stata 19 Base Reference Manual, [R] summarize, Remarks and examples, example 4 (factor variables)
display as text _n "==== R-summarize-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto2.dta" "https://www.stata-press.com/data/r19/auto2.dta"
if _rc file write gm26 "R-summarize-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-summarize-4 step 0"
capture noisily summarize i.rep78
gm26_save "R-summarize-4" 0 `=_rc'

* ======================================================================
* R-summarize-5 · Stata 19 Base Reference Manual, [R] summarize, Remarks and examples, example 5 (unweighted summary)
display as text _n "==== R-summarize-5"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "census.dta" "https://www.stata-press.com/data/r19/census.dta"
if _rc file write gm26 "R-summarize-5" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-summarize-5 step 0"
capture noisily summarize medage
gm26_save "R-summarize-5" 0 `=_rc'

* ======================================================================
* R-summarize-5b · Stata 19 Base Reference Manual, [R] summarize, Remarks and examples, example 5 (summarize with weights)
display as text _n "==== R-summarize-5b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "census.dta" "https://www.stata-press.com/data/r19/census.dta"
if _rc file write gm26 "R-summarize-5b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-summarize-5b step 0"
capture noisily summarize medage [w=pop]
gm26_save "R-summarize-5b" 0 `=_rc'

* ======================================================================
* R-summarize-6 · Stata 19 Base Reference Manual, [R] summarize, Remarks and examples, example 6 (weights and detail)
display as text _n "==== R-summarize-6"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "census.dta" "https://www.stata-press.com/data/r19/census.dta"
if _rc file write gm26 "R-summarize-6" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-summarize-6 step 0"
capture noisily summarize medage [w=pop], detail
gm26_save "R-summarize-6" 0 `=_rc'

* ======================================================================
* R-tabstat-1 · Stata 19 Base Reference Manual, [R] tabstat, Remarks and examples, example 1 (tables by foreign: default; stat() nototal; long format; col(stat) long)
display as text _n "==== R-tabstat-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-tabstat-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-tabstat-1 step 0"
capture noisily tabstat price weight mpg rep78, by(foreign)
gm26_save "R-tabstat-1" 0 `=_rc'
display as text _n "#### R-tabstat-1 step 1"
capture noisily tabstat price weight mpg rep78, by(foreign) stat(mean sd min max) nototal
gm26_save "R-tabstat-1" 1 `=_rc'
display as text _n "#### R-tabstat-1 step 2"
capture noisily tabstat price weight mpg rep78, by(foreign) stat(mean sd min max) long format
gm26_save "R-tabstat-1" 2 `=_rc'
display as text _n "#### R-tabstat-1 step 3"
capture noisily tabstat price weight mpg rep78, by(foreign) stat(min mean max) col(stat) long
gm26_save "R-tabstat-1" 3 `=_rc'

* ======================================================================
* R-tabstat-1b · Stata 19 Base Reference Manual, [R] tabstat, Remarks and examples, example 1 (stat(n mean cv q) col(stat) without by())
display as text _n "==== R-tabstat-1b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-tabstat-1b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-tabstat-1b step 0"
capture noisily tabstat price weight mpg rep78, stat(n mean cv q) col(stat)
gm26_save "R-tabstat-1b" 0 `=_rc'

* ======================================================================
* R-tabulatetwoway-1 · Stata 19 Base Reference Manual, [R] tabulate twoway, Remarks and examples, example 1 (two-way table; row; row column cell; row nofreq)
display as text _n "==== R-tabulatetwoway-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "hiway2.dta" "https://www.stata-press.com/data/r19/hiway2.dta"
if _rc file write gm26 "R-tabulatetwoway-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-tabulatetwoway-1 step 0"
capture noisily tabulate spdcat rate
gm26_save "R-tabulatetwoway-1" 0 `=_rc'
display as text _n "#### R-tabulatetwoway-1 step 1"
capture noisily tabulate spdcat rate, row
gm26_save "R-tabulatetwoway-1" 1 `=_rc'
display as text _n "#### R-tabulatetwoway-1 step 2"
capture noisily tabulate spdcat rate, row column cell
gm26_save "R-tabulatetwoway-1" 2 `=_rc'
display as text _n "#### R-tabulatetwoway-1 step 3"
capture noisily tabulate spdcat rate, row nofreq
gm26_save "R-tabulatetwoway-1" 3 `=_rc'

* ======================================================================
* R-tabulatetwoway-2 · Stata 19 Base Reference Manual, [R] tabulate twoway, Remarks and examples, example 2 (Pearson chi2; row nofreq chi2)
display as text _n "==== R-tabulatetwoway-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "citytemp2.dta" "https://www.stata-press.com/data/r19/citytemp2.dta"
if _rc file write gm26 "R-tabulatetwoway-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-tabulatetwoway-2 step 0"
capture noisily tabulate region agecat, chi2
gm26_save "R-tabulatetwoway-2" 0 `=_rc'
display as text _n "#### R-tabulatetwoway-2 step 1"
capture noisily tabulate region agecat, row nofreq chi2
gm26_save "R-tabulatetwoway-2" 1 `=_rc'

* ======================================================================
* R-tabulatetwoway-3 · Stata 19 Base Reference Manual, [R] tabulate twoway, Remarks and examples, example 3 (all association measures and Fisher's exact test)
display as text _n "==== R-tabulatetwoway-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "dose.dta" "https://www.stata-press.com/data/r19/dose.dta"
if _rc file write gm26 "R-tabulatetwoway-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-tabulatetwoway-3 step 0"
capture noisily tabulate dose function, all exact
gm26_save "R-tabulatetwoway-3" 0 `=_rc'

* ======================================================================
* R-tabulatetwoway-3b · Stata 19 Base Reference Manual, [R] tabulate twoway, Remarks and examples, N-way tables (table with two row dimensions)
display as text _n "==== R-tabulatetwoway-3b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "birthcat.dta" "https://www.stata-press.com/data/r19/birthcat.dta"
if _rc file write gm26 "R-tabulatetwoway-3b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-tabulatetwoway-3b step 0"
capture noisily table (agecat birthcat) (region), nototals
gm26_save "R-tabulatetwoway-3b" 0 `=_rc'

* ======================================================================
* R-tabulatetwoway-3c · Stata 19 Base Reference Manual, [R] tabulate twoway, Remarks and examples, N-way tables, technical note (by agecat, sort: tabulate)
display as text _n "==== R-tabulatetwoway-3c"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "birthcat.dta" "https://www.stata-press.com/data/r19/birthcat.dta"
if _rc file write gm26 "R-tabulatetwoway-3c" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-tabulatetwoway-3c step 0"
capture noisily by agecat, sort: tabulate birthcat region
gm26_save "R-tabulatetwoway-3c" 0 `=_rc'

* ======================================================================
* R-tabulatetwoway-4 · Stata 19 Base Reference Manual, [R] tabulate twoway, Remarks and examples, example 4 (frequency weights; nofreq row)
display as text _n "==== R-tabulatetwoway-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "birthcat.dta" "https://www.stata-press.com/data/r19/birthcat.dta"
if _rc file write gm26 "R-tabulatetwoway-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-tabulatetwoway-4 step 0"
capture noisily tabulate region agecat [fweight=pop]
gm26_save "R-tabulatetwoway-4" 0 `=_rc'
display as text _n "#### R-tabulatetwoway-4 step 1"
capture noisily tabulate region agecat [fweight=pop], nofreq row
gm26_save "R-tabulatetwoway-4" 1 `=_rc'

* ======================================================================
* R-tabulatetwoway-5 · Stata 19 Base Reference Manual, [R] tabulate twoway, Remarks and examples, example 5 (tabi: 2x2, 2x3 with chi2 exact, 3x2 with all exact col)
display as text _n "==== R-tabulatetwoway-5"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
clear
display as text _n "#### R-tabulatetwoway-5 step 0"
capture noisily tabi 30 18 \ 38 14
gm26_save "R-tabulatetwoway-5" 0 `=_rc'
display as text _n "#### R-tabulatetwoway-5 step 1"
capture noisily tabi 30 18 38 \ 13 7 22, chi2 exact
gm26_save "R-tabulatetwoway-5" 1 `=_rc'
display as text _n "#### R-tabulatetwoway-5 step 2"
capture noisily tabi 30 13 \ 18 7 \ 38 22, all exact col
gm26_save "R-tabulatetwoway-5" 2 `=_rc'

* ======================================================================
* R-tabulatetwoway-5b · Stata 19 Base Reference Manual, [R] tabulate twoway, Remarks and examples, example 5, technical note (tabi, replace; then tabulate with fweight and exact)
display as text _n "==== R-tabulatetwoway-5b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
clear
display as text _n "#### R-tabulatetwoway-5b step 0"
capture noisily tabi 30 18 \ 38 14, replace
gm26_save "R-tabulatetwoway-5b" 0 `=_rc'
display as text _n "#### R-tabulatetwoway-5b step 1"
capture noisily tabulate row col [fweight=pop], exact
gm26_save "R-tabulatetwoway-5b" 1 `=_rc'

* ======================================================================
* R-ttest-1 · Stata 19 Base Reference Manual, [R] ttest, Remarks and examples, example 1 (one-sample t test)
display as text _n "==== R-ttest-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-ttest-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ttest-1 step 0"
capture noisily ttest mpg==20
gm26_save "R-ttest-1" 0 `=_rc'

* ======================================================================
* R-ttest-2 · Stata 19 Base Reference Manual, [R] ttest, Remarks and examples, example 2 (two-sample t test using groups; equal variances, then welch)
display as text _n "==== R-ttest-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "fuel3.dta" "https://www.stata-press.com/data/r19/fuel3.dta"
if _rc file write gm26 "R-ttest-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ttest-2 step 0"
capture noisily ttest mpg, by(treated)
gm26_save "R-ttest-2" 0 `=_rc'
display as text _n "#### R-ttest-2 step 1"
capture noisily ttest mpg, by(treated) welch
gm26_save "R-ttest-2" 1 `=_rc'

* ======================================================================
* R-ttest-3 · Stata 19 Base Reference Manual, [R] ttest, Remarks and examples, example 3 (two-sample t test using variables, unpaired)
display as text _n "==== R-ttest-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "fuel.dta" "https://www.stata-press.com/data/r19/fuel.dta"
if _rc file write gm26 "R-ttest-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ttest-3 step 0"
capture noisily ttest mpg1==mpg2, unpaired
gm26_save "R-ttest-3" 0 `=_rc'

* ======================================================================
* R-ttest-4 · Stata 19 Base Reference Manual, [R] ttest, Remarks and examples, example 4 (paired t test)
display as text _n "==== R-ttest-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "fuel.dta" "https://www.stata-press.com/data/r19/fuel.dta"
if _rc file write gm26 "R-ttest-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ttest-4 step 0"
capture noisily ttest mpg1==mpg2
gm26_save "R-ttest-4" 0 `=_rc'

* ======================================================================
* R-ttest-5 · Stata 19 Base Reference Manual, [R] ttest, Remarks and examples, example 5 (two-sample t test compared with one-way ANOVA): oneway on all four regions
display as text _n "==== R-ttest-5"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "census.dta" "https://www.stata-press.com/data/r19/census.dta"
if _rc file write gm26 "R-ttest-5" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ttest-5 step 0"
capture noisily oneway medage region
gm26_save "R-ttest-5" 0 `=_rc'

* ======================================================================
* R-ttest-5b · Stata 19 Base Reference Manual, [R] ttest, Remarks and examples, example 5: oneway and ttest restricted to regions 1 and 4
display as text _n "==== R-ttest-5b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "census.dta" "https://www.stata-press.com/data/r19/census.dta"
if _rc file write gm26 "R-ttest-5b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ttest-5b step 0"
capture noisily oneway medage region if region==1 | region==4
gm26_save "R-ttest-5b" 0 `=_rc'
display as text _n "#### R-ttest-5b step 1"
capture noisily ttest medage if region==1 | region==4, by(region)
gm26_save "R-ttest-5b" 1 `=_rc'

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
* R-ttest-7 · Stata 19 Base Reference Manual, [R] ttest, Remarks and examples, example 7 (immediate form, two samples)
display as text _n "==== R-ttest-7"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
clear
display as text _n "#### R-ttest-7 step 0"
capture noisily ttesti 20 20 5       32 15 4
gm26_save "R-ttest-7" 0 `=_rc'

* ======================================================================
* R-logit-2 · Stata 19 Base Reference Manual, [R] logit, Remarks and examples: the model with gear_ratio that perfectly predicts 4 failures
display as text _n "==== R-logit-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-logit-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-logit-2 step 0"
capture noisily drop if foreign==0 & gear_ratio > 3.1
gm26_save "R-logit-2" 0 `=_rc'
display as text _n "#### R-logit-2 step 1"
capture noisily logit foreign mpg weight gear_ratio, nolog
gm26_save "R-logit-2" 1 `=_rc'

* ======================================================================
* R-estatic-1 · Stata 19 Base Reference Manual, [R] estat ic, Remarks and examples, example 1 (mlogit with and without i.site)
display as text _n "==== R-estatic-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "sysdsn1.dta" "https://www.stata-press.com/data/r19/sysdsn1.dta"
if _rc file write gm26 "R-estatic-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-estatic-1 step 0"
capture noisily mlogit insure age male nonwhite
gm26_save "R-estatic-1" 0 `=_rc'
display as text _n "#### R-estatic-1 step 1"
capture noisily estat ic
gm26_save "R-estatic-1" 1 `=_rc'
display as text _n "#### R-estatic-1 step 2"
capture noisily mlogit insure age male nonwhite i.site
gm26_save "R-estatic-1" 2 `=_rc'
display as text _n "#### R-estatic-1 step 3"
capture noisily estat ic
gm26_save "R-estatic-1" 3 `=_rc'

* ======================================================================
* R-glm-1 · Stata 19 Base Reference Manual, [R] glm, Remarks and examples, example 1: glm …, family(binomial) link(logit); glm, eform; estat ic
display as text _n "==== R-glm-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "lbw.dta" "https://www.stata-press.com/data/r19/lbw.dta"
if _rc file write gm26 "R-glm-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-glm-1 step 0"
capture noisily glm low age lwt i.race smoke ptl ht ui, family(binomial) link(logit)
gm26_save "R-glm-1" 0 `=_rc'
display as text _n "#### R-glm-1 step 1"
capture noisily glm, eform
gm26_save "R-glm-1" 1 `=_rc'
display as text _n "#### R-glm-1 step 2"
capture noisily estat ic
gm26_save "R-glm-1" 2 `=_rc'

* ======================================================================
* R-glm-2 · Stata 19 Base Reference Manual, [R] glm, Remarks and examples, example 2: grouped binomial (ldose), logit and cloglog links, and the abbreviated forms
display as text _n "==== R-glm-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "ldose.dta" "https://www.stata-press.com/data/r19/ldose.dta"
if _rc file write gm26 "R-glm-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-glm-2 step 0"
capture noisily glm r ldose, family(binomial n) link(logit)
gm26_save "R-glm-2" 0 `=_rc'
display as text _n "#### R-glm-2 step 1"
capture noisily glm r ldose, family(binomial n) link(cloglog)
gm26_save "R-glm-2" 1 `=_rc'
display as text _n "#### R-glm-2 step 2"
capture noisily glm r ldose, f(b n) l(l)
gm26_save "R-glm-2" 2 `=_rc'
display as text _n "#### R-glm-2 step 3"
capture noisily glm r ldose, f(b n) l(cl)
gm26_save "R-glm-2" 3 `=_rc'

* ======================================================================
* R-glm-2tn · Stata 19 Base Reference Manual, [R] glm, Remarks and examples, technical note after example 2: factor variables with glm (beetle data)
display as text _n "==== R-glm-2tn"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "beetle.dta" "https://www.stata-press.com/data/r19/beetle.dta"
if _rc file write gm26 "R-glm-2tn" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-glm-2tn step 0"
capture noisily glm r i.beetle ldose, family(bin n) link(cloglog)
gm26_save "R-glm-2tn" 0 `=_rc'
display as text _n "#### R-glm-2tn step 1"
capture noisily glm r beetle##c.ldose, family(bin n) link(cloglog)
gm26_save "R-glm-2tn" 1 `=_rc'

* ======================================================================
* R-glm-3 · Stata 19 Base Reference Manual, [R] glm, Variance estimators, example 3: IRLS (EIM), vce(oim), vce(robust), semirobust and vce(opg) (beetle##c.ldose)
display as text _n "==== R-glm-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "beetle.dta" "https://www.stata-press.com/data/r19/beetle.dta"
if _rc file write gm26 "R-glm-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-glm-3 step 0"
capture noisily glm r beetle##c.ldose, f(bin n) l(cloglog) ltol(1e-13) irls
gm26_save "R-glm-3" 0 `=_rc'
display as text _n "#### R-glm-3 step 1"
capture noisily glm r beetle##c.ldose, f(b n) l(cl) ltol(1e-15) irls vce(oim) noheader nolog
gm26_save "R-glm-3" 1 `=_rc'
display as text _n "#### R-glm-3 step 2"
capture noisily glm r beetle##c.ldose, f(b n) l(cl) vce(robust) noheader nolog
gm26_save "R-glm-3" 2 `=_rc'
display as text _n "#### R-glm-3 step 3"
capture noisily glm r beetle##c.ldose, f(b n) l(cl) irls ltol(1e-15) vce(robust) noheader nolog
gm26_save "R-glm-3" 3 `=_rc'
display as text _n "#### R-glm-3 step 4"
capture noisily glm r beetle##c.ldose, f(b n) l(cl) vce(opg) noheader nolog
gm26_save "R-glm-3" 4 `=_rc'

* ======================================================================
* R-glm-4 · Stata 19 Base Reference Manual, [R] glm, Variance estimators, example 4: Newey-West HAC with vfactor(), gamma family with Gallant HAC
display as text _n "==== R-glm-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "idle2.dta" "https://www.stata-press.com/data/r19/idle2.dta"
if _rc file write gm26 "R-glm-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-glm-4 step 0"
capture noisily tsset time
gm26_save "R-glm-4" 0 `=_rc'
display as text _n "#### R-glm-4 step 1"
capture noisily glm usr idle, vce(hac nwest 3) vfactor(1.0714286)
gm26_save "R-glm-4" 1 `=_rc'
display as text _n "#### R-glm-4 step 2"
capture noisily glm usr idle, fam(gamma) link(log) vce(hac gallant 3)
gm26_save "R-glm-4" 2 `=_rc'

* ======================================================================
* R-logistic-1 · Stata 19 Base Reference Manual, [R] logistic, Remarks and examples, example 1 (odds ratios)
display as text _n "==== R-logistic-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "lbw.dta" "https://www.stata-press.com/data/r19/lbw.dta"
if _rc file write gm26 "R-logistic-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-logistic-1 step 0"
capture noisily logistic low age lwt i.race smoke ptl ht ui
gm26_save "R-logistic-1" 0 `=_rc'

* ======================================================================
* R-logistic-1b · Stata 19 Base Reference Manual, [R] logistic, Remarks and examples, example 1: age4 model, then logit to replay it as coefficients
display as text _n "==== R-logistic-1b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "lbw.dta" "https://www.stata-press.com/data/r19/lbw.dta"
if _rc file write gm26 "R-logistic-1b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-logistic-1b step 0"
capture noisily generate age4 = age/4
gm26_save "R-logistic-1b" 0 `=_rc'
display as text _n "#### R-logistic-1b step 1"
capture noisily logistic low age4 lwt i.race smoke ptl ht ui
gm26_save "R-logistic-1b" 1 `=_rc'
display as text _n "#### R-logistic-1b step 2"
capture noisily logit
gm26_save "R-logistic-1b" 2 `=_rc'

* ======================================================================
* R-logistic-2 · Stata 19 Base Reference Manual, [R] logistic, Remarks and examples, example 2: logistic, level(90) (replay with 90% intervals)
display as text _n "==== R-logistic-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "lbw.dta" "https://www.stata-press.com/data/r19/lbw.dta"
if _rc file write gm26 "R-logistic-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-logistic-2 step 0"
capture noisily generate age4 = age/4
gm26_save "R-logistic-2" 0 `=_rc'
display as text _n "#### R-logistic-2 step 1"
capture noisily logistic low age4 lwt i.race smoke ptl ht ui
gm26_save "R-logistic-2" 1 `=_rc'
display as text _n "#### R-logistic-2 step 2"
capture noisily logistic, level(90)
gm26_save "R-logistic-2" 2 `=_rc'

* ======================================================================
* R-logistic-3 · Stata 19 Base Reference Manual, [R] logistic, Robust estimate of variance: logistic …, vce(robust)
display as text _n "==== R-logistic-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "lbw.dta" "https://www.stata-press.com/data/r19/lbw.dta"
if _rc file write gm26 "R-logistic-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-logistic-3 step 0"
capture noisily logistic low age lwt i.race smoke ptl ht ui, vce(robust)
gm26_save "R-logistic-3" 0 `=_rc'

* ======================================================================
* R-logistic-4 · Stata 19 Base Reference Manual, [R] logistic, Robust estimate of variance: vce(cluster hospid), hospid1 data
display as text _n "==== R-logistic-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "hospid1.dta" "https://www.stata-press.com/data/r19/hospid1.dta"
if _rc file write gm26 "R-logistic-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-logistic-4 step 0"
capture noisily logistic low age lwt i.race smoke ptl ht ui, vce(cluster hospid)
gm26_save "R-logistic-4" 0 `=_rc'

* ======================================================================
* R-logistic-5 · Stata 19 Base Reference Manual, [R] logistic, Robust estimate of variance: vce(cluster hospid), hospid2 data
display as text _n "==== R-logistic-5"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "hospid2.dta" "https://www.stata-press.com/data/r19/hospid2.dta"
if _rc file write gm26 "R-logistic-5" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-logistic-5 step 0"
capture noisily logistic low age lwt i.race smoke ptl ht ui, vce(cluster hospid)
gm26_save "R-logistic-5" 0 `=_rc'

* ======================================================================
* R-logit-1 · Stata 19 Base Reference Manual, [R] logit, Remarks and examples, example 1
display as text _n "==== R-logit-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-logit-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-logit-1 step 0"
capture noisily keep make mpg weight foreign
gm26_save "R-logit-1" 0 `=_rc'
display as text _n "#### R-logit-1 step 1"
capture noisily logit foreign weight mpg
gm26_save "R-logit-1" 1 `=_rc'

* ======================================================================
* R-logit-2rep · Stata 19 Base Reference Manual, [R] logit, Model identification, example 2: logit foreign b3.repair (1.repair predicts failure perfectly)
display as text _n "==== R-logit-2rep"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "repair.dta" "https://www.stata-press.com/data/r19/repair.dta"
if _rc file write gm26 "R-logit-2rep" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-logit-2rep step 0"
capture noisily tabulate foreign repair
gm26_save "R-logit-2rep" 0 `=_rc'
display as text _n "#### R-logit-2rep step 1"
capture noisily logit foreign b3.repair
gm26_save "R-logit-2rep" 1 `=_rc'

* ======================================================================
* R-logit-post-1 · Stata 19 Base Reference Manual, [R] logit postestimation, Remarks and examples, example 1 (predict after perfect prediction: default, rules, asif)
display as text _n "==== R-logit-post-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "repair.dta" "https://www.stata-press.com/data/r19/repair.dta"
if _rc file write gm26 "R-logit-post-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-logit-post-1 step 0"
capture noisily logit foreign b3.repair
gm26_save "R-logit-post-1" 0 `=_rc'
display as text _n "#### R-logit-post-1 step 1"
capture noisily predict p
gm26_save "R-logit-post-1" 1 `=_rc'
display as text _n "#### R-logit-post-1 step 2"
capture noisily summarize foreign p
gm26_save "R-logit-post-1" 2 `=_rc'
display as text _n "#### R-logit-post-1 step 3"
capture noisily predict p2, rules
gm26_save "R-logit-post-1" 3 `=_rc'
display as text _n "#### R-logit-post-1 step 4"
capture noisily predict p3, asif
gm26_save "R-logit-post-1" 4 `=_rc'
display as text _n "#### R-logit-post-1 step 5"
capture noisily summarize foreign p p2 p3
gm26_save "R-logit-post-1" 5 `=_rc'

* ======================================================================
* R-logit-tn2 · Stata 19 Base Reference Manual, [R] logit, Model identification, technical note on "completely determined" outcomes (logitxmpl: covariate pattern and collinearity)
display as text _n "==== R-logit-tn2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "logitxmpl.dta" "https://www.stata-press.com/data/r19/logitxmpl.dta"
if _rc file write gm26 "R-logit-tn2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-logit-tn2 step 0"
capture noisily logit y x1 x2
gm26_save "R-logit-tn2" 0 `=_rc'
display as text _n "#### R-logit-tn2 step 1"
capture noisily egen pattern = group(x1 x2)
gm26_save "R-logit-tn2" 1 `=_rc'
display as text _n "#### R-logit-tn2 step 2"
capture noisily logit y x1 x2 if pattern != 1, nolog
gm26_save "R-logit-tn2" 2 `=_rc'
display as text _n "#### R-logit-tn2 step 3"
capture noisily logit y x1, nolog
gm26_save "R-logit-tn2" 3 `=_rc'
display as text _n "#### R-logit-tn2 step 4"
capture noisily logit y x1 if pattern != 1, nolog
gm26_save "R-logit-tn2" 4 `=_rc'

* ======================================================================
* R-margins-1 · Stata 19 Base Reference Manual, [R] margins, Remarks and examples, example 1: A simple case after regress
display as text _n "==== R-margins-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "margex.dta" "https://www.stata-press.com/data/r19/margex.dta"
if _rc file write gm26 "R-margins-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-margins-1 step 0"
capture noisily regress y i.sex i.group
gm26_save "R-margins-1" 0 `=_rc'
display as text _n "#### R-margins-1 step 1"
capture noisily margins sex
gm26_save "R-margins-1" 1 `=_rc'

* ======================================================================
* R-margins-16 · Stata 19 Base Reference Manual, [R] margins, Remarks and examples, examples 16 and 17: Average marginal effects, margins, dydx(treatment) and dydx(*)
display as text _n "==== R-margins-16"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "margex.dta" "https://www.stata-press.com/data/r19/margex.dta"
if _rc file write gm26 "R-margins-16" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-margins-16 step 0"
capture noisily logistic outcome treatment##group age c.age#c.age treatment#c.age
gm26_save "R-margins-16" 0 `=_rc'
display as text _n "#### R-margins-16 step 1"
capture noisily margins, dydx(treatment)
gm26_save "R-margins-16" 1 `=_rc'
display as text _n "#### R-margins-16 step 2"
capture noisily margins, dydx(*)
gm26_save "R-margins-16" 2 `=_rc'

* ======================================================================
* R-margins-17 · Stata 19 Base Reference Manual, [R] margins, Remarks and examples, example 18 (marginal effect of treatment by group at age = 20, 30, …, 60)
display as text _n "==== R-margins-17"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "margex.dta" "https://www.stata-press.com/data/r19/margex.dta"
if _rc file write gm26 "R-margins-17" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-margins-17 step 0"
capture noisily logistic outcome treatment##group age c.age#c.age treatment#c.age
gm26_save "R-margins-17" 0 `=_rc'
display as text _n "#### R-margins-17 step 1"
capture noisily margins group, dydx(treatment) at(age=(20(10)60))
gm26_save "R-margins-17" 1 `=_rc'
display as text _n "#### R-margins-17 step 2"
capture noisily margins, at(age=(30(5)50))
gm26_save "R-margins-17" 2 `=_rc'

* ======================================================================
* R-margins-2 · Stata 19 Base Reference Manual, [R] margins, Remarks and examples, example 2: A simple case after logistic
display as text _n "==== R-margins-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "margex.dta" "https://www.stata-press.com/data/r19/margex.dta"
if _rc file write gm26 "R-margins-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-margins-2 step 0"
capture noisily logistic outcome i.sex i.group
gm26_save "R-margins-2" 0 `=_rc'
display as text _n "#### R-margins-2 step 1"
capture noisily margins sex
gm26_save "R-margins-2" 1 `=_rc'

* ======================================================================
* R-margins-3 · Stata 19 Base Reference Manual, [R] margins, Remarks and examples, example 3: Average response versus response at average (atmeans)
display as text _n "==== R-margins-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "margex.dta" "https://www.stata-press.com/data/r19/margex.dta"
if _rc file write gm26 "R-margins-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-margins-3 step 0"
capture noisily logistic outcome i.sex i.group
gm26_save "R-margins-3" 0 `=_rc'
display as text _n "#### R-margins-3 step 1"
capture noisily margins sex
gm26_save "R-margins-3" 1 `=_rc'
display as text _n "#### R-margins-3 step 2"
capture noisily margins sex, atmeans
gm26_save "R-margins-3" 2 `=_rc'

* ======================================================================
* R-margins-4 · Stata 19 Base Reference Manual, [R] margins, Remarks and examples, example 4: Multiple margins from one command (margins sex group)
display as text _n "==== R-margins-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "margex.dta" "https://www.stata-press.com/data/r19/margex.dta"
if _rc file write gm26 "R-margins-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-margins-4 step 0"
capture noisily logistic outcome i.sex i.group
gm26_save "R-margins-4" 0 `=_rc'
display as text _n "#### R-margins-4 step 1"
capture noisily margins sex group
gm26_save "R-margins-4" 1 `=_rc'

* ======================================================================
* R-margins-5 · Stata 19 Base Reference Manual, [R] margins, Remarks and examples, example 5: Margins with interaction terms
display as text _n "==== R-margins-5"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "margex.dta" "https://www.stata-press.com/data/r19/margex.dta"
if _rc file write gm26 "R-margins-5" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-margins-5 step 0"
capture noisily logistic outcome i.sex i.group sex#group
gm26_save "R-margins-5" 0 `=_rc'
display as text _n "#### R-margins-5 step 1"
capture noisily margins sex group
gm26_save "R-margins-5" 1 `=_rc'

* ======================================================================
* R-margins-6 · Stata 19 Base Reference Manual, [R] margins, Remarks and examples, example 6: Margins with continuous variables
display as text _n "==== R-margins-6"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "margex.dta" "https://www.stata-press.com/data/r19/margex.dta"
if _rc file write gm26 "R-margins-6" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-margins-6 step 0"
capture noisily logistic outcome i.sex i.group sex#group age
gm26_save "R-margins-6" 0 `=_rc'
display as text _n "#### R-margins-6 step 1"
capture noisily margins sex group
gm26_save "R-margins-6" 1 `=_rc'

* ======================================================================
* R-margins-7 · Stata 19 Base Reference Manual, [R] margins, Remarks and examples, example 7: Margins of continuous variables, margins, at(age=40)
display as text _n "==== R-margins-7"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "margex.dta" "https://www.stata-press.com/data/r19/margex.dta"
if _rc file write gm26 "R-margins-7" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-margins-7 step 0"
capture noisily logistic outcome i.sex i.group sex#group age
gm26_save "R-margins-7" 0 `=_rc'
display as text _n "#### R-margins-7 step 1"
capture noisily margins, at(age=40)
gm26_save "R-margins-7" 1 `=_rc'

* ======================================================================
* R-margins-8 · Stata 19 Base Reference Manual, [R] margins, Remarks and examples, example 8: Margins of interactions (margins sex#group)
display as text _n "==== R-margins-8"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "margex.dta" "https://www.stata-press.com/data/r19/margex.dta"
if _rc file write gm26 "R-margins-8" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-margins-8 step 0"
capture noisily logistic outcome i.sex i.group sex#group age
gm26_save "R-margins-8" 0 `=_rc'
display as text _n "#### R-margins-8 step 1"
capture noisily margins sex#group
gm26_save "R-margins-8" 1 `=_rc'

* ======================================================================
* R-margins-9 · Stata 19 Base Reference Manual, [R] margins, Remarks and examples, example 9: Decomposing margins, margins if sex==0 / if sex==1, at(sex=(0 1))
display as text _n "==== R-margins-9"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "margex.dta" "https://www.stata-press.com/data/r19/margex.dta"
if _rc file write gm26 "R-margins-9" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-margins-9 step 0"
capture noisily logistic outcome i.sex i.group sex#group age
gm26_save "R-margins-9" 0 `=_rc'
display as text _n "#### R-margins-9 step 1"
capture noisily margins if sex==0, at(sex=(0 1))
gm26_save "R-margins-9" 1 `=_rc'
display as text _n "#### R-margins-9 step 2"
capture noisily margins if sex==1, at(sex=(0 1))
gm26_save "R-margins-9" 2 `=_rc'

* ======================================================================
* R-mlogit-1 · Stata 19 Base Reference Manual, [R] mlogit, Remarks and examples, example 1: A first example
display as text _n "==== R-mlogit-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "sysdsn1.dta" "https://www.stata-press.com/data/r19/sysdsn1.dta"
if _rc file write gm26 "R-mlogit-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-mlogit-1 step 0"
capture noisily tabulate insure nonwhite, chi2 col
gm26_save "R-mlogit-1" 0 `=_rc'
display as text _n "#### R-mlogit-1 step 1"
capture noisily mlogit insure nonwhite
gm26_save "R-mlogit-1" 1 `=_rc'

* ======================================================================
* R-mlogit-2 · Stata 19 Base Reference Manual, [R] mlogit, Remarks and examples, example 2: Specifying the base outcome, base(2)
display as text _n "==== R-mlogit-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "sysdsn1.dta" "https://www.stata-press.com/data/r19/sysdsn1.dta"
if _rc file write gm26 "R-mlogit-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-mlogit-2 step 0"
capture noisily mlogit insure nonwhite, base(2)
gm26_save "R-mlogit-2" 0 `=_rc'

* ======================================================================
* R-mlogit-3 · Stata 19 Base Reference Manual, [R] mlogit, Remarks and examples, example 3: Displaying relative-risk ratios (mlogit, rrr)
display as text _n "==== R-mlogit-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "sysdsn1.dta" "https://www.stata-press.com/data/r19/sysdsn1.dta"
if _rc file write gm26 "R-mlogit-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-mlogit-3 step 0"
capture noisily mlogit insure nonwhite, base(2)
gm26_save "R-mlogit-3" 0 `=_rc'
display as text _n "#### R-mlogit-3 step 1"
capture noisily mlogit, rrr
gm26_save "R-mlogit-3" 1 `=_rc'

* ======================================================================
* R-mlogit-4 · Stata 19 Base Reference Manual, [R] mlogit, Remarks and examples, example 4: Model with continuous and multiple categorical variables
display as text _n "==== R-mlogit-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "sysdsn1.dta" "https://www.stata-press.com/data/r19/sysdsn1.dta"
if _rc file write gm26 "R-mlogit-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-mlogit-4 step 0"
capture noisily mlogit insure age male nonwhite i.site
gm26_save "R-mlogit-4" 0 `=_rc'

* ======================================================================
* R-mlogit-5 · Stata 19 Base Reference Manual, [R] mlogit, Fitting constrained models, example 5: test [Uninsure], constraint, mlogit …, constraints(1), lrtest
display as text _n "==== R-mlogit-5"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "sysdsn1.dta" "https://www.stata-press.com/data/r19/sysdsn1.dta"
if _rc file write gm26 "R-mlogit-5" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-mlogit-5 step 0"
capture noisily mlogit insure age male nonwhite i.site
gm26_save "R-mlogit-5" 0 `=_rc'
display as text _n "#### R-mlogit-5 step 1"
capture noisily test [Uninsure]
gm26_save "R-mlogit-5" 1 `=_rc'
display as text _n "#### R-mlogit-5 step 2"
capture noisily estimates store unconstrained
gm26_save "R-mlogit-5" 2 `=_rc'
display as text _n "#### R-mlogit-5 step 3"
capture noisily constraint 1 [Uninsure]
gm26_save "R-mlogit-5" 3 `=_rc'
display as text _n "#### R-mlogit-5 step 4"
capture noisily mlogit insure age male nonwhite i.site, constraints(1)
gm26_save "R-mlogit-5" 4 `=_rc'
display as text _n "#### R-mlogit-5 step 5"
capture noisily lrtest unconstrained .
gm26_save "R-mlogit-5" 5 `=_rc'

* ======================================================================
* R-nbreg-1a · Stata 19 Base Reference Manual, [R] nbreg, Remarks and examples (nbreg): poisson deaths i.cohort, offset(logexp)
display as text _n "==== R-nbreg-1a"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "rod93.dta" "https://www.stata-press.com/data/r19/rod93.dta"
if _rc file write gm26 "R-nbreg-1a" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-nbreg-1a step 0"
capture noisily generate logexp = ln(exposure)
gm26_save "R-nbreg-1a" 0 `=_rc'
display as text _n "#### R-nbreg-1a step 1"
capture noisily poisson deaths i.cohort, offset(logexp)
gm26_save "R-nbreg-1a" 1 `=_rc'

* ======================================================================
* R-nbreg-1b · Stata 19 Base Reference Manual, [R] nbreg, Remarks and examples (nbreg): estat gof after the Poisson model
display as text _n "==== R-nbreg-1b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "rod93.dta" "https://www.stata-press.com/data/r19/rod93.dta"
if _rc file write gm26 "R-nbreg-1b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-nbreg-1b step 0"
capture noisily generate logexp = ln(exposure)
gm26_save "R-nbreg-1b" 0 `=_rc'
display as text _n "#### R-nbreg-1b step 1"
capture noisily poisson deaths i.cohort, offset(logexp)
gm26_save "R-nbreg-1b" 1 `=_rc'
display as text _n "#### R-nbreg-1b step 2"
capture noisily estat gof
gm26_save "R-nbreg-1b" 2 `=_rc'

* ======================================================================
* R-nbreg-1c · Stata 19 Base Reference Manual, [R] nbreg, Remarks and examples (nbreg): nbreg deaths i.cohort, offset(logexp)
display as text _n "==== R-nbreg-1c"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "rod93.dta" "https://www.stata-press.com/data/r19/rod93.dta"
if _rc file write gm26 "R-nbreg-1c" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-nbreg-1c step 0"
capture noisily generate logexp = ln(exposure)
gm26_save "R-nbreg-1c" 0 `=_rc'
display as text _n "#### R-nbreg-1c step 1"
capture noisily nbreg deaths i.cohort, offset(logexp) nolog
gm26_save "R-nbreg-1c" 1 `=_rc'

* ======================================================================
* R-nbreg-2 · Stata 19 Base Reference Manual, [R] nbreg, Remarks and examples (gnbreg): gnbreg deaths age_mos, lnalpha(i.cohort) offset(logexp); test 2.cohort 3.cohort
display as text _n "==== R-nbreg-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "rod93.dta" "https://www.stata-press.com/data/r19/rod93.dta"
if _rc file write gm26 "R-nbreg-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-nbreg-2 step 0"
capture noisily generate logexp = ln(exposure)
gm26_save "R-nbreg-2" 0 `=_rc'
display as text _n "#### R-nbreg-2 step 1"
capture noisily gnbreg deaths age_mos, lnalpha(i.cohort) offset(logexp)
gm26_save "R-nbreg-2" 1 `=_rc'
display as text _n "#### R-nbreg-2 step 2"
capture noisily test 2.cohort 3.cohort
gm26_save "R-nbreg-2" 2 `=_rc'

* ======================================================================
* R-ologit-1 · Stata 19 Base Reference Manual, [R] ologit, Remarks and examples, example 1
display as text _n "==== R-ologit-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "fullauto.dta" "https://www.stata-press.com/data/r19/fullauto.dta"
if _rc file write gm26 "R-ologit-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ologit-1 step 0"
capture noisily tabulate rep77 foreign, chi2
gm26_save "R-ologit-1" 0 `=_rc'
display as text _n "#### R-ologit-1 step 1"
capture noisily ologit rep77 foreign
gm26_save "R-ologit-1" 1 `=_rc'

* ======================================================================
* R-ologit-2 · Stata 19 Base Reference Manual, [R] ologit, Remarks and examples, example 2
display as text _n "==== R-ologit-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "fullauto.dta" "https://www.stata-press.com/data/r19/fullauto.dta"
if _rc file write gm26 "R-ologit-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-ologit-2 step 0"
capture noisily ologit rep77 foreign length mpg
gm26_save "R-ologit-2" 0 `=_rc'

* ======================================================================
* R-oprobit-1 · Stata 19 Base Reference Manual, [R] oprobit, Remarks and examples, example 1
display as text _n "==== R-oprobit-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "fullauto.dta" "https://www.stata-press.com/data/r19/fullauto.dta"
if _rc file write gm26 "R-oprobit-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-oprobit-1 step 0"
capture noisily oprobit rep77 foreign length mpg
gm26_save "R-oprobit-1" 0 `=_rc'

* ======================================================================
* R-poisson-1 · Stata 19 Base Reference Manual, [R] poisson, Remarks and examples, example 1: poisson injuries XYZowned, exposure(n) irr
display as text _n "==== R-poisson-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "airline.dta" "https://www.stata-press.com/data/r19/airline.dta"
if _rc file write gm26 "R-poisson-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-poisson-1 step 0"
capture noisily poisson injuries XYZowned, exposure(n) irr
gm26_save "R-poisson-1" 0 `=_rc'

* ======================================================================
* R-poisson-1tn · Stata 19 Base Reference Manual, [R] poisson, Remarks and examples, technical note after example 1: ln(n) as a covariate
display as text _n "==== R-poisson-1tn"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "airline.dta" "https://www.stata-press.com/data/r19/airline.dta"
if _rc file write gm26 "R-poisson-1tn" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-poisson-1tn step 0"
capture noisily generate lnN=ln(n)
gm26_save "R-poisson-1tn" 0 `=_rc'
display as text _n "#### R-poisson-1tn step 1"
capture noisily poisson injuries XYZowned lnN
gm26_save "R-poisson-1tn" 1 `=_rc'

* ======================================================================
* R-poisson-2 · Stata 19 Base Reference Manual, [R] poisson, Remarks and examples, example 2: poisson deaths smokes i.agecat, exposure(pyears) irr
display as text _n "==== R-poisson-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "dollhill3.dta" "https://www.stata-press.com/data/r19/dollhill3.dta"
if _rc file write gm26 "R-poisson-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-poisson-2 step 0"
capture noisily poisson deaths smokes i.agecat, exposure(pyears) irr
gm26_save "R-poisson-2" 0 `=_rc'

* ======================================================================
* R-probit-1 · Stata 19 Base Reference Manual, [R] probit, Remarks and examples, example 1
display as text _n "==== R-probit-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-probit-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-probit-1 step 0"
capture noisily keep make mpg weight foreign
gm26_save "R-probit-1" 0 `=_rc'
display as text _n "#### R-probit-1 step 1"
capture noisily probit foreign weight mpg
gm26_save "R-probit-1" 1 `=_rc'

* ======================================================================
* R-probit-2 · Stata 19 Base Reference Manual, [R] probit, Robust standard errors, example 2: probit …, vce(robust)
display as text _n "==== R-probit-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-probit-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-probit-2 step 0"
capture noisily keep make mpg weight foreign
gm26_save "R-probit-2" 0 `=_rc'
display as text _n "#### R-probit-2 step 1"
capture noisily probit foreign weight mpg, vce(robust) nolog
gm26_save "R-probit-2" 1 `=_rc'

* ======================================================================
* R-probit-3a · Stata 19 Base Reference Manual, [R] probit, Robust standard errors, example 3: probit union … south##c.year
display as text _n "==== R-probit-3a"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "union.dta" "https://www.stata-press.com/data/r19/union.dta"
if _rc file write gm26 "R-probit-3a" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-probit-3a step 0"
capture noisily probit union age grade not_smsa south##c.year
gm26_save "R-probit-3a" 0 `=_rc'

* ======================================================================
* R-probit-3b · Stata 19 Base Reference Manual, [R] probit, Robust standard errors, example 3: vce(cluster id)
display as text _n "==== R-probit-3b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "union.dta" "https://www.stata-press.com/data/r19/union.dta"
if _rc file write gm26 "R-probit-3b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-probit-3b step 0"
capture noisily probit union age grade not_smsa south##c.year, vce(cluster id)
gm26_save "R-probit-3b" 0 `=_rc'

* ======================================================================
* R-probit-3c · Stata 19 Base Reference Manual, [R] probit, Robust standard errors, example 3: xtprobit …, pa (comparison model)
display as text _n "==== R-probit-3c"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "union.dta" "https://www.stata-press.com/data/r19/union.dta"
if _rc file write gm26 "R-probit-3c" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-probit-3c step 0"
capture noisily xtprobit union age grade not_smsa south##c.year, pa
gm26_save "R-probit-3c" 0 `=_rc'

* ======================================================================
* R-probit-4 · Stata 19 Base Reference Manual, [R] probit, Model identification, example 4: probit foreign b3.repair
display as text _n "==== R-probit-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "repair.dta" "https://www.stata-press.com/data/r19/repair.dta"
if _rc file write gm26 "R-probit-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-probit-4 step 0"
capture noisily probit foreign b3.repair
gm26_save "R-probit-4" 0 `=_rc'

* ======================================================================
* R-regress-1 · Stata 19 Base Reference Manual, [R] regress, Remarks and examples, example 1: Basic linear regression
display as text _n "==== R-regress-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-regress-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-regress-1 step 0"
capture noisily regress mpg weight foreign
gm26_save "R-regress-1" 0 `=_rc'

* ======================================================================
* R-regress-2 · Stata 19 Base Reference Manual, [R] regress, Remarks and examples, example 2: Transforming the dependent variable
display as text _n "==== R-regress-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-regress-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-regress-2 step 0"
capture noisily generate gp100m = 100/mpg
gm26_save "R-regress-2" 0 `=_rc'
display as text _n "#### R-regress-2 step 1"
capture noisily regress gp100m weight foreign
gm26_save "R-regress-2" 1 `=_rc'

* ======================================================================
* R-regress-3 · Stata 19 Base Reference Manual, [R] regress, Remarks and examples, example 3: Obtaining beta coefficients (replay with regress, beta)
display as text _n "==== R-regress-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-regress-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-regress-3 step 0"
capture noisily generate gp100m = 100/mpg
gm26_save "R-regress-3" 0 `=_rc'
display as text _n "#### R-regress-3 step 1"
capture noisily regress gp100m weight foreign
gm26_save "R-regress-3" 1 `=_rc'
display as text _n "#### R-regress-3 step 2"
capture noisily regress, beta
gm26_save "R-regress-3" 2 `=_rc'

* ======================================================================
* R-regress-4a · Stata 19 Base Reference Manual, [R] regress, Remarks and examples, example 4: Suppressing the constant term (noconstant)
display as text _n "==== R-regress-4a"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-regress-4a" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-regress-4a step 0"
capture noisily regress weight length, noconstant
gm26_save "R-regress-4a" 0 `=_rc'

* ======================================================================
* R-regress-4b · Stata 19 Base Reference Manual, [R] regress, Remarks and examples, example 4: bn.foreign with hascons, and the technical note refitting it with noconstant
display as text _n "==== R-regress-4b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-regress-4b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-regress-4b step 0"
capture noisily regress weight length bn.foreign, hascons
gm26_save "R-regress-4b" 0 `=_rc'
display as text _n "#### R-regress-4b step 1"
capture noisily regress weight length bn.foreign, noconstant
gm26_save "R-regress-4b" 1 `=_rc'

* ======================================================================
* R-regress-4c · Stata 19 Base Reference Manual, [R] regress, Remarks and examples, example 4, technical note: regress weight length, hascons (option hascons false)
display as text _n "==== R-regress-4c"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-regress-4c" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-regress-4c step 0"
capture noisily regress weight length, hascons
gm26_save "R-regress-4c" 0 `=_rc'

* ======================================================================
* R-regress-4d · Stata 19 Base Reference Manual, [R] regress, Remarks and examples, example 4, technical note: regress weight length bn.foreign (1.foreign omitted because of collinearity)
display as text _n "==== R-regress-4d"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-regress-4d" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-regress-4d step 0"
capture noisily regress weight length bn.foreign
gm26_save "R-regress-4d" 0 `=_rc'

* ======================================================================
* R-regress-5 · Stata 19 Base Reference Manual, [R] regress, Remarks and examples, example 5: Heteroskedasticity and robust standard errors
display as text _n "==== R-regress-5"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-regress-5" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-regress-5 step 0"
capture noisily generate gpmw = ((1/mpg)/weight)*100*1000
gm26_save "R-regress-5" 0 `=_rc'
display as text _n "#### R-regress-5 step 1"
capture noisily summarize gpmw
gm26_save "R-regress-5" 1 `=_rc'
display as text _n "#### R-regress-5 step 2"
capture noisily regress gpmw foreign
gm26_save "R-regress-5" 2 `=_rc'
display as text _n "#### R-regress-5 step 3"
capture noisily regress gpmw foreign, vce(robust)
gm26_save "R-regress-5" 3 `=_rc'

* ======================================================================
* R-regress-5b · Stata 19 Base Reference Manual, [R] regress, Remarks and examples, example 5: tabulate foreign, summarize(gpmw)
display as text _n "==== R-regress-5b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-regress-5b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-regress-5b step 0"
capture noisily generate gpmw = ((1/mpg)/weight)*100*1000
gm26_save "R-regress-5b" 0 `=_rc'
display as text _n "#### R-regress-5b step 1"
capture noisily tabulate foreign, summarize(gpmw)
gm26_save "R-regress-5b" 1 `=_rc'

* ======================================================================
* R-regress-6 · Stata 19 Base Reference Manual, [R] regress, Remarks and examples, example 6: Alternative robust standard errors (vce(hc2), vce(hc3))
display as text _n "==== R-regress-6"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-regress-6" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-regress-6 step 0"
capture noisily generate gpmw = ((1/mpg)/weight)*100*1000
gm26_save "R-regress-6" 0 `=_rc'
display as text _n "#### R-regress-6 step 1"
capture noisily regress gpmw foreign, vce(hc2)
gm26_save "R-regress-6" 1 `=_rc'
display as text _n "#### R-regress-6 step 2"
capture noisily regress gpmw foreign, vce(hc3)
gm26_save "R-regress-6" 2 `=_rc'

* ======================================================================
* R-regress-7a · Stata 19 Base Reference Manual, [R] regress, Remarks and examples, example 7: Standard errors for clustered data (regress and vce(cluster id))
display as text _n "==== R-regress-7a"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "regsmpl.dta" "https://www.stata-press.com/data/r19/regsmpl.dta"
if _rc file write gm26 "R-regress-7a" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-regress-7a step 0"
capture noisily regress ln_wage age c.age#c.age tenure
gm26_save "R-regress-7a" 0 `=_rc'
display as text _n "#### R-regress-7a step 1"
capture noisily regress ln_wage age c.age#c.age tenure, vce(cluster id)
gm26_save "R-regress-7a" 1 `=_rc'

* ======================================================================
* R-regress-7b · Stata 19 Base Reference Manual, [R] regress, Remarks and examples, example 7: xtreg, re / xtreg, fe and hausman
display as text _n "==== R-regress-7b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "regsmpl.dta" "https://www.stata-press.com/data/r19/regsmpl.dta"
if _rc file write gm26 "R-regress-7b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-regress-7b step 0"
capture noisily xtreg ln_wage age c.age#c.age tenure, re
gm26_save "R-regress-7b" 0 `=_rc'
display as text _n "#### R-regress-7b step 1"
capture noisily estimates store random
gm26_save "R-regress-7b" 1 `=_rc'
display as text _n "#### R-regress-7b step 2"
capture noisily xtreg ln_wage age c.age#c.age tenure, fe
gm26_save "R-regress-7b" 2 `=_rc'
display as text _n "#### R-regress-7b step 3"
capture noisily hausman . random
gm26_save "R-regress-7b" 3 `=_rc'

* ======================================================================
* R-regress-7c · Stata 19 Base Reference Manual, [R] regress, Remarks and examples, example 7: multiway clustering, vce(cluster idcode grade) clustertable
display as text _n "==== R-regress-7c"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "regsmpl.dta" "https://www.stata-press.com/data/r19/regsmpl.dta"
if _rc file write gm26 "R-regress-7c" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-regress-7c step 0"
capture noisily regress ln_wage age c.age#c.age tenure, vce(cluster idcode grade) clustertable
gm26_save "R-regress-7c" 0 `=_rc'

* ======================================================================
* R-regress-8 · Stata 19 Base Reference Manual, [R] regress, Remarks and examples, example 8: Using means as regression variables (aweight, i.region)
display as text _n "==== R-regress-8"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "census9.dta" "https://www.stata-press.com/data/r19/census9.dta"
if _rc file write gm26 "R-regress-8" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-regress-8 step 0"
capture noisily regress drate medage i.region [aweight=pop]
gm26_save "R-regress-8" 0 `=_rc'

* ======================================================================
* R-regress-8b · Stata 19 Base Reference Manual, [R] regress, Remarks and examples, example 8: testparm i.region
display as text _n "==== R-regress-8b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "census9.dta" "https://www.stata-press.com/data/r19/census9.dta"
if _rc file write gm26 "R-regress-8b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-regress-8b step 0"
capture noisily regress drate medage i.region [aweight=pop]
gm26_save "R-regress-8b" 0 `=_rc'
display as text _n "#### R-regress-8b step 1"
capture noisily testparm i.region
gm26_save "R-regress-8b" 1 `=_rc'

* ======================================================================
* R-regress-post-1 · Stata 19 Base Reference Manual, [R] regress postestimation, Remarks and examples, example 1: predict pmpg, summarize pmpg mpg
display as text _n "==== R-regress-post-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-regress-post-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-regress-post-1 step 0"
capture noisily regress mpg weight foreign
gm26_save "R-regress-post-1" 0 `=_rc'
display as text _n "#### R-regress-post-1 step 1"
capture noisily predict pmpg
gm26_save "R-regress-post-1" 1 `=_rc'
display as text _n "#### R-regress-post-1 step 2"
capture noisily summarize pmpg mpg
gm26_save "R-regress-post-1" 2 `=_rc'

* ======================================================================
* R-regress-post-10 · Stata 19 Base Reference Manual, [R] regress postestimation, Remarks and examples, example 10: estat ovtest, estat hettest, estat szroeter and estat imtest
display as text _n "==== R-regress-post-10"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-regress-post-10" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-regress-post-10 step 0"
capture noisily regress price weight foreign##c.mpg
gm26_save "R-regress-post-10" 0 `=_rc'
display as text _n "#### R-regress-post-10 step 1"
capture noisily estat ovtest
gm26_save "R-regress-post-10" 1 `=_rc'
display as text _n "#### R-regress-post-10 step 2"
capture noisily estat hettest
gm26_save "R-regress-post-10" 2 `=_rc'
display as text _n "#### R-regress-post-10 step 3"
capture noisily estat hettest, rhs mtest(bonf)
gm26_save "R-regress-post-10" 3 `=_rc'
display as text _n "#### R-regress-post-10 step 4"
capture noisily estat szroeter, rhs mtest(holm)
gm26_save "R-regress-post-10" 4 `=_rc'
display as text _n "#### R-regress-post-10 step 5"
capture noisily estat imtest
gm26_save "R-regress-post-10" 5 `=_rc'

* ======================================================================
* R-regress-post-11 · Stata 19 Base Reference Manual, [R] regress postestimation, Remarks and examples, example 11: estat vif
display as text _n "==== R-regress-post-11"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "R-regress-post-11" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-regress-post-11 step 0"
capture noisily regress price mpg rep78 trunk headroom length turn displ gear_ratio
gm26_save "R-regress-post-11" 0 `=_rc'
display as text _n "#### R-regress-post-11 step 1"
capture noisily estat vif
gm26_save "R-regress-post-11" 1 `=_rc'

* ======================================================================
* R-regress-post-12a · Stata 19 Base Reference Manual, [R] regress postestimation, Remarks and examples, example 12: estat vif, with strong evidence of multicollinearity (first model)
display as text _n "==== R-regress-post-12a"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "bodyfat.dta" "https://www.stata-press.com/data/r19/bodyfat.dta"
if _rc file write gm26 "R-regress-post-12a" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-regress-post-12a step 0"
capture noisily regress bodyfat tricep thigh midarm
gm26_save "R-regress-post-12a" 0 `=_rc'
display as text _n "#### R-regress-post-12a step 1"
capture noisily estat vif
gm26_save "R-regress-post-12a" 1 `=_rc'

* ======================================================================
* R-regress-post-12b · Stata 19 Base Reference Manual, [R] regress postestimation, Remarks and examples, example 12: correlate, then the model without triceps and its estat vif
display as text _n "==== R-regress-post-12b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "bodyfat.dta" "https://www.stata-press.com/data/r19/bodyfat.dta"
if _rc file write gm26 "R-regress-post-12b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-regress-post-12b step 0"
capture noisily correlate triceps thigh midarm
gm26_save "R-regress-post-12b" 0 `=_rc'
display as text _n "#### R-regress-post-12b step 1"
capture noisily regress bodyfat thigh midarm
gm26_save "R-regress-post-12b" 1 `=_rc'
display as text _n "#### R-regress-post-12b step 2"
capture noisily estat vif
gm26_save "R-regress-post-12b" 2 `=_rc'

* ======================================================================
* R-regress-post-13 · Stata 19 Base Reference Manual, [R] regress postestimation, Remarks and examples, example 13: estat vif and estat vif, uncentered
display as text _n "==== R-regress-post-13"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "extreme_collin.dta" "https://www.stata-press.com/data/r19/extreme_collin.dta"
if _rc file write gm26 "R-regress-post-13" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-regress-post-13 step 0"
capture noisily regress y one x z
gm26_save "R-regress-post-13" 0 `=_rc'
display as text _n "#### R-regress-post-13 step 1"
capture noisily estat vif
gm26_save "R-regress-post-13" 1 `=_rc'
display as text _n "#### R-regress-post-13 step 2"
capture noisily estat vif, uncentered
gm26_save "R-regress-post-13" 2 `=_rc'

* ======================================================================
* R-regress-post-14a · Stata 19 Base Reference Manual, [R] regress postestimation, Remarks and examples, example 14: regress bwt smoke i.race
display as text _n "==== R-regress-post-14a"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "lbw.dta" "https://www.stata-press.com/data/r19/lbw.dta"
if _rc file write gm26 "R-regress-post-14a" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-regress-post-14a step 0"
capture noisily regress bwt smoke i.race
gm26_save "R-regress-post-14a" 0 `=_rc'

* ======================================================================
* R-regress-post-14b · Stata 19 Base Reference Manual, [R] regress postestimation, Remarks and examples, example 14: estat esize and estat esize, omega
display as text _n "==== R-regress-post-14b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "lbw.dta" "https://www.stata-press.com/data/r19/lbw.dta"
if _rc file write gm26 "R-regress-post-14b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-regress-post-14b step 0"
capture noisily regress bwt smoke i.race
gm26_save "R-regress-post-14b" 0 `=_rc'
display as text _n "#### R-regress-post-14b step 1"
capture noisily estat esize
gm26_save "R-regress-post-14b" 1 `=_rc'
display as text _n "#### R-regress-post-14b step 2"
capture noisily estat esize, omega
gm26_save "R-regress-post-14b" 2 `=_rc'

* ======================================================================
* R-test-1 · Stata 19 Base Reference Manual, [R] test, Remarks and examples, examples 1–7 (census3: regress brate medage c.medage#c.medage i.region)
display as text _n "==== R-test-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "census3.dta" "https://www.stata-press.com/data/r19/census3.dta"
if _rc file write gm26 "R-test-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### R-test-1 step 0"
capture noisily regress brate medage c.medage#c.medage i.region
gm26_save "R-test-1" 0 `=_rc'
display as text _n "#### R-test-1 step 1"
capture noisily test 3.region=0
gm26_save "R-test-1" 1 `=_rc'
display as text _n "#### R-test-1 step 2"
capture noisily test 2.region=21
gm26_save "R-test-1" 2 `=_rc'
display as text _n "#### R-test-1 step 3"
capture noisily test 2.region=4.region
gm26_save "R-test-1" 3 `=_rc'
display as text _n "#### R-test-1 step 4"
capture noisily test 2*(2.region-3*(3.region-4.region))=3.region+2.region+6*(4.region-3.region)
gm26_save "R-test-1" 4 `=_rc'
display as text _n "#### R-test-1 step 5"
capture noisily test (2.region=0) (3.region=0) (4.region=0)
gm26_save "R-test-1" 5 `=_rc'
display as text _n "#### R-test-1 step 6"
capture noisily test 2.region=3.region=4.region=0
gm26_save "R-test-1" 6 `=_rc'
display as text _n "#### R-test-1 step 7"
capture noisily test 2.region=0
gm26_save "R-test-1" 7 `=_rc'
display as text _n "#### R-test-1 step 8"
capture noisily test 3.region=0, accumulate
gm26_save "R-test-1" 8 `=_rc'
display as text _n "#### R-test-1 step 9"
capture noisily test 4.region=0, accumulate
gm26_save "R-test-1" 9 `=_rc'
display as text _n "#### R-test-1 step 10"
capture noisily test 2.region=0, notest
gm26_save "R-test-1" 10 `=_rc'
display as text _n "#### R-test-1 step 11"
capture noisily test 3.region=0, accumulate notest
gm26_save "R-test-1" 11 `=_rc'
display as text _n "#### R-test-1 step 12"
capture noisily test 4.region=0, accumulate
gm26_save "R-test-1" 12 `=_rc'
display as text _n "#### R-test-1 step 13"
capture noisily test 2.region 3.region 4.region
gm26_save "R-test-1" 13 `=_rc'
display as text _n "#### R-test-1 step 14"
capture noisily testparm i(2/4).region
gm26_save "R-test-1" 14 `=_rc'
display as text _n "#### R-test-1 step 15"
capture noisily testparm i.region
gm26_save "R-test-1" 15 `=_rc'
display as text _n "#### R-test-1 step 16"
capture noisily test
gm26_save "R-test-1" 16 `=_rc'

* ======================================================================
* ME-melogit-1 · Stata 19 Multilevel Mixed-Effects Reference Manual, [ME] melogit, Remarks and examples, example 1: two-level random-intercept model (Bangladesh contraception)
display as text _n "==== ME-melogit-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "bangladesh.dta" "https://www.stata-press.com/data/r19/bangladesh.dta"
if _rc file write gm26 "ME-melogit-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ME-melogit-1 step 0"
capture noisily melogit c_use i.urban age i.children || district:
gm26_save "ME-melogit-1" 0 `=_rc'

* ======================================================================
* ME-melogit-2 · Stata 19 Multilevel Mixed-Effects Reference Manual, [ME] melogit, Remarks and examples, example 2: random slope on 1.urban with covariance(unstructured) (Bangladesh contraception)
display as text _n "==== ME-melogit-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "bangladesh.dta" "https://www.stata-press.com/data/r19/bangladesh.dta"
if _rc file write gm26 "ME-melogit-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ME-melogit-2 step 0"
capture noisily melogit c_use i.urban age i.children || district: i.urban, covariance(unstructured)
gm26_save "ME-melogit-2" 0 `=_rc'

* ======================================================================
* ME-melogit-3 · Stata 19 Multilevel Mixed-Effects Reference Manual, [ME] melogit, Remarks and examples, example 4: three-level random-intercept model with odds ratios (Tower of London)
display as text _n "==== ME-melogit-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "towerlondon.dta" "https://www.stata-press.com/data/r19/towerlondon.dta"
if _rc file write gm26 "ME-melogit-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ME-melogit-3 step 0"
capture noisily melogit dtlm difficulty i.group || family: || subject: , or
gm26_save "ME-melogit-3" 0 `=_rc'

* ======================================================================
* ME-melogit-4 · Stata 19 Multilevel Mixed-Effects Reference Manual, [ME] melogit, Remarks and examples, example 5: crossed random effects for primary and secondary schools (fifeschool)
display as text _n "==== ME-melogit-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "fifeschool.dta" "https://www.stata-press.com/data/r19/fifeschool.dta"
if _rc file write gm26 "ME-melogit-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ME-melogit-4 step 0"
capture noisily generate byte attain_gt_6 = attain > 6
gm26_save "ME-melogit-4" 0 `=_rc'
display as text _n "#### ME-melogit-4 step 1"
capture noisily melogit attain_gt_6 sex || _all:R.sid || pid:, or
gm26_save "ME-melogit-4" 1 `=_rc'

* ======================================================================
* ME-mixed-1 · Stata 19 Multilevel Mixed-Effects Reference Manual, [ME] mixed, Remarks and examples, example 1: two-level random-intercept model (pig weights)
display as text _n "==== ME-mixed-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "pig.dta" "https://www.stata-press.com/data/r19/pig.dta"
if _rc file write gm26 "ME-mixed-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ME-mixed-1 step 0"
capture noisily mixed weight week || id:
gm26_save "ME-mixed-1" 0 `=_rc'

* ======================================================================
* ME-mixed-10 · Stata 19 Multilevel Mixed-Effects Reference Manual, [ME] mixed, Remarks and examples, residual covariance structures for repeated measures (exercise): unstructured and exponential residuals
display as text _n "==== ME-mixed-10"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "exercise.dta" "https://www.stata-press.com/data/r19/exercise.dta"
if _rc file write gm26 "ME-mixed-10" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ME-mixed-10 step 0"
capture noisily keep if inlist(day, 0, 4, 6, 8, 12)
gm26_save "ME-mixed-10" 0 `=_rc'
display as text _n "#### ME-mixed-10 step 1"
capture noisily mixed strength i.program##i.day || id:, noconstant residuals(unstructured, t(day)) nolog
gm26_save "ME-mixed-10" 1 `=_rc'

* ======================================================================
* ME-mixed-11 · Stata 19 Multilevel Mixed-Effects Reference Manual, [ME] mixed, Remarks and examples, spatial residual structures (wheatyield): spspherical with nugget, spspherical, spgaussian
display as text _n "==== ME-mixed-11"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "wheatyield.dta" "https://www.stata-press.com/data/r19/wheatyield.dta"
if _rc file write gm26 "ME-mixed-11" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ME-mixed-11 step 0"
capture noisily mixed yield nitrogen_c rainfall_c || farmid:, residuals(spspherical, coordinates(x y) nugget) nolog reml
gm26_save "ME-mixed-11" 0 `=_rc'

* ======================================================================
* ME-mixed-12 · Stata 19 Multilevel Mixed-Effects Reference Manual, [ME] mixed, Remarks and examples, spatial residual structure (zinc): residual(spexponential, coordinates(x y))
display as text _n "==== ME-mixed-12"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "zinc.dta" "https://www.stata-press.com/data/r19/zinc.dta"
if _rc file write gm26 "ME-mixed-12" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ME-mixed-12 step 0"
capture noisily mixed log_zinc dist om || soil:, residual(spexponential, coordinates(x y)) nolog
gm26_save "ME-mixed-12" 0 `=_rc'

* ======================================================================
* ME-mixed-13 · Stata 19 Multilevel Mixed-Effects Reference Manual, [ME] mixed, Remarks and examples, crossed-effects models: weight on week with crossed random effects for week and pig (pig)
display as text _n "==== ME-mixed-13"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "pig.dta" "https://www.stata-press.com/data/r19/pig.dta"
if _rc file write gm26 "ME-mixed-13" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ME-mixed-13 step 0"
capture noisily mixed weight week || _all: R.week || _all: R.id
gm26_save "ME-mixed-13" 0 `=_rc'

* ======================================================================
* ME-mixed-14 · Stata 19 Multilevel Mixed-Effects Reference Manual, [ME] mixed, Remarks and examples, crossed effects as a two-level model with R.state and covariance(exchangeable) (productivity)
display as text _n "==== ME-mixed-14"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "productivity.dta" "https://www.stata-press.com/data/r19/productivity.dta"
if _rc file write gm26 "ME-mixed-14" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ME-mixed-14 step 0"
capture noisily mixed gsp private emp hwy water other unemp || region: R.state, cov(exchangeable)
gm26_save "ME-mixed-14" 0 `=_rc'

* ======================================================================
* ME-mixed-15 · Stata 19 Multilevel Mixed-Effects Reference Manual, [ME] mixed, Remarks and examples, survey data: two-level model with sampling weights at both levels (pisa2000)
display as text _n "==== ME-mixed-15"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "pisa2000.dta" "https://www.stata-press.com/data/r19/pisa2000.dta"
if _rc file write gm26 "ME-mixed-15" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ME-mixed-15 step 0"
capture noisily mixed isei female high_school college one_for both_for test_lang [pw=w_fstuwt] || id_school:, pweight(wnrschbw) pwscale(size)
gm26_save "ME-mixed-15" 0 `=_rc'

* ======================================================================
* ME-mixed-16 · Stata 19 Multilevel Mixed-Effects Reference Manual, [ME] mixed, Remarks and examples, small-sample inference for fixed effects: REML with dfmethod(repeated) (t43)
display as text _n "==== ME-mixed-16"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "t43.dta" "https://www.stata-press.com/data/r19/t43.dta"
if _rc file write gm26 "ME-mixed-16" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ME-mixed-16 step 0"
capture noisily mixed score i.drug || person:, reml dfmethod(repeated)
gm26_save "ME-mixed-16" 0 `=_rc'

* ======================================================================
* ME-mixed-2 · Stata 19 Multilevel Mixed-Effects Reference Manual, [ME] mixed, Remarks and examples, example 2: two-level random-slope model, default Independent covariance (pig weights)
display as text _n "==== ME-mixed-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "pig.dta" "https://www.stata-press.com/data/r19/pig.dta"
if _rc file write gm26 "ME-mixed-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ME-mixed-2 step 0"
capture noisily mixed weight week || id: week
gm26_save "ME-mixed-2" 0 `=_rc'

* ======================================================================
* ME-mixed-3 · Stata 19 Multilevel Mixed-Effects Reference Manual, [ME] mixed, Remarks and examples, example 3: two-level model with correlated random effects, covariance(unstructured) (pig weights)
display as text _n "==== ME-mixed-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "pig.dta" "https://www.stata-press.com/data/r19/pig.dta"
if _rc file write gm26 "ME-mixed-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ME-mixed-3 step 0"
capture noisily mixed weight week || id: week, covariance(unstructured)
gm26_save "ME-mixed-3" 0 `=_rc'

* ======================================================================
* ME-mixed-4 · Stata 19 Multilevel Mixed-Effects Reference Manual, [ME] mixed, Remarks and examples, Likelihood versus restricted likelihood: example 2 refitted by REML (pig weights)
display as text _n "==== ME-mixed-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "pig.dta" "https://www.stata-press.com/data/r19/pig.dta"
if _rc file write gm26 "ME-mixed-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ME-mixed-4 step 0"
capture noisily mixed weight week || id: week, reml
gm26_save "ME-mixed-4" 0 `=_rc'

* ======================================================================
* ME-mixed-5 · Stata 19 Multilevel Mixed-Effects Reference Manual, [ME] mixed, Remarks and examples, example 4: three-level model, random intercepts for region and state (productivity)
display as text _n "==== ME-mixed-5"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "productivity.dta" "https://www.stata-press.com/data/r19/productivity.dta"
if _rc file write gm26 "ME-mixed-5" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ME-mixed-5 step 0"
capture noisily mixed gsp private emp hwy water other unemp || region: || state:
gm26_save "ME-mixed-5" 0 `=_rc'

* ======================================================================
* ME-mixed-6 · Stata 19 Multilevel Mixed-Effects Reference Manual, [ME] mixed, Remarks and examples, example 5 (three-level, random slopes on hwy and unemp at region) and the block-diagonal variant
display as text _n "==== ME-mixed-6"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "productivity.dta" "https://www.stata-press.com/data/r19/productivity.dta"
if _rc file write gm26 "ME-mixed-6" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ME-mixed-6 step 0"
capture noisily mixed gsp private emp hwy water other unemp || region: hwy unemp || state:, nolog nogroup nofetable
gm26_save "ME-mixed-6" 0 `=_rc'
display as text _n "#### ME-mixed-6 step 1"
capture noisily mixed gsp private emp hwy water other unemp || region: hwy unemp, cov(identity) || region: || state:, nolog nogroup nofetable
gm26_save "ME-mixed-6" 1 `=_rc'

* ======================================================================
* ME-mixed-7 · Stata 19 Multilevel Mixed-Effects Reference Manual, [ME] mixed, Remarks and examples, growth-curve example: random age slope with a quadratic fixed effect (childweight)
display as text _n "==== ME-mixed-7"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "childweight.dta" "https://www.stata-press.com/data/r19/childweight.dta"
if _rc file write gm26 "ME-mixed-7" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ME-mixed-7 step 0"
capture noisily mixed weight age c.age#c.age || id: age, nolog
gm26_save "ME-mixed-7" 0 `=_rc'

* ======================================================================
* ME-mixed-8 · Stata 19 Multilevel Mixed-Effects Reference Manual, [ME] mixed, Remarks and examples, heteroskedastic random effects / dental veneer: random slope at patient, random intercept at tooth, REML
display as text _n "==== ME-mixed-8"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "veneer.dta" "https://www.stata-press.com/data/r19/veneer.dta"
if _rc file write gm26 "ME-mixed-8" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ME-mixed-8 step 0"
capture noisily mixed gcf followup base_gcf cda age || patient: followup, cov(un) || tooth:, reml nolog
gm26_save "ME-mixed-8" 0 `=_rc'

* ======================================================================
* ME-mixed-9 · Stata 19 Multilevel Mixed-Effects Reference Manual, [ME] mixed, Remarks and examples, heteroskedastic and correlated residual errors: AR(2) residuals (ovary)
display as text _n "==== ME-mixed-9"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "ovary.dta" "https://www.stata-press.com/data/r19/ovary.dta"
if _rc file write gm26 "ME-mixed-9" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ME-mixed-9 step 0"
capture noisily mixed follicles sin1 cos1 || mare:, residuals(ar 2, t(time)) reml nolog
gm26_save "ME-mixed-9" 0 `=_rc'

* ======================================================================
* XT-xtreg-1 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtreg, Remarks and examples, example 1: between-effects model
display as text _n "==== XT-xtreg-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork.dta" "https://www.stata-press.com/data/r19/nlswork.dta"
if _rc file write gm26 "XT-xtreg-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtreg-1 step 0"
capture noisily xtset idcode year
gm26_save "XT-xtreg-1" 0 `=_rc'
display as text _n "#### XT-xtreg-1 step 1"
capture noisily xtreg ln_w grade age c.age#c.age ttl_exp c.ttl_exp#c.ttl_exp tenure c.tenure#c.tenure 2.race not_smsa south, be
gm26_save "XT-xtreg-1" 1 `=_rc'

* ======================================================================
* XT-xtreg-2 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtreg, Remarks and examples, example 2: fixed-effects (within) model
display as text _n "==== XT-xtreg-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork.dta" "https://www.stata-press.com/data/r19/nlswork.dta"
if _rc file write gm26 "XT-xtreg-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtreg-2 step 0"
capture noisily xtset idcode year
gm26_save "XT-xtreg-2" 0 `=_rc'
display as text _n "#### XT-xtreg-2 step 1"
capture noisily xtreg ln_w grade age c.age#c.age ttl_exp c.ttl_exp#c.ttl_exp tenure c.tenure#c.tenure 2.race not_smsa south, fe
gm26_save "XT-xtreg-2" 1 `=_rc'

* ======================================================================
* XT-xtreg-2b · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtreg, Remarks and examples, example 2: fixed-effects (within) model — same model with the squares and the 2.race indicator generated first
display as text _n "==== XT-xtreg-2b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork.dta" "https://www.stata-press.com/data/r19/nlswork.dta"
if _rc file write gm26 "XT-xtreg-2b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtreg-2b step 0"
capture noisily xtset idcode year
gm26_save "XT-xtreg-2b" 0 `=_rc'
display as text _n "#### XT-xtreg-2b step 1"
capture noisily generate age2 = age^2
gm26_save "XT-xtreg-2b" 1 `=_rc'
display as text _n "#### XT-xtreg-2b step 2"
capture noisily generate ttl_exp2 = ttl_exp^2
gm26_save "XT-xtreg-2b" 2 `=_rc'
display as text _n "#### XT-xtreg-2b step 3"
capture noisily generate tenure2 = tenure^2
gm26_save "XT-xtreg-2b" 3 `=_rc'
display as text _n "#### XT-xtreg-2b step 4"
capture noisily generate black = race == 2 if !missing(race)
gm26_save "XT-xtreg-2b" 4 `=_rc'
display as text _n "#### XT-xtreg-2b step 5"
capture noisily xtreg ln_wage grade age age2 ttl_exp ttl_exp2 tenure tenure2 black not_smsa south, fe
gm26_save "XT-xtreg-2b" 5 `=_rc'

* ======================================================================
* XT-xtreg-3 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtreg, Remarks and examples, example 3: fixed-effects model with vce(robust)
display as text _n "==== XT-xtreg-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork.dta" "https://www.stata-press.com/data/r19/nlswork.dta"
if _rc file write gm26 "XT-xtreg-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtreg-3 step 0"
capture noisily xtset idcode year
gm26_save "XT-xtreg-3" 0 `=_rc'
display as text _n "#### XT-xtreg-3 step 1"
capture noisily xtreg ln_w grade age c.age#c.age ttl_exp c.ttl_exp#c.ttl_exp tenure c.tenure#c.tenure 2.race not_smsa south, fe vce(robust)
gm26_save "XT-xtreg-3" 1 `=_rc'

* ======================================================================
* XT-xtreg-3b · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtreg, Remarks and examples, example 3: fixed-effects model with vce(robust) — same model with the squares and the 2.race indicator generated first
display as text _n "==== XT-xtreg-3b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork.dta" "https://www.stata-press.com/data/r19/nlswork.dta"
if _rc file write gm26 "XT-xtreg-3b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtreg-3b step 0"
capture noisily xtset idcode year
gm26_save "XT-xtreg-3b" 0 `=_rc'
display as text _n "#### XT-xtreg-3b step 1"
capture noisily generate age2 = age^2
gm26_save "XT-xtreg-3b" 1 `=_rc'
display as text _n "#### XT-xtreg-3b step 2"
capture noisily generate ttl_exp2 = ttl_exp^2
gm26_save "XT-xtreg-3b" 2 `=_rc'
display as text _n "#### XT-xtreg-3b step 3"
capture noisily generate tenure2 = tenure^2
gm26_save "XT-xtreg-3b" 3 `=_rc'
display as text _n "#### XT-xtreg-3b step 4"
capture noisily generate black = race == 2 if !missing(race)
gm26_save "XT-xtreg-3b" 4 `=_rc'
display as text _n "#### XT-xtreg-3b step 5"
capture noisily xtreg ln_wage grade age age2 ttl_exp ttl_exp2 tenure tenure2 black not_smsa south, fe vce(robust)
gm26_save "XT-xtreg-3b" 5 `=_rc'

* ======================================================================
* XT-xtreg-4 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtreg, Remarks and examples, example 4: fixed effects with Driscoll-Kraay standard errors (StataNow)
display as text _n "==== XT-xtreg-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork.dta" "https://www.stata-press.com/data/r19/nlswork.dta"
if _rc file write gm26 "XT-xtreg-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtreg-4 step 0"
capture noisily xtset idcode year
gm26_save "XT-xtreg-4" 0 `=_rc'
display as text _n "#### XT-xtreg-4 step 1"
capture noisily xtreg ln_w grade age c.age#c.age ttl_exp c.ttl_exp#c.ttl_exp tenure c.tenure#c.tenure 2.race not_smsa south, fe vce(dkraay nwest opt)
gm26_save "XT-xtreg-4" 1 `=_rc'

* ======================================================================
* XT-xtreg-5 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtreg, Remarks and examples, example 5: random-effects GLS model
display as text _n "==== XT-xtreg-5"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork.dta" "https://www.stata-press.com/data/r19/nlswork.dta"
if _rc file write gm26 "XT-xtreg-5" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtreg-5 step 0"
capture noisily xtset idcode year
gm26_save "XT-xtreg-5" 0 `=_rc'
display as text _n "#### XT-xtreg-5 step 1"
capture noisily xtreg ln_w grade age c.age#c.age ttl_exp c.ttl_exp#c.ttl_exp tenure c.tenure#c.tenure 2.race not_smsa south, re theta
gm26_save "XT-xtreg-5" 1 `=_rc'

* ======================================================================
* XT-xtreg-5b · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtreg, Remarks and examples, example 5: random-effects GLS model — same model with the squares and the 2.race indicator generated first
display as text _n "==== XT-xtreg-5b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork.dta" "https://www.stata-press.com/data/r19/nlswork.dta"
if _rc file write gm26 "XT-xtreg-5b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtreg-5b step 0"
capture noisily xtset idcode year
gm26_save "XT-xtreg-5b" 0 `=_rc'
display as text _n "#### XT-xtreg-5b step 1"
capture noisily generate age2 = age^2
gm26_save "XT-xtreg-5b" 1 `=_rc'
display as text _n "#### XT-xtreg-5b step 2"
capture noisily generate ttl_exp2 = ttl_exp^2
gm26_save "XT-xtreg-5b" 2 `=_rc'
display as text _n "#### XT-xtreg-5b step 3"
capture noisily generate tenure2 = tenure^2
gm26_save "XT-xtreg-5b" 3 `=_rc'
display as text _n "#### XT-xtreg-5b step 4"
capture noisily generate black = race == 2 if !missing(race)
gm26_save "XT-xtreg-5b" 4 `=_rc'
display as text _n "#### XT-xtreg-5b step 5"
capture noisily xtreg ln_wage grade age age2 ttl_exp ttl_exp2 tenure tenure2 black not_smsa south, re
gm26_save "XT-xtreg-5b" 5 `=_rc'

* ======================================================================
* XT-xtreg-6 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtreg, Remarks and examples, example 6: random-effects model fit by MLE
display as text _n "==== XT-xtreg-6"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork.dta" "https://www.stata-press.com/data/r19/nlswork.dta"
if _rc file write gm26 "XT-xtreg-6" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtreg-6 step 0"
capture noisily xtset idcode year
gm26_save "XT-xtreg-6" 0 `=_rc'
display as text _n "#### XT-xtreg-6 step 1"
capture noisily xtreg ln_w grade age c.age#c.age ttl_exp c.ttl_exp#c.ttl_exp tenure c.tenure#c.tenure 2.race not_smsa south, mle
gm26_save "XT-xtreg-6" 1 `=_rc'

* ======================================================================
* XT-xtreg-7 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtreg, Remarks and examples, example 7: population-averaged model
display as text _n "==== XT-xtreg-7"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork.dta" "https://www.stata-press.com/data/r19/nlswork.dta"
if _rc file write gm26 "XT-xtreg-7" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtreg-7 step 0"
capture noisily xtset idcode year
gm26_save "XT-xtreg-7" 0 `=_rc'
display as text _n "#### XT-xtreg-7 step 1"
capture noisily xtreg ln_w grade age c.age#c.age ttl_exp c.ttl_exp#c.ttl_exp tenure c.tenure#c.tenure 2.race not_smsa south, pa
gm26_save "XT-xtreg-7" 1 `=_rc'

* ======================================================================
* XT-xtreg-8 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtreg, Remarks and examples, example 8: correlated random-effects (Mundlak) model
display as text _n "==== XT-xtreg-8"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork.dta" "https://www.stata-press.com/data/r19/nlswork.dta"
if _rc file write gm26 "XT-xtreg-8" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtreg-8 step 0"
capture noisily xtset idcode year
gm26_save "XT-xtreg-8" 0 `=_rc'
display as text _n "#### XT-xtreg-8 step 1"
capture noisily xtreg ln_w grade age c.age#c.age ttl_exp c.ttl_exp#c.ttl_exp tenure c.tenure#c.tenure 2.race not_smsa south, cre
gm26_save "XT-xtreg-8" 1 `=_rc'

* ======================================================================
* XT-xtreg-9 · Stata 19 Longitudinal-Data/Panel-Data Reference Manual, [XT] xtreg, Remarks and examples, example 9: fixed effects absorbing a high-dimensional categorical variable
display as text _n "==== XT-xtreg-9"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nlswork.dta" "https://www.stata-press.com/data/r19/nlswork.dta"
if _rc file write gm26 "XT-xtreg-9" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### XT-xtreg-9 step 0"
capture noisily xtset idcode year
gm26_save "XT-xtreg-9" 0 `=_rc'
display as text _n "#### XT-xtreg-9 step 1"
capture noisily set seed 12345
gm26_save "XT-xtreg-9" 1 `=_rc'
display as text _n "#### XT-xtreg-9 step 2"
capture noisily generate county = runiformint(1,3200)
gm26_save "XT-xtreg-9" 2 `=_rc'
display as text _n "#### XT-xtreg-9 step 3"
capture noisily xtreg ln_w age c.age#c.age ttl_exp c.ttl_exp#c.ttl_exp tenure c.tenure#c.tenure not_smsa south, fe absorb(county)
gm26_save "XT-xtreg-9" 3 `=_rc'

* ======================================================================
* SEM-example1-sbentler · Stata 19 Structural Equation Modeling Reference Manual, [SEM] Example 1 — Single-factor measurement model, Satorra–Bentler scaled chi2 test: sem (x1 x2 x3 x4 <- X), vce(sbentler)
display as text _n "==== SEM-example1-sbentler"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "sem_1fmm.dta" "https://www.stata-press.com/data/r19/sem_1fmm.dta"
if _rc file write gm26 "SEM-example1-sbentler" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### SEM-example1-sbentler step 0"
capture noisily sem (x1 x2 x3 x4 <- X), vce(sbentler)
gm26_save "SEM-example1-sbentler" 0 `=_rc'

* ======================================================================
* SEM-example1 · Stata 19 Structural Equation Modeling Reference Manual, [SEM] Example 1 — Single-factor measurement model, Remarks and examples: sem (x1 x2 x3 x4 <- X), the first output (OIM)
display as text _n "==== SEM-example1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "sem_1fmm.dta" "https://www.stata-press.com/data/r19/sem_1fmm.dta"
if _rc file write gm26 "SEM-example1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### SEM-example1 step 0"
capture noisily sem (x1 x2 x3 x4 <- X)
gm26_save "SEM-example1" 0 `=_rc'
display as text _n "#### SEM-example1 step 1"
capture noisily sem (X -> x2 x1@1 x3 x4)
gm26_save "SEM-example1" 1 `=_rc'
display as text _n "#### SEM-example1 step 2"
capture noisily sem (X -> x3 x1@1 x2 x4)
gm26_save "SEM-example1" 2 `=_rc'
display as text _n "#### SEM-example1 step 3"
capture noisily sem (X -> x4 x1@1 x2 x3)
gm26_save "SEM-example1" 3 `=_rc'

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
* SEM-example15 · Stata 19 Structural Equation Modeling Reference Manual, [SEM] Example 15 — Higher-order CFA, sem (Phys -> phyab1-4) (Appear -> appear1-4) (Peer -> peerrel1-4) (Par -> parrel1-4) (Nonacad -> Phys Appear Peer Par)
display as text _n "==== SEM-example15"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
clear
display as text _n "#### SEM-example15 step 0"
capture noisily sem (Phys -> phyab1 phyab2 phyab3 phyab4) (Appear -> appear1 appear2 appear3 appear4) (Peer -> peerrel1 peerrel2 peerrel3 peerrel4) (Par -> parrel1 parrel2 parrel3 parrel4) (Nonacad -> Phys Appear Peer Par)
gm26_save "SEM-example15" 0 `=_rc'

* ======================================================================
* SEM-example17 · Stata 19 Structural Equation Modeling Reference Manual, [SEM] Example 17 — Correlated uniqueness model, sem (Par -> par_i par_c par_o) (Szt -> ...) (Szd -> ...), covstr(e.par_i e.szt_i e.szd_i, unstructured) ... standardized
display as text _n "==== SEM-example17"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
clear
display as text _n "#### SEM-example17 step 0"
capture noisily sem (Par -> par_i par_c par_o) (Szt -> szt_i szt_c szt_o) (Szd -> szd_i szd_c szd_o), covstr(e.par_i e.szt_i e.szd_i, unstructured) covstr(e.par_c e.szt_c e.szd_c, unstructured) covstr(e.par_o e.szt_o e.szd_o, unstructured) standardized
gm26_save "SEM-example17" 0 `=_rc'

* ======================================================================
* SEM-example18 · Stata 19 Structural Equation Modeling Reference Manual, [SEM] Example 18 — Latent growth model, sem (lncrime0 <- Intercept@1 Slope@0 _cons@0) ... , means(Intercept Slope) noconstant
display as text _n "==== SEM-example18"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "sem_lcm.dta" "https://www.stata-press.com/data/r19/sem_lcm.dta"
if _rc file write gm26 "SEM-example18" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### SEM-example18 step 0"
capture noisily sem (lncrime0 <- Intercept@1 Slope@0 _cons@0) (lncrime1 <- Intercept@1 Slope@1 _cons@0) (lncrime2 <- Intercept@1 Slope@2 _cons@0) (lncrime3 <- Intercept@1 Slope@3 _cons@0), latent(Intercept Slope) means(Intercept Slope)
gm26_save "SEM-example18" 0 `=_rc'

* ======================================================================
* SEM-example20-group · Stata 19 Structural Equation Modeling Reference Manual, [SEM] Example 20 — Two-factor measurement model by group, sem (Peer -> peerrel1-4) (Par -> parrel1-4), group(grade)
display as text _n "==== SEM-example20-group"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
clear
display as text _n "#### SEM-example20-group step 0"
capture noisily sem (Peer -> peerrel1 peerrel2 peerrel3 peerrel4) (Par -> parrel1 parrel2 parrel3 parrel4), group(grade)
gm26_save "SEM-example20-group" 0 `=_rc'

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
* SEM-example26-ml · Stata 19 [SEM] Example 26 — Fitting a model with data missing at random, Fitting the model with method(ml): sem (test1 test2 test3 test4 <- X), nolog
display as text _n "==== SEM-example26-ml"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "cfa_missing.dta" "https://www.stata-press.com/data/r19/cfa_missing.dta"
if _rc file write gm26 "SEM-example26-ml" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### SEM-example26-ml step 0"
capture noisily sem (test1 test2 test3 test4 <- X), nolog
gm26_save "SEM-example26-ml" 0 `=_rc'
display as text _n "#### SEM-example26-ml step 1"
capture noisily sem (X -> test2 test1@1 test3 test4), nolog
gm26_save "SEM-example26-ml" 1 `=_rc'
display as text _n "#### SEM-example26-ml step 2"
capture noisily sem (X -> test3 test1@1 test2 test4), nolog
gm26_save "SEM-example26-ml" 2 `=_rc'
display as text _n "#### SEM-example26-ml step 3"
capture noisily sem (X -> test4 test1@1 test2 test3), nolog
gm26_save "SEM-example26-ml" 3 `=_rc'

* ======================================================================
* SEM-example26-mlmv · Stata 19 [SEM] Example 26 — Fitting a model with data missing at random, Fitting the model with method(mlmv): sem (test1 test2 test3 test4 <- X), method(mlmv) nolog
display as text _n "==== SEM-example26-mlmv"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "cfa_missing.dta" "https://www.stata-press.com/data/r19/cfa_missing.dta"
if _rc file write gm26 "SEM-example26-mlmv" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### SEM-example26-mlmv step 0"
capture noisily sem (test1 test2 test3 test4 <- X), method(mlmv) nolog
gm26_save "SEM-example26-mlmv" 0 `=_rc'
display as text _n "#### SEM-example26-mlmv step 1"
capture noisily sem (X -> test2 test1@1 test3 test4), method(mlmv) nolog
gm26_save "SEM-example26-mlmv" 1 `=_rc'
display as text _n "#### SEM-example26-mlmv step 2"
capture noisily sem (X -> test3 test1@1 test2 test4), method(mlmv) nolog
gm26_save "SEM-example26-mlmv" 2 `=_rc'
display as text _n "#### SEM-example26-mlmv step 3"
capture noisily sem (X -> test4 test1@1 test2 test3), method(mlmv) nolog
gm26_save "SEM-example26-mlmv" 3 `=_rc'

* ======================================================================
* SEM-example3-standardized · Stata 19 Structural Equation Modeling Reference Manual, [SEM] Example 3 — Two-factor measurement model, Displaying standardized results: sem, standardized
display as text _n "==== SEM-example3-standardized"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
clear
display as text _n "#### SEM-example3-standardized step 0"
capture noisily sem (Affective -> a1 a2 a3 a4 a5) (Cognitive -> c1 c2 c3 c4 c5)
gm26_save "SEM-example3-standardized" 0 `=_rc'
display as text _n "#### SEM-example3-standardized step 1"
capture noisily sem, standardized
gm26_save "SEM-example3-standardized" 1 `=_rc'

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
* SEM-example6 · Stata 19 Structural Equation Modeling Reference Manual, [SEM] Example 6 — Linear regression, sem (mpg <- weight weight2 foreign)
display as text _n "==== SEM-example6"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "auto.dta" "https://www.stata-press.com/data/r19/auto.dta"
if _rc file write gm26 "SEM-example6" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### SEM-example6 step 0"
capture noisily generate weight2 = weight^2
gm26_save "SEM-example6" 0 `=_rc'
display as text _n "#### SEM-example6 step 1"
capture noisily sem (mpg <- weight weight2 foreign)
gm26_save "SEM-example6" 1 `=_rc'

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
* SVY-svy-1 · Stata 19 Survey Data Reference Manual, [SVY] svy, Remarks and examples, example 1: design-based mean of zinc vs. the unweighted mean (nhanes2f)
display as text _n "==== SVY-svy-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nhanes2f.dta" "https://www.stata-press.com/data/r19/nhanes2f.dta"
if _rc file write gm26 "SVY-svy-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### SVY-svy-1 step 0"
capture noisily svyset psuid [pweight=finalwgt], strata(stratid)
gm26_save "SVY-svy-1" 0 `=_rc'
display as text _n "#### SVY-svy-1 step 1"
capture noisily svy: mean zinc
gm26_save "SVY-svy-1" 1 `=_rc'
display as text _n "#### SVY-svy-1 step 2"
capture noisily mean zinc
gm26_save "SVY-svy-1" 2 `=_rc'

* ======================================================================
* SVY-svy-2 · Stata 19 Survey Data Reference Manual, [SVY] svy, Remarks and examples, example 2: weights only, then weights and clustering without strata (nhanes2f)
display as text _n "==== SVY-svy-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nhanes2f.dta" "https://www.stata-press.com/data/r19/nhanes2f.dta"
if _rc file write gm26 "SVY-svy-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### SVY-svy-2 step 0"
capture noisily svyset [pweight=finalwgt]
gm26_save "SVY-svy-2" 0 `=_rc'
display as text _n "#### SVY-svy-2 step 1"
capture noisily svy: mean zinc
gm26_save "SVY-svy-2" 1 `=_rc'
display as text _n "#### SVY-svy-2 step 2"
capture noisily svyset psuid [pweight=finalwgt]
gm26_save "SVY-svy-2" 2 `=_rc'
display as text _n "#### SVY-svy-2 step 3"
capture noisily svy: mean zinc
gm26_save "SVY-svy-2" 3 `=_rc'

* ======================================================================
* SVY-svy-3 · Stata 19 Survey Data Reference Manual, [SVY] svy, Remarks and examples, example 3: svy: regress vs. regress with a quadratic age term (nhanes2f)
display as text _n "==== SVY-svy-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nhanes2f.dta" "https://www.stata-press.com/data/r19/nhanes2f.dta"
if _rc file write gm26 "SVY-svy-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### SVY-svy-3 step 0"
capture noisily svyset psuid [pweight=finalwgt], strata(stratid)
gm26_save "SVY-svy-3" 0 `=_rc'
display as text _n "#### SVY-svy-3 step 1"
capture noisily svy: regress zinc age c.age#c.age weight female black orace rural
gm26_save "SVY-svy-3" 1 `=_rc'
display as text _n "#### SVY-svy-3 step 2"
capture noisily regress zinc age c.age#c.age weight female black orace rural
gm26_save "SVY-svy-3" 2 `=_rc'

* ======================================================================
* SVY-svy-3b · Stata 19 Survey Data Reference Manual, [SVY] svy, Remarks and examples, example 3: svy: regress vs. regress — the quadratic term entered as nhanes2f's own age2 variable
display as text _n "==== SVY-svy-3b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nhanes2f.dta" "https://www.stata-press.com/data/r19/nhanes2f.dta"
if _rc file write gm26 "SVY-svy-3b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### SVY-svy-3b step 0"
capture noisily svyset psuid [pweight=finalwgt], strata(stratid)
gm26_save "SVY-svy-3b" 0 `=_rc'
display as text _n "#### SVY-svy-3b step 1"
capture noisily svy: regress zinc age age2 weight female black orace rural
gm26_save "SVY-svy-3b" 1 `=_rc'
display as text _n "#### SVY-svy-3b step 2"
capture noisily regress zinc age age2 weight female black orace rural
gm26_save "SVY-svy-3b" 2 `=_rc'

* ======================================================================
* SVY-svyest-1 · Stata 19 Survey Data Reference Manual, [SVY] svy estimation, Remarks and examples, example 1: survey mean of birthweight with strata and no PSU variable (nmihs)
display as text _n "==== SVY-svyest-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nmihs.dta" "https://www.stata-press.com/data/r19/nmihs.dta"
if _rc file write gm26 "SVY-svyest-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### SVY-svyest-1 step 0"
capture noisily svyset [pweight=finwgt], strata(stratan)
gm26_save "SVY-svyest-1" 0 `=_rc'
display as text _n "#### SVY-svyest-1 step 1"
capture noisily svy: mean birthwgt
gm26_save "SVY-svyest-1" 1 `=_rc'

* ======================================================================
* SVY-svyest-2 · Stata 19 Survey Data Reference Manual, [SVY] svy estimation, Remarks and examples, example 2: svy: logistic for high blood pressure (nhanes2d)
display as text _n "==== SVY-svyest-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nhanes2d.dta" "https://www.stata-press.com/data/r19/nhanes2d.dta"
if _rc file write gm26 "SVY-svyest-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### SVY-svyest-2 step 0"
capture noisily svyset psu [pweight=finalwgt], strata(strata)
gm26_save "SVY-svyest-2" 0 `=_rc'
display as text _n "#### SVY-svyest-2 step 1"
capture noisily svy: logistic highbp height weight age female
gm26_save "SVY-svyest-2" 1 `=_rc'

* ======================================================================
* SVY-svyest-3 · Stata 19 Survey Data Reference Manual, [SVY] svy estimation, Remarks and examples, example 2 continued: svy, subpop(female): logistic (nhanes2d)
display as text _n "==== SVY-svyest-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nhanes2d.dta" "https://www.stata-press.com/data/r19/nhanes2d.dta"
if _rc file write gm26 "SVY-svyest-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### SVY-svyest-3 step 0"
capture noisily svyset psu [pweight=finalwgt], strata(strata)
gm26_save "SVY-svyest-3" 0 `=_rc'
display as text _n "#### SVY-svyest-3 step 1"
capture noisily svy, subpop(female): logistic highbp height weight age
gm26_save "SVY-svyest-3" 1 `=_rc'

* ======================================================================
* SVY-svyest-4 · Stata 19 Survey Data Reference Manual, [SVY] svy estimation, Remarks and examples, example 3: Cox proportional-hazards model with survey data, svy: stcox (nhefs)
display as text _n "==== SVY-svyest-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "nhefs.dta" "https://www.stata-press.com/data/r19/nhefs.dta"
if _rc file write gm26 "SVY-svyest-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### SVY-svyest-4 step 0"
capture noisily svyset psu2 [pw=swgt2], strata(strata2)
gm26_save "SVY-svyest-4" 0 `=_rc'
display as text _n "#### SVY-svyest-4 step 1"
capture noisily stset age_lung_cancer [pw=swgt2], fail(lung_cancer)
gm26_save "SVY-svyest-4" 1 `=_rc'
display as text _n "#### SVY-svyest-4 step 2"
capture noisily svy: stcox former_smoker smoker male urban1 rural
gm26_save "SVY-svyest-4" 2 `=_rc'

* ======================================================================
* SVY-svyset-1 · Stata 19 Survey Data Reference Manual, [SVY] svyset, Remarks and examples, example 5: finite population correction, then the same mean without fpc (fpc)
display as text _n "==== SVY-svyset-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "fpc.dta" "https://www.stata-press.com/data/r19/fpc.dta"
if _rc file write gm26 "SVY-svyset-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### SVY-svyset-1 step 0"
capture noisily svyset psuid [pweight=weight], strata(stratid) fpc(Nh)
gm26_save "SVY-svyset-1" 0 `=_rc'
display as text _n "#### SVY-svyset-1 step 1"
capture noisily svy: mean x
gm26_save "SVY-svyset-1" 1 `=_rc'
display as text _n "#### SVY-svyset-1 step 2"
capture noisily svyset psuid [pweight=weight], strata(stratid)
gm26_save "SVY-svyset-1" 2 `=_rc'
display as text _n "#### SVY-svyset-1 step 3"
capture noisily svy: mean x
gm26_save "SVY-svyset-1" 3 `=_rc'

* ======================================================================
* SVY-svyset-1b · Stata 19 Survey Data Reference Manual, [SVY] svyset, Remarks and examples, example 5: finite population correction, then the same mean without fpc (fpc)
display as text _n "==== SVY-svyset-1b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "fpc.dta" "https://www.stata-press.com/data/r19/fpc.dta"
if _rc file write gm26 "SVY-svyset-1b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### SVY-svyset-1b step 0"
capture noisily svyset psuid [pweight=weight], strata(stratid)
gm26_save "SVY-svyset-1b" 0 `=_rc'
display as text _n "#### SVY-svyset-1b step 1"
capture noisily svy: mean x
gm26_save "SVY-svyset-1b" 1 `=_rc'

* ======================================================================
* SVY-svyset-2 · Stata 19 Survey Data Reference Manual, [SVY] svyset, Remarks and examples, multistage designs and replication weights: svyset su1 … || su2 …, and jackknife replicate weights (stage5a, stage5a_jkw)
display as text _n "==== SVY-svyset-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "stage5a.dta" "https://www.stata-press.com/data/r19/stage5a.dta"
if _rc file write gm26 "SVY-svyset-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### SVY-svyset-2 step 0"
capture noisily svyset su1 [pweight=pw], fpc(fpc1) || su2, fpc(fpc2) strata(strata)
gm26_save "SVY-svyset-2" 0 `=_rc'

* ======================================================================
* ST-stcox-1 · Stata 19 Survival Analysis Reference Manual, [ST] stcox, Remarks and examples, example 1: Cox regression with uncensored data (kva)
display as text _n "==== ST-stcox-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "kva.dta" "https://www.stata-press.com/data/r19/kva.dta"
if _rc file write gm26 "ST-stcox-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-stcox-1 step 0"
capture noisily stset failtime
gm26_save "ST-stcox-1" 0 `=_rc'
display as text _n "#### ST-stcox-1 step 1"
capture noisily stcox load bearings
gm26_save "ST-stcox-1" 1 `=_rc'
display as text _n "#### ST-stcox-1 step 2"
capture noisily stcox, nohr
gm26_save "ST-stcox-1" 2 `=_rc'

* ======================================================================
* ST-stcox-10 · Stata 19 Survival Analysis Reference Manual, [ST] stcox, Remarks and examples, Cox regression with shared frailty: stcox age female, shared(patient) (catheter)
display as text _n "==== ST-stcox-10"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "catheter.dta" "https://www.stata-press.com/data/r19/catheter.dta"
if _rc file write gm26 "ST-stcox-10" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-stcox-10 step 0"
capture noisily stset time, fail(infect)
gm26_save "ST-stcox-10" 0 `=_rc'
display as text _n "#### ST-stcox-10 step 1"
capture noisily stcox age female, shared(patient)
gm26_save "ST-stcox-10" 1 `=_rc'

* ======================================================================
* ST-stcox-11 · Stata 19 Survival Analysis Reference Manual, [ST] stcox, Remarks and examples, baseline functions and piecewise-exponential comparison: stcox drug age50; stsplit and streg ibn.interval drug age50, dist(exponential) noconstant (drugtr)
display as text _n "==== ST-stcox-11"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "drugtr.dta" "https://www.stata-press.com/data/r19/drugtr.dta"
if _rc file write gm26 "ST-stcox-11" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-stcox-11 step 0"
capture noisily stset studytime, failure(died)
gm26_save "ST-stcox-11" 0 `=_rc'
display as text _n "#### ST-stcox-11 step 1"
capture noisily generate age50 = age - 50
gm26_save "ST-stcox-11" 1 `=_rc'
display as text _n "#### ST-stcox-11 step 2"
capture noisily stcox drug age50
gm26_save "ST-stcox-11" 2 `=_rc'

* ======================================================================
* ST-stcox-2 · Stata 19 Survival Analysis Reference Manual, [ST] stcox, Remarks and examples, example 2: Cox regression with censored data (drugtr)
display as text _n "==== ST-stcox-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "drugtr.dta" "https://www.stata-press.com/data/r19/drugtr.dta"
if _rc file write gm26 "ST-stcox-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-stcox-2 step 0"
capture noisily stset studytime, failure(died)
gm26_save "ST-stcox-2" 0 `=_rc'
display as text _n "#### ST-stcox-2 step 1"
capture noisily stcox drug age
gm26_save "ST-stcox-2" 1 `=_rc'

* ======================================================================
* ST-stcox-3 · Stata 19 Survival Analysis Reference Manual, [ST] stcox, Remarks and examples, example 2 continued: hazard ratio for 5-year age changes after replace age = age/5 (drugtr)
display as text _n "==== ST-stcox-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "drugtr.dta" "https://www.stata-press.com/data/r19/drugtr.dta"
if _rc file write gm26 "ST-stcox-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-stcox-3 step 0"
capture noisily stset studytime, failure(died)
gm26_save "ST-stcox-3" 0 `=_rc'
display as text _n "#### ST-stcox-3 step 1"
capture noisily replace age = age/5
gm26_save "ST-stcox-3" 1 `=_rc'
display as text _n "#### ST-stcox-3 step 2"
capture noisily stcox drug age, nolog
gm26_save "ST-stcox-3" 2 `=_rc'

* ======================================================================
* ST-stcox-4 · Stata 19 Survival Analysis Reference Manual, [ST] stcox, Remarks and examples, Cox regression with continuous time-varying covariates: stcox age drug1 drug2 (drugtr2)
display as text _n "==== ST-stcox-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "drugtr2.dta" "https://www.stata-press.com/data/r19/drugtr2.dta"
if _rc file write gm26 "ST-stcox-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-stcox-4 step 0"
capture noisily stset time, failure(cured)
gm26_save "ST-stcox-4" 0 `=_rc'
display as text _n "#### ST-stcox-4 step 1"
capture noisily stcox age drug1 drug2
gm26_save "ST-stcox-4" 1 `=_rc'

* ======================================================================
* ST-stcox-5 · Stata 19 Survival Analysis Reference Manual, [ST] stcox, Remarks and examples, example 3: Cox regression with time-varying covariates in multiple-record data (stan3)
display as text _n "==== ST-stcox-5"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "stan3.dta" "https://www.stata-press.com/data/r19/stan3.dta"
if _rc file write gm26 "ST-stcox-5" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-stcox-5 step 0"
capture noisily stset t1, failure(died) id(id)
gm26_save "ST-stcox-5" 0 `=_rc'
display as text _n "#### ST-stcox-5 step 1"
capture noisily stcox age posttran surg year
gm26_save "ST-stcox-5" 1 `=_rc'

* ======================================================================
* ST-stcox-6 · Stata 19 Survival Analysis Reference Manual, [ST] stcox, Remarks and examples: time-varying covariate with tvc(age) (drugtr)
display as text _n "==== ST-stcox-6"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "drugtr.dta" "https://www.stata-press.com/data/r19/drugtr.dta"
if _rc file write gm26 "ST-stcox-6" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-stcox-6 step 0"
capture noisily stset studytime, failure(died)
gm26_save "ST-stcox-6" 0 `=_rc'
display as text _n "#### ST-stcox-6 step 1"
capture noisily stcox drug age, tvc(age)
gm26_save "ST-stcox-6" 1 `=_rc'

* ======================================================================
* ST-stcox-7 · Stata 19 Survival Analysis Reference Manual, [ST] stcox, Remarks and examples, robust estimate of variance: stcox age posttran surg year, vce(robust) (stan3)
display as text _n "==== ST-stcox-7"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "stan3.dta" "https://www.stata-press.com/data/r19/stan3.dta"
if _rc file write gm26 "ST-stcox-7" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-stcox-7 step 0"
capture noisily stset t1, failure(died) id(id)
gm26_save "ST-stcox-7" 0 `=_rc'
display as text _n "#### ST-stcox-7 step 1"
capture noisily stcox age posttran surg year, vce(robust)
gm26_save "ST-stcox-7" 1 `=_rc'

* ======================================================================
* ST-stcox-8 · Stata 19 Survival Analysis Reference Manual, [ST] stcox, Remarks and examples, multiple-failure data: stcox x1 x2, vce(robust) and vce(cluster id) (mfail)
display as text _n "==== ST-stcox-8"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "mfail.dta" "https://www.stata-press.com/data/r19/mfail.dta"
if _rc file write gm26 "ST-stcox-8" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-stcox-8 step 0"
capture noisily stcox x1 x2, vce(robust)
gm26_save "ST-stcox-8" 0 `=_rc'
display as text _n "#### ST-stcox-8 step 1"
capture noisily stgen nf = nfailures()
gm26_save "ST-stcox-8" 1 `=_rc'
display as text _n "#### ST-stcox-8 step 2"
capture noisily egen newid = group(id nf)
gm26_save "ST-stcox-8" 2 `=_rc'
display as text _n "#### ST-stcox-8 step 3"
capture noisily sort newid t
gm26_save "ST-stcox-8" 3 `=_rc'
display as text _n "#### ST-stcox-8 step 4"
capture noisily by newid: replace t = t - t0[1]
gm26_save "ST-stcox-8" 4 `=_rc'
display as text _n "#### ST-stcox-8 step 5"
capture noisily by newid: gen newt0 = t0 - t0[1]
gm26_save "ST-stcox-8" 5 `=_rc'
display as text _n "#### ST-stcox-8 step 6"
capture noisily stset t, id(newid) failure(d) time0(newt0) noshow
gm26_save "ST-stcox-8" 6 `=_rc'
display as text _n "#### ST-stcox-8 step 7"
capture noisily stcox x1 x2, vce(robust) nolog
gm26_save "ST-stcox-8" 7 `=_rc'
display as text _n "#### ST-stcox-8 step 8"
capture noisily stcox x1 x2, vce(cluster id) nolog
gm26_save "ST-stcox-8" 8 `=_rc'

* ======================================================================
* ST-stcox-9 · Stata 19 Survival Analysis Reference Manual, [ST] stcox, Remarks and examples, stratified estimation: stcox age posttran surg year, strata(pgroup) (stan3)
display as text _n "==== ST-stcox-9"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "stan3.dta" "https://www.stata-press.com/data/r19/stan3.dta"
if _rc file write gm26 "ST-stcox-9" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-stcox-9 step 0"
capture noisily stset t1, failure(died) id(id)
gm26_save "ST-stcox-9" 0 `=_rc'
display as text _n "#### ST-stcox-9 step 1"
capture noisily generate pgroup = year
gm26_save "ST-stcox-9" 1 `=_rc'
display as text _n "#### ST-stcox-9 step 2"
capture noisily recode pgroup min/69=1 70/72=2 73/max=3
gm26_save "ST-stcox-9" 2 `=_rc'
display as text _n "#### ST-stcox-9 step 3"
capture noisily stcox age posttran surg year, strata(pgroup) nolog
gm26_save "ST-stcox-9" 3 `=_rc'

* ======================================================================
* ST-streg-1 · Stata 19 Survival Analysis Reference Manual, [ST] streg, Remarks and examples, example 1: Weibull model in the PH metric (kva)
display as text _n "==== ST-streg-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "kva.dta" "https://www.stata-press.com/data/r19/kva.dta"
if _rc file write gm26 "ST-streg-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-streg-1 step 0"
capture noisily stset failtime
gm26_save "ST-streg-1" 0 `=_rc'
display as text _n "#### ST-streg-1 step 1"
capture noisily streg load bearings, distribution(weibull)
gm26_save "ST-streg-1" 1 `=_rc'

* ======================================================================
* ST-streg-2 · Stata 19 Survival Analysis Reference Manual, [ST] streg, Remarks and examples, example 2: the same fit redisplayed with nohr (kva)
display as text _n "==== ST-streg-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "kva.dta" "https://www.stata-press.com/data/r19/kva.dta"
if _rc file write gm26 "ST-streg-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-streg-2 step 0"
capture noisily stset failtime
gm26_save "ST-streg-2" 0 `=_rc'
display as text _n "#### ST-streg-2 step 1"
capture noisily streg load bearings, distribution(weibull)
gm26_save "ST-streg-2" 1 `=_rc'
display as text _n "#### ST-streg-2 step 2"
capture noisily streg, nohr
gm26_save "ST-streg-2" 2 `=_rc'

* ======================================================================
* ST-streg-3 · Stata 19 Survival Analysis Reference Manual, [ST] streg, Remarks and examples, example 3: Weibull model in the AFT metric (kva)
display as text _n "==== ST-streg-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "kva.dta" "https://www.stata-press.com/data/r19/kva.dta"
if _rc file write gm26 "ST-streg-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-streg-3 step 0"
capture noisily stset failtime
gm26_save "ST-streg-3" 0 `=_rc'
display as text _n "#### ST-streg-3 step 1"
capture noisily streg load bearings, distribution(weibull) time nolog
gm26_save "ST-streg-3" 1 `=_rc'

* ======================================================================
* ST-streg-3b · Stata 19 Survival Analysis Reference Manual, [ST] streg, Remarks and examples, example 3: Weibull model in the AFT metric (kva) — stset with an explicit all-ones failure variable
display as text _n "==== ST-streg-3b"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "kva.dta" "https://www.stata-press.com/data/r19/kva.dta"
if _rc file write gm26 "ST-streg-3b" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-streg-3b step 0"
capture noisily generate fail = 1
gm26_save "ST-streg-3b" 0 `=_rc'
display as text _n "#### ST-streg-3b step 1"
capture noisily stset failtime, failure(fail)
gm26_save "ST-streg-3b" 1 `=_rc'
display as text _n "#### ST-streg-3b step 2"
capture noisily streg load bearings, distribution(weibull) time nolog
gm26_save "ST-streg-3b" 2 `=_rc'

* ======================================================================
* ST-streg-4 · Stata 19 Survival Analysis Reference Manual, [ST] streg, Remarks and examples, example 4: Weibull and exponential models with vce(robust) on multiple-record, multiple-failure data (mfail3)
display as text _n "==== ST-streg-4"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "mfail3.dta" "https://www.stata-press.com/data/r19/mfail3.dta"
if _rc file write gm26 "ST-streg-4" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-streg-4 step 0"
capture noisily streg x1 x2, distribution(weibull) vce(robust)
gm26_save "ST-streg-4" 0 `=_rc'
display as text _n "#### ST-streg-4 step 1"
capture noisily streg x1 x2, distribution(exp) vce(robust)
gm26_save "ST-streg-4" 1 `=_rc'

* ======================================================================
* ST-streg-5 · Stata 19 Survival Analysis Reference Manual, [ST] streg, Remarks and examples, generalized gamma model (cancer)
display as text _n "==== ST-streg-5"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "cancer.dta" "https://www.stata-press.com/data/r19/cancer.dta"
if _rc file write gm26 "ST-streg-5" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-streg-5 step 0"
capture noisily stset studytime, failure(died)
gm26_save "ST-streg-5" 0 `=_rc'
display as text _n "#### ST-streg-5 step 1"
capture noisily replace drug = drug==2 | drug==3
gm26_save "ST-streg-5" 1 `=_rc'
display as text _n "#### ST-streg-5 step 2"
capture noisily streg drug age, distribution(ggamma) nolog
gm26_save "ST-streg-5" 2 `=_rc'

* ======================================================================
* ST-streg-6 · Stata 19 Survival Analysis Reference Manual, [ST] streg, Remarks and examples, ancillary parameters: streg protect age, distribution(weibull) ancillary(male) (hip3)
display as text _n "==== ST-streg-6"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "hip3.dta" "https://www.stata-press.com/data/r19/hip3.dta"
if _rc file write gm26 "ST-streg-6" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-streg-6 step 0"
capture noisily stset time1, id(id) failure(fracture) time0(time0)
gm26_save "ST-streg-6" 0 `=_rc'
display as text _n "#### ST-streg-6 step 1"
capture noisily streg protect age, distribution(weibull) ancillary(male) nolog
gm26_save "ST-streg-6" 1 `=_rc'

* ======================================================================
* ST-streg-7 · Stata 19 Survival Analysis Reference Manual, [ST] streg, Remarks and examples, stratified models: streg age, distribution(weibull) strata(drug) and ancillary(i.drug) (cancer)
display as text _n "==== ST-streg-7"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "cancer.dta" "https://www.stata-press.com/data/r19/cancer.dta"
if _rc file write gm26 "ST-streg-7" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-streg-7 step 0"
capture noisily stset studytime, failure(died)
gm26_save "ST-streg-7" 0 `=_rc'
display as text _n "#### ST-streg-7 step 1"
capture noisily streg age, distribution(weibull) strata(drug) nolog
gm26_save "ST-streg-7" 1 `=_rc'
display as text _n "#### ST-streg-7 step 2"
capture noisily streg age, distribution(weibull) ancillary(i.drug) nolog
gm26_save "ST-streg-7" 2 `=_rc'

* ======================================================================
* ST-streg-8 · Stata 19 Survival Analysis Reference Manual, [ST] streg, Remarks and examples, frailty models: Weibull with gamma and inverse-Gaussian frailty (bc)
display as text _n "==== ST-streg-8"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "bc.dta" "https://www.stata-press.com/data/r19/bc.dta"
if _rc file write gm26 "ST-streg-8" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-streg-8 step 0"
capture noisily stset t, fail(dead)
gm26_save "ST-streg-8" 0 `=_rc'
display as text _n "#### ST-streg-8 step 1"
capture noisily streg age smoking, distribution(weibull) frailty(gamma)
gm26_save "ST-streg-8" 1 `=_rc'
display as text _n "#### ST-streg-8 step 2"
capture noisily streg age smoking, distribution(weibull) frailty(invgauss) nolog
gm26_save "ST-streg-8" 2 `=_rc'

* ======================================================================
* ST-streg-9 · Stata 19 Survival Analysis Reference Manual, [ST] streg, Remarks and examples, shared frailty: streg age female, distribution(weibull) frailty(invgauss) shared(patient) (catheter)
display as text _n "==== ST-streg-9"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "catheter.dta" "https://www.stata-press.com/data/r19/catheter.dta"
if _rc file write gm26 "ST-streg-9" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-streg-9 step 0"
capture noisily stset time, fail(infect)
gm26_save "ST-streg-9" 0 `=_rc'
display as text _n "#### ST-streg-9 step 1"
capture noisily streg age female, distribution(weibull) frailty(invgauss) shared(patient) nolog
gm26_save "ST-streg-9" 1 `=_rc'
display as text _n "#### ST-streg-9 step 2"
capture noisily streg age female, distribution(lnormal) frailty(invgauss) shared(patient) nolog
gm26_save "ST-streg-9" 2 `=_rc'

* ======================================================================
* ST-sts-1 · Stata 19 Survival Analysis Reference Manual, [ST] sts, Remarks and examples, Counting the number lost to censoring: sts list (drug2, Kaplan-Meier survivor function)
display as text _n "==== ST-sts-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "drug2.dta" "https://www.stata-press.com/data/r19/drug2.dta"
if _rc file write gm26 "ST-sts-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-sts-1 step 0"
capture noisily stset studytime, failure(died)
gm26_save "ST-sts-1" 0 `=_rc'
display as text _n "#### ST-sts-1 step 1"
capture noisily sts list
gm26_save "ST-sts-1" 1 `=_rc'

* ======================================================================
* ST-sts-2 · Stata 19 Survival Analysis Reference Manual, [ST] sts, Remarks and examples: sts list, by(posttran) [enter|compare], cumhaz and sts test posttran on the Stanford heart transplant data (stan3)
display as text _n "==== ST-sts-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "stan3.dta" "https://www.stata-press.com/data/r19/stan3.dta"
if _rc file write gm26 "ST-sts-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-sts-2 step 0"
capture noisily stset t1, failure(died) id(id)
gm26_save "ST-sts-2" 0 `=_rc'
display as text _n "#### ST-sts-2 step 1"
capture noisily sts list, by(posttran) enter
gm26_save "ST-sts-2" 1 `=_rc'
display as text _n "#### ST-sts-2 step 2"
capture noisily sts list, by(posttran) compare
gm26_save "ST-sts-2" 2 `=_rc'
display as text _n "#### ST-sts-2 step 3"
capture noisily sts list, cumhaz by(posttran) compare
gm26_save "ST-sts-2" 3 `=_rc'
display as text _n "#### ST-sts-2 step 4"
capture noisily sts test posttran
gm26_save "ST-sts-2" 4 `=_rc'
display as text _n "#### ST-sts-2 step 5"
capture noisily sts test posttran, wilcoxon
gm26_save "ST-sts-2" 5 `=_rc'

* ======================================================================
* ST-sts-3 · Stata 19 Survival Analysis Reference Manual, [ST] sts, Remarks and examples, adjusted survivor functions: sts list, by(drug) adjustfor(age, at(age=50)) compare (drug2)
display as text _n "==== ST-sts-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "drug2.dta" "https://www.stata-press.com/data/r19/drug2.dta"
if _rc file write gm26 "ST-sts-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-sts-3 step 0"
capture noisily stset studytime, failure(died)
gm26_save "ST-sts-3" 0 `=_rc'
display as text _n "#### ST-sts-3 step 1"
capture noisily sts list, by(drug) adjustfor(age, at(age=50)) compare
gm26_save "ST-sts-3" 1 `=_rc'
display as text _n "#### ST-sts-3 step 2"
capture noisily sts list, by(drug) adjustfor(age) compare
gm26_save "ST-sts-3" 2 `=_rc'
display as text _n "#### ST-sts-3 step 3"
capture noisily sts list, strata(drug) adjustfor(age, at(age=50)) compare
gm26_save "ST-sts-3" 3 `=_rc'

* ======================================================================
* ST-stset-1 · Stata 19 Survival Analysis Reference Manual, [ST] stset, Remarks and examples, example 1: single-record data, all failed (kva)
display as text _n "==== ST-stset-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "kva.dta" "https://www.stata-press.com/data/r19/kva.dta"
if _rc file write gm26 "ST-stset-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-stset-1 step 0"
capture noisily stset failtime
gm26_save "ST-stset-1" 0 `=_rc'

* ======================================================================
* ST-stset-2 · Stata 19 Survival Analysis Reference Manual, [ST] stset, Remarks and examples, example 2: single-record data with censoring (kva2)
display as text _n "==== ST-stset-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "kva2.dta" "https://www.stata-press.com/data/r19/kva2.dta"
if _rc file write gm26 "ST-stset-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-stset-2 step 0"
capture noisily stset failtime, failure(failed)
gm26_save "ST-stset-2" 0 `=_rc'

* ======================================================================
* ST-stset-3 · Stata 19 Survival Analysis Reference Manual, [ST] stset, Remarks and examples, example 11: making multiple-record (time-varying) data from stan2 and stsum, by(posttran) / stcox on stan3
display as text _n "==== ST-stset-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "stan3.dta" "https://www.stata-press.com/data/r19/stan3.dta"
if _rc file write gm26 "ST-stset-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-stset-3 step 0"
capture noisily stset t1, failure(died) id(id)
gm26_save "ST-stset-3" 0 `=_rc'
display as text _n "#### ST-stset-3 step 1"
capture noisily stcox age posttran surgery year
gm26_save "ST-stset-3" 1 `=_rc'

* ======================================================================
* ST-stslist-1 · Stata 19 Survival Analysis Reference Manual, [ST] sts list, Remarks and examples: sts list, by(posttran) and risktable(10 40 to 170) (stan3)
display as text _n "==== ST-stslist-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "stan3.dta" "https://www.stata-press.com/data/r19/stan3.dta"
if _rc file write gm26 "ST-stslist-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-stslist-1 step 0"
capture noisily stset t1, failure(died) id(id)
gm26_save "ST-stslist-1" 0 `=_rc'
display as text _n "#### ST-stslist-1 step 1"
capture noisily sts list, by(posttran)
gm26_save "ST-stslist-1" 1 `=_rc'
display as text _n "#### ST-stslist-1 step 2"
capture noisily sts list, risktable(10 40 to 170) by(posttran)
gm26_save "ST-stslist-1" 2 `=_rc'

* ======================================================================
* ST-ststest-1 · Stata 19 Survival Analysis Reference Manual, [ST] sts test, Remarks and examples, test for trend example: log-rank test by group and by dose (marubini)
display as text _n "==== ST-ststest-1"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "marubini.dta" "https://www.stata-press.com/data/r19/marubini.dta"
if _rc file write gm26 "ST-ststest-1" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-ststest-1 step 0"
capture noisily stset time, fail(event)
gm26_save "ST-ststest-1" 0 `=_rc'
display as text _n "#### ST-ststest-1 step 1"
capture noisily sts test group
gm26_save "ST-ststest-1" 1 `=_rc'
display as text _n "#### ST-ststest-1 step 2"
capture noisily sts test dose
gm26_save "ST-ststest-1" 2 `=_rc'

* ======================================================================
* ST-ststest-2 · Stata 19 Survival Analysis Reference Manual, [ST] sts test, Remarks and examples, test for trend: sts test group, trend and sts test dose, trend (marubini)
display as text _n "==== ST-ststest-2"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "marubini.dta" "https://www.stata-press.com/data/r19/marubini.dta"
if _rc file write gm26 "ST-ststest-2" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-ststest-2 step 0"
capture noisily stset time, fail(event)
gm26_save "ST-ststest-2" 0 `=_rc'
display as text _n "#### ST-ststest-2 step 1"
capture noisily sts test group, trend
gm26_save "ST-ststest-2" 1 `=_rc'
display as text _n "#### ST-ststest-2 step 2"
capture noisily sts test dose, trend
gm26_save "ST-ststest-2" 2 `=_rc'

* ======================================================================
* ST-ststest-3 · Stata 19 Survival Analysis Reference Manual, [ST] sts test, Remarks and examples: log-rank, stratified, Wilcoxon, Tarone-Ware, Peto-Peto, Fleming-Harrington and Cox tests of posttran (stan3, Stanford heart transplant)
display as text _n "==== ST-ststest-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "stan3.dta" "https://www.stata-press.com/data/r19/stan3.dta"
if _rc file write gm26 "ST-ststest-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### ST-ststest-3 step 0"
capture noisily stset t1, failure(died) id(id)
gm26_save "ST-ststest-3" 0 `=_rc'
display as text _n "#### ST-ststest-3 step 1"
capture noisily sts test posttran
gm26_save "ST-ststest-3" 1 `=_rc'
display as text _n "#### ST-ststest-3 step 2"
capture noisily generate group = 1 if year <= 69
gm26_save "ST-ststest-3" 2 `=_rc'
display as text _n "#### ST-ststest-3 step 3"
capture noisily replace group=2 if year>=70 & year<=72
gm26_save "ST-ststest-3" 3 `=_rc'
display as text _n "#### ST-ststest-3 step 4"
capture noisily replace group=3 if year>=73
gm26_save "ST-ststest-3" 4 `=_rc'
display as text _n "#### ST-ststest-3 step 5"
capture noisily sts test posttran, strata(group)
gm26_save "ST-ststest-3" 5 `=_rc'
display as text _n "#### ST-ststest-3 step 6"
capture noisily sts test posttran, wilcoxon
gm26_save "ST-ststest-3" 6 `=_rc'
display as text _n "#### ST-ststest-3 step 7"
capture noisily sts test posttran, tware
gm26_save "ST-ststest-3" 7 `=_rc'
display as text _n "#### ST-ststest-3 step 8"
capture noisily sts test posttran, peto
gm26_save "ST-ststest-3" 8 `=_rc'
display as text _n "#### ST-ststest-3 step 9"
capture noisily sts test posttran, fh(0 3)
gm26_save "ST-ststest-3" 9 `=_rc'
display as text _n "#### ST-ststest-3 step 10"
capture noisily sts test posttran, cox
gm26_save "ST-ststest-3" 10 `=_rc'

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

* ======================================================================
* G-rb-3 · The robustness table for a logit: classical (OIM), robust and clustered standard errors, then average marginal effects.
display as text _n "==== G-rb-3"
global GM26_LASTE ""
capture ereturn clear
capture estimates clear
set level 95
capture noisily gm26_use "gm26_states.dta" ""
if _rc file write gm26 "G-rb-3" _tab "-1" _tab "error" _tab "data" _tab "" _tab "`=_rc'" _n
display as text _n "#### G-rb-3 step 0"
capture noisily logit won spending rural
gm26_save "G-rb-3" 0 `=_rc'
display as text _n "#### G-rb-3 step 1"
capture noisily logit won spending rural, vce(robust)
gm26_save "G-rb-3" 1 `=_rc'
display as text _n "#### G-rb-3 step 2"
capture noisily logit won spending rural, vce(cluster state)
gm26_save "G-rb-3" 2 `=_rc'
display as text _n "#### G-rb-3 step 3"
capture noisily margins, dydx(*)
gm26_save "G-rb-3" 3 `=_rc'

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
display as result _n "Done: 267 cases, 636 commands. Please send gm26_results.txt and gm26_certify.log."
