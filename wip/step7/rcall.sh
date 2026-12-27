cd /tmp/claude-0/s/795181015627/scratchpad/r7; for k in 0 1 2 3; do timeout 1500 Rscript rc.R con/h$k.json con/o$k.json > con/er$k.txt 2>&1 & done; wait; echo ALL
