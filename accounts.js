import {spawn,execFile} from 'node:child_process'
import {join} from 'node:path'
import {readFile,mkdir,writeFile,rename,rm} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {codexPath,accountInfo} from './quota.js'

const root=join(process.env.LOCALAPPDATA||process.cwd(),'MinnalAI')
const prefs=join(root,'connections.json')
const vault=join(root,'gemini.dpapi')
export const homeFor=id=>join(root,id==='main'?'codex':'profile-'+id)
const defaults={selected:'local',active:'main',profiles:['main'],lang:'auto'}
export async function settings(){
  try{
    const v=JSON.parse(await readFile(prefs,'utf8'))
    if(!Array.isArray(v.profiles)||!v.profiles.includes(v.active)||!v.profiles.every(id=>/^(main|[a-f0-9-]{36})$/.test(id)))throw Error()
    return v
  }catch{return {...defaults,profiles:['main'],selected:existsSync(join(homeFor('main'),'auth.json'))?'codex':'local'}}
}
async function save(path,data){
  await mkdir(root,{recursive:true})
  const tmp=path+'.'+randomUUID()
  await writeFile(tmp,data,{flag:'wx'})
  await rename(tmp,path)
}
function protect(value,read=false){
  return new Promise((resolve,reject)=>{
    const script="$ErrorActionPreference='Stop';Add-Type -AssemblyName System.Security;$b=[Convert]::FromBase64String([Console]::In.ReadToEnd());[Console]::Write([Convert]::ToBase64String([System.Security.Cryptography.ProtectedData]::"+(read?'Unprotect':'Protect')+"($b,$null,[System.Security.Cryptography.DataProtectionScope]::CurrentUser)))"
    const proc=execFile(join(process.env.SystemRoot,'System32/WindowsPowerShell/v1.0/powershell.exe'),['-NoProfile','-NonInteractive','-Command',script],{windowsHide:true,timeout:12000},(err,out)=>{
      if(err||!out)return reject(Error('Windows key storage is unavailable.'))
      resolve(Buffer.from(out.trim(),'base64'))
    })
    proc.stdin.on('error',()=>{})
    proc.stdin.end(Buffer.from(value).toString('base64'))
  })
}
export async function geminiKey(){
  if(!existsSync(vault))throw Error('Connect Gemini in Accounts first.')
  return (await protect(await readFile(vault),true)).toString()
}
let login=null
async function startLogin(id){
  if(login)throw Error('Sign-in already in progress.')
  if(!existsSync(codexPath()))throw Error('Install the Codex component with Connect-ChatGPT.cmd.')
  const env={...process.env,CODEX_HOME:homeFor(id)}
  delete env.OPENAI_API_KEY;delete env.CODEX_API_KEY
  await mkdir(env.CODEX_HOME,{recursive:true})
  const proc=spawn(codexPath(),['login'],{env,stdio:'ignore',windowsHide:true,timeout:240000})
  login=id
  const end=()=>{if(login===id)login=null}
  proc.once('error',end);proc.once('exit',end)
}
// Keep rapid provider changes in order. Never persist identity data in preferences.
let queue=Promise.resolve()
const identities=new Map()
export function connections(action,data={}){
  const task=queue.then(()=>change(action,data))
  queue=task.catch(()=>{})
  return task
}
async function checkKey(key){
  const response=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite',{headers:{'x-goog-api-key':key},signal:AbortSignal.timeout(10000),redirect:'error'})
  if(!response.ok)throw Error('Gemini did not verify the key. Check model access ('+response.status+').')
}
async function change(action,data){
  const v=await settings()
  if(action==='select'){
    if(!['codex','gemini','local'].includes(data.provider)||!['ml-IN','en-IN','auto'].includes(data.lang))throw Error('Invalid preferences.')
    v.selected=data.provider;v.lang=data.lang
    if(data.profile&&v.profiles.includes(data.profile))v.active=data.profile
  }else if(action==='login'){
    const id=data.add?randomUUID():v.active
    if(data.add&&v.profiles.length>=6)throw Error('Remove an unused profile first.')
    await startLogin(id)
    if(data.add)v.profiles.push(id)
    v.active=id;v.selected='codex'
  }else if(action==='remove'){
    if(login)throw Error('Finish sign-in first.')
    const id=v.active
    await new Promise((ok,fail)=>execFile(codexPath(),['logout'],{env:{...process.env,CODEX_HOME:homeFor(id)},timeout:10000,windowsHide:true},err=>err?fail(Error('Could not sign out.')):ok()))
    if(id!=='main')v.profiles=v.profiles.filter(p=>p!==id)
    v.active='main'
    if(v.selected==='codex')v.selected='local'
  }else if(action==='connect'){
    const key=String(data.key||'').trim()
    if(!/^[a-zA-Z0-9_-]{16,256}$/.test(key))throw Error('Check your Gemini API key.')
    await checkKey(key)
    await save(vault,await protect(key))
    v.selected='gemini'
  }else if(action==='verifyGemini'){
    await checkKey(await geminiKey())
  }else if(action==='forget'){
    await rm(vault,{force:true})
    if(v.selected==='gemini')v.selected='local'
  }else if(action!=='state')throw Error('Unknown action.')
  if(action!=='state'&&action!=='verifyGemini')await save(prefs,JSON.stringify(v))
  const accounts=await Promise.all(v.profiles.map(async(id,index)=>{
    const cached=identities.get(id)
    const reuse=action==='select'&&!login&&cached?.expires>Date.now()
    const info=reuse?cached.info:existsSync(homeFor(id))?await accountInfo(homeFor(id)):null
    if(!reuse&&info?.type==='chatgpt')identities.set(id,{info,expires:Date.now()+30000})
    else if(!reuse)identities.delete(id)
    const connected=info?.type==='chatgpt'
    return {id,connected,unavailable:info===undefined,label:connected?[(info.email||'ChatGPT '+(index+1)),info.planType].filter(Boolean).join(' · '):'Profile '+(index+1)+' · '+(login===id?'Signing in':info===undefined?'Unavailable':'Signed out')}
  }))
  return {...v,accounts,login,gemini:existsSync(vault),installed:existsSync(codexPath())}
}
export async function storageCheck(){
  const sample=randomUUID()
  const blob=await protect(sample)
  return blob.toString()!==sample&&(await protect(blob,true)).toString()===sample
}
