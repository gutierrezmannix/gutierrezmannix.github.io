#!/bin/bash
# q.sh FILTER [n]: collect the R code of the cases that match with the current build, run it in R, list errors and the least covered steps
S=/tmp/claude-0/s/795181015627/scratchpad; D=$S/wt/p6/calculator; O=$S/r8/run; mkdir -p $O; cd $O; rm -f h*.json o*.json
for k in 0 1 2 3; do (timeout 900 node $S/r7/hc.mjs $D $k 4 $O/h$k.json "$1" > n$k.txt 2>&1; timeout 1500 Rscript $S/r7/rc.R h$k.json o$k.json > r$k.txt 2>&1) & done; wait
python3 $S/r8/rep.py ${2:-40}
