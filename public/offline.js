// Cache somente de informações públicas de transporte. Nunca armazena perfil, telefone, token ou senha.
const DB_NAME='meu-onibus-offline-v1', STORE='transport', SNAPSHOT='snapshot';
function openDB(){return new Promise((resolve,reject)=>{if(!globalThis.indexedDB)return reject(Error('Armazenamento offline indisponível.'));const req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE)};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Armazenamento offline ocupado.'))})}
async function transaction(mode,action){const db=await openDB();try{return await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,mode),req=action(tx.objectStore(STORE));let result;req.onsuccess=()=>result=req.result;req.onerror=()=>reject(req.error);tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(tx.error||Error('Armazenamento cancelado.'));tx.onerror=()=>reject(tx.error||Error('Erro no armazenamento.'))})}finally{db.close()}}
export function validSnapshot(s){return s?.version===1&&typeof s.syncedAt==='string'&&!isNaN(Date.parse(s.syncedAt))&&Array.isArray(s.rows)&&Array.isArray(s.holidays)&&Array.isArray(s.publicData?.cities)&&Array.isArray(s.publicData?.companies)&&Array.isArray(s.publicData?.routes)&&!!s.publicData?.settings}
export function buildSnapshot(pub,transport){
 // Strict allowlist; no personal data or ad imagery are copied.
 const pick=(list,keys)=>(list||[]).map(r=>Object.fromEntries(keys.filter(k=>Object.hasOwn(r,k)).map(k=>[k,r[k]])));
 const settings=Object.fromEntries(['app_name','tagline','welcome','footer','privacy_contact','primary','show_notices','show_ads','whatsapp_group','schedule_updated_at'].filter(k=>Object.hasOwn(pub.settings||{},k)).map(k=>[k,pub.settings[k]]));
 settings.schedule_updated_at=transport.lastUpdated||settings.schedule_updated_at||'';
 return {version:1,syncedAt:transport.syncedAt,rows:pick(transport.rows,['id','route_id','departure','day_type','specific_date','status','notes','fare','duration','origin_id','destination_id','route_name','schedule_updated_at','origin','destination','company']),holidays:pick(transport.holidays,['id','date','name','city_id']),publicData:{cities:pick(pub.cities,['id','name','active']),companies:pick(pub.companies,['id','name','phone','whatsapp','active']),routes:pick(pub.routes,['id','name','company_id','origin_id','destination_id','origin','destination','company','fare','duration','schedule_updated_at','active']),notices:pick(pub.notices,['id','title','message','level','start_date','end_date']),banners:[],settings,residenceOptions:[]}};
}
export async function readSnapshot(){try{const s=await transaction('readonly',store=>store.get(SNAPSHOT));return validSnapshot(s)?s:null}catch{return null}}
export async function writeSnapshot(s){if(!validSnapshot(s))throw Error('Dados de sincronização inválidos.');await transaction('readwrite',store=>store.put(s,SNAPSHOT))}
export async function clearSnapshot(){try{await transaction('readwrite',store=>store.delete(SNAPSHOT))}catch{}}
const DAY=['dom','seg','ter','qua','qui','sex','sab'];
export function localClock(d=new Date()){
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Fortaleza',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d).map(p=>[p.type,p.value]));
 return {date:p.year+'-'+p.month+'-'+p.day,time:p.hour+':'+p.minute};
}
function eligible(r,date,holiday){if(r.day_type==='especifico')return r.specific_date===date;if(holiday)return r.day_type==='feriado';const day=DAY[new Date(date+'T12:00:00Z').getUTCDay()];return r.day_type==='todos'||r.day_type===day||(r.day_type==='uteis'&&['seg','ter','qua','qui','sex'].includes(day))}
export function offlineSearch(snapshot,query,clock=localClock()){
 if(!validSnapshot(snapshot))throw Error('Conecte-se e sincronize os horários antes de usar offline.');
 const date=query.date||clock.date,o=query.origin?Number(query.origin):null,d=query.destination?Number(query.destination):null;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||isNaN(Date.parse(date))||new Date(date+'T12:00:00Z').toISOString().slice(0,10)!==date||date<clock.date)throw Error('Selecione hoje ou uma data futura.');
 if(o&&d&&o===d)throw Error('Selecione cidades diferentes.');
 if((o&&!snapshot.publicData.cities.some(c=>c.id===o))||(d&&!snapshot.publicData.cities.some(c=>c.id===d)))throw Error('Cidade indisponível nos dados salvos.');
 const holidays=snapshot.holidays.filter(h=>h.date===date),isHoliday=id=>holidays.some(h=>h.city_id===null||h.city_id===id);
 const rows=snapshot.rows.filter(r=>(!o||r.origin_id===o)&&(!d||r.destination_id===d)&&eligible(r,date,isHoliday(r.origin_id))&&(query.includePast===true||date!==clock.date||r.departure>=clock.time)).sort((a,b)=>a.departure.localeCompare(b.departure));
 const unique=new Map();for(const row of rows){const k=row.route_id+'|'+row.departure,old=unique.get(k);if(!old||row.day_type==='especifico'||row.status==='cancelada')unique.set(k,row)}
 return {rows:[...unique.values()],holidays,date,clock,lastUpdated:snapshot.publicData.settings.schedule_updated_at||'',offline:true};
}
