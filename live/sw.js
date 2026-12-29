/* Always fetch the newest files; fall back to the saved copy when the store has no signal. */
const C='elsada-live';
const SHELL=['./','index.html','app.css','config.js','catalog.js','vendor/supabase.js','api.js','report.js','app.js','manifest.json','vendor/pptxgen.bundle.js',...['gel-gray','gel-blue','conditioner','shampoo-normal','shampoo-dry','shampoo-greasy','shower-hibiscus','shower-lavender','shower-rose','remover-purple','remover-pink','elegance','dimex','hand-lavender','hand-rose','hand-berry','hand-oud'].map(n=>'img/'+n+'.webp'),'img/icon-192.png','img/sadapack.png','img/rpg.png','img/hero.jpg'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url),font=/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);if(e.request.method!=='GET'||(u.origin!==location.origin&&!font)||u.pathname.endsWith('version.json'))return;
 e.respondWith((async()=>{const c=await caches.open(C);if(font){const m=await c.match(e.request);if(m)return m}
  try{const r=await Promise.race([fetch(e.request.mode==='navigate'||font?e.request:new Request(e.request,{cache:'no-cache'})),new Promise((_,no)=>setTimeout(no,6000))]);if(r.ok||r.type==='opaque')c.put(e.request,r.clone());return r}
  catch(x){return await c.match(e.request,{ignoreSearch:true})||(e.request.mode==='navigate'?await c.match('index.html'):Response.error())}})())});
