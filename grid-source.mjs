const URL_ACER = 'https://aegis.acer.europa.eu/chest/dataitems/891/view';
const TITLE = 'System average interruption duration index (SAIDI), EU-27, 2021-2024 (hr)';
const DEFINITION = 'Average outage duration per customer; planned and unplanned outages across available voltage levels. ACER based on national regulator data. Hour values use the source table sorting field at higher precision than its displayed two decimals; both are checked for consistency. Fixed 2021–2024 publication; a new release is not discovered automatically. EU coverage is incomplete and no EU aggregate is calculated.';

export async function fetchGridReliability() {
  const checked_at = new Date().toISOString();
  const base = { source: 'ACER based on national regulatory authorities', source_url: URL_ACER, checked_at, unit: 'minutes/customer', definition: DEFINITION };
  try {
    const response = await fetch(URL_ACER, {signal: AbortSignal.timeout(30000)});
    if (!response.ok) throw new Error(`ACER HTTP ${response.status}`);
    const html = await response.text();
    if (!html.includes(TITLE) || !html.includes('ACER based on NRA data') || !html.includes('Includes unplanned and planned outages on all available voltage levels')) throw new Error('ACER title, unit, source or definition changed');
    const rows = [...html.matchAll(/<tr\b[^>]*>\s*<td\s+data-order="NL"[^>]*>\s*NL\s*<\/td>\s*<td\s+data-order="(20\d{2})"[^>]*>\s*\1\s*<\/td>\s*<td\s+data-order="([0-9]+(?:\.[0-9]+)?)"[^>]*>\s*([0-9]+(?:\.[0-9]+)?)\s*<\/td>\s*<\/tr>/g)];
    if (!rows.length) throw new Error('ACER NL rows missing or table structure changed');
    const seen = new Set();
    const history = rows.map(([,year,raw,displayed]) => {
      const hours = Number(raw);
      if (Number(hours.toFixed(2)) !== Number(displayed)) throw new Error('ACER displayed and detailed values differ');
      if (+year < 2021 || +year > 2024 || seen.has(year) || !Number.isFinite(hours) || hours < 0 || hours > 8760) throw new Error('Invalid or duplicate ACER observation');
      seen.add(year);
      return {period: year, value: Number((hours * 60).toFixed(4)), raw_hours: hours};
    }).sort((a,b)=>a.period.localeCompare(b.period));
    const missing = ['2021','2022','2023','2024'].filter(year=>!seen.has(year));
    return {...base, status: 'Warning', warning: `Fixed historical release; missing NL years: ${missing.join(', ') || 'none'}. 2024 country coverage is incomplete. Planned and unplanned interruptions are combined. No EU aggregate is calculated.`, history, value: history.at(-1).value, period: history.at(-1).period};
  } catch (error) {
    return {...base, status: 'Unavailable', warning: `Reliability data not displayed: ${error.message}`, history: [], value: null, period: null};
  }
}

export async function fetchGridQueue() {
  const source_url = 'https://www.netbeheernederland.nl/feiten-en-cijfers';
  const checked_at = new Date().toISOString();
  const base = {source: 'Netbeheer Nederland', source_url, checked_at, unit: 'MW', definition: 'Netherlands: outstanding unique requests for new or enlarged large-user network connections or transmission capacity, split by withdrawal and injection. Snapshot of requests, not actual congestion, delivered capacity or waiting time. Source page may change period or scope; not comparable with EU totals.'};
  try {
    const response = await fetch(source_url, {signal: AbortSignal.timeout(30000)});
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const html = await response.text();
    const match = html.match(/<script>window\.__STATE_HYDRATE__\s*=\s*([\s\S]*?)<\/script>/);
    if (!match) throw new Error('Structured source data missing');
    const state = JSON.parse(match[1].trim().replace(/;$/, ''));
    const candidates=[];
    function visit(o) { if (!o || typeof o !== 'object') return; if (o.field_paragraphs && o.field_body?.some(x=>x.value?.includes('Halverwege 2026 stond er in de wachtrij'))) candidates.push(o); for (const v of Object.values(o)) visit(v); }
    visit(state);
    if (candidates.length!==1) throw new Error('Queue scope or period changed');
    const block=candidates[0], context=block.field_body.map(x=>x.value||'').join(' ');
    if (!context.includes('nieuwe of een verzwaarde grootverbruikaansluiting') || !context.includes('unieke aanvragen')) throw new Error('Queue definition changed');
    function read(label) {
      const entries=block.field_paragraphs.map(p=>p.entity).filter(e=>e?.field_body?.some(b=>(b.value||'').replace(/<[^>]*>/g,'').trim()===label));
      if (entries.length!==1) throw new Error(`Missing or ambiguous ${label}`);
      const text=entries[0].field_title?.[0]?.value;
      if (!/^(?:\d{1,3}(?:\.\d{3})*|\d+)$/.test(text||'')) throw new Error(`Invalid value for ${label}`);
      const value=Number(text.replace(/\./g,''));
      if (!Number.isSafeInteger(value)||value<0) throw new Error(`Invalid value for ${label}`);
      return value;
    }
    return {...base,status:'Warning',period:'Mid-2026',warning:'Point-in-time snapshot; no automatically verified historical series or EU equivalent. Period and scope must be revalidated when the source changes.',values:[{key:'withdrawal',label:'Electricity withdrawal',value:read('megawatt voor afname.')},{key:'injection',label:'Electricity injection',value:read('megawatt voor invoeding.')} ]};
  } catch(error) { return {...base,status:'Unavailable',period:null,warning:`Queue data not displayed: ${error.message}`,values:[]}; }
}
