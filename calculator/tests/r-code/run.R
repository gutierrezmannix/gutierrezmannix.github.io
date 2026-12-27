# Rscript run.R in.json out.json : runs the logged R code of each case as a student would, step by step in one R session of its own, and
# keeps what it prints, the errors and the warnings. Called by run.mjs.
suppressPackageStartupMessages(library(jsonlite)); a <- commandArgs(TRUE); L <- fromJSON(a[1], simplifyVector = FALSE); top <- tempfile("r-code"); dir.create(top)
if (!exists("%||%")) `%||%` <- function(x, y) if (is.null(x)) y else x   # marginaleffects expects it from R itself, which has it since R 4.4
options(digits = 9, width = 220, scipen = 3, max.print = 20000, warn = 1)
ev <- function(code, env, limit = 120) {
  if (!nzchar(trimws(code)) || all(grepl("^\\s*(#|$)", strsplit(code, "\n")[[1]]))) return(list(st = "comment"))
  err <- ""; W <- character(); setTimeLimit(elapsed = limit, transient = TRUE)
  P <- tryCatch(parse(text = code), error = function(e) { err <<- conditionMessage(e); NULL })   # as R does with pasted lines, it goes on after an error
  o <- capture.output(withCallingHandlers(for (e in P) tryCatch({ v <- withVisible(eval(e, env)); if (v$visible) print(v$value) }, error = function(e) if (!nzchar(err)) err <<- conditionMessage(e)),
    warning = function(w) { W <<- c(W, conditionMessage(w)); invokeRestart("muffleWarning") }, message = function(m) invokeRestart("muffleMessage"))); setTimeLimit()
  list(st = if (nzchar(err)) "error" else "ran", err = err, out = substr(paste(o, collapse = "\n"), 1, 60000), warn = as.list(unique(W)))
}
one <- function(x) {
  if (!is.null(x$skip)) return(list(id = x$id, skip = x$skip)); pdf(NULL); d <- tempfile("case", top); dir.create(d, recursive = TRUE); file.symlink(normalizePath(x$file), file.path(d, basename(x$file))); setwd(d); env <- new.env(parent = globalenv())
  list(id = x$id, head = ev(x$head, env), steps = lapply(x$steps, function(s) ev(s$r, env)))
}
fork <- function(x) {
  p <- parallel::mcparallel(one(x), silent = TRUE); r <- tryCatch(parallel::mccollect(p, wait = FALSE, timeout = 400), error = function(e) NULL)
  if (is.null(r)) { tools::pskill(p$pid, 9); parallel::mccollect(p, wait = TRUE); return(list(id = x$id, skip = "R took too long, or crashed")) }
  if (is.list(r[[1]])) r[[1]] else list(id = x$id, skip = paste("R crashed:", substr(as.character(r[[1]])[1], 1, 200)))
}
writeLines(toJSON(lapply(L, fork), auto_unbox = TRUE, null = "null"), a[2]); unlink(top, recursive = TRUE)
