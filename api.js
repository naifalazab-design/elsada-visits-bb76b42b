/* Data layer. Visits and photos are always written to this device first (IndexedDB), then sent, so a weak signal loses nothing. */
(()=>{
const today=(d=new Date())=>d.toLocaleDateString('en-CA',{timeZone:'Asia/Riyadh'});
const uid=()=>crypto.randomUUID?crypto.randomUUID():'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16));
const demo=CFG.mode==='demo';
let dbp;const idb=()=>dbp||(dbp=new Promise((ok,no)=>{const r=indexedDB.open(demo?'elsada-demo':'elsada-live',1);r.onupgradeneeded=()=>{r.result.createObjectStore('visits',{keyPath:'id'});r.result.createObjectStore('photos',{keyPath:'id'})};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}));
const tx=async(s,m,f)=>{const d=await idb();return new Promise((ok,no)=>{const t=d.transaction(s,m),q=f(t.objectStore(s));t.oncomplete=()=>ok(q&&q.result);t.onerror=t.onabort=()=>no(t.error)})};
const L={put:(s,v)=>tx(s,'readwrite',o=>o.put(v)),get:(s,k)=>tx(s,'readonly',o=>o.get(k)),all:s=>tx(s,'readonly',o=>o.getAll())};
const urls={};
// Coming back from a password e-mail: note it before the client reads and clears the address
const back=new URLSearchParams(location.hash.slice(1)),recovery=back.get('type')==='recovery',expired=!!back.get('error_code');
const sb=demo?null:supabase.createClient(CFG.url,CFG.key);
const mail=c=>{c=c.trim().toLowerCase();return c.includes('@')?c:c+'@elsada-visits.app'};
const must=({data,error})=>{if(error)throw error;return data};
// City names follow the app language
const CITY={Riyadh:'الرياض',Taif:'الطائف',Dammam:'الدمام','Al-Madinah':'المدينة المنورة',Abha:'أبها',Tabuk:'تبوك',Jeddah:'جدة','Al-Kharj':'الخرج',Dhahran:'الظهران','Khamis Mushit':'خميس مشيط',Buraydah:'بريدة',Makkah:'مكة المكرمة'};
const en=()=>localStorage.lang==='en',loc=l=>l.map(x=>{const c=x.city,n=x.name,a=x.name_ar;Object.defineProperty(x,'city',{get:()=>en()?c:CITY[c]||c,enumerable:true});if(n&&a)Object.defineProperty(x,'name',{get:()=>en()?n:a,enumerable:true});return x});
const A={recovery:!demo&&recovery,expired:!demo&&expired,demo,
 async forgot(e){if(demo)return;const{error}=await sb.auth.resetPasswordForEmail(e.trim().toLowerCase(),{redirectTo:location.origin+location.pathname});if(error)throw error},
 async setPassword(p){if(demo)return;const{error}=await sb.auth.updateUser({password:p});if(error)throw error},
 async resetFor(id){if(demo)return'Abcd2345';const{data:{session}}=await sb.auth.getSession();const r=await fetch(CFG.url+'/functions/v1/elsada-reset',{method:'POST',headers:{'Content-Type':'application/json',apikey:CFG.key,Authorization:'Bearer '+session.access_token},body:JSON.stringify({id})});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'failed');return j.password},today,uid,user:null,
 async login(code,pw){if(demo)return A.me();const{error}=await sb.auth.signInWithPassword({email:mail(code),password:pw});if(error)throw error;return A.me()},
 async logout(){A.user=null;['last','me','stores'].forEach(k=>localStorage.removeItem(k));if(sb)await sb.auth.signOut()},
 async me(){if(demo){if(!["merch"].includes(DEMO.user.role))await DEMO.ready;return A.user=DEMO.user}const{data:{session}}=await sb.auth.getSession();if(!session)return null;
  try{const p=must(await sb.from('elsada_profiles').select('*').eq('id',session.user.id).single());localStorage.me=JSON.stringify(p);return A.user=p}catch(e){if(!navigator.onLine&&localStorage.me)return A.user=JSON.parse(localStorage.me);throw e}},
 async register(f){if(demo)return;const r=await fetch(CFG.url+'/functions/v1/elsada-register',{method:'POST',headers:{'Content-Type':'application/json',apikey:CFG.key},body:JSON.stringify(f)});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'failed')},
 async stores(){if(demo)return DEMO.stores;try{const s=must(await sb.from('elsada_stores').select('*').eq('active',true).order('branch_no'));const a=must(await sb.from('elsada_assignments').select('store_id,staff_code,days'));s.forEach(x=>x.plan=a.filter(y=>y.store_id===x.id).map(y=>({code:y.staff_code,days:y.days})));localStorage.stores=JSON.stringify(s);return loc(s)}catch(e){if(localStorage.stores)return loc(JSON.parse(localStorage.stores));throw e}},
 async mine(){const v=await L.all('visits');return v.filter(x=>x.user_id===A.user.id)},
 // One visit per store every 7 days: the last finished visit of each store, from this phone and from the server
 async last(){const o={},add=l=>l.forEach(v=>{if(v.status==='done'&&!(o[v.store_id]>=v.visit_date))o[v.store_id]=v.visit_date});add(await A.mine());if(demo)add(DEMO.past.filter(v=>v.user_id===A.user.id));else{try{const l=must(await sb.from('elsada_visits').select('store_id,visit_date,status').eq('user_id',A.user.id).eq('status','done').gte('visit_date',A.shift(today(),-6)));localStorage.last=JSON.stringify(l);add(l)}catch(e){try{add(JSON.parse(localStorage.last||'[]'))}catch(x){}}}return o},
 shift:(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*864e5).toISOString().slice(0,10),
 async week(date){const f=A.shift(date,-6);if(demo)return[...(await L.all('visits')),...DEMO.visits,...DEMO.past].filter(v=>v.status==='done'&&v.visit_date>=f&&v.visit_date<=date);return must(await sb.from('elsada_visits').select('store_id,visit_date,status').eq('status','done').gte('visit_date',f).lte('visit_date',date))},
 async save(v){v.dirty=!demo;await L.put('visits',v);A.sync()},
 async addPhoto(v,kind,blob,meta){const p={id:uid(),kind,...meta,path:`${A.user.id}/${v.id}/${uid()}.jpg`};await L.put('photos',{id:p.path,blob,sent:demo});v.photos.push(p);await A.save(v);return p},
 async photo(p){if(demo&&p.path.startsWith("demo:")){const[,k,s]=p.path.split(":");await DEMO.ready;return DEMO.shelf(k,+s)}if(urls[p.path])return urls[p.path];const l=await L.get('photos',p.path);if(l)return urls[p.path]=URL.createObjectURL(l.blob);if(demo)return'';const{data}=await sb.storage.from('elsada-photos').createSignedUrl(p.path,3600);return urls[p.path]=data?.signedUrl||''},
 busy:false,
 async pending(){return(await L.all('visits')).filter(v=>v.dirty&&v.user_id===A.user?.id).length},
 async sync(){if(demo||A.busy||!navigator.onLine||!A.user)return;A.busy=true;try{
   for(const v of(await L.all('visits')).filter(x=>x.dirty&&x.user_id===A.user.id)){
    for(const p of v.photos){const l=await L.get('photos',p.path);if(l&&!l.sent){const{error}=await sb.storage.from('elsada-photos').upload(p.path,l.blob,{contentType:'image/jpeg'});if(error&&!/exists|duplicate/i.test(error.message))throw error;await L.put('photos',{...l,sent:true})}}
    const stamp=JSON.stringify(v),{dirty,...row}=v;must(await sb.from('elsada_visits').upsert(row));
    const now=await L.get('visits',v.id);if(JSON.stringify(now)===stamp)await L.put('visits',{...v,dirty:false})}
  }catch(e){console.warn('sync',e)}finally{A.busy=false;dispatchEvent(new Event('synced'))}},
 async visits(date){if(demo){const l=await L.all('visits');return[...l,...DEMO.visits,...DEMO.past].filter(v=>v.visit_date===date)}return must(await sb.from('elsada_visits').select('*').eq('visit_date',date).order('in_at',{ascending:false}))},
 async range(a,b){if(demo){const l=await L.all('visits');return[...l,...DEMO.visits,...DEMO.past].filter(v=>v.visit_date>=a&&v.visit_date<=b)}const out=[];for(let i=0;;i+=1000){const p=must(await sb.from('elsada_visits').select('*').gte('visit_date',a).lte('visit_date',b).order('visit_date').order('id').range(i,i+999));out.push(...p);if(p.length<1000)return out}},
 async people(){return demo?DEMO.people:must(await sb.from('elsada_profiles').select('*').order('created_at',{ascending:false}))},
 async roster(){return demo?DEMO.people.map(p=>({...p,code:p.code})):loc(must(await sb.from('elsada_staff').select('code,name,name_ar,role,region,city,manager_code').order('name')))},
 async decide(id,status){if(demo){DEMO.people.find(p=>p.id===id).status=status;return}must(await sb.rpc('elsada_decide_request',{p_id:id,p_status:status}))},
 async assign(store,code,days){if(demo){const s=DEMO.stores.find(x=>x.id===store);s.plan=(s.plan||[]).filter(p=>p.code!==code);if(days.length)s.plan.push({code,days});return}
  must(days.length?await sb.from('elsada_assignments').upsert({store_id:store,staff_code:code,days}):await sb.from('elsada_assignments').delete().match({store_id:store,staff_code:code}))}
};
addEventListener('online',()=>A.sync());setInterval(()=>A.sync(),30000);
window.API=A;
})();
