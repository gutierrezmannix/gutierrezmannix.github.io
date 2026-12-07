# Writes tests/data/timeline-dates.dta for tests/timeline-dates.test.mjs (build .125): a synthetic survey whose dates are
# Stata dates — day (%td), mon (%tm), clock (%tc), which the reader turns into text, and qtr (%tq), kept as a number —
# next to the same day written as text (daytxt).
# Rscript calculator/tests/timeline-dates-reference.R
library(haven)
n <- 400; i <- 0:(n - 1)
day <- as.Date("2020-01-01") + (i * 7) %% 182
d <- data.frame(day = day, daytxt = format(day, "%Y-%m-%d"),
                mon = (as.integer(format(day, "%Y")) - 1960) * 12 + as.integer(format(day, "%m")) - 1,
                clock = as.POSIXct(day, tz = "UTC") + (i %% 24) * 3600,
                y = as.integer(i %% 3 == 0 | i %% 7 == 0))
d$qtr <- (as.integer(format(day, "%Y")) - 1960) * 4 + (as.integer(format(day, "%m")) - 1) %/% 3
attr(d$mon, "format.stata") <- "%tm"; attr(d$qtr, "format.stata") <- "%tq"
write_dta(d, file.path(dirname(sub("--file=", "", grep("--file=", commandArgs(FALSE), value = TRUE))), "data", "timeline-dates.dta"), version = 15)
