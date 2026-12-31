import test from 'node:test'
import assert from 'node:assert/strict'
import {parse,validate,url} from './commands.js'
import {decode} from './providers.js'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
for(const [phrase,target] of Object.entries({
  'എടാ എന്റെ ജിമെയിൽ ഒന്ന് തുറക്കാമോ':'gmail','Gmail ഒന്ന് തുറക്കാമോ':'gmail',
  'YouTube തുറക്കൂ':'youtube','calculator thurakku':'calculator','Open calculator':'calculator',
  'Notepad thurakku':'notepad','Please open Chrome':'chrome','open downloads':'downloads',
  'ജെമിനൈ എടുത്തേ':'gemini','open chat gpt':'chatgpt','യൂട്യൂബ് ഒന്ന് എടുത്തേ':'youtube'
})) test(phrase,()=>assert.deepEqual(parse(phrase),{target}))
test('negation, composite and unknown commands',()=>{
  for(const x of ['Gmail തുറക്കരുത്','do not open gmail','open gmail and youtube','open gmail.exe','open chrome & shutdown','delete downloads','gmail വേണ്ട','email gmail']) assert.equal(parse(x),null,x)
  assert.ok(parse('നിർത്തൂ').stop)
})
test('structured output is restricted',()=>{
  assert.equal(validate({target:'constructor'}),false)
  assert.equal(decode('{"target":"powershell"}').target,undefined)
  assert.deepEqual(decode('{"target":"gmail","cmd":"bad"}'),{target:'gmail',query:undefined})
  assert.equal(url(parse('youtube search A & B')),'https://www.youtube.com/results?search_query=A%20%26%20B')
  assert.equal(parse('യൂട്യൂബിൽ മലയാളം പാട്ട് തിരയൂ')?.query,'മലയാളം പാട്ട്')
})
test('loopback API and dry launch',async t=>{
  const p=spawn(process.execPath,['server.js','--test-mode'])
  t.after(()=>p.kill())
  const [line]=await once(p.stdout,'data')
  const {origin,hash}=new URL(String(line).trim().split('\n').at(-1))
  const send=(site,token,command)=>fetch(origin+'/command',{method:'POST',headers:{origin:site,'x-minnal':token},body:JSON.stringify(command)})
  for(const path of ['/','/ui.js','/style.css'])assert.equal((await fetch(origin+path)).status,200)
  assert.equal((await send('https://example.com',hash.slice(1),{})).status,403)
  assert.equal((await send(origin,'wrong',{})).status,403)
  assert.equal((await send(origin,hash.slice(1),{text:'test',confirmed:{target:'cmd'}})).status,400)
  assert.equal((await (await send(origin,hash.slice(1),{text:'Gmail തുറക്കൂ'})).json()).answer,'Preview · gmail')
})
