// Offline-Betrieb: speichert die App auf dem Gerät. Mit Internet kommt immer die neueste Fassung,
// ohne Internet (oder nach 5 Sekunden ohne Antwort) die gespeicherte. Lernstände berührt diese Datei nicht.
const LAGER='steuerfuehrerschein-1';
self.addEventListener('install',e=>e.waitUntil(caches.open(LAGER).then(async c=>{await c.add(new Request('./',{cache:'no-cache'}));await c.add('manifest.webmanifest').catch(()=>{})}).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('steuerfuehrerschein-')&&n!==LAGER).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  const seite=e.request.mode==='navigate';
  // Der PDF-Leser ist groß und ändert sich selten: erst bei Bedarf laden, dann behalten. Neue Fassungen haben ein anderes ?v=
  if(u.pathname.endsWith('/pdf-leser.js')&&u.search){e.respondWith((async()=>{
    const lager=await caches.open(LAGER),alt=await lager.match(u.href);if(alt)return alt;
    const r=await fetch(u.href,{cache:'no-cache'});if(r.ok){for(const k of await lager.keys())if(new URL(k.url).pathname===u.pathname)await lager.delete(k);await lager.put(u.href,r.clone())}return r})());return}
  if(!seite&&!u.pathname.endsWith('/manifest.webmanifest'))return;
  const platz=seite?'./':'manifest.webmanifest';
  e.respondWith((async()=>{
    const lager=await caches.open(LAGER),alt=await lager.match(platz);
    // no-cache: beim Server nachfragen, ob es etwas Neues gibt, statt bis zu 10 Minuten eine alte Fassung zu zeigen
    const netz=fetch(platz,{cache:'no-cache'}).then(async r=>{if(r.ok&&!r.redirected)await lager.put(platz,r.clone());return r});
    if(!alt)return netz;
    netz.catch(()=>{});e.waitUntil(netz.catch(()=>{}));
    const r=await Promise.race([netz.catch(()=>null),new Promise(f=>setTimeout(f,5000,null))]);
    return r&&r.ok?r:alt})())});
