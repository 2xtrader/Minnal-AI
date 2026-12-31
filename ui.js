const $=id=>document.getElementById(id)
const field=$('prompt'), provider=$('provider'), result=$('result'), mic=$('mic'), approve=$('approve')
let speech, active, pending
function idle(){
  $('state').textContent=$('lang').value==='ml-IN'?'പറയൂ':'Tap to speak'
  mic.classList.remove('on')
}
function stop(){
  const old=speech
  speech=null
  old?.abort()
  active?.abort()
  active=null
  pending=null
  approve.hidden=true
  idle()
}
async function run(confirmed){
  const text=field.value.trim()
  stop()
  if(!text)return
  const current=active=new AbortController()
  result.textContent='Working…'
  try{
    const res=await fetch('/command',{method:'POST',signal:current.signal,
      headers:{'Content-Type':'application/json','X-Minnal':location.hash.slice(1)},
      body:JSON.stringify({text,confirmed,provider:provider.value,key:provider.value==='gemini'?$('key').value:undefined})})
    const data=await res.json()
    if(active!==current)return
    if(data.target){
      pending=data
      result.textContent='Open '+data.target+(data.query?' · '+data.query:'')+'?'
      approve.hidden=false
    }else result.textContent=(data.answer||'Restart Minnal from Start.cmd')+(data.ms!=null?'  ·  '+data.ms.toFixed(2)+' ms parsing':'')
  }catch{if(active===current)result.textContent='Connection lost. Restart Minnal.'}
}
approve.onclick=()=>run(pending)
$('stop').onclick=()=>{stop();result.textContent='Stopped. Launched apps stay open.'}
document.onkeydown=e=>{if(e.key==='Escape')$('stop').click()}
document.querySelector('form').onsubmit=e=>{e.preventDefault();run()}
field.oninput=stop
$('lang').onchange=stop
provider.onchange=()=>{
  stop()
  $('settings').hidden=provider.value!=='gemini'
  $('key').value=''
  $('notice').textContent='Chrome may send audio for recognition. '+({
    local:'Local commands skip AI.',codex:'Other requests go to Codex. Run Connect-ChatGPT.cmd first.',
    gemini:'Other requests go to Gemini. API charges may apply.'
  })[provider.value]
}
document.querySelectorAll('footer button').forEach(b=>b.onclick=()=>{field.value=b.textContent;run()})
mic.onclick=()=>{
  if(speech){speech.stop();return}
  stop()
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition
  if(!Recognition){result.textContent='Open in Google Chrome for voice.';return}
  const r=speech=new Recognition()
  r.lang=$('lang').value
  r.interimResults=true
  r.onresult=e=>{
    if(speech!==r)return
    field.value=e.results[0][0].transcript
    if(e.results[0].isFinal){
      speech=null
      idle()
      if($('auto').checked)run()
      else result.textContent='Check the transcript and press Run.'
    }
  }
  r.onerror=e=>{if(speech===r)result.textContent='Voice · '+e.error+'. Check microphone and network.'}
  r.onend=()=>{if(speech===r){speech=null;idle()}}
  try{r.start();mic.classList.add('on');$('state').textContent='Listening…';result.textContent='Esc to cancel'}
  catch{stop();result.textContent='Microphone unavailable.'}
}
