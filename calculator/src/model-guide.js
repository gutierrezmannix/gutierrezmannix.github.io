  // GM26 model guide methods begin
  modelGuideData() { const retired=new Set(this.asRetired?this.asRetired():[]); return __MODEL_GUIDE_DATA__.filter(m=>!(m.route&&retired.has(m.route.analysisId))); }
  modelGuideCurrent() {
    const S=this.state;
    if(S.tab==='analysis'&&S.analysisId!=='__directory')return 'advanced-'+S.analysisId;
    if(S.tab==='ttest')return 'ttest-'+(S.ttMode==='value'?'value':S.ttMode==='paired'?'paired':'groups');
    if(S.tab==='two') { const spec=this.twoSpec();return spec?.mode==='ct'?'chi-square':spec?.mode==='means'?(spec.nG===2?'ttest-groups':'anova'):'pearson'; }
    if(S.tab==='reg')return ({ols:'ols',logistic:'logistic',ologit:'ordinal',poisson:'poisson'})[S.regModel]||'ols';
    return ({one:'univariate',plots:'univariate',text:'word-frequency',ts:'time-series',ergm:'centrality',sem:'cfa',data:'alpha'})[S.tab]||'univariate';
  }
  openModelGuide() {
    this.setState({mfPane:'help',mfDock:true,mfBrowseDock:this.state.tab==='browse'?true:this.state.mfBrowseDock,mfMobile:'dock',mfFile:false,mfNav:'',mfSettings:false,
      dhOpen:false,exOpen:false,modelGuideQuery:'',modelGuideCategory:'',modelGuideId:this.modelGuideCurrent()});
  }
  modelGuideVals(out) {
    const S=this.state,models=this.modelGuideData(),current=this.modelGuideCurrent();
    const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9\s]/g,' ');
    const query=S.modelGuideQuery||'',category=S.modelGuideCategory||'';
    // build .119: a query word matches the start of a word (chi finds chi-square, not machine or which), and common
    // Spanish terms find their English entries (regresión, correlación, medias, encuesta …)
    const ES={regresion:'regression',regresiones:'regression',correlacion:'correlation',correlaciones:'correlation',media:'mean',medias:'means',mediana:'median',prueba:'test',pruebas:'test',proporcion:'proportion',proporciones:'proportion',varianza:'variance',encuesta:'survey',encuestas:'survey',supervivencia:'survival',sobrevivencia:'survival',texto:'text',textos:'text',redes:'network',red:'network',series:'series',tiempo:'time',logistica:'logistic',multinivel:'multilevel',conglomerados:'cluster',conglomerado:'cluster',imputacion:'impute',faltantes:'missing',perdidos:'missing',ponderacion:'weight',pesos:'weight',factorial:'factor',factores:'factor',cuadrado:'square',ji:'chi',grupos:'group',grupo:'group',comparar:'compare',diferencia:'difference',ecuaciones:'equation',estructurales:'structural',temas:'topic',sentimiento:'sentiment',prediccion:'predict',clasificacion:'classification',arbol:'tree',bosque:'forest',muestra:'sample',potencia:'power',tamano:'size',confiabilidad:'reliability',escala:'scale'};
    const words=norm(query).trim().split(/\s+/).filter(Boolean).map(w=>ES[w]||w),hayWords=t=>norm(t).split(/\s+/).filter(Boolean),hit=(hay,w)=>hay.some(x=>x.startsWith(w)),strong=m=>words.length&&words.every(w=>hit(hayWords([m.id,m.aliases||'',m.title].join(' ')),w))?1:0;   // title matches first
    out.modelGuideQuery=query;out.modelGuideCategory=category;
    out.modelGuideQuerySet=e=>this.setState({modelGuideQuery:e.target.value});
    out.modelGuideCategorySet=e=>this.setState({modelGuideCategory:e.target.value,modelGuideId:''});
    out.modelGuideReset=()=>this.setState({modelGuideQuery:'',modelGuideCategory:'',modelGuideId:''});
    out.modelGuideHasFilter=!!(query||category);
    out.modelGuideCurrent=()=>this.openModelGuide();
    out.modelGuideCategories=[['summary','Descriptive analysis'],['means','Compare means'],['association','Association'],['regression','Regression'],
      ['text','Text analysis'],['time','Time series'],['networks','Networks analysis'],['sem','Structural equation modeling'],['other','Other tools'],['basics','Key terms']].map(([id,label])=>({id,label}));
    const selected=S.modelGuideId==null?current:S.modelGuideId;
    out.modelGuideEntries=models.filter(m=>(!category||m.category===category)&&(hay=>words.every(w=>hit(hay,w)))(hayWords([m.id,m.aliases||'',m.title,m.question,m.what,m.use,m.data,m.read,m.caution,m.example].join(' ')))).sort((a,b)=>strong(b)-strong(a)).map(m=>({
      id:m.id,title:m.title,question:m.question,open:selected===m.id,hasRoute:!!m.route,
      toggle:()=>this.setState({modelGuideId:selected===m.id?'':m.id}),
      fields:[['What it does',m.what],['Use it for',m.use],['Data needed',m.data],['Read the result',m.read],['Keep in mind',m.caution],['Example',m.example]].map(([label,text])=>({label,text})),
      sources:m.sources,hasSources:!!m.sources.length,
      go:()=>{if(m.route)this.setState(Object.assign({mfMobile:'analysis',mfFile:false,mfNav:'',mfSettings:false},m.route));}
    }));
    out.modelGuideEmpty=!out.modelGuideEntries.length;
    out.modelGuideCount=out.modelGuideEntries.length+' of '+models.length+' guide entries';
  }
  // GM26 model guide methods end
