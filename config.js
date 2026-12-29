/* mode: 'demo' keeps sample data on this device only. 'live' uses Supabase. Raise version here and in version.json together. */
window.CFG={version:'1.3.1',mode:'demo',url:'',key:'',expires:null,radius:300};
if(CFG.mode==='demo'&&localStorage.demoRole==='admin')window.DEMO_ADMIN=true;
