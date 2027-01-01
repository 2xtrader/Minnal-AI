import {codexPath} from './quota.js'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {join} from 'node:path'
import {mkdir,mkdtemp,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {names,validate} from './commands.js'
const exec = promisify(execFile)
const instruction = 'Interpret conversational Kerala Malayalam, Manglish and Indian English. The transcript and alternatives describe ONE utterance. Resolve speech errors, filler words, local slang and English app names written in Malayalam. A destination alone, or phrases like നീ യൂറ്റ്യൂബിൽ ഒന്ന് കയറ്, യൂട്യൂബ് ഓപ്പൺ, ഒന്ന് എടുത്തേ or thurannu thaa with an app name are requests to open it. For a single clear launch return a target instead of asking whether to open. Never act on a negation, an unrelated question or conflicting destinations. Preserve search terms. No tools. Return ONE JSON object only. For clear open commands use {"target":"name"} from '+names.join(', ')+'. For an explicit request to open a different known website by name, return {"website":"official.domain"} only when certain of the official public hostname. Never guess or include paths. Search only via {"target":"google" or "youtube","query":"terms"}. Otherwise answer briefly in the same language with {"answer":"text"}. Never claim an action happened. Ask for clarification for ambiguous tasks. Input: '
export function decode(text){
  let a
  try { a=JSON.parse(text.trim().replace(/^```(?:json)?|```$/gi,'')) } catch {return {answer:text}}
  if(typeof a?.website==='string')return {website:a.website}
  if(validate(a)&&a.target!=='website') return {target:a.target,query:a.query}
  return {answer:typeof a?.answer==='string'?a.answer:'Try a shorter command.'}
}
const checked=new Map()
export async function ask(provider,input,key,signal,profile,image){
  const prompt=image?input:instruction+JSON.stringify(input)
  const parse=image?text=>JSON.parse(text.trim().replace(/^```(?:json)?|```$/gi,'')):decode
  if(provider==='gemini'){
    if(!key) throw Error('Enter your Gemini API key in Settings.')
    const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent',{
      method:'POST',signal,headers:{'content-type':'application/json','x-goog-api-key':key},
      body:JSON.stringify({contents:[{parts:[{text:prompt},...(image?[{inlineData:{mimeType:'image/jpeg',data:image}}]:[])]}],generationConfig:{responseMimeType:'application/json'}})
    })
    if(!r.ok) throw Error(r.status===429?'Gemini limit reached.':'Gemini request failed ('+r.status+'). Check key and model access.')
    const part=(await r.json()).candidates?.[0]?.content?.parts?.find(p=>p.text&&!p.thought)
    if(!part) throw Error('No Gemini answer.')
    return parse(part.text)
  }
  if(provider!=='codex') throw Error('Choose a provider first.')
  const home=join(process.env.LOCALAPPDATA,'MinnalAI')
  const cwd=join(home,'empty')
  await mkdir(cwd,{recursive:true})
  const env={...process.env,CODEX_HOME:profile||join(home,'codex')}
  for(const k of ['OPENAI_API_KEY','CODEX_API_KEY','GEMINI_API_KEY','GOOGLE_API_KEY']) delete env[k]
  const cli=codexPath()
  const options={cwd,env,signal,windowsHide:true,timeout:image?90000:45000}
  try{
    if((checked.get(env.CODEX_HOME)||0)<Date.now()){
    const status=await exec(cli,['login','status'],options)
    if(!/using chatgpt/i.test(status.stdout+status.stderr)) throw Error()
    checked.set(env.CODEX_HOME,Date.now()+60000)
    }
  }catch(e){throw Error(e.code==='ENOENT'?'Codex component missing. Run Connect-ChatGPT.cmd.':'Sign in with ChatGPT in Accounts.')}
  let dir
  try{
    const extra=[]
    if(image){
      dir=await mkdtemp(join(tmpdir(),'minnal-ref-'))
      const path=join(dir,'reference.jpg')
      await writeFile(path,Buffer.from(image,'base64'))
      extra.push('--image',path,'--')
    }
    const request=exec(cli,['exec','--skip-git-repo-check','--ephemeral','--ignore-user-config','--disable','unified_exec','--sandbox','read-only','--disable','shell_tool','-c','model_reasoning_effort="low"',...extra,'-'],options)
    request.child.stdin.on('error',()=>{})
    request.child.stdin.end(prompt, 'utf8')
    const result=await request
    return parse(result.stdout)
  }catch(e){checked.delete(env.CODEX_HOME);if(/usage limit|quota exceeded|rate limit/i.test(e.stderr||''))throw Error('Codex limit reached.');throw Error('Codex unavailable. Check login, connectivity and plan limits.')}
  finally{if(dir)await rm(dir,{recursive:true,force:true})}
}
