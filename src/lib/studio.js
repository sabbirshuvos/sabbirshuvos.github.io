const one = s => document.querySelector(s)
const all = s => [...document.querySelectorAll(s)]
const cards = all('#project-list .project')
const q = one('#find')
const choices = all('[data-filter]')
const recruiter = document.documentElement.classList.contains('recruiter')
if(recruiter) one('[data-mode]').href = './'
let category = recruiter ? 'featured' : 'all'
const tokens = value => value.toLowerCase().split(/[^a-z0-9+#.]+/).filter(Boolean)
const index = cards.map(card=>tokens([...card.querySelectorAll('h3,p,.tags li,.groups li,.lane li,.project-header,.architecture li')].map(n=>n.textContent).join(' ')+' '+card.dataset.topics+' '+card.id))
function filter(key=category,query=q.value) {
  category=key
  q.value=query
  const words=tokens(query)
  let count=0
  choices.forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.filter===key)))
  cards.forEach((card,i)=>{
    const ok=card.dataset.topics.split(' ').includes(key)&&words.every(w=>index[i].some(t=>t===w||(w!=='java'&&t.includes(w))))
    card.hidden=!ok
    if(ok) count++
  })
  one('#project-count').textContent=count?count+' of '+cards.length+' projects':'No matching projects. Try another term or reset.'
}
if(!recruiter) {
  one('.lookup').hidden=one('.project-filters').hidden=false
  choices.forEach(b=>b.onclick=()=>filter(b.dataset.filter))
  q.oninput=()=>filter()
  one('#reset-projects').onclick=()=>{filter('all','');q.focus()}
  all('[data-skill]').forEach(a=>a.onclick=()=>filter('all',a.dataset.skill))
  const revealLinkedCard=()=>{
    const card=cards.find(c=>'#'+c.id===location.hash)
    if(!card)return
    if(card.hidden)filter('all','')
    card.scrollIntoView({block:'start'})
  }
  window.addEventListener('hashchange',revealLinkedCard)
  revealLinkedCard()
}
filter()
const mail=one('#mail')
if(mail){
  mail.hidden=false
  const draft=()=>{
    const data=new FormData(mail)
    return {subject:'Portfolio enquiry from '+data.get('sender').trim().replace(/[\r\n]/g,''),body:data.get('body').trim()+'\n\n'+data.get('sender').trim()+'\n'+data.get('reply').trim()}
  }
  const output=mail.querySelector('output')
  mail.onsubmit=e=>{
    e.preventDefault()
    const {subject,body}=draft()
    location.href='mailto:'+mail.dataset.address+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body)
    output.textContent='Send the draft in your email app. If it did not open, copy the text and email '+mail.dataset.address+'.'
  }
  one('[data-copy]').onclick=async()=>{
    if(!mail.reportValidity())return
    const {subject,body}=draft()
    try{await navigator.clipboard.writeText(subject+'\n\n'+body);output.textContent='Copied. Send your message to '+mail.dataset.address+'.'}
    catch{output.textContent=body+' — Email '+mail.dataset.address}
  }
}
const guide=one('#studio')
const data=JSON.parse(guide.dataset.info)
const panel=one('#answers'), suggestions=one('#suggestions'), box=one('#prompt input')
const make=(tag,t)=>{const el=document.createElement(tag);el.textContent=t;return el}
let terminal=false
function say(msg,links=[],user=false){
  const el=make('div',msg)
  el.className=user?'question':'answer'
  for(const [label,href] of links){
    if(!href)continue
    const a=make('a',label+' ↗')
    a.href=href
    a.onclick=()=>{guide.close(); if(href.startsWith('#'))filter('all','')}
    el.append(a)
  }
  panel.append(el)
  panel.scrollTop=panel.scrollHeight
}
const topics = {
  projects:()=>say('Explore '+cards.length+' projects.',data.projects.map(p=>[p.title,'#'+p.slug])),
  contact:()=>say(data.email?'Email '+data.email+' or reach me on LinkedIn.':'Find my contact links below.',[['Contact','#contact']]),
  skills:()=>say('I use Java, Spring Boot and MySQL for web apps, React and JavaScript for interfaces, and Python for local security tools.',[['See skills','#skills']]),
  education:()=>say(data.degree+' at '+data.school+'. Expected graduation in '+data.year+'.',[['Education','#education']]),
  cv:()=>say('Find my education, project work and experience in my CV.',[['View CV',data.cv]]),
  github:()=>say('Explore the code behind my public projects.',[['GitHub',data.github]]),
  about:()=>say(data.name+'. '+data.intro,[['About me','#about']]),
  internship:()=>say(data.available?'I’m open to software development internships. My main interests are Java applications and defensive security.':'Please contact me about availability.',[['Recruiter view','?view=recruiter'],['Contact','#contact']]),
  help:()=>say('Commands\n'+Object.keys(topics).join('  ·  ')+'\nYou can also type a project name.'),
  clear:()=>panel.replaceChildren()
}
function submit(value){
  const input=value.trim()
  if(!input)return
  say((terminal?'$ ':'')+input,[],true)
  const s=input.toLowerCase().replace(/[?!]+$/,'')
  const words=tokens(s)
  const found=data.projects.filter(p=>s.includes(p.slug.replaceAll('-',' ')) || s.includes(p.slug.replaceAll('-','')) || s.includes(p.title.toLowerCase()))
  const tech=data.projects.filter(p=>p.tech.split(',').some(t=>words.includes(t.trim().toLowerCase())||s.includes(t.trim().toLowerCase())&&t.trim().includes(' '))||p.filters.some(f=>words.includes(f)&&f!=='all')||(/cyber|defensive/.test(s)&&p.filters.includes('security')))
  const focus=s.includes('java')&&words.includes('java')?'Java':null
  if(Object.hasOwn(topics,s)) topics[s]()
  else if(!terminal&&/how many|number of/.test(s)&&/project/.test(s)) {
    const list=tech.length?tech:data.projects
    say('There are '+list.length+(focus?' Java':'')+' projects in this selection.',list.map(p=>[p.title,'#'+p.slug]))
  }
  else if(found.length){
    const p=found.sort((a,b)=>b.slug.length-a.slug.length)[0]
    say(p.summary+'\n'+p.tech,[[p.title,'#'+p.slug]])
  }else if(terminal) say('Unknown command. Type help for available commands.')
  else if(/contact|email|reach|linkedin|যোগাযোগ/.test(s))topics.contact()
  else if(/intern|hire|availab|recruit/.test(s))topics.internship()
  else if(/degree|education|univers|school|college|study|graduat|diu|পড়/.test(s))topics.education()
  else if(/resume|résumé|\bcv\b/.test(s))topics.cv()
  else if(/github|source code/.test(s))topics.github()
  else if(tech.length) say('These projects match your question.',tech.map(p=>[p.title,'#'+p.slug]))
  else if(/skill|stack|technolog|language|tool/.test(s))topics.skills()
  else if(/featured|best|strongest/.test(s))say('Start with these three case studies.',data.projects.filter(p=>p.filters.includes('featured')).map(p=>[p.title,'#'+p.slug]))
  else if(/project|built|build|প্রজেক্ট/.test(s))topics.projects()
  else if(/who|about|name|hello|^hi$/.test(s))topics.about()
  else say('I only know the information on this page. Try a project name, skills or education.',[['Ask me directly','#contact']])
  box.value=''
  box.focus()
}
function mode(t){
  terminal=t
  guide.classList.toggle('terminal',t)
  all('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.tool==='terminal')===t)))
  panel.replaceChildren()
  suggestions.replaceChildren()
  box.value=''
  box.placeholder=t?'Type help or a project name':'What have you built with Java?'
  say(t?'Portfolio terminal · Type help to start.':'Ask about a project, my technical skills or internship availability.')
  for(const str of t?['help','projects','skills','cv','contact']:['Java projects','Security projects','Education','Internships']){
    const b=make('button',str)
    b.onclick=()=>submit(str)
    suggestions.append(b)
  }
  box.focus()
}
all('[data-ask]').forEach(b=>{b.hidden=false;b.onclick=()=>{guide.showModal();mode(false)}})
all('[data-tool]').forEach(b=>b.onclick=()=>mode(b.dataset.tool==='terminal'))
one('#prompt').onsubmit=e=>{e.preventDefault();submit(box.value)}
guide.onclick=e=>{if(e.target===guide)guide.close()}
document.addEventListener('keydown',e=>{
  if(!recruiter&&e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.closest('textarea,input,dialog,[contenteditable]')&&!one('dialog[open]')){
    e.preventDefault();guide.showModal();mode(true)
  }
})
async function activity(){
  try {
    const r=await fetch('/activity.json',{cache:'no-cache'})
    if(!r.ok)return
    const {repos,checked,services}=await r.json()
    if(repos?.length){
      one('#updates').replaceChildren(...repos.slice(0,3).map(row=>{
        const a=make('a',row.name==='smart-resort-management-system'?'Smart Resort':row.name)
        a.href='https://github.com/sabbirshuvos/'+encodeURIComponent(row.name)
        a.append(make('time',new Date(row.pushed).toLocaleDateString('en-GB',{month:'short',day:'numeric',year:'numeric'})))
        return a
      }))
    }
    if(checked&&repos?.length)one('#stats-caption').textContent='Project activity · Updated '+new Date(checked).toLocaleDateString('en-GB',{dateStyle:'medium'})
    for(const el of all('[data-probe]')){
      const url=new URL(el.dataset.probe,location.href)
      const online=services?.[url.href]
      if(online===true)el.querySelector('span').textContent=' · Online at last check'
      if(online===false)el.querySelector('span').textContent=' · Check unavailable'
      if(checked)el.title='Checked '+new Date(checked).toLocaleString()
      if(url.origin!==location.origin)continue
      fetch(url.href,{method:'HEAD',cache:'no-cache',signal:AbortSignal.timeout(5000)}).then(r=>{
        el.querySelector('span').textContent=r.ok?' · Online':' · Check unavailable'
        el.title='Checked in this browser'
      }).catch(()=>{})
    }
  }catch{}
}
activity()
