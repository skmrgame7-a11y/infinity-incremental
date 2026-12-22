const prefix='infinity-'+self.registration.scope+'-',cacheName=prefix+'0.14.0'
const files=['index.html','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png','version.json'].map(f=>new URL(f,self.registration.scope).href)

const version='0.14.0'
const matches=async r=>r&&r.ok&&(await r.clone().text()).includes('v'+version+'</footer>')
self.oninstall=e=>e.waitUntil((async()=>{
 const c=await caches.open(cacheName)
 await c.addAll(files.map(url=>new Request(url,{cache:'reload'})))
 if(!await matches(await c.match(files[0]))||(await (await c.match(files[5])).json()).version!==version)throw Error('version mismatch')
})())
self.onactivate=e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(prefix)&&k!==cacheName)await caches.delete(k)
 await clients.claim()
})())
self.onfetch=e=>{
 if(e.request.method!=='GET')return
 const u=new URL(e.request.url);u.search=''
 const key=u.href===self.registration.scope?files[0]:u.href
 if(!files.includes(key))return
 e.respondWith((async()=>{
 const c=await caches.open(cacheName),r=await c.match(key)
 if(key!==files[0])return r||fetch(e.request)
 if(await matches(r))return r
 try{
 const fresh=await fetch(files[0],{cache:'reload'})
 if(await matches(fresh)){await c.put(key,fresh.clone());return fresh}
 }catch{}
 return new Response('<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><h2>更新の確認が必要です</h2>記録は変更していません。通信できる場所で開き直してください。<p><a href="./">再試行</a></p>',{status:503,headers:{'Content-Type':'text/html;charset=utf-8'}})
 })())
}

// Compatibility with the update button in 0.12.x. New clients close normally.
self.onmessage=e=>{
 if(e.data==='activate')e.waitUntil((async()=>{
  const windows=await clients.matchAll({type:'window',includeUncontrolled:true})
  if(windows.filter(w=>w.url.startsWith(self.registration.scope)).length<=1)await self.skipWaiting()
 })())
}
