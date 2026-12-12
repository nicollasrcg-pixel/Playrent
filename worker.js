const priceFor=d=>d===1?249:d===3?449:d===7?699:null;
const plans={Express:[1,249],Weekend:[3,449],Week:[7,699]};
const json=(x,status=200)=>Response.json(x,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const dateok=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const plus=(s,n)=>new Date(Date.parse(s)+n*86400000).toISOString().slice(0,10);
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const clean=(s,n)=>typeof s==='string'?s.trim().slice(0,n):'';
async function authorized(request,env){
 if(!env.ADMIN_TOKEN||env.ADMIN_TOKEN.length<32)return false;
 const given=request.headers.get('Authorization')||'';
 const digest=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
 const a=await digest(given),b=await digest('Bearer '+env.ADMIN_TOKEN);let diff=0;for(let i=0;i<a.length;i++)diff|=a[i]^b[i];return diff===0;
}
export default {async fetch(request,env){
 const u=new URL(request.url),p=u.pathname,m=request.method;
 if(!p.startsWith('/api/'))return env.ASSETS.fetch(request);
 if(!env.DB)return json({error:'Banco de dados ainda não configurado.'},503);
 if(m!=='GET'&&request.headers.get('Origin')!==u.origin)return json({error:'Origem inválida.'},403);
 try{
 if(p==='/api/availability'&&m==='GET'){const a=await env.DB.prepare("SELECT start_day AS start,end_day AS end FROM bookings WHERE status='approved' AND end_day>=? UNION ALL SELECT start_day,end_day FROM blocks WHERE end_day>=?").bind(today(),today()).all();return json(a.results);}
 if(p==='/api/bookings'&&m==='POST'){
 if(env.COLLECTION_ENABLED!=='true')return json({error:'Recebimento de dados ainda não ativado.'},503);
 if(Number(request.headers.get('Content-Length')||0)>8192)return json({error:'Pedido muito grande.'},413);
 const raw=await request.text();if(raw.length>8192)return json({error:'Pedido muito grande.'},413);
 const b=JSON.parse(raw); const legacy=Object.hasOwn(plans,b.plan)?plans[b.plan]:null; const requestedEnd=b.end??(legacy&&dateok(b.start)?plus(b.start,legacy[0]):null); const days=dateok(b.start)&&dateok(requestedEnd)?(Date.parse(requestedEnd)-Date.parse(b.start))/86400000:0; const price=priceFor(days); const planName=days===1?'Express':days===3?'Weekend':days===7?'Week':days+' diárias';
 const name=clean(b.name,120),phone=clean(b.phone,25),start=b.start,time=b.time,delivery=b.delivery,region=clean(b.neighborhood,120),street=clean(b.street,160),city=clean(b.city,80),extra=clean(b.extra,100); const neighborhood=delivery==='delivery'?[street,extra,region,city].filter(Boolean).join(' · '):'';
 if(price===null||!name||!/^\+?[\d(). -]{10,25}$/.test(phone)||!dateok(start)||start<today()||requestedEnd>plus(today(),365)||!['09:00','12:00','15:00','18:00'].includes(time)||!['delivery','pickup'].includes(delivery)||(delivery==='delivery'&&(!region||!street||!city))||b.consent!==true)return json({error:'Confira os dados e o aceite.'},400);
 const end=requestedEnd,id=crypto.randomUUID();
 const result=await env.DB.prepare("INSERT INTO bookings(id,name,phone,plan,start_day,end_day,time,delivery,neighborhood,price) SELECT ?,?,?,?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM bookings WHERE status='approved' AND start_day<=? AND end_day>=?) AND NOT EXISTS(SELECT 1 FROM blocks WHERE start_day<=? AND end_day>=?)").bind(id,name,phone,planName,start,end,time,delivery,neighborhood,price,end,start,end,start).run();
 return result.meta.changes?json({id,status:'pending'},201):json({error:'Período ocupado.'},409);
 }
 if(!p.startsWith('/api/admin/'))return json({error:'Não encontrado.'},404);
 if(!await authorized(request,env))return json({error:'Acesso não autorizado ou não configurado.'},401);
 if(p==='/api/admin/bookings'&&m==='GET'){const a=await env.DB.prepare('SELECT * FROM bookings ORDER BY created_at DESC LIMIT 500').all();return json(a.results);}
 if(p==='/api/admin/blocks'&&m==='GET'){const a=await env.DB.prepare('SELECT * FROM blocks ORDER BY start_day').all();return json(a.results);}
 if(p==='/api/admin/blocks'&&m==='POST'){const b=await request.json();if(!dateok(b.start)||!dateok(b.end)||b.start>b.end||b.start<today()||b.end>plus(today(),365))return json({error:'Datas inválidas.'},400);const r=await env.DB.prepare("INSERT INTO blocks SELECT ?,?,? WHERE NOT EXISTS(SELECT 1 FROM bookings WHERE status='approved' AND start_day<=? AND end_day>=?)").bind(crypto.randomUUID(),b.start,b.end,b.end,b.start).run();return r.meta.changes?json({ok:true}):json({error:'Já existe reserva aprovada.'},409);}
 if(p==='/api/admin/blocks'&&m==='DELETE'){const b=await request.json();await env.DB.prepare('DELETE FROM blocks WHERE id=?').bind(b.id).run();return json({ok:true});}
 if(p==='/api/admin/bookings'&&m==='PATCH'){const b=await request.json();if(!['approved','rejected','completed'].includes(b.status)||typeof b.id!=='string')return json({error:'Dados inválidos.'},400);let r;if(b.status==='approved'){r=await env.DB.prepare("UPDATE bookings AS target SET status='approved' WHERE id=? AND status='pending' AND start_day>=? AND NOT EXISTS(SELECT 1 FROM bookings AS other WHERE other.id<>target.id AND other.status='approved' AND other.start_day<=target.end_day AND other.end_day>=target.start_day) AND NOT EXISTS(SELECT 1 FROM blocks WHERE start_day<=target.end_day AND end_day>=target.start_day)").bind(b.id,today()).run();}else{r=await env.DB.prepare("UPDATE bookings SET status=? WHERE id=? AND ((?='rejected' AND status IN ('pending','approved')) OR (?='completed' AND status='approved' AND end_day<=?))").bind(b.status,b.id,b.status,b.status,today()).run();}return r.meta.changes?json({ok:true}):json({error:'Conflito de datas ou estado inválido.'},409);}
 return json({error:'Não encontrado.'},404);
 }catch{return json({error:'Não foi possível concluir. Confira a configuração do banco.'},503);}
}};