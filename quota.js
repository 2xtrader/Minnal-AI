import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {join} from 'node:path'
export function bucket(data){
  const r=data?.rateLimitsByLimitId?.codex||data?.rateLimits
  if(data?.ordinaryUsageAllowed===false||r?.spendControlReached)return 'Codex · limit reached'
  const list=[r?.primary,r?.secondary].filter(w=>Number.isFinite(w?.usedPercent))
  return list.length?'Codex · '+list.map(w=>Math.max(0,100-w.usedPercent)+'%').join(' / ')+' left':'Codex · unknown'
}
export function codexPath(){
  const arch=process.arch==='arm64'?'aarch64':'x86_64'
  return join(import.meta.dirname,'node_modules/@openai/codex-win32-'+process.arch,'vendor',arch+'-pc-windows-msvc/bin/codex.exe')
}
export function usage(){
  return new Promise(resolve=>{
    const env={...process.env,CODEX_HOME:join(process.env.LOCALAPPDATA,'MinnalAI','codex')}
    delete env.OPENAI_API_KEY
    delete env.CODEX_API_KEY
    const p=spawn(codexPath(),['app-server'],{env,windowsHide:true,stdio:['pipe','pipe','ignore']})
    const finish=(message='Codex · unknown')=>{clearTimeout(timer);resolve(message);p.kill()}
    const timer=setTimeout(()=>finish(),8000)
    p.once('error',()=>finish())
    p.once('exit',()=>finish())
    p.stdin.on('error',()=>finish())
    const send=obj=>p.stdin.write(JSON.stringify(obj)+'\n')
    createInterface({input:p.stdout}).on('line',line=>{
      try{
        const msg=JSON.parse(line)
        if(msg.id===1){
          send({method:'initialized'})
          send({id:2,method:'account/rateLimits/read',params:{}})
        }else if(msg.id===2)finish(bucket(msg.result))
      }catch{finish()}
    })
    send({id:1,method:'initialize',params:{clientInfo:{name:'minnal_ai',version:'0.2.0'}}})
  })
}
