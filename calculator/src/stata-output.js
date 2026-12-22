  // GM26 Stata output order begin
  stataTerms(rows) {
    const rank = r => /^(?:\/cut|Cut )/.test(r.raw || r.term || '') ? 2 : /^(?:\(constant\)|_cons|Constant)$/.test(r.raw || r.term || '') ? 1 : 0;
    return [...rows].sort((a,b) => rank(a)-rank(b));
  }
  stataTable(headers, rows, label) {
    const h=React.createElement;
    return h('table',{className:'stata-result-table','aria-label':label},
      h('thead',null,h('tr',null,...headers.map((v,i)=>h('th',{key:i,scope:'col'},v)))),
      h('tbody',null,...rows.map((row,i)=>h('tr',{key:i},...row.map((v,j)=>h(j?'td':'th',{key:j,...(j?{}:{scope:'row'})},v))))));
  }
  stataRegressionVals(out, M, mdl) {
    // GM26 .74: the fit as Stata prints it (Number of obs = …), compact; k stays the internal key
    const LAB={'N USED':'Number of obs','PROB > F':'Prob > F','R-SQUARED':'R-squared','ADJ R-SQUARED':'Adj R-squared','ROOT MSE':'Root MSE','PROB > CHI²':'Prob > chi2','PSEUDO R²':'Pseudo R2','LOG LIKELIHOOD':'Log likelihood'};
    const cell=(k,v,tip='')=>({k,v,tip,lab:LAB[k]||(k==='F'?'F('+this.fmtN(M.df1)+', '+this.fmtN(M.df2)+')':/^LR CHI² \(/.test(k)?'LR chi2('+k.replace(/\D/g,'')+')':k),style:k==='DF'?'display: none;':''}), f=(v,d=4)=>this.fmt(v,d);
    const count=cell('N USED',this.fmtN(M.n),'Observations actually used to estimate this model.');
    out.stataHasAnova=mdl==='ols'&&!M.vce&&Number.isFinite(M.sst);
    if(mdl==='ols') {
      out.sumCells=[count,cell('F',f(M.F,2),'Joint test that all slope coefficients are zero; F may exceed 99,999.'),cell('DF',this.fmtN(M.df1)+', '+this.fmtN(M.df2)),cell('PROB > F',this.fmtP(M.pModel)),cell('R-SQUARED',f(M.R2)),cell('ADJ R-SQUARED',f(M.adjR2)),cell('ROOT MSE',f(M.rmse))];
      if(out.stataHasAnova)out.stataAnovaRows=[
        {source:'Model',ss:f(M.sst-M.sse),df:this.fmtN(M.df1),ms:f((M.sst-M.sse)/M.df1)},
        {source:'Residual',ss:f(M.sse),df:this.fmtN(M.df2),ms:f(M.sse/M.df2)},
        {source:'Total',ss:f(M.sst),df:this.fmtN(M.df1+M.df2),ms:f(M.sst/(M.df1+M.df2))}
      ];
      if(out.stataHasAnova)out.stataAnovaEl=this.stataTable(['Source','SS','df','MS'],out.stataAnovaRows.map(r=>[r.source,r.ss,r.df,r.ms]),'OLS analysis of variance');
      out.stataFitExtra='';
    } else {
      out.sumCells=[count];
      if(!M.vce) {
        const df=M.coefs.filter(c=>c.term!=='(constant)').length,lr=Math.max(0,2*(M.ll-M.llNull));
        if(df>0&&Number.isFinite(lr))out.sumCells.push(cell('LR CHI² ('+df+')',f(lr,2)),cell('PROB > CHI²',this.fmtP(this._E.pChi2(lr,df))));
      }
      else if(M.wald) { const wd=M.wald; out.sumCells.push(wd.kind==='F'?cell('WALD F',f(wd.stat,2),'Joint Wald test of all coefficients, survey design (adjusted F).'):cell('WALD CHI²',f(wd.stat,2),'Joint Wald test of all coefficients with these standard errors (Stata reports it instead of the LR test).'),cell(wd.kind==='F'?'PROB > F':'PROB > CHI²',this.fmtP(wd.p))); out.sumCells.forEach(c=>{ if(c.k==='WALD F')c.lab='F('+wd.df1+', '+wd.df2+')'; if(c.k==='WALD CHI²')c.lab='Wald chi2('+wd.df1+')'; }); } // GM26 .74
      out.sumCells.push(cell('PSEUDO R²',f(M.mcfadden)),cell('LOG LIKELIHOOD',f(M.ll)));
      out.stataFitExtra='Null log likelihood = '+f(M.llNull)+' · Converged: '+(M.converged?'yes':'no');
    }
  }
  stataTtestSummary(out, options, result) {
    const S=this.state,E=this._E,paired=options.mode==='paired',groups=options.mode==='groups';
    const key='stataTT|'+[S.ttMode,S.exploreVar,S.ttY2,S.ttG,S.ttA,S.ttB,S.ttSwap?1:0,S.ttMu,result.alpha,S.dver||0].join('|');
    const data=this.memo(key,()=>{
      let x=options.x,y=options.y;
      if(paired){const xx=[],yy=[];for(let i=0;i<x.length;i++)if(Number.isFinite(x[i])&&Number.isFinite(y[i])){xx.push(x[i]);yy.push(y[i]);}x=Float64Array.from(xx);y=Float64Array.from(yy);}
      const a=E.descNum(x,null),b=y?E.descNum(y,null):null;
      return {a,b};
    });
    const G=v=>Number.isFinite(v)?String(Number(v.toPrecision(7))):'.';
    const row=(label,d)=>{
      const se=d.sd/Math.sqrt(d.n),critical=E.ttCritical(result.alpha,d.n-1);
      return {label,n:this.fmtN(d.n),mean:G(d.mean),se:G(se),sd:G(d.sd),ci:'['+G(d.mean-critical*se)+', '+G(d.mean+critical*se)+']'};
    };
    out.stataTtTitle=groups?(options.equal?'Two-sample t test with equal variances (Student)':'Two-sample t test with unequal variances (Welch)'):paired?'Paired t test':'One-sample t test';
    out.stataTtCI=Number((100*(1-result.alpha)).toFixed(4))+'% conf. interval';
    out.stataTtRows=[row(groups?(options.labels?.[0]||S.ttA||'First group'):S.exploreVar,data.a)];
    if(data.b)out.stataTtRows.push(row(groups?(options.labels?.[1]||S.ttB||'Second group'):S.ttY2,data.b));
    if(groups&&data.b){const a=data.a,b=data.b,nC=a.n+b.n,mC=(a.n*a.mean+b.n*b.mean)/nC;out.stataTtRows.push(row('Combined',{n:nC,mean:mC,sd:Math.sqrt(((a.n-1)*a.sd**2+(b.n-1)*b.sd**2+a.n*(a.mean-mC)**2+b.n*(b.mean-mC)**2)/(nC-1))}));}
    if(groups||paired)out.stataTtRows.push({label:'diff (first − second)',n:paired?this.fmtN(result.nA):'—',mean:G(result.estimate),se:G(result.se),sd:paired?G(result.sd):'—',ci:'['+G(result.lo)+', '+G(result.hi)+']'});
    out.stataTtEl=this.stataTable(['Variable / group','Obs','Mean','Std. err.','Std. dev.',out.stataTtCI],out.stataTtRows.map(r=>[r.label,r.n,r.mean,r.se,r.sd,r.ci]),'T-test sample summary');
    out.ttCells=out.ttCells.filter(c=>/^T \(DF\)$|^P$|COHEN|TEST VALUE/.test(c.k));
    const lines=[['Variable / group','Obs','Mean','Std. err.','Std. dev.',out.stataTtCI],...out.stataTtRows.map(r=>[r.label,r.n,r.mean,r.se,r.sd,r.ci])];
    const table=out.stataTtTitle+'\n'+lines.map(r=>r.join('\t')).join('\n')+'\n\n'+(options.mode==='value'?'Mean':'Mean difference (first minus second)')+'\t'+result.estimate+'\nStandard error\t'+result.se+'\nt\t'+result.t+'\ndf\t'+result.df+'\np (two-sided)\t'+result.p+'\nCI lower\t'+result.lo+'\nCI upper\t'+result.hi+'\nConfidence level\t'+(1-result.alpha)+'\nN (first sample / complete pairs)\t'+result.nA+(groups?'\nN (second sample)\t'+result.nB:'');
    if(this._ttLast){this._ttLast.tbl=table;this._ttLast.tblStata=this.ttStataText(options,result,data);this._ttLast.tblR=this.ttRText(options,result,data);}
    out.ttCopy=()=>this.copyTSV('ttestx',table);
  }
  // Console output as Stata and R print it (fixed width), for the t-test workspace.
  ttStataText(options,result,data){
    const S=this.state,paired=options.mode==='paired',groups=options.mode==='groups',lv=Number((100*(1-result.alpha)).toFixed(4));
    const g=v=>{if(!Number.isFinite(v))return '.';if(v!==0&&(Math.abs(v)>=1e9||Math.abs(v)<1e-5))return v.toExponential(3).replace(/e([+-])(\d)$/,'e$10$2');for(let d=7;d>=1;d--){const t=Number(v.toPrecision(d)).toString().replace(/^(-?)0\./,'$1.');if(t.length<=9)return t;}return String(Math.round(v));};
    const n=v=>Number(v).toLocaleString('en-US'),R=(v,w)=>String(v).padStart(w),ab=v=>{v=String(v);return v.length>8?v.slice(0,6)+'~'+v.slice(-1):v;};
    const p4=v=>Number.isFinite(v)?v.toFixed(4):'.',dash='-'.repeat(78),mid='---------+'+'-'.repeat(68);
    const row=(label,d,ci)=>{const se=d.sd/Math.sqrt(d.n),cr=this._E.ttCritical(result.alpha,d.n-1);return R(ab(label),8)+' |'+R(n(d.n),8)+R(g(d.mean),12)+R(g(se),12)+R(g(d.sd),12)+R(g(d.mean-cr*se),12)+R(g(d.mean+cr*se),12);};
    const head=R(groups?'Group':'Variable',8)+' |     Obs        Mean    Std. err.   Std. dev.   ['+lv+'% conf. interval]';
    const tails=(t,p,h,w0=33,w1=30)=>{const lo=t<0?p/2:1-p/2,hi=1-lo;return [h[0].padEnd(w0)+h[1].padEnd(w1)+h[2],' Pr(T < t) = '+p4(lo)+'         Pr(|T| > |t|) = '+p4(p)+'          Pr(T > t) = '+p4(hi)];};
    const L=[];
    if(groups){
      const gg=this.ttGroups(),flip=gg.flip,s=flip?-1:1,a=flip?data.b:data.a,b=flip?data.a:data.b,la=this.vlabel(S.ttG,gg.lo),lb=this.vlabel(S.ttG,gg.hi);
      const t=s*result.t,est=s*result.estimate,clo=flip?-result.hi:result.lo,chi=flip?-result.lo:result.hi;
      const nC=a.n+b.n,mC=(a.n*a.mean+b.n*b.mean)/nC,sdC=Math.sqrt(((a.n-1)*a.sd**2+(b.n-1)*b.sd**2+a.n*(a.mean-mC)**2+b.n*(b.mean-mC)**2)/(nC-1));
      L.push('Two-sample t test with '+(options.equal?'equal':'unequal')+' variances',dash,head,mid,row(la,a),row(lb,b),mid,row('Combined',{n:nC,mean:mC,sd:sdC}),mid,R('diff',8)+' |'+R('',8)+R(g(est),12)+R(g(result.se),12)+R('',12)+R(g(clo),12)+R(g(chi),12),dash);
      L.push(('    diff = mean('+ab(la)+') - mean('+ab(lb)+')').padEnd(66)+'t = '+R(p4(t),8),options.equal?'H0: diff = 0'.padEnd(49)+'Degrees of freedom = '+R(result.df,8):'H0: diff = 0'.padEnd(33)+"Satterthwaite's degrees of freedom = "+R(this.cqG0(result.df,8),8),'',...tails(t,result.p,['    Ha: diff < 0','Ha: diff != 0','Ha: diff > 0']));
    }else if(paired){
      L.push('Paired t test',dash,head,mid,row(S.exploreVar,data.a),row(S.ttY2,data.b),mid,R('diff',8)+' |'+R(n(result.nA),8)+R(g(result.estimate),12)+R(g(result.se),12)+R(g(result.sd),12)+R(g(result.lo),12)+R(g(result.hi),12),dash);
      L.push(('     mean(diff) = mean('+ab(S.exploreVar)+' - '+ab(S.ttY2)+')').padEnd(66)+'t = '+R(p4(result.t),8),' H0: mean(diff) = 0'.padEnd(49)+'Degrees of freedom = '+R(result.df,8),'',...tails(result.t,result.p,[' Ha: mean(diff) < 0','Ha: mean(diff) != 0','Ha: mean(diff) > 0'],30,30));
    }else{
      const mu=this.ttMuNum();
      L.push('One-sample t test',dash,head,mid,row(S.exploreVar,data.a),dash);
      L.push(('    mean = mean('+ab(S.exploreVar)+')').padEnd(66)+'t = '+R(p4(result.t),8),('H0: mean = '+g(mu)).padEnd(49)+'Degrees of freedom = '+R(result.df,8),'',...tails(result.t,result.p,['    Ha: mean < '+g(mu),'Ha: mean != '+g(mu),'Ha: mean > '+g(mu)],32,31));
    }
    return L.join('\n');
  }
  ttRText(options,result,data){
    const S=this.state,paired=options.mode==='paired',groups=options.mode==='groups',conf=Number((100*(1-result.alpha)).toFixed(4));
    // R's format(): minimal significant digits (≤ digits), a common number of decimals for a vector, fixed or
    // scientific notation whichever is narrower, padded to a common width.
    const need=(v,d)=>{const t=Number(v.toPrecision(d));for(let k=1;k<=d;k++)if(Number(v.toPrecision(k))===t)return k;return d;};
    const rfmt=(vals,d=7)=>{const f=vals.filter(v=>Number.isFinite(v)&&v!==0);let rgt=0,sg=1;for(const v of f){const k=need(v,d),e=Math.floor(Math.log10(Math.abs(Number(v.toPrecision(k)))));rgt=Math.max(rgt,k-1-e);sg=Math.max(sg,k);}
      const nf=v=>v===Infinity?'Inf':v===-Infinity?'-Inf':'NA',fixed=vals.map(v=>Number.isFinite(v)?v.toFixed(Math.min(rgt,20)):nf(v)),sci=vals.map(v=>Number.isFinite(v)?v.toExponential(sg-1).replace(/e([+-])(\d)$/,'e$10$2'):nf(v));
      const fw=Math.max(...fixed.map(x=>x.length)),sw=Math.max(...sci.map(x=>x.length)),use=fw<=sw?fixed:sci,w=Math.max(...use.map(x=>x.length));return use.map(x=>x.padStart(w));};
    const sig=(v,d=7)=>rfmt([v],d)[0],pv=p=>p<2.2e-16?'< 2.2e-16':'= '+sig(p,4),ci=(a,b)=>' '+rfmt([a,b]).join(' ');
    const est=(names,vals)=>{const v=rfmt(vals),w=Math.max(...names.map(n=>n.length),...v.map(x=>x.length));return [names.map(n=>n.padStart(w)).join(' ')+' ',v.map(x=>x.padStart(w)).join(' ')+' '];};
    const L=[''];
    // build .88: a one-sided test prints as R prints it: the alternative in R's own order of the groups, one tail's p and
    // the one-sided interval (Inf at the open end); it used to print the two-sided p under a one-sided command
    const alt=S.ttAlt||'two',fl=groups&&this.ttGroups().flip,sR=fl?-1:1,rAlt=alt==='two'?'two':((alt==='gt')!==fl?'greater':'less');
    const tR=sR*result.t,pR=rAlt==='two'?result.p:rAlt==='greater'?(tR>0?result.p/2:1-result.p/2):(tR<0?result.p/2:1-result.p/2),hyp=rAlt==='two'?'is not equal to ':rAlt==='greater'?'is greater than ':'is less than ';
    const c1=this._E.ttCritical(2*result.alpha,result.df),oneCI=(e,lo,hi)=>rAlt==='two'?[lo,hi]:rAlt==='greater'?[e-c1*result.se,Infinity]:[-Infinity,e+c1*result.se];
    if(groups){
      const gg=this.ttGroups(),flip=gg.flip,s=flip?-1:1,a=flip?data.b:data.a,b=flip?data.a:data.b,la=this.vlabel(S.ttG,gg.lo),lb=this.vlabel(S.ttG,gg.hi);
      const lo=flip?-result.hi:result.lo,hi=flip?-result.lo:result.hi,e1='mean in group '+la,e2='mean in group '+lb,w=Math.max(e1.length,e2.length);
      L.push(options.equal?'\t Two Sample t-test':'\tWelch Two Sample t-test','','data:  '+S.exploreVar+' by '+S.ttG,'t = '+sig(s*result.t,5)+', df = '+sig(result.df,5)+', p-value '+pv(pR),'alternative hypothesis: true difference in means between group '+la+' and group '+lb+' '+hyp+'0',conf+' percent confidence interval:',ci(...oneCI(s*result.estimate,lo,hi)),'sample estimates:',...est([e1,e2],[a.mean,b.mean]));void w;
    }else if(paired){
      L.push('\tPaired t-test','','data:  df$'+S.exploreVar+' and df$'+S.ttY2,'t = '+sig(result.t,5)+', df = '+sig(result.df,5)+', p-value '+pv(pR),'alternative hypothesis: true mean difference '+hyp+'0',conf+' percent confidence interval:',ci(...oneCI(result.estimate,result.lo,result.hi)),'sample estimates:',...est(['mean difference'],[result.estimate]));
    }else{
      L.push('\tOne Sample t-test','','data:  df$'+S.exploreVar,'t = '+sig(result.t,5)+', df = '+sig(result.df,5)+', p-value '+pv(pR),'alternative hypothesis: true mean '+hyp+this.ttMuNum(),conf+' percent confidence interval:',ci(...oneCI(result.estimate,result.lo,result.hi)),'sample estimates:',...est(['mean of x'],[result.estimate]));
    }
    return L.join('\n');
  }
  stataOutputVals(out) {
    const order=(rows,keys)=>rows&&[...rows].sort((a,b)=>{const x=keys.indexOf(a.k),y=keys.indexOf(b.k);return(x<0?keys.length:x)-(y<0?keys.length:y);});
    out.descCells=order(out.descCells,['N VALID','MEAN','SD','MIN','MAX','MEDIAN','Q1','Q3']);
    out.crCells=order(out.crCells,['N COMPLETE','ITEMS','ALPHA','VERDICT']);
    if(out.coefRows)out.coefRows=this.stataTerms(out.coefRows).map(c=>({...c,term:c.raw==='(constant)'?'_cons':c.term}));
    if(out.tsRows)out.tsRows=this.stataTerms(out.tsRows);
    if(out.semFitCells){
      const ll=out.semFitCells.find(c=>c.k==='LOG LIKELIHOOD');
      out.stataSemSample=out.semFitSub+(ll?' · Log likelihood = '+ll.v:'');
      out.semFitCells=order(out.semFitCells.filter(c=>!['N','LOG LIKELIHOOD'].includes(c.k)),['CHI²','DF','P','RMSEA','CFI','TLI','SRMR']);
    }
    if(out.semRows){
      const blocks=[];for(const row of out.semRows){if(row.isHead)blocks.push([]);if(blocks.length)blocks.at(-1).push(row);}
      const rank=b=>b[0].term.startsWith('PATHS')?0:b[0].term.startsWith('MEASUREMENT')?1:b[0].term.startsWith('INTERCEPTS')?2:b[0].term.startsWith('ITEM ERROR')?3:4;
      out.semRows=blocks.sort((a,b)=>rank(a)-rank(b)).flat();
    }
  }
  // GM26 Stata output order end
