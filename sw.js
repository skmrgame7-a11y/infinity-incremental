const prefix='infinity-'+self.registration.scope+'-',cacheName=prefix+'0.12.1'
const files=['index.html','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png','version.json'].map(f=>new URL(f,self.registration.scope).href)
self.oninstall=e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(files.map(url=>new Request(url,{cache:'reload'})))))
self.onactivate=e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==cacheName)await caches.delete(k);await clients.claim()})())
self.onmessage=e=>{if(e.data==='activate')e.waitUntil(self.skipWaiting())}
self.onfetch=e=>{
 if(e.request.method!=='GET')return
 const u=new URL(e.request.url);u.search=''
 const key=u.href===self.registration.scope?files[0]:u.href
 if(files.includes(key))e.respondWith(caches.open(cacheName).then(c=>c.match(key)).then(r=>r||fetch(e.request)))
}
