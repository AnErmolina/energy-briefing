import {fetchGridReliability, fetchGridQueue} from './grid-source.mjs';
export async function refresh(previous={metrics:[]}) {
const now=new Date().toISOString();
const specs=[
 ['renewables','Renewable energy share','Energy transition','Share of renewables in gross final energy consumption (SHARES methodology).','%', 'nrg_ind_ren',{nrg_bal:'REN',unit:'PC'},1],
 ['dependency','Energy import dependency','Energy security','Net energy imports as a share of gross available energy; values can be negative or exceed 100%.','%', 'nrg_ind_id',{siec:'TOTAL',unit:'PC'},1],
 ['price','Household electricity price','Prices','Households using 2,500–4,999 kWh per year; all taxes and levies included; half-year average.','cents/kWh','nrg_pc_204',{siec:'E7000',nrg_cons:'KWH2500-4999',unit:'KWH',tax:'I_TAX',currency:'EUR'},100],
 ['demand','Electricity inland demand','Electricity','Annual inland electricity demand according to the energy balance, not household use alone.','TWh','nrg_cb_e',{nrg_bal:'ID',siec:'E7000',unit:'GWH'},0.001],
 ['imports','Electricity imports','Electricity','Annual gross imports of electricity. EU aggregate may include trade between member countries; it is not external EU trade.','TWh','nrg_cb_e',{nrg_bal:'IMP',siec:'E7000',unit:'GWH'},0.001],
 ['exports','Electricity exports','Electricity','Annual gross exports of electricity. EU aggregate may include trade between member countries; it is not external EU trade.','TWh','nrg_cb_e',{nrg_bal:'EXP',siec:'E7000',unit:'GWH'},0.001],
 ['gridloss','Electricity network losses','Networks','Reported electricity transmission and distribution losses; not a measure of network congestion. Latest observations may lag other indicators.','TWh','nrg_cb_e',{nrg_bal:'LOSS',siec:'E7000',unit:'GWH'},0.001],
 ['generation','Gross electricity generation','Electricity','Total annual gross electricity production across energy sources.','TWh','nrg_bal_peh',{nrg_bal:'GEP',siec:'TOTAL',unit:'GWH'},0.001],
 ['wind','Wind electricity generation','Electricity mix','Annual gross electricity production from wind.','TWh','nrg_bal_peh',{nrg_bal:'GEP',siec:'RA300',unit:'GWH'},0.001],
 ['solar','Solar photovoltaic generation','Electricity mix','Annual gross electricity production from solar photovoltaics.','TWh','nrg_bal_peh',{nrg_bal:'GEP',siec:'RA420',unit:'GWH'},0.001],
 ['gasgen','Gas electricity generation','Electricity mix','Annual gross electricity production from natural gas.','TWh','nrg_bal_peh',{nrg_bal:'GEP',siec:'G3000',unit:'GWH'},0.001],
 ['coalgen','Solid fossil electricity generation','Electricity mix','Annual gross electricity production from solid fossil fuels.','TWh','nrg_bal_peh',{nrg_bal:'GEP',siec:'C0000X0350-0370',unit:'GWH'},0.001],
 ['monthwind','Monthly net wind generation','Generation trends','Monthly net electricity generated from wind, after power plant own use. Not directly comparable with annual gross generation.','TWh','nrg_cb_pem',{siec:'RA300',unit:'GWH'},0.001],
 ['monthsolar','Monthly net solar PV generation','Generation trends','Monthly net electricity generated from solar PV, after power plant own use.','TWh','nrg_cb_pem',{siec:'RA420',unit:'GWH'},0.001],
 ['monthgas','Monthly net natural gas generation','Generation trends','Monthly net electricity generated from natural gas, after power plant own use.','TWh','nrg_cb_pem',{siec:'G3000',unit:'GWH'},0.001],
 ['monthtotal','Monthly net electricity generation','Generation trends','Monthly total net electricity generation, after power plant own use. Not directly comparable with annual gross generation.','TWh','nrg_cb_pem',{siec:'TOTAL',unit:'GWH'},0.001],
 ['gasdemand','Natural gas consumption','Gas','Monthly observed inland consumption in energy units, using gross calorific value.','TWh','nrg_cb_gasm',{nrg_bal:'IC_OBS',siec:'G3000',unit:'TJ_GCV'},1/3600],
 ['nuclear','Nuclear electricity generation','Electricity mix','Annual gross electricity production from nuclear heat.','TWh','nrg_bal_peh',{nrg_bal:'GEP',siec:'N900H',unit:'GWH'},0.001],
 ['windcapacity','Wind capacity','Capacity','Net maximum electrical capacity of wind installations at year end.','GW','nrg_inf_epc',{siec:'RA300',plant_tec:'CAP_NET_ELC',operator:'TOTAL',unit:'MW'},0.001],
 ['solarcapacity','Solar photovoltaic capacity','Capacity','Net maximum electrical capacity of solar photovoltaic installations.','GW','nrg_inf_epc',{siec:'RA420',plant_tec:'CAP_NET_ELC',operator:'TOTAL',unit:'MW'},0.001],
 ['gascapacity','Natural gas capacity','Capacity','Net maximum electrical capacity classified by Eurostat as natural gas; multi-fuel plant categories are separate.','GW','nrg_inf_epc',{siec:'G3000',plant_tec:'CAP_NET_ELC',operator:'TOTAL',unit:'MW'},0.001],
 ['coalcapacity','Coal and manufactured gases capacity','Capacity','Net maximum electrical capacity classified as coal and manufactured gases; not coal alone. Multi-fuel plant categories are separate.','GW','nrg_inf_epc',{siec:'C0000',plant_tec:'CAP_NET_ELC',operator:'TOTAL',unit:'MW'},0.001],
 ['nuclearcapacity','Nuclear fuels and other fuels n.e.c. capacity','Capacity','Eurostat combines nuclear fuels and other fuels not elsewhere classified in this capacity category.','GW','nrg_inf_epc',{siec:'N9000',plant_tec:'CAP_NET_ELC',operator:'TOTAL',unit:'MW'},0.001],
 ['totalcapacity','Total installed capacity','Capacity','Net maximum electrical capacity across all categories.','GW','nrg_inf_epc',{siec:'TOTAL',plant_tec:'CAP_NET_ELC',operator:'TOTAL',unit:'MW'},0.001],
 ['investment','Electricity, gas and steam investment','Investment','Gross fixed capital formation by electricity, gas, steam and air conditioning supply businesses (NACE D), current prices; excludes other energy industries and is not all investment in energy assets.','€ billion','nama_10_a64_p5',{unit:'CP_MEUR',nace_r2:'D',asset10:'N11G',na_item:'P51G'},0.001],
 ['emissions','Energy sector greenhouse gas emissions','Emissions','Energy category under greenhouse gas inventories, including fuel combustion and fugitive emissions; CO₂ equivalent.','Mt CO₂e','env_air_gge',{unit:'MIO_T',airpol:'GHG',src_crf:'CRF1'},1]
];

async function get(spec,region){
 const [id,title,category,description,unit,dataset,params,factor]=spec;
 const query=new URLSearchParams({...params,geo:region==='EU'?'EU27_2020':'NL',lastTimePeriod:dataset==='nrg_cb_pem'?'36':'8'});
 const api=`https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/${dataset}?${query}`;
 const source_url=`https://ec.europa.eu/eurostat/databrowser/view/${dataset}/default/table?lang=en`;
 if(region==='EU' && ['imports','exports'].includes(id)) return {value:null,period:null,status:'Unavailable',source:'Eurostat',source_url,checked_at:now,last_attempt:now,last_success:null,flags:'',history:[],qa:'EU aggregate trade scope is not verified; no value displayed.'};
 try{
  const res=await fetch(api,{signal:AbortSignal.timeout(30000)}); if(!res.ok) throw Error(`HTTP ${res.status}`);
  const j=await res.json(); if(!j.dimension?.time || !j.value) throw Error('Missing data or time dimension');
  if(j.id.some(k=>k!=='time' && j.dimension[k].category.index && Object.keys(j.dimension[k].category.index).length!==1)) throw Error('Ambiguous dimensions');
  for(const [key,expected] of Object.entries({...params,geo:region==='EU'?'EU27_2020':'NL'})) {
   const codes=Object.keys(j.dimension[key]?.category?.index||{});
   if(codes.length!==1 || codes[0]!==expected) throw Error(`Unexpected ${key} selection: ${codes.join(',')}`);
  }
  const items=Object.entries(j.dimension.time.category.index).map(([period,i])=>({period,value:j.value[i],flags:j.status?.[i]||''})).filter(x=>typeof x.value==='number' && Number.isFinite(x.value)).sort((a,b)=>a.period.localeCompare(b.period));
  if(!items.length) throw Error('No observations for the specified selection');
  const history=items.map(x=>({period:x.period,value:Number((x.value*factor).toFixed(5)),flags:x.flags||''}));
  const latest=items.at(-1), v=history.at(-1).value;
  if((id==='renewables'&&(v<0||v>100)) || (!['dependency'].includes(id)&&v<0)) throw Error('Value outside plausible range');
  const yy=Number(latest.period.slice(0,4)), month=latest.period.includes('-S')?(latest.period.endsWith('S1')?6:12):latest.period.includes('-')?Number(latest.period.slice(5,7)):12;
  const end=Date.UTC(yy,month,0), ageDays=(Date.now()-end)/86400000;
  const maxAge=latest.period.includes('-S')?550:latest.period.includes('-')?180:900;
  const warnings=[]; if(ageDays>maxAge) warnings.push('Period exceeds heuristic age threshold; check the official release schedule.');
  const allPeriods=Object.keys(j.dimension.time.category.index).sort();
  if(allPeriods.at(-1)>latest.period) warnings.push('More recent periods have no published numeric observation for this selection.');
  if(latest.flags) warnings.push('Eurostat observation flags: '+latest.flags+' (p = provisional; e = estimated; other flags: see source metadata).');
  return {value:v,period:latest.period,status:warnings.length?'Warning':'Source data retrieved',source:'Eurostat',source_url,api_url:api,checked_at:now,last_attempt:now,last_success:now,source_updated_at:j.updated,flags:latest.flags||'No flag supplied',history,qa:'Selection, unit conversion, heuristic age threshold and numeric validity checked. No independent source comparison performed. '+warnings.join(' '),raw_value:latest.value};
 }catch(e){
  const old=previous.metrics?.find(m=>m.id===id)?.regions?.[region];
  if(old?.value!==undefined && old?.value!==null) {const {comparison,dataset_comparison,...safeOld}=old;return {...safeOld,status:'Update failed — previous value',last_attempt:now,error:String(e.message),qa:'Last refresh failed; showing previous successful result. Current comparisons and component checks were not completed.'};}
  return {value:null,period:null,status:'Unavailable',source:'Eurostat',source_url,api_url:api,checked_at:now,last_attempt:now,last_success:null,flags:'',history:[],qa:'Retrieval or validation failed. No value displayed.',error:String(e.message)};
 }
}
const metrics=await Promise.all(specs.map(async s=>({id:s[0],title:s[1],category:s[2],description:s[3],unit:s[4],regions:Object.fromEntries(await Promise.all(['NL','EU'].map(async r=>[r,await get(s,r)])))})));
for(const [id,title,category,unit,desc] of [['grid','Electricity network congestion','Networks','', 'A comparable official network congestion indicator for NL and the EU has not yet been verified.']]) metrics.push({id,title,category,unit,description:desc,regions:Object.fromEntries(['NL','EU'].map(region=>[region,{value:null,period:null,status:'Unavailable',source:'Not selected',source_url:'https://ec.europa.eu/eurostat/web/energy',checked_at:now,last_attempt:now,last_success:null,flags:'',history:[],qa:desc}]))});
for (const region of ['NL','EU']) {
 const total=metrics.find(m=>m.id==='generation').regions[region];
 const parts=['wind','solar','gasgen','coalgen','nuclear'].map(id=>metrics.find(m=>m.id===id).regions[region]);
 if(total.value!=null && total.last_success===now && parts.every(p=>p.value!=null && p.period===total.period && p.last_success===now)) {
   const sum=parts.reduce((s,p)=>s+p.value,0), tolerance=Math.max(0.01,total.value*0.001);
   const ok=sum<=total.value+tolerance;
   for(const p of [total,...parts]) {p.qa+=` Component sum check: ${ok?'passed':'FAILED'} (${sum.toFixed(3)} versus ${total.value.toFixed(3)} TWh; tolerance ${tolerance.toFixed(3)}).`; if(!ok)p.status='Warning';}
 } else {total.qa+=' Component sum check not run: periods or observations do not match.';}
}
// CBS and Eurostat may share underlying national data; agreement is not an independent audit.
{
 const g=metrics.find(m=>m.id==='generation').regions.NL;
 const base='https://opendata.cbs.nl/ODataApi/odata/86266ENG/TypedDataSet';
 try {
  if(g.value==null || g.last_success!==now || !/^\d{4}$/.test(g.period)) throw Error('Current Eurostat annual value unavailable');
  const u=new URL(base);
  u.searchParams.set('$filter',`CentralDecentralProduction eq 'E007022' and EnergyCommodities eq 'T001027' and Periods eq '${g.period}JJ00'`);
  const response=await fetch(u,{signal:AbortSignal.timeout(30000)});
  if(!response.ok) throw Error(`CBS HTTP ${response.status}`);
  const body=await response.json();
  if(body.value?.length!==1 || !Number.isFinite(body.value[0].ElectricityGWh_2)) throw Error('CBS matching annual observation unavailable or ambiguous');
  const cbs=body.value[0].ElectricityGWh_2/1000;
  const difference=Math.abs(g.value-cbs);
  const matches=difference<=0.001;
  g.comparison={source:'CBS',source_url:'https://www.cbs.nl/en-gb/figures/detail/86266ENG',api_url:u.toString(),period:g.period,value:cbs,unit:'TWh',difference,checked_at:now,result:matches?'Consistent within 1 GWh':'Discrepancy'};
  g.qa+=` CBS comparison for ${g.period}: ${cbs} TWh; ${matches?'consistent within 1 GWh':'DISCREPANCY exceeding 1 GWh'}. Sources may share national primary data; this is not an independent audit.`;
  if(!matches) g.status='Warning';
 } catch(e) {g.comparison={source:'CBS',result:'Comparison unavailable',checked_at:now,error:String(e.message)};g.qa+=' CBS comparison unavailable: '+String(e.message)+'.';if(g.last_success===now)g.status='Warning';}
}
// Compare the same annual production concept in another Eurostat dataset, retaining both published values.
for (const region of ['NL','EU']) {
 const g=metrics.find(m=>m.id==='generation').regions[region];
 try {
  if(g.last_success!==now || !/^\d{4}$/.test(g.period)) throw Error('Current annual production unavailable');
  const q=new URLSearchParams({nrg_bal:'GEP',siec:'E7000',unit:'GWH',geo:region==='EU'?'EU27_2020':'NL',time:g.period});
  const u='https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/nrg_cb_e?'+q;
  const r=await fetch(u,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error(`HTTP ${r.status}`);
  const j=await r.json();
  for(const [k,v] of q) {if(k==='time') continue;const keys=Object.keys(j.dimension?.[k]?.category?.index||{});if(keys.length!==1||keys[0]!==v)throw Error('Unexpected '+k);}
  if(Object.keys(j.dimension?.time?.category?.index||{}).join()!==g.period || !Number.isFinite(j.value?.[0])) throw Error('Matching period or value unavailable');
  const other=j.value[0]/1000, diff=Math.abs(other-g.value), match=diff<=0.001;
  const flags=j.status?.[0]||'';
  g.dataset_comparison={source:'Eurostat nrg_cb_e',source_url:'https://ec.europa.eu/eurostat/databrowser/view/nrg_cb_e/default/table?lang=en',api_url:u,period:g.period,value:other,unit:'TWh',difference:diff,flags,source_updated_at:j.updated,result:match?'Consistent within 1 GWh':'Discrepancy',checked_at:now};
  g.qa+=` Comparison with Eurostat nrg_cb_e: ${other} TWh in ${g.period}, ${match?'consistent':'DISCREPANCY'}; dataset updated ${j.updated}. Observation flags: ${flags||'none'} (p = provisional; e = estimated). These datasets are related, not independent. Cause of difference not established.`;
  if(!match||flags)g.status='Warning';
 }catch(e){g.dataset_comparison={result:'Comparison unavailable',error:String(e.message),checked_at:now};g.qa+=' Eurostat dataset comparison unavailable: '+String(e.message)+'.';if(g.last_success===now)g.status='Warning';}
}
const mix={};
for(const region of ['NL','EU']){
 const make=(type,totalId,ids,unit)=>{
  const total=metrics.find(m=>m.id===totalId).regions[region];
  const validTotal=total.value!=null && total.value>0 && total.last_success===now;
  let items=ids.map(([key,label,id,note])=>{
   const m=id?metrics.find(x=>x.id===id):null, v=m?.regions[region];
   const valid=validTotal && v?.value!=null && v.last_success===now && v.period===total.period;
   return {key,label,value:valid?v.value:null,share:valid?100*v.value/total.value:null,period:v?.period||null,status:valid?(total.status==='Warning'?'Warning':v.status):'Unavailable',notes:(note||'')+(total.status==='Warning'?' Denominator has a source discrepancy or other warning; see total checks.':''),source:v?.source||'',source_url:v?.source_url||'',api_url:v?.api_url||'',last_success:v?.last_success||null,checked_at:v?.checked_at||null};
  });
  const complete=items.every(x=>x.value!==null), sum=items.reduce((a,x)=>a+(x.value||0),0), residual=validTotal&&complete&&sum<=total.value+Math.max(0.01,total.value*0.001)?Math.max(0,total.value-sum):null;
  items.push({key:'other',label:'Other',value:residual,share:residual===null?null:100*residual/total.value,status:residual===null?'Unavailable':total.status,notes:residual===null?'Not calculated: categories are incomplete, use different periods, or exceed the total.':'Residual after the listed categories; includes all other sources.'});
  const overTotal=validTotal&&complete&&residual===null;
  return {period:total.period,total:validTotal?total.value:null,unit,items,source:total.source,source_url:total.source_url,api_url:total.api_url,checked_at:total.checked_at,last_success:total.last_success,status:overTotal?'Warning':!complete?'Incomplete':total.status,notes:(type==='capacity'?'Net maximum capacity; fuel-firing capability and combined-fuel categories do not match fuel actually used in generation. Coal includes manufactured gases; nuclear includes other fuels not elsewhere classified. Multi-fuel plants are included in Other.':'Gross generation by source; solar is photovoltaic and coal is solid fossil fuels.')+(overTotal?' WARNING: sum of listed components exceeds total beyond tolerance; no residual is calculated.':'')+' '+(total.qa||'')};
 };
 mix[region]={generation:make('generation','generation',[['wind','Wind','wind'],['solar','Solar PV','solar'],['gas','Natural gas','gasgen'],['coal','Solid fossil fuels','coalgen'],['nuclear','Nuclear','nuclear']],'TWh'),capacity:make('capacity','totalcapacity',[['wind','Wind','windcapacity'],['solar','Solar PV','solarcapacity'],['gas','Natural gas','gascapacity'],['coal','Coal and manufactured gases','coalcapacity'],['nuclear','Nuclear fuels and other fuels n.e.c.','nuclearcapacity']],'GW')};
}
const [reliability,queue]=await Promise.all([fetchGridReliability(),fetchGridQueue()]);
return {updated_at:now,metrics,mix,grid:{NL:{reliability,queue}}};
}
