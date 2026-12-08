# The synthetic datasets of the Stata check (build .126), written as Stata files with full (double) precision, from
# tests/data/wild-bootstrap-reference.json: gm26_states.dta (160 rows, 8 states: the robustness-table example) and
# gm26_clusters30.dta (30 clusters of unequal size). Rscript calculator/tests/stata-cert/make-data.R
suppressMessages({ library(haven); library(jsonlite) })
here <- dirname(sub("--file=", "", grep("--file=", commandArgs(FALSE), value = TRUE)))
R <- fromJSON(file.path(here, "..", "data", "wild-bootstrap-reference.json"))
st <- c("Aguascalientes", "Baja California", "Campeche", "Durango", "Guerrero", "Hidalgo", "Jalisco", "Morelos")
d1 <- R$data$d1
states <- data.frame(approval = d1$y, spending = d1$x1, rural = d1$x2, incumbent = as.integer(d1$x3),
                     state = labelled(as.integer(d1$cl), setNames(1:8, st)), w = d1$w, won = as.integer(d1$y > 1.2))
attr(states$approval, "label") <- "Approval of the governor (synthetic)"; attr(states$state, "label") <- "State"
write_dta(states, file.path(here, "data", "gm26_states.dta"), version = 15)
d2 <- R$data$d2
write_dta(data.frame(y = d2$y, x1 = d2$x1, x2 = d2$x2, x3 = as.integer(d2$x3), cl = as.integer(d2$cl), w = d2$w), file.path(here, "data", "gm26_clusters30.dta"), version = 15)
cat("wrote gm26_states.dta and gm26_clusters30.dta\n")
