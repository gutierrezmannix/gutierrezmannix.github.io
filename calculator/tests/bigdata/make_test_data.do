* GM26 large-file test data, made up from random numbers (no real data).
* Makes the same kind of files as make-data.mjs, in Stata, so the calculator can be tested on your own computer.
* Run it from a folder OUTSIDE the GitHub repository, then open the files in the calculator (File > Open).
* Delete the files when you are done. Do not upload them anywhere.
*
* Files written (sizes on disk are approximate):
*   gm26_num_1m.dta    1 million rows x 100 variables    0.35 GB
*   gm26_num_5m.dta    5 million rows x 100 variables    1.7 GB
*   gm26_num_10m.dta  10 million rows x 100 variables    3.5 GB
*   gm26_num_20m.dta  20 million rows x 100 variables    7.1 GB
*   gm26_text_1m.dta   1 million tweets x 50 variables   0.3 GB
*   gm26_text_4m.dta   4 million tweets x 50 variables   1.2 GB
*   gm26_text_8m.dta   8 million tweets x 50 variables   2.5 GB
* To make only some of them, edit the two lists below.

version 14
clear all
set more off
local numsizes  1 5 10 20
local textsizes 1 4 8

* ---------------------------------------------------------------- numeric files
* id year state female age educ income, then x# (double), f# (float), c# (int), d# (byte), and y last
program define gm26_numeric
    args millions
    clear
    set seed 26
    set obs `=`millions' * 1000000'
    gen long id = _n
    gen int year = 2000 + floor(runiform() * 25)
    gen byte state = 1 + floor(runiform() * 32)
    gen byte female = runiform() < 0.52
    gen byte age = 18 + floor(runiform() * 73)
    gen byte educ = 1 + floor(runiform() * 5)
    gen double income = round(exp(9.5 + 0.8 * rnormal()))
    replace income = . if runiform() < 0.03
    label define educ_lbl 1 "Less than high school" 2 "High school" 3 "Some college" 4 "Bachelor" 5 "Graduate"
    label values educ educ_lbl
    label variable state "State"
    label variable educ "Education"
    * 92 more variables in the same repeating pattern as make-data.mjs: double float float int byte double float int byte byte
    local nx 0
    local nf 0
    local nc 0
    local nd 0
    forvalues i = 1/92 {
        local t = mod(`i' - 1, 10)
        if inlist(`t', 0, 5) {
            local ++nx
            gen double x`nx' = 50 + 10 * rnormal()
            replace x`nx' = . if runiform() < 0.02
        }
        else if inlist(`t', 1, 2, 6) {
            local ++nf
            gen float f`nf' = rnormal()
            replace f`nf' = . if runiform() < 0.02
        }
        else if inlist(`t', 3, 7) {
            local ++nc
            gen int c`nc' = 1 + floor(runiform() * 50)
        }
        else {
            local ++nd
            gen byte d`nd' = runiform() < 0.4
        }
    }
    gen double y = 1 + 0.5 * (cond(missing(x1), 50, x1) - 50) / 10 - 0.3 * (cond(missing(x2), 50, x2) - 50) / 10 ///
        + 0.2 * cond(missing(f1), 0, f1) + 0.1 * educ + rnormal()
    label variable y "Outcome"
    save "gm26_num_`millions'm.dta", replace
end

* ---------------------------------------------------------------- text files
* tweet_id (str19), text (strL), user (str15), lang (str2), created (%tc), likes retweets replies quotes followers,
* verified, state (60% missing), then numeric variables until there are 50
program define gm26_text
    args millions
    clear
    set seed 26
    set obs `=`millions' * 1000000'
    gen str19 tweet_id = string(1500000000, "%10.0f") + string(_n, "%09.0f")
    local v1 "the a of to and in is it for on that this with you we they el la de que y en los se del las un por con no una su para es al lo como más pero sus le ya o fue este ha sí porque esta son entre cuando muy sin sobre también me hasta hay donde quien desde todo nos durante todos uno les ni contra otros ese eso"
    local v2 "border frontera vote voto elección election mayor alcalde governor gobernador congress congreso senate senado president presidente policy política health salud school escuela water agua wall muro bridge puente migration migración economy economía jobs empleo trade comercio security seguridad México Texas valley valle Brownsville McAllen Edinburg Reynosa Matamoros news noticias today hoy mañana tomorrow people gente family familia"
    local v3 "#RGV #Texas #México #elecciones #border #frontera #News #Política #vote 😀 🙏 🔥 🇲🇽 🇺🇸 👏 😡"
    local vocab `"`v1' `v2' `v3'"'
    local nv : word count `vocab'
    gen byte nw = 3 + floor(runiform()^2 * 38)
    gen strL text = word(`"`vocab'"', ceil(runiform() * `nv'))
    forvalues j = 2/40 {
        quietly replace text = text + " " + word(`"`vocab'"', ceil(runiform() * `nv')) if `j' <= nw & ustrlen(text) < 260
    }
    drop nw
    label variable text "Tweet text"
    gen str15 user = "user" + string(floor(runiform() * 2000000), "%9.0f")
    gen str2 lang = cond(runiform() < 0.55, "es", cond(runiform() < 0.78, "en", "pt"))
    gen double created = 1956528000000 + floor(runiform() * 3.15e10)
    format created %tc
    foreach v in likes retweets replies quotes {
        gen long `v' = floor(exp(runiform() * 8) - 1)
    }
    gen long followers = floor(exp(runiform() * 14))
    gen byte verified = runiform() < 0.05
    gen byte state = 1 + floor(runiform() * 32)
    replace state = . if runiform() < 0.6
    * 37 numeric variables in the same repeating pattern as the numeric files
    local nx 0
    local nf 0
    local nc 0
    local nd 0
    forvalues i = 1/37 {
        local t = mod(`i' - 1, 10)
        if inlist(`t', 0, 5) {
            local ++nx
            gen double x`nx' = 50 + 10 * rnormal()
        }
        else if inlist(`t', 1, 2, 6) {
            local ++nf
            gen float f`nf' = rnormal()
        }
        else if inlist(`t', 3, 7) {
            local ++nc
            gen int c`nc' = 1 + floor(runiform() * 50)
        }
        else {
            local ++nd
            gen byte d`nd' = runiform() < 0.4
        }
    }
    save "gm26_text_`millions'm.dta", replace
end

foreach m of local numsizes {
    display as text "making gm26_num_`m'm.dta"
    gm26_numeric `m'
}
foreach m of local textsizes {
    display as text "making gm26_text_`m'm.dta"
    gm26_text `m'
}
clear
program drop gm26_numeric gm26_text
display as text "done"
