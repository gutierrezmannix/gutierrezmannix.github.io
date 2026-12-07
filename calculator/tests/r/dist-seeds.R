# Starting points for tests/r/dist-reference.py: R's quantiles (refined there to 40+ digits). Rscript dist-seeds.R <out.json>
DFS <- c('1','2','3','4','5','7.3','10','24.62','30','100','1000','10000','100000','1000000'); s <- list(qt2 = list(), qchi2 = list(), qF = list(), qz = list())
for (df in DFS) for (al in c('0.2','0.1','0.05','0.01','0.001','0.0001')) s$qt2[[paste0(al,'|',df)]] <- qt(1 - as.numeric(al)/2, as.numeric(df))
for (k in c('1','2','3','5','10','30','100','1000')) for (p in c('0.001','0.025','0.05','0.5','0.95','0.975','0.999')) s$qchi2[[paste0(p,'|',k)]] <- qchisq(as.numeric(p), as.numeric(k))
for (a in c('1','2','3','5','10')) for (b in c('2','5','10','30','100','1000')) for (p in c('0.9','0.95','0.99','0.999')) s$qF[[paste0(p,'|',a,'|',b)]] <- qf(as.numeric(p), as.numeric(a), as.numeric(b))
for (p in c('1e-300','1e-50','1e-10','0.0001','0.001','0.01','0.025','0.05','0.1','0.25','0.5','0.75','0.9','0.95','0.975','0.99','0.999','0.9999')) s$qz[[p]] <- qnorm(as.numeric(p))
writeLines(jsonlite::toJSON(s, auto_unbox = TRUE, digits = NA), commandArgs(TRUE)[1])
