// Guarda o programa para abrir sem internet e recebe PDF compartilhado de outros apps. Nenhum dado de cliente passa por aqui além desse PDF, apagado assim que o app o lê.
const V='nexo-11',BASE=['./','index.html','app.js','leitor.js','pdf.js','pdf-motor.js','estilo.css','letra.woff2','manifest.webmanifest','icone-192.png'];
addEventListener('install',e=>{skipWaiting();e.waitUntil(caches.open(V).then(c=>c.addAll(BASE.map(x=>new Request(x,{cache:'reload'})))))});
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('nexo-')&&x!==V&&x!=='nexo-recebido').map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{const u=new URL(e.request.url);
 if(e.request.method==='POST'&&u.pathname.endsWith('/receber')){e.respondWith((async()=>{const f=(await e.request.formData()).get('pdf');
  if(f)await(await caches.open('nexo-recebido')).put('pdf',new Response(f,{headers:{'content-type':'application/pdf','x-nome':encodeURIComponent(f.name||'guia.pdf')}}));
  return Response.redirect('./#receber',303)})());return}
 if(e.request.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(registration.scope))return;
 e.respondWith(fetch(u.href,{cache:'no-cache'}).then(r=>{if(r.ok){const c=r.clone();e.waitUntil(caches.open(V).then(x=>x.put(e.request,c)))}return r}).catch(async()=>await caches.match(e.request,{ignoreSearch:true})||caches.match('index.html')))});
