const DAY=['dom','seg','ter','qua','qui','sex','sab'];
const enc=new TextEncoder();
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
const now=()=>Math.floor(Date.now()/1000);
const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status})};
const all=async(db,sql,...v)=>(await db.prepare(sql).bind(...v).all()).results;
const one=(db,sql,...v)=>db.prepare(sql).bind(...v).first();
const run=(db,sql,...v)=>db.prepare(sql).bind(...v).run();
const response=(data,status=200,headers={})=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff',...headers}});
const cookie=(name,value,max)=>name+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+max;
function localClock(d=new Date()){
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Fortaleza',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d).map(p=>[p.type,p.value]));
 return { date:p.year+'-'+p.month+'-'+p.day, time:p.hour+':'+p.minute };
}
function dateOk(v){return /^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v}
function timeOk(v){return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v)}
function dayType(date){return DAY[new Date(date+'T12:00:00Z').getUTCDay()]}
function eligible(s,date,holiday){if(s.day_type==='especifico')return s.specific_date===date;if(holiday)return s.day_type==='feriado';return s.day_type==='todos'||s.day_type===dayType(date)||(s.day_type==='uteis'&&['seg','ter','qua','qui','sex'].includes(dayType(date)))}
function str(v,n=200,required=false){let s=String(v??'').trim();if(s.length>n||required&&!s)fail('Confira os campos obrigatórios e seus limites.');return s}
function url(v,required=false){let s=str(v,2000,required);if(s){let u;try{u=new URL(s)}catch{fail('Informe um link HTTPS válido.')}if(u.protocol!=='https:')fail('Use somente links HTTPS.')}return s}
function positive(v){const n=Number(v);if(!Number.isInteger(n)||n<1)fail('Selecione um registro válido.');return n}
function optionalNum(v,min,max,int=false){if(v===''||v==null)return null;const n=Number(v);if(!Number.isFinite(n)||n<min||n>max||(int&&!Number.isInteger(n)))fail('Valor numérico inválido.');return n}
function flag(v){return v===false||v===0||v==='0'?0:1}
function enumVal(v,allowed,fallback){const s=v??fallback;if(!allowed.includes(s))fail('Opção inválida.');return s}
function dateVal(v,required=false){const s=str(v,10,required);if(s&&!dateOk(s))fail('Data inválida.');return s}
function normalizePhone(v){const n=String(v??'').replace(/\D/g,'');const phone=n.startsWith('55')&&(n.length===12||n.length===13)?n.slice(2):n;if(!/^\d{10,11}$/.test(phone)||!(/^[1-9]{2}/.test(phone)))fail('Informe um telefone válido com DDD (10 ou 11 dígitos).');return phone}
const tables={
 residence_options:{municipality:v=>str(v,100,true),locality:v=>str(v,100,true),active:flag},
 cities:{name:v=>str(v,100,true),active:flag},
 companies:{name:v=>str(v,100,true),phone:v=>str(v,40),whatsapp:v=>str(v,30),logo:v=>url(v),active:flag},
 routes:{company_id:positive,origin_id:positive,destination_id:positive,name:v=>str(v,120),fare:v=>optionalNum(v,0,10000),duration:v=>optionalNum(v,1,1440,true),active:flag},
 schedules:{route_id:positive,departure:v=>{if(!timeOk(v))fail('Horário inválido.');return v},day_type:v=>enumVal(v,[...DAY,'uteis','todos','feriado','especifico'],'uteis'),specific_date:v=>dateVal(v),status:v=>enumVal(v,['programada','cancelada','atrasada'],'programada'),notes:v=>str(v,400),active:flag},
 holidays:{date:v=>dateVal(v,true),name:v=>str(v,100,true),city_id:v=>v?positive(v):null,active:flag},
 notices:{title:v=>str(v,140,true),message:v=>str(v,2000,true),level:v=>enumVal(v,['info','alteracao','urgente'],'info'),start_date:dateVal,end_date:dateVal,active:flag},
 banners:{title:v=>str(v,140,true),image_url:v=>{if(typeof v==='string'&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v)&&v.length<=500000)return v;return url(v,true)},target_url:v=>url(v,true),start_date:dateVal,end_date:dateVal,active:flag}
};
function record(table,b){const r=Object.fromEntries(Object.entries(tables[table]).map(([k,f])=>[k,f(b[k])]));if(r.origin_id&&r.origin_id===r.destination_id)fail('Origem e destino devem ser diferentes.');if(r.day_type==='especifico'&&!r.specific_date)fail('Informe a data da viagem extra.');if(r.start_date&&r.end_date&&r.start_date>r.end_date)fail('Período inválido.');return r}
async function session(req,db,role){const raw=(req.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('mo_'+role+'='))?.split('=')[1];if(!raw||!/^\w{64}$/.test(raw))return null;return one(db,'SELECT s.*,EXISTS(SELECT 1 FROM passenger_management_sessions pm WHERE pm.token_hash=s.token_hash) AS can_manage FROM sessions s WHERE s.token_hash=? AND s.role=? AND s.expires_at>?',await hash(raw),role,now())}
async function newSession(db,role,id,canManage=false){const raw=token(),max=role==='admin'?28800:2592000;const key=await hash(raw);await run(db,'INSERT INTO sessions(token_hash,role,passenger_id,expires_at) VALUES (?,?,?,?)',key,role,id??null,now()+max);if(canManage&&role==='passenger')await run(db,'INSERT INTO passenger_management_sessions(token_hash) VALUES (?)',key);return cookie('mo_'+role,raw,max)}
async function logout(req,db,role){const s=await session(req,db,role);if(s)await run(db,'DELETE FROM sessions WHERE token_hash=?',s.token_hash);return response({ok:true},200,{'set-cookie':cookie('mo_'+role,'',0)})}
async function throttle(db,key,limit,seconds){const k=await hash(key);await run(db,'INSERT INTO login_attempts VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN expires_at<=? THEN 1 ELSE attempts+1 END,expires_at=CASE WHEN expires_at<=? THEN excluded.expires_at ELSE expires_at END',k,now()+seconds,now(),now());const r=await one(db,'SELECT attempts FROM login_attempts WHERE key=?',k);if(r.attempts>limit)fail('Muitas tentativas. Tente novamente mais tarde.',429)}
async function body(req){if(!req.headers.get('content-type')?.includes('application/json'))fail('Envie JSON.',415);let raw=await req.text();if(raw.length>750000)fail('Arquivo ou formulário muito grande.',413);try{return JSON.parse(raw)}catch{fail('JSON inválido.')}}
async function app(req,env){
 const u=new URL(req.url),p=u.pathname,m=req.method,db=env.DB;
 if(!p.startsWith('/api/')){
  const asset=await env.ASSETS.fetch(req);
  const h=new Headers(asset.headers);h.set('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'");h.set('X-Content-Type-Options','nosniff');h.set('Referrer-Policy','strict-origin-when-cross-origin');return new Response(asset.body,{status:asset.status,headers:h});
 }
 if(!db)fail('Banco ainda não configurado.',503);
 if(!['GET','HEAD'].includes(m)&&req.headers.get('origin')!==u.origin)fail('Origem não permitida.',403);
 const clock=localClock(),ip=req.headers.get('cf-connecting-ip')||'local';
 if(p==='/api/public'&&m==='GET'){
 const [cities,companies,routes,notices,banners,settings,residenceOptions]=await Promise.all([all(db,'SELECT * FROM cities WHERE active=1 ORDER BY name'),all(db,'SELECT * FROM companies WHERE active=1 ORDER BY name'),all(db,'SELECT r.*,o.name origin,d.name destination,c.name company FROM routes r JOIN cities o ON o.id=r.origin_id JOIN cities d ON d.id=r.destination_id JOIN companies c ON c.id=r.company_id WHERE r.active=1 AND o.active=1 AND d.active=1 AND c.active=1'),all(db,"SELECT * FROM notices WHERE active=1 AND (start_date='' OR start_date<=?) AND (end_date='' OR end_date>=?) ORDER BY id DESC",clock.date,clock.date),all(db,"SELECT id,title,image_url,target_url FROM banners WHERE active=1 AND (start_date='' OR start_date<=?) AND (end_date='' OR end_date>=?) ORDER BY id DESC",clock.date,clock.date),all(db,'SELECT * FROM settings'),all(db,'SELECT id,municipality,locality FROM residence_options WHERE active=1 ORDER BY municipality,locality')]);return response({cities,companies,routes,notices,banners,residenceOptions,settings:Object.fromEntries(settings.map(x=>[x.key,x.value])),clock})}
 // Integração do Georgino na Mão: somente horários públicos, sem sessão,
 // cadastro, rastreamento ou informações pessoais dos passageiros.
 if(p==='/api/georgino/schedules'&&m==='GET'){
  const date=dateVal(u.searchParams.get('date')||clock.date,true);if(date<clock.date)fail('Selecione hoje ou data futura.');
  const rows=await all(db,"SELECT s.id,s.route_id,s.departure,s.day_type,s.specific_date,s.status,s.notes,r.origin_id,o.name origin,d.name destination,c.name company FROM schedules s JOIN routes r ON r.id=s.route_id JOIN cities o ON o.id=r.origin_id JOIN cities d ON d.id=r.destination_id JOIN companies c ON c.id=r.company_id WHERE s.active=1 AND r.active=1 AND o.active=1 AND d.active=1 AND c.active=1 ORDER BY s.departure,s.id LIMIT 10001");
  if(rows.length>10000)fail('Volume de horários muito grande.',413);
  const holidays=await all(db,'SELECT name,city_id FROM holidays WHERE date=? AND active=1',date);
  const unique=new Map();for(const row of rows.filter(r=>eligible(r,date,holidays.some(h=>h.city_id===null||h.city_id===r.origin_id)))){const k=row.route_id+'|'+row.departure,old=unique.get(k);if(!old||row.day_type==='especifico'||row.status==='cancelada')unique.set(k,row)}
  const last=await one(db,"SELECT value FROM settings WHERE key='schedule_updated_at'");
  return response({date,rows:[...unique.values()].map(({origin,destination,company,departure,status,notes})=>({origin,destination,company,departure,status,notes})),holidays:holidays.map(h=>({name:h.name})),lastUpdated:last?.value||''});
 }
 if(p==='/api/passenger'&&m==='GET'){
  const s=await session(req,db,'passenger');if(!s)return response({profile:null});
  if(!s.can_manage)return response({profile:{canManage:false}});
  const person=await one(db,'SELECT name,residence FROM passengers WHERE id=?',s.passenger_id);
  return response({profile:person?{...person,canManage:true}:null});
 }
 if(p==='/api/passenger/access'&&m==='POST'){
  await throttle(db,'phone-access:'+ip,25,3600);
  const b=await body(req),phone=normalizePhone(b.phone);
  // Phone recognition is not authentication: never disclose profile data or grant edit/delete.
  const person=await one(db,'SELECT id FROM passengers WHERE phone=?',phone);
  if(!person)return response({registered:false});
  await run(db,'UPDATE passengers SET last_seen=CURRENT_TIMESTAMP WHERE id=?',person.id);
  return response({registered:true,profile:{canManage:false}},200,{'set-cookie':await newSession(db,'passenger',person.id,false)});
 }
 if(p==='/api/passenger'&&m==='POST'){
  await throttle(db,'register:'+ip,15,3600);
  const b=await body(req),name=str(b.name,100,true),phone=normalizePhone(b.phone);
  if(b.consent!==true)fail('Confirme a leitura do aviso de privacidade.');
  const loc=await one(db,'SELECT municipality,locality FROM residence_options WHERE id=? AND active=1',positive(b.residence_id));
  if(!loc)fail('Selecione o município e a comunidade da lista.');
  const residence=str(loc.municipality+' • '+loc.locality,230,true);
  const existing=await one(db,'SELECT id FROM passengers WHERE phone=?',phone);
  if(existing)fail('Este telefone já está cadastrado. Volte e acesse com seu número.',409);
  const id=crypto.randomUUID();
  // The unique index also protects against simultaneous requests.
  await run(db,'INSERT INTO passengers(id,name,phone,residence) VALUES (?,?,?,?)',id,name,phone,residence);
  return response({profile:{name,residence,canManage:true}},200,{'set-cookie':await newSession(db,'passenger',id,true)});
 }
 if(p==='/api/passenger/logout'&&m==='POST')return logout(req,db,'passenger');
 if(p==='/api/passenger/delete'&&m==='POST'){
  const s=await session(req,db,'passenger');if(!s)fail('Cadastro necessário.',401);
  if(!s.can_manage)fail('Para excluir ou corrigir seus dados, entre em contato com a administração.',403);
  await run(db,'DELETE FROM passengers WHERE id=?',s.passenger_id);
  return response({ok:true},200,{'set-cookie':cookie('mo_passenger','',0)})
 }
 if(p==='/api/offline/snapshot'&&m==='GET'){
  const s=await session(req,db,'passenger');if(!s)fail('Cadastre-se e acesse online antes da sincronização.',401);
  // Full set of active schedules, with no passenger data and no search-count side effect.
  const rows=await all(db,"SELECT s.id,s.route_id,s.departure,s.day_type,s.specific_date,s.status,s.notes,r.fare,r.duration,r.origin_id,r.destination_id,r.name route_name,r.schedule_updated_at,o.name origin,d.name destination,c.name company FROM schedules s JOIN routes r ON r.id=s.route_id JOIN cities o ON o.id=r.origin_id JOIN cities d ON d.id=r.destination_id JOIN companies c ON c.id=r.company_id WHERE s.active=1 AND r.active=1 AND o.active=1 AND d.active=1 AND c.active=1 ORDER BY s.departure,s.id LIMIT 10001");
  if(rows.length>10000)fail('O volume de horários excede o limite de sincronização offline.',413);
  const holidays=await all(db,'SELECT id,date,name,city_id FROM holidays WHERE active=1 AND date>=? ORDER BY date',clock.date);
  const last=await one(db,"SELECT value FROM settings WHERE key='schedule_updated_at'");
  return response({rows,holidays,lastUpdated:last?.value||'',syncedAt:new Date().toISOString()});
 }
 if(p==='/api/search'&&m==='POST'){
  const s=await session(req,db,'passenger');if(!s)fail('Cadastre-se para consultar os horários.',401);await throttle(db,'search:'+s.passenger_id,200,3600);const b=await body(req),o=b.origin?positive(b.origin):null,d=b.destination?positive(b.destination):null,date=dateVal(b.date||clock.date,true);if(date<clock.date)fail('Selecione hoje ou uma data futura.');
  if(o&&d&&o===d)fail('Selecione cidades diferentes.');if(o&&!await one(db,'SELECT id FROM cities WHERE id=? AND active=1',o)||d&&!await one(db,'SELECT id FROM cities WHERE id=? AND active=1',d))fail('Cidade inválida.');
  const rows=await all(db,'SELECT s.*, r.fare,r.duration,r.origin_id,r.destination_id,r.name route_name,r.schedule_updated_at,o.name origin,d.name destination,c.name company,c.whatsapp,c.logo FROM schedules s JOIN routes r ON r.id=s.route_id JOIN cities o ON o.id=r.origin_id JOIN cities d ON d.id=r.destination_id JOIN companies c ON c.id=r.company_id WHERE s.active=1 AND r.active=1 AND o.active=1 AND d.active=1 AND c.active=1 AND (? IS NULL OR r.origin_id=?) AND (? IS NULL OR r.destination_id=?) ORDER BY s.departure',o,o,d,d);
  const holidays=await all(db,'SELECT * FROM holidays WHERE date=? AND active=1',date),isHoliday=id=>holidays.some(h=>h.city_id===null||h.city_id===id);
  const filtered=rows.filter(r=>eligible(r,date,isHoliday(r.origin_id))&&(date!==clock.date||b.includePast===true||r.departure>=clock.time));
  const unique=new Map();for(const row of filtered){const k=row.route_id+'|'+row.departure;const old=unique.get(k);if(!old||row.day_type==='especifico'||row.status==='cancelada')unique.set(k,row)}
  if(b.refresh!==true){await run(db,'INSERT INTO searches(passenger_id,origin_id,destination_id) VALUES(?,?,?)',s.passenger_id,o,d);await run(db,'UPDATE passengers SET last_seen=CURRENT_TIMESTAMP WHERE id=?',s.passenger_id);}
  const last=await one(db,"SELECT value FROM settings WHERE key='schedule_updated_at'");return response({rows:[...unique.values()],holidays,date,clock,lastUpdated:last?.value||''});
 }
 if(p==='/api/report'&&m==='POST'){const s=await session(req,db,'passenger');if(!s)fail('Cadastre-se primeiro.',401);await throttle(db,'report:'+s.passenger_id,10,3600);const b=await body(req);await run(db,'INSERT INTO reports(passenger_id,message) VALUES (?,?)',s.can_manage?s.passenger_id:null,str(b.message,1000,true));return response({ok:true})}
 if(/^\/api\/ad\/\d+\/(impression|click)$/.test(p)&&m==='POST'){const [, , ,id,kind]=p.split('/');await throttle(db,'ad:'+ip+':'+id+':'+kind,100,3600);await run(db,'UPDATE banners SET '+(kind==='click'?'clicks':'impressions')+'='+ (kind==='click'?'clicks':'impressions')+"+1 WHERE id=? AND active=1 AND (start_date='' OR start_date<=?) AND (end_date='' OR end_date>=?)",Number(id),clock.date,clock.date);return response({ok:true})}
 if(p==='/api/admin/login'&&m==='POST'){
  await throttle(db,'admin:'+ip,8,900);if(!env.ADMIN_PASSWORD||env.ADMIN_PASSWORD.length<14)fail('Configure o segredo ADMIN_PASSWORD (mínimo 14 caracteres).',503);const b=await body(req),a=await hash(String(b.password||'')),z=await hash(env.ADMIN_PASSWORD);let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^z.charCodeAt(i);if(diff)fail('Senha incorreta.',401);return response({ok:true},200,{'set-cookie':await newSession(db,'admin')});
 }
 if(p.startsWith('/api/admin/')){
  if(!await session(req,db,'admin'))fail('Acesso administrativo necessário.',401);
  if(p==='/api/admin/logout'&&m==='POST')return logout(req,db,'admin');
  if(p==='/api/admin/data'&&m==='GET'){
   const entries=await Promise.all([...Object.keys(tables),'settings','reports'].map(async t=>[t,await all(db,'SELECT * FROM '+t+' ORDER BY '+(t==='settings'?'key':'id DESC'))]));
   const users=await all(db,'SELECT p.id,p.name,p.phone,p.residence,p.created_at,p.last_seen,COUNT(s.id) searches FROM passengers p LEFT JOIN searches s ON p.id=s.passenger_id GROUP BY p.id ORDER BY searches DESC,p.created_at DESC LIMIT 5000');
   const daily=await all(db,"SELECT date(searched_at,'-3 hours') label,COUNT(*) total FROM searches WHERE searched_at>=datetime('now','-30 days') GROUP BY label ORDER BY label");
   const byRoute=await all(db,"SELECT COALESCE(o.name,'Todas')||' → '||COALESCE(d.name,'Todas') label,COUNT(*) total FROM searches s LEFT JOIN cities o ON o.id=s.origin_id LEFT JOIN cities d ON d.id=s.destination_id GROUP BY label ORDER BY total DESC LIMIT 10");
   const byHour=await all(db,"SELECT strftime('%H',searched_at,'-3 hours') label,COUNT(*) total FROM searches GROUP BY label ORDER BY label");
   const byResidence=await all(db,'SELECT residence label,COUNT(*) total FROM passengers GROUP BY residence ORDER BY total DESC LIMIT 15');
   const counts=await one(db,"SELECT (SELECT COUNT(*) FROM passengers) users,(SELECT COUNT(*) FROM searches WHERE date(searched_at,'-3 hours')=?) today,(SELECT COUNT(*) FROM routes WHERE active=1) routes,(SELECT COUNT(*) FROM schedules WHERE active=1) schedules",clock.date);
   return response({...Object.fromEntries(entries),users,daily,byRoute,byHour,byResidence,counts,audit:await all(db,'SELECT * FROM audit ORDER BY id DESC LIMIT 100')});
  }
  if(p==='/api/admin/settings'&&m==='PUT'){const b=await body(req),keys=['app_name','tagline','welcome','footer','whatsapp_group','privacy_contact','primary','show_notices','show_ads'];const stm=[];for(const k of keys){if(b[k]===undefined)continue;let v=str(b[k],500);if(k==='whatsapp_group'&&v)v=url(v);if(k==='primary'&&!/^#[0-9a-f]{6}$/i.test(v))fail('Cor inválida.');if(k.startsWith('show_'))v=flag(v).toString();stm.push(db.prepare('INSERT INTO settings VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(k,v));}if(stm.length)await db.batch(stm);return response({ok:true})}
  if(p==='/api/admin/import'&&m==='POST'){const b=await body(req);if(!Array.isArray(b.rows)||b.rows.length<1||b.rows.length>200)fail('Importe de 1 a 200 horários por vez.');const records=b.rows.map(x=>record('schedules',x));await db.batch(records.map(r=>db.prepare('INSERT INTO schedules('+Object.keys(r).join(',')+') VALUES ('+Object.keys(r).map(()=>'?').join(',')+')').bind(...Object.values(r))));return response({ok:true,count:records.length})}
  const match=p.match(/^\/api\/admin\/(\w+)(?:\/([\w-]+))?$/);
  if(match){const [,t,id]=match;
   if(t==='users'&&m==='DELETE'&&id){await run(db,'DELETE FROM passengers WHERE id=?',id);return response({ok:true})}
   if(t==='reports'&&m==='PUT'&&id){const b=await body(req);await run(db,'UPDATE reports SET status=? WHERE id=?',enumVal(b.status,['pendente','resolvido','arquivado']),positive(id));return response({ok:true})}
   if(Object.hasOwn(tables,t)){
    if(m==='DELETE'&&id){await run(db,'DELETE FROM '+t+' WHERE id=?',positive(id));await run(db,'INSERT INTO audit(action) VALUES(?)','Exclusão: '+t+' #'+id);return response({ok:true})}
    if((m==='POST'&&!id)||(m==='PUT'&&id)){const b=await body(req),r=record(t,b),ks=Object.keys(r),vs=Object.values(r);
     if(id)await run(db,'UPDATE '+t+' SET '+ks.map(k=>k+'=?').join(',')+' WHERE id=?',...vs,positive(id));else await run(db,'INSERT INTO '+t+' ('+ks.join(',')+') VALUES ('+ks.map(()=>'?').join(',')+')',...vs);
     await run(db,'INSERT INTO audit(action) VALUES(?)',(id?'Edição':'Cadastro')+': '+t+(id?' #'+id:''));return response({ok:true})}
   }
  }
 }
 fail('Recurso não encontrado.',404)
}
export {localClock,eligible,dayType,dateOk,record};
export default {async fetch(req,env){try{return await app(req,env)}catch(e){if(!e.status)console.error('Erro interno:',e.message);return response({error:e.status?e.message:/FOREIGN KEY|UNIQUE|constraint/i.test(e.message)?'Registro duplicado ou vinculado a outro cadastro. Desative-o ou revise as dependências.':'Erro interno. Verifique a configuração do banco.'},e.status||(/FOREIGN KEY|UNIQUE|constraint/i.test(e.message)?409:500))}},async scheduled(event,env){await run(env.DB,'DELETE FROM sessions WHERE expires_at<=?',now());await run(env.DB,'DELETE FROM login_attempts WHERE expires_at<=?',now())}};
