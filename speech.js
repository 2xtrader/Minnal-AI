import {parse,validHost,directDomain} from './commands.js'

// Normalize the command, leaving original dictation available for the AI.
export function normalizeSpoken(text){
  return text.normalize('NFC').toLowerCase()
    .replace(/[\u200b\u200c\u200d]/g,'')
    .replace(/[,!?.।]+/g,' ')
    .replace(/(?:ഇന്സ്റ്|ഇൻസ്റ്റ്|ഇൻസ്റ്റ|ഇൻസ്റ്|ഇന്സ്റ്റ|ഇൻസ്റ്റാ)\s*ാ?\s*ഗ്രാ(?:ം|മ(?:ിൽ|ിലേക്ക്|ിലോട്ട്|ിലേക്കു|ില്|്))|ഇൻസ്റ്റയ(?:ിൽ|ിലേക്ക്|ിലോട്ട്)|\b(?:instagram|insta)(?:il|ilekku|ilottu)\b/gu,' instagram ')
    .replace(/(?:യൂ|യു)\s*(?:ട്യൂ|ടൂ|റ്റ്യൂ|ട്ട്യൂ|ട്യു)ബില(?:ൊന്ന്|ൊന്നു)/gu,' youtube ഒന്ന് ')
    .replace(/ജി\s*മെയിലിലൊന്ന്/gu,' gmail ഒന്ന് ')
    .replace(/(?:ചാറ്റ്|ചാറ്റു|ചാറ്റ)\s*ജി\s*പി\s*ടി(?:യിലോട്ട്|യിലേക്ക്|യിൽ|യില്)?/gu,' chatgpt ')
    .replace(/ജെമിന(?:ായി|ൈ|ി)(?:യിൽ|യിലേക്ക്|യിലോട്ട്)?/gu,' gemini ')
    .replace(/(?:വാട്സ്|വാട്ട്സ്|വാട്സ്ആ|വാട്ട്സ്ആ|വാട്സാ|വാട്ട്സാ)\s*(?:ആ)?പ്പ(?:ിൽ|ിലേക്ക്|ിലോട്ട്|്)/gu,' whatsapp ')
    .replace(/\b(youtube|gmail|instagram|insta|chatgpt|whatsapp|google|gemini)(?:ൽ|ലേക്ക്|ലോട്ട്|യിൽ|യിലേക്ക്|ഇൽ|ിൽ)/gu,' $1 ')
    .replace(/യ[ുൂ]\s*(?:ട്യ|റ്റ്യ|ട|റ്റ|ട്ട്യ)[ുൂ]ബ(?:്|ിൽ|ില്|ിലേക്ക്|ിലോട്ട്|ിലേക്കു|്ൽ)?/gu,' youtube ')
    .replace(/\b(?:you\s*tube|utube|u tube|youtub|yutub|youtoob|yt|youtubilekku|youtubeil)\b/g,'youtube')
    .replace(/ജി\s*മ(?:െ|േ|ൈ)യി?ല(?:്|ിൽ|ിലേക്ക്)|ജി\s*മ(?:െ|േ|ൈ)യി?ൽ|ജി\s*മെയിൽ|\bg mail\b/gu,' gmail ')
    .replace(/(?:ഓപ്പ|ഓപ|ഒപ്പ|ഒപ)(?:ൺ|ൻ|ന്|ണു|നു|ണ്)/gu,' open ')
    .replace(/(ചെയ്തുതാ|ചെയ്തുതരൂ|ചെയ്തുതരാമോ|ചെയ്തു താ|ചെയ്യാമോ|ചെയ്തേ|ചെയ്യണം|ചെയ്യുക|ചെയ്‌തേ|ചെയ്തിട്|ചെയ്തു തരാമോ|ചെയ്തു തരുമോ|ചെയ്യുവോ|ചെയ്യോ|cheythu thaa|cheythu tharamo|cheyyamo|cheyyuka|cheythu|cheyyuo|cheyyo|cheyyu|cheyy|chey)($|\s)/gu,' ചെയ്യൂ ')
    .replace(/\s+/g,' ').trim()
}

const negative=/അല്ല|ഇല്ല|വേണ്ട|രുത്|ണ്ടാ|ണ്ടല്ലോ|ക്കണ്ട|കയറണ്ട|ല്ലേ|റണ്ട|അടയ്|നിർത്ത|വയ്യ|ചെയ്യണ്ട|venda|aruth|alla|illa|cheyyanda|\b(?:no|never|not|don't|don’t|stop|cancel|close|delete|avoid)\b/i
const fillers=/^(?:എടാ|ഡാ|മോനെ|മോനേ|നീ|ഒന്ന്|ഒന്നു|എനിക്കൊരു|എനിക്ക്|എനിക്കൊന്ന്|എന്റെ|ആ|ഒരിക്കൽ|വേഗം|ഇപ്പൊ|ഇപ്പോൾ|ഇപ്പം|ഒക്കെ|പ്ലീസ്|മിന്നൽ|മിന്നലേ|ബ്രോ|ചേട്ടാ|താ|തരൂ|തരാമോ|തരുമോ|തരണം|തന്നേ|ചെയ്യൂ|ചെയ്യ്|ചെയ്യു|ചെയ്ത്|ചെയ്തു|ചെയ്ത|കൊടുക്കൂ|ഒന്നങ്ങ്|hey|bro|eda|da|please|minnal|nee|enikku|enikk|ente|onnu|onn|oru|thaa|tharu|tharamo|tharuo|can|could|you|for|me|my|the)$/u
const verbs=/^(?:open|launch|show|start|go|to|visit|തുറക്ക്|തുറന്നേ|തുറന്നുതാ|തുറന്ന്|തുറന്നു|തുറക്കൂ|തുറക്കാമോ|തുറക്കണം|തുറക്കുക|എടുക്കൂ|എടുക്കാമോ|എടുക്ക്|എടുത്തേ|എടുത്തുതാ|എടുത്ത്|കേറ്|കേറൂ|കയറൂ|കയറ്|കയറാമോ|കേറാമോ|കയറിക്കേ|കേറിയേ|കയറിയേ|പോ|പോകൂ|പോയേ|പോകാമോ|പോവാം|പോവുക|തുറക്കുവോ|തുറന്നുതരൂ|thurakk|thurakku|thurannu|thura|edukk|edukku|edukkamo|keru|kayar|kayaru|kayeru|poku|po)$/u
function infer(text){
  const direct=directDomain(text)||parse(text)
  if(direct)return direct
  const clean=normalizeSpoken(text)
  if(negative.test(clean))return null
  const normalized=parse(clean)
  if(normalized&&!normalized.query&&!normalized.click)return normalized
  const words=clean.split(' ').filter(w=>!fillers.test(w)&&!verbs.test(w))
  if(words.length!==1)return null
  const single=parse(words[0])
  return single?.target&&!single.query?single:null
}
export function choose(text,other=[]){
  const top=infer(text)||conversational(text)
  if(top||negative.test(text)||text.trim().split(/\s+/).length>6)return top
  // A disagreement or unclear first transcript must not silently launch an app.
  const candidates=other.map(x=>infer(x)||conversational(x)).filter(a=>a?.target&&!a.query)
  const targets=new Set(candidates.map(a=>a.target))
  if(targets.size===1&&!targets.has('website'))return {suggest:candidates[0].target}
  return null
}

// The model can resolve a new site name, never supply a path, action or arguments.
export function resolveLaunch(text,proposal){
  if(negative.test(text)||!proposal)return null
  const norm=normalizeSpoken(text)
  if(/\b(?:and|or|then|send|delete|buy|pay|login|post|install|download|why|what|how)\b|അയക്ക|വാങ്ങ|എന്ത്|എങ്ങനെ|എന്താണ്|അല്ലെങ്കിൽ|എന്നിട്ട്|പിന്നെ|[;@:/]/iu.test(norm))return null
  const words=norm.split(' ')
  if(!words.some(w=>verbs.test(w)))return null
  const subject=words.filter(w=>!verbs.test(w)&&!fillers.test(w)&&!['site','website','app','വെബ്സൈറ്റ്','ആപ്പ്'].includes(w)).join(' ')
  if(!subject||subject.split(' ').length>4)return null
  if(proposal.target&&!proposal.query){
    const local=parse(subject)
    if(local?.target===proposal.target)return local
  }
  const host=proposal.website?.toLowerCase?.()
  if(!validHost(host))return null
  const base=host.replace(/^www\./,'').split('.')
  if(base.length!==2&&!(base.length===3&&['co','com','org'].includes(base[1])&&base[2].length===2))return null
  if(base[0].length<3||base[0].replaceAll('-','')!==subject.replace(/[ -]/g,''))return null
  return {target:'website',host}
}
const spokenExtras=new Set(`
  മിന്നലെ മിന്നലേയ് എനിക്കിപ്പം എനിക്കാ ഒന്നങ്ങോട്ട് ഒന്നിങ്ങോട്ട് ഇപ്പോ ഇപ്പത്തന്നെ പെട്ടെന്ന് വേഗത്തിലൊന്ന് അത് ഇത് അങ്ങ് ഇങ്ങ് കൂടെ കൂടി ഒന്നൂടെ ഒന്നുകൂടി ഒന്നുകൂടെ തന്നാൽ മതി തന്നാൽമതി
  തരുവോ തരേണേ തരേണം തരൂന്നേ തരുവാണോ തന്നേടാ താടാ തരാവോ തരോ തന്നേക്കൂ
  പോവൂ പോയി കയറി കേറി കേറണം കയറണം കയറിക്കോ കേറിക്കോ കേറിക്കേ കേറിയിട്ട് കയറിത്താ കേറിത്താ കാണിക്കൂ കാണിക്ക് കാണിക്കാമോ കാണിച്ചേ
  ഒന്നുതുറക്ക് ഒന്നുതുറന്നേ ഒന്നെടുക്കാമോ തുറന്നിട്ടേ തുറന്നേക്കൂ തുറന്നേക്ക് തുറന്നേയ്ക്ക് തുറക്കുമോ തുറന്നുതരോ തുറന്നുതരുവോ തുറന്നുതരാവോ തുറന്നുവയ്ക്കൂ തുറന്നിടാമോ തുറന്നുതന്നാൽ
  എടുത്തുതരാമോ എടുത്തുതരുമോ എടുത്തുതരോ എടുത്തുതരൂ എടുത്തുതന്നേ എടുത്തുതന്നാൽ എടുത്തുതരുവോ എടുത്തോ എടുത്തേക്കൂ എടുത്തിട്ട്
  ചെയ്തുതരോ ചെയ്തുതരുവോ ചെയ്തുതരുമോ ചെയ്താൽ ചെയ്തേക്കൂ ചെയ്തേക്ക് ചെയ്തുതന്നാൽ ചെയ്തുതന്നേ
  cheythuthaa cheythutharamo thurannuthaa thurannutharamo eduthuthaa eduthutharamo eduthotte eduthe eduthay keramo kerikko tharo tharavo tharuo ippo vegam pettennu onude onnude onnukoodi mone daa edaa
`.trim().split(/\s+/u))
export function conversational(text){
  const normal=normalizeSpoken(text)
  if(negative.test(normal))return null
  const s=normal
    .replace(/ചാറ്റ്\s*ജി\s*പി\s*ടി(?:യിൽ|യിൽനിന്ന്|യിലേക്ക്)?|chat\s*gpt(?:il|യിൽ)?/giu,' chatgpt ')
    .replace(/ന്യൂ\s*ചാറ്റ്(?:ിലേക്ക്|ലേക്ക്)?|ന്യൂ\s*ചാറ്റിലേക്ക(?:്|ു)|പുതിയൊരു ചാറ്റ്|പുതിയ ചാറ്റ്|പുതിയ ചാറ്റിലേക്ക്|new\s*chat(?:ലേക്ക്|ിലേക്ക്|il|ilekku)?/gu,' newchat ')
    .replace(/ഇൻസ്റ്റാഗ്രാമിൽ|ഇൻസ്റ്റഗ്രാമിൽ|ഇൻസ്റ്റാഗ്രാമിൽ|ഇൻസ്റ്റാഗ്രാം|ഇൻസ്റ്റഗ്രാം|ഇൻസ്റ്റാ|ഇൻസ്റ്റ|\binsta\b/gu,' instagram ')
    .replace(/വാട്ട്സ്?\s*ആപ്പ്|വാട്സാപ്പ്|വാട്സ്ആപ്പ്|വാട്സാപ്|വാട്ട്സാപ്പ്|വാട്ട്സ്ആപ്പ്/gu,' whatsapp ')
    .replace(/ക്രോമിൽ|ക്രോം ബ്രൗസറിൽ|chrome browser|in chrome|chromeil/gu,' ')
    .replace(/\s+/gu,' ').trim()
  // Strip colloquial command words only on the navigation path. Leave search terms intact.
  const nav=s.split(' ').filter(word=>!spokenExtras.has(word)).join(' ')
  const request=nav.split(' ').filter(w=>!fillers.test(w)&&!verbs.test(w)&&
    !/^(?:ഒന്നിങ്ങ്|ഒന്ന്|എനിക്കിപ്പോൾ|എനിക്കിപ്പോ|അതൊന്ന്|ഒന്നെടുത്ത്|ഒന്നെടുത്തേ|ഒന്നെടുക്ക്|എടുത്തു|തുറന്നിട്ട്|തുറന്നുവെക്ക്|തുറന്നുതരാമോ|തുറന്നുതരുമോ|തുറന്നുതന്നേ|തുറന്നുവെക്കൂ|ഇട്ടേ|വച്ചേ|എടുത്തുവെക്ക്|തുടങ്ങ്|തുടങ്ങൂ|തുടങ്ങണം|ആരംഭിക്കൂ|ആരംഭിക്ക്|ചെയ്തിട്ട്|ചെയ്തുതന്നേ|ചെയ്തേരെ|പോയിട്ട്|കയറിയിട്ട്|പിന്നെ|എന്നിട്ട്|അതിൽ|അവിടെ|അങ്ങോട്ട്|അതിന്റെ|അതിലെ|വേണ്ടി|എനിക്കത്|വേഗത്തിൽ|ബട്ടൺ|അമർത്തൂ|ഞെക്ക്|ക്ലിക്ക്|പോണം|പോവണം|പോയിക്കോ|മാറ്റൂ|click|on|and|then|a|in|the|new|button|thuranittu|thurannittu|eduthu|eduth|eduthittu|athil|poyi|cheythittu|cheyth|tharuo|tharamo|tharane|onnnu|keroo|keri|thudangu|povanam|venam|app|application|സൈറ്റ്|ആപ്പ്|അപ്ലിക്കേഷൻ|വെബ്സൈറ്റ്)$/iu.test(w))
  if(request.join(' ')==='chatgpt newchat'||request.join(' ')==='newchat chatgpt')return {newChat:true,open:true}
  if(request.join(' ')==='newchat')return {newChat:true,open:false}
  if(request.length===1){
    const hit=parse(request[0])
    if(hit?.target&&!hit.query)return hit
  }
  const suffix=s.match(/^(.{1,300}?) (?:എന്ന് |എന്നൊന്ന് )?(youtube|google|ഗൂഗിളിൽ|ഗൂഗിൾ) (?:ഒന്ന് )?(?:സെർച്ച്|സേർച്ച്|search|തിരഞ്ഞു|തിരയൂ|തപ്പി)(?: ചെയ്യൂ| ചെയ്യ്| നോക്കൂ| നോക്ക്| ചെയ്യു| ചെയ്യാമോ)?$/u)
  if(suffix)return {target:suffix[2]==='youtube'?'youtube':'google',query:suffix[1]}
  const search=s.match(/^(?:എടാ |മിന്നലേ |നീ |എനിക്ക് |ഒന്ന് )*(youtube|google|ഗൂഗിളിൽ|ഗൂഗിൾ) (?:തുറന്നിട്ട് |തുറന്ന് |എടുത്ത് |കയറി |കേറി |കയറിയിട്ട് |കേറിയിട്ട് |ഒന്ന് )*(.+?) (?:എന്ന് |എന്നൊന്ന് |ഒന്ന് )*(?:സെർച്ച്|സേർച്ച്|search|തിരഞ്ഞു|തിരയൂ|തപ്പി)(?: ചെയ്യൂ| ചെയ്യ്| ചെയ്തു താ| ചെയ്ത് താ| cheyy| ചെയ്യു| നോക്കൂ| നോക്ക്| ചെയ്യണം| cheythu thaa)?$/u)
  if(search&&search[2].length<=300)return {target:search[1]==='youtube'?'youtube':'google',query:search[2]}
  return null
}
