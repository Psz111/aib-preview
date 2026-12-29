'use strict'
const assets = {"app.bin":"b7b54c4263ac4e7bef3e85a52f9a7981d3cbd03c71160eaddbdcf24e22d89ea6","app.webmanifest":"636110269b86ee0ed82c190b1008a3fe90614e7cde3a7ae729612c26676abcb7","index.html":"90f30ed25e3ddba4feeca07ca0582da11dce91754f2032c2386a7c922bf9a87f","icon-192.png":"e6c6c1b9c2abd9ded55edcef6c90b48196cb9efeaf57a64586cc4fdaa3fe5f00","icon-512.png":"4fee359e62ee0ba21d2d980f341cca39068799ccd63f2f9dc39f7a356a194063"}
const prefix = 'aib-preview-static-v021-'
const current = prefix + '0f90ed5702b8a619'
const root=self.registration.scope
const href=file=>new URL(file,root).href
const known=new Set(Object.keys(assets).map(href))
const normalize=url=>url===root ? href('index.html') : url
async function verified(file){
  const request=new Request(href(file),{cache:'reload',credentials:'omit',redirect:'error'})
  const r=await fetch(request)
  if(!r.ok||r.type!=='basic')throw Error('asset unavailable')
  const buf=await r.clone().arrayBuffer()
  const sum=await crypto.subtle.digest('SHA-256',buf)
  const hex=Array.from(new Uint8Array(sum),x=>x.toString(16).padStart(2,'0')).join('')
  if(hex!==assets[file])throw Error('incomplete build')
  return r
}
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const entries=await Promise.all(Object.keys(assets).map(async file=>[href(file),await verified(file)]))
  const c=await caches.open(current)
  await Promise.all(entries.map(([url,r])=>c.put(url,r)))
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  await self.clients.claim()
  const old=(await caches.keys()).filter(n=>n.startsWith(prefix)&&n!==current)
  await Promise.all(old.map(n=>caches.delete(n)))
})()))
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return
  const url=normalize(e.request.url)
  if(!known.has(url))return
  e.respondWith((async()=>{
    const c=await caches.open(current)
    const r=await c.match(url)
    if(r)return r
    const file=Object.keys(assets).find(file=>href(file)===url)
    const remote=await verified(file)
    await c.put(url,remote.clone())
    return remote
  })())
})
