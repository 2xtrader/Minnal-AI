import {createServer} from 'node:http'
import {randomBytes} from 'node:crypto'
import {spawn} from 'node:child_process'
import {join} from 'node:path'
import {existsSync,readFileSync} from 'node:fs'
import {parse,validate,url} from './commands.js'
import {ask} from './providers.js'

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
const dry=process.argv.includes('--test-mode')
let origin
const server=createServer(async(req,res)=>{
  const send=(code,obj)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(obj))}
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
  res.setHeader('Referrer-Policy','no-referrer')
  if('http://'+req.headers.host!==origin) return send(403,{})
  if(req.method==='GET'){
    const path=req.url==='/'?'/index.html':req.url
    if(!files.has(path)) return send(404,{})
    res.setHeader('Content-Type',({'/index.html':'text/html','/ui.js':'text/javascript','/style.css':'text/css'})[path]+'; charset=utf-8')
    return res.end(files.get(path))
  }
  if(req.method!=='POST'||req.url!=='/command'||req.headers.origin!==origin||req.headers['x-minnal']!==token) return send(403,{})
  const ctrl=new AbortController()
  res.on('close',()=>ctrl.abort())
  try{
    let data=''
    req.setEncoding('utf8')
    for await(const chunk of req){data+=chunk;if(data.length>5000)return send(413,{})}
    const {text,provider,key,confirmed}=JSON.parse(data)
    if(typeof text!=='string'||!text.trim()||text.length>1000) return send(400,{answer:'Use 1–1000 characters.'})
    const start=performance.now()
    const a=confirmed||parse(text)
    const ms=performance.now()-start
    if(a?.stop&&!confirmed) return send(200,{answer:'Stopped'})
    if(!a&&!confirmed){
      if(provider==='local'||dry) return send(200,{answer:'Try “open Gmail” or select an AI provider for other requests.'})
      return send(200,await ask(provider,text,key,AbortSignal.any([ctrl.signal,AbortSignal.timeout(50000)])))
    }
    if(!validate(a)) return send(400,{answer:'Unsupported action.'})
    if(!dry) await run(a)
    send(200,{answer:(dry?'Preview · ':'Launched · ')+a.target,ms})
  }catch(e){send(400,{answer:e.name==='Error'?e.message:'Request failed. Check your connection.'})}
})
server.listen(0,'127.0.0.1',async()=>{
  origin='http://127.0.0.1:'+server.address().port
  const link=origin+'/#'+token
  console.log('Minnal AI · Ctrl+C to quit.\n'+link)
  if(!dry&&chrome) await launch(chrome,['--app='+link,'--window-size=540,660']).catch(()=>console.log('Open the link above in Chrome.'))
})
