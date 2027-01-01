import {settings,homeFor,geminiKey,connections,storageCheck} from './accounts.js'
import {choose,resolveLaunch} from './speech.js'
import {usage} from './quota.js'
import {createInterface} from 'node:readline'
import {createServer} from 'node:http'
import {randomBytes} from 'node:crypto'
import {spawn} from 'node:child_process'
import {join} from 'node:path'
import {existsSync,readFileSync} from 'node:fs'
import {validate,url} from './commands.js'
import {ask} from './providers.js'
import {pixels,interpret,canva} from './design.js'

const chrome=[process.env.ProgramFiles,process.env['ProgramFiles(x86)'],process.env.LOCALAPPDATA]
  .filter(Boolean).map(p=>join(p,'Google/Chrome/Application/chrome.exe')).find(p=>existsSync(p))
function launch(exe,args=[]){
  return new Promise((ok,fail)=>{
    const p=spawn(exe,args,{detached:true,stdio:'ignore',windowsHide:false})
    p.once('error',()=>fail(Error('Cannot launch application.')))
    p.once('spawn',()=>{p.unref();ok()})
  })
}
function run(a){
  const link=url(a)
  if(link||a.target==='chrome'){
    if(!chrome) throw Error('Install Chrome first.')
    return launch(chrome,[link||'chrome://newtab/'])
  }
  const win=process.env.SystemRoot
  if(a.target==='downloads') return launch(join(win,'explorer.exe'),['shell:Downloads'])
  return launch(join(win,'System32',a.target==='calculator'?'calc.exe':'notepad.exe'))
}
const token=randomBytes(32).toString('hex')
const files=new Map(['index.html','ui.js','style.css'].map(f=>['/'+f,readFileSync(new URL(f,import.meta.url))]))
files.set('/studio.js',readFileSync(new URL('./studio.js',import.meta.url)))
const bundle=join(import.meta.dirname,'node_modules/pptxgenjs/dist/pptxgen.bundle.js')
if(existsSync(bundle))files.set('/slides.js',readFileSync(bundle))
const dry=process.argv.includes('--test-mode')
const desktop=process.argv.includes('--desktop')
const tag=desktop?process.argv[process.argv.indexOf('--desktop')+1]:''
const clients=new Set()
let waiting
const messages={done:'Activated',cancel:'Cancelled',focus:'Minimize Minnal and focus the target window first.',changed:'Window or control changed. Try again.',missing:'No unique visible button or link with that name.'}
function clickControl(label,signal,newChat=false){
  if(waiting)return Promise.resolve('Another action is pending.')
  return new Promise(resolve=>{
    const id=randomBytes(8).toString('hex')
    const cancel=()=>{console.log('abort');finish('cancel')}
    const timer=setTimeout(cancel,20000)
    function finish(code){
      clearTimeout(timer)
      signal.removeEventListener('abort',cancel)
      waiting=null
      resolve((messages[code]||messages.cancel)+(code==='done'?' · '+label:''))
    }
    waiting={id,finish}
    signal.addEventListener('abort',cancel,{once:true})
    if(newChat)console.log('newchat|'+id)
    else console.log('click|'+id+'|'+Buffer.from(label).toString('base64'))
  })
}
if(desktop){
  const lines=createInterface({input:process.stdin})
  lines.on('line',line=>{
    const [kind,id,code]=line.split('|')
    if(kind==='result'&&waiting?.id===id&&waiting)waiting.finish(code)
    if(['stop','mic'].includes(line)||/^type[|][a-zA-Z0-9+/=]{1,5500}$/.test(line))for(const client of clients)client.write('data: '+line+'\n\n')
  })
  lines.on('close',()=>process.exit())
}
let origin
const server=createServer(async(req,res)=>{
  const send=(code,obj)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(obj))}
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
  res.setHeader('Referrer-Policy','no-referrer')
  if('http://'+req.headers.host!==origin) return send(403,{})
  if(req.method==='GET'){
    const path=req.url==='/'||req.url==='/?app='+tag?'/index.html':req.url
    if(!files.has(path)) return send(404,{})
    res.setHeader('Content-Type',(path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':'text/html')+'; charset=utf-8')
    return res.end(files.get(path))
  }
  if(req.method!=='POST'||req.headers.origin!==origin||req.headers['x-minnal']!==token) return send(403,{})
  if(req.url==='/events'&&desktop){
    res.writeHead(200,{'Content-Type':'text/event-stream'})
    res.write('data: ready\n\n')
    clients.add(res)
    res.on('close',()=>clients.delete(res))
    return
  }
  if(req.url==='/usage')return send(200,{quota:dry?'Codex · unknown':await usage(homeFor((await settings()).active))})
  const ctrl=new AbortController()
  res.on('close',()=>ctrl.abort())
  try{
    if(req.url==='/pixels'||req.url==='/canva'){
      const chunks=[]
      let n=0
      for await(const part of req){n+=part.length;if(n>18000000)return send(413,{});chunks.push(part)}
      const bytes=Buffer.concat(chunks)
      if(req.url==='/canva'){
        if(dry)return send(403,{})
        return send(200,await canva(bytes,req.headers['x-canva-token'],AbortSignal.any([ctrl.signal,AbortSignal.timeout(85000)])))
      }
      const output=await pixels(bytes,ctrl.signal)
      res.writeHead(200,{'Content-Type':'application/octet-stream'})
      return res.end(output)
    }
    let data=''
    req.setEncoding('utf8')
    for await(const chunk of req){data+=chunk;if(data.length>(req.url==='/design'?3600000:5000))return send(413,{})}
    const body=JSON.parse(data)
    if(req.url==='/design'&&!dry)return send(200,await interpret(body,ctrl.signal))
    if(req.url==='/storage-check'&&!dry)return send(200,{ok:await storageCheck()})
    if(req.url==='/accounts'&&!dry)return send(200,await connections(body.action,body))
    if(req.url==='/status'&&desktop){
      const clean=x=>String(x).replace(/[|\r\n]/g,' ').slice(0,70)
      console.log(body.mini?'mini':['ui',body.busy?'busy':'idle',clean(body.state),clean(body.quota)].join('|'))
      return send(200,{})
    }
    if(req.url!=='/command')return send(404,{})
    const {text,provider,confirmed}=body
    if(typeof text!=='string'||!text.trim()||text.length>1000) return send(400,{answer:'Use 1–1000 characters.'})
    const start=performance.now()
    const alternatives=Array.isArray(body.alternatives)?body.alternatives.filter(x=>typeof x==='string'&&x.length<350).slice(0,4):[]
    let a=confirmed||choose(text,alternatives)
    const ms=performance.now()-start
    if(confirmed?.target==='website')return send(400,{answer:'Enter the domain directly.'})
    if(!confirmed&&a?.suggest)return send(200,{target:a.suggest})
    if(!confirmed&&a?.newChat){
      if(dry)return send(200,{answer:'Preview · New chat',ms})
      if(!desktop)return send(200,{answer:'Start the desktop app to use New Chat.'})
      if(waiting)return send(200,{answer:'Another action is pending.'})
      if(a.open)await run({target:'chatgpt'})
      const answer=await clickControl('New chat',ctrl.signal,true)
      return send(200,{answer,ms})
    }
    if(!confirmed&&a?.click){
      if(dry)return send(200,{answer:'Preview · click '+a.click,ms})
      if(!desktop)return send(200,{answer:'Use the Windows mini bar for button commands.'})
      const answer=await clickControl(a.click,ctrl.signal)
      return send(200,{answer,ms})
    }
    if(a?.stop&&!confirmed) return send(200,{answer:'Stopped'})
    if(!a&&!confirmed){
      if(provider==='local'||dry) return send(200,{answer:'Try “open Gmail” or select an AI provider for other requests.'})
      const settingsNow=await settings()
      if(provider!==settingsNow.selected)return send(409,{answer:'Provider changed. Refresh Accounts first.'})
      const key=provider==='gemini'?await geminiKey():undefined
      const proposal=await ask(provider,alternatives.length?{transcript:text,alternatives}:text,key,AbortSignal.any([ctrl.signal,AbortSignal.timeout(50000)]),homeFor(settingsNow.active))
      if(ctrl.signal.aborted)return
      a=resolveLaunch(text,proposal)
      if(!a)return send(200,proposal.website?{answer:'Say the exact address, for example open example.com.'}:proposal)
    }
    if(!validate(a)) return send(400,{answer:'Unsupported action.'})
    if(!dry){
      await run(a)
      if(desktop)console.log('follow|'+a.target)
    }
    send(200,{answer:(dry?'Preview · ':'Launched · ')+(a.host||a.target),ms})
  }catch(e){send(400,{answer:e.name==='Error'?e.message:'Request failed. Check your connection.'})}
})
server.listen(0,'127.0.0.1',async()=>{
  origin='http://127.0.0.1:'+server.address().port
  const link=origin+(desktop?'/?app='+tag:'/' )+'#'+token
  console.log('Minnal AI · Ctrl+C to quit.\n'+link)
  if(desktop&&!dry&&!chrome)process.exit(1)
  if(!dry&&chrome) await launch(chrome,['--app='+link,'--window-size=540,740']).catch(()=>console.log('Open the link above in Chrome.'))
})
