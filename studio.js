const $=id=>document.getElementById(id)
const art=$('art'),msg=$('studioState'),panel=$('workspace')
const background=document.createElement('canvas')
const headers={'X-Minnal':location.hash.slice(1)}
let ctrl,source,layers=[],masks=[],revision=0
function stop(){if(ctrl){ctrl.abort();ctrl=null;msg.textContent='Stopped'}}
async function task(work){
  stop()
  const current=ctrl=new AbortController()
  try{await work(current.signal)}
  catch(e){if(ctrl===current)msg.textContent=e.message}
  finally{if(ctrl===current)ctrl=null}
}
async function post(path,body,signal,extra={}){
  const response=await fetch(path,{method:'POST',body,signal,headers:{...headers,...extra}})
  if(!response.ok)throw Error((await response.json()).answer||'Could not process the design.')
  return response
}
async function load(file,limit){
  if(!file||file.size>20000000||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Select a PNG, JPEG or WebP under 20 MB.')
  const img=await createImageBitmap(file)
  const c=document.createElement('canvas')
  const k=Math.min(1,limit/Math.max(img.width,img.height))
  c.width=Math.max(1,Math.round(img.width*k));c.height=Math.max(1,Math.round(img.height*k))
  const ctx=c.getContext('2d')
  ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height)
  ctx.drawImage(img,0,0,c.width,c.height);img.close()
  return c
}
function geometry(a){
  const w=art.width,h=art.height
  const lines=a.text.split('\n')
  const x=w*a.x/100,y=h*a.y/100,width=w*a.w/100,height=h*a.h/100
  const font=/[\u0d00-\u0d7f]/.test(a.text)?'Nirmala UI':'Arial'
  const ctx=art.getContext('2d')
  ctx.font=(a.bold?'bold ':'')+'100px "'+font+'"'
  const size=Math.min(height/(1.25*lines.length),width*99/Math.max(1,...lines.map(t=>ctx.measureText(t).width)))
  return {lines,font,x,y,width,height,size}
}
function draw(){
  $('openEditor').hidden=true
  const c=art.getContext('2d')
  c.drawImage(background,0,0)
  for(const a of layers){
    const {lines,font,x,y,width,height,size}=geometry(a)
    c.fillStyle=a.color;c.textAlign=a.align;c.textBaseline='middle'
    c.font=(a.bold?'bold ':'')+size+'px "'+font+'"'
    lines.forEach((t,i)=>c.fillText(t,x+width*({center:.5,left:0,right:1}[a.align]),y+height/2+(i-(lines.length-1)/2)*size*1.15,width))
  }
}
async function processPhoto(signal){
  const id=++revision
  const {width:w,height:h}=source
  const data=source.getContext('2d').getImageData(0,0,w,h).data
  const rgb=new Uint8Array(w*h*3)
  for(let i=0,j=0;i<data.length;i+=4){rgb[j++]=data[i];rgb[j++]=data[i+1];rgb[j++]=data[i+2]}
  const areas=masks.flatMap(a=>[Math.floor(a.x*w/100),Math.floor(a.y*h/100),Math.min(w,Math.ceil((a.x+a.w)*w/100)),Math.min(h,Math.ceil((a.y+a.h)*h/100))])
  const head=[w,h,$('looks').selectedIndex,...areas].join(' ')+'\n'
  const raw=new Uint8Array(await (await post('/pixels',new Blob([head,rgb]),signal)).arrayBuffer())
  if(signal.aborted||id!==revision)return
  if(raw.length!==rgb.length+3)throw Error('Incomplete image.')
  for(let i=0,j=3;i<data.length;i+=4){data[i]=raw[j++];data[i+1]=raw[j++];data[i+2]=raw[j++]}
  art.width=background.width=w;art.height=background.height=h
  background.getContext('2d').putImageData(new ImageData(data,w,h),0,0)
  panel.hidden=false
  msg.textContent='Preview · '+w+' × '+h+' · '+layers.length+' text layers'
  draw()
}
function controls(){
  $('layers').replaceChildren()
  layers.forEach((a,i)=>{
    const row=document.createElement('div'),input=document.createElement('textarea'),color=document.createElement('input'),remove=document.createElement('button')
    input.value=a.text;input.setAttribute('aria-label','Text '+(i+1))
    input.maxLength=500;input.oninput=()=>{a.text=input.value;draw()}
    color.type='color';color.value=a.color;color.oninput=()=>{a.color=color.value;draw()}
    remove.textContent='×';remove.onclick=()=>{layers.splice(i,1);controls();draw()}
    row.append(input,color,remove);$('layers').append(row)
  })
}
function analyze(text,local=false){
  return task(async signal=>{
    msg.textContent=local?'Preparing image…':'Reading layout and text…'
    const ref=$('ref').files[0],photo=$('photo').files[0]
    const image=await load(photo||ref,2200)
    let plan={layers:[],filter:'original'}
    if(!local){
      const preview=await load(ref,1280)
      const body={image:preview.toDataURL('image/jpeg',.89).split(',')[1],provider:$('provider').value,text:text||'Recreate the editable text layout.'}
      plan=await (await post('/design',JSON.stringify(body),signal,{'Content-Type':'application/json'})).json()
    }
    if(signal.aborted)return
    source=image
    masks=photo?[]:plan.layers.filter(a=>a.erase).map(a=>({...a}))
    layers=plan.layers.filter(a=>a.text)
    $('looks').value=plan.filter
    controls();await processPhoto(signal)
  })
}
$('analyze').onclick=()=>analyze($('prompt').value)
$('offline').onclick=()=>analyze('',true)
$('looks').onchange=()=>task(processPhoto)
$('addLayer').onclick=()=>{
  if(layers.length>=20)return
  layers.push({text:'Title',x:5,y:8,w:90,h:12,bold:true,color:'#ffffff',align:'center'})
  controls();draw()
}
let moving
art.onpointerdown=e=>{
  const rect=art.getBoundingClientRect(),x=100*(e.clientX-rect.left)/rect.width,y=100*(e.clientY-rect.top)/rect.height
  const a=layers.findLast(t=>x>=t.x&&x<=t.x+t.w&&y>=t.y&&y<=t.y+t.h)
  if(a){moving={a,dx:x-a.x,dy:y-a.y};art.setPointerCapture(e.pointerId)}
}
art.onpointermove=e=>{
  if(!moving)return
  const {a,dx,dy}=moving,r=art.getBoundingClientRect()
  a.x=Math.min(100-a.w,Math.max(0,100*(e.clientX-r.left)/r.width-dx))
  a.y=Math.min(100-a.h,Math.max(0,100*(e.clientY-r.top)/r.height-dy));draw()
}
art.onlostpointercapture=()=>moving=null
function clear(){
  stop();revision++;panel.hidden=true;source=null;layers=[];masks=[];msg.textContent=''
  $('canvaKey').value='';$('layers').replaceChildren();art.width=background.width=1
}
$('ref').onchange=$('photo').onchange=clear
$('resetArt').onclick=()=>{clear();$('ref').value=$('photo').value='';$('studio').open=false}
$('studio').ontoggle=()=>{if(!$('studio').open)stop()}
async function slides(){
  if(!globalThis.PptxGenJS)await new Promise((ok,fail)=>{
    const s=document.createElement('script');s.src='/slides.js';s.onload=ok
    s.onerror=()=>fail(Error('Install dependencies with npm ci for PPTX.'));document.head.append(s)
  })
  const doc=new globalThis.PptxGenJS(),scale=10/Math.max(art.width,art.height)
  const width=art.width*scale,height=art.height*scale
  doc.defineLayout({name:'Poster',width,height});doc.layout='Poster'
  const page=doc.addSlide()
  page.addImage({data:background.toDataURL('image/jpeg',.95),x:0,y:0,w:width,h:height})
  for(const a of layers){
    const g=geometry(a)
    page.addText(a.text,{x:g.x*scale,y:g.y*scale,w:g.width*scale,h:g.height*scale,fontFace:g.font,fontSize:g.size*scale*72,bold:a.bold,margin:0,align:a.align,valign:'middle',color:a.color.slice(1),fit:'shrink'})
  }
  return doc.write({outputType:'blob'})
}
function download(blob,name){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
$('png').onclick=()=>art.toBlob(blob=>download(blob,'Minnal.png'))
$('ppt').onclick=()=>task(async signal=>{const file=await slides();if(!signal.aborted)download(file,'Minnal.pptx')})
$('importDesign').onclick=()=>task(async signal=>{
  const token=$('canvaKey').value.trim();$('canvaKey').value=''
  if(!token)throw Error('Enter your Canva Connect token here, or save the PPTX.')
  msg.textContent='Importing to Canva…'
  const {link}=await (await post('/canva',await slides(),signal,{'X-Canva-Token':token})).json()
  $('openEditor').href=link;$('openEditor').hidden=false;msg.textContent='Canva design ready.'
})
export const studio={stop,analyze,ready:()=>$('studio').open&&!!$('ref').files.length}
