// Generate static assets for both the GitHub profile and the portfolio.
// Only publicly visible repositories are eligible. No credentials enter the build.
import { readFileSync, writeFileSync } from 'node:fs'
const user = 'sabbirshuvos'
const {items} = JSON.parse(readFileSync('src/data/projects.json','utf8'))
const headers = {'User-Agent':'portfolio-public-activity','Accept':'application/vnd.github+json'}
const today = new Date()
const day = 86400000
const iso = t=>new Date(t).toISOString().slice(0,10)
const start = Date.parse(iso(today)) - 55*day
const byDate = new Map()
async function api(path){
  const response = await fetch('https://api.github.com/'+path,{headers,signal:AbortSignal.timeout(12000)})
  if(!response.ok) throw Error('GitHub public API '+response.status)
  return response.json()
}
const summary={repos:[],services:{}}
const approvedSites = new Set(['https://sabbirshuvos.github.io','https://smart-resort-production.up.railway.app'])
const check = async url=>{
  if(!approvedSites.has(new URL(url).origin))return
  try {
    const r=await fetch(url,{signal:AbortSignal.timeout(16000),redirect:'error'})
    summary.services[url]=r.ok && /<html/i.test(await r.text())
  }catch{summary.services[url]=false}
}
const publish = process.argv.includes('--online')
let count=0
if(publish) {
  summary.checked=today.toISOString()
  await Promise.all(items.filter(p=>p.demo).map(p=>check(p.demo)))
  try {
    const repos=(await api('users/'+user+'/repos?per_page=100&type=owner&sort=pushed')).filter(r=>!r.private&&!r.fork&&!r.archived)
    count=repos.length
    summary.repos=repos.filter(r=>![user,user+'.github.io'].includes(r.name)).slice(0,3).map(r=>({name:r.name,pushed:r.pushed_at}))
    for(const r of repos.filter(r=>Date.parse(r.pushed_at)>=start)){
      for(let page=1;page<=5;page++){
        const commits=await api('repos/'+user+'/'+encodeURIComponent(r.name)+'/commits?per_page=100&since='+new Date(start).toISOString()+'&page='+page+'&author='+user)
        for(const entry of commits) {
          const date=entry.commit.author.date.slice(0,10)
          byDate.set(date,1+(byDate.get(date)||0))
        }
        if(commits.length<100)break
      }
    }
  }catch(e){console.warn('Public activity refresh unavailable',e.message);byDate.clear()}
}
const days=Array.from({length:56},(_,i)=>byDate.get(iso(start+day*i))||0)
const total=days.reduce((a,b)=>a+b,0)
const active=days.filter(Boolean).length
const hasData=total>0
const stats=hasData?[[count,'Public repos'],[total,'Commits'],[active,'Active days']]:
  [[items.length,'Projects'],[items.filter(t=>t.demo).length,'Demos'],[items.filter(t=>t.featured).length,'Featured']]
const graph=hasData?days.map((v,i)=>{
  const h=Math.max(5,Math.round(89*v/Math.max(...days)))
  return '<rect x="'+(32+15*i)+'" y="'+(169-h)+'" width="10" height="'+h+'" rx="3" fill="'+(v?'#ffcf55':'#414148')+'"/>'
}).join(''):'<path d="M32 110h836" stroke="#434349"/><text x="32" y="159" fill="#ffcf55" font-size="24">View contributions on my GitHub profile ↗</text>'
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="900" height="205" viewBox="0 0 900 205" font-family="Arial,sans-serif" fill="#fafafa"><rect width="900" height="205" rx="20" fill="#17171c"/>'+
  stats.map(([n,l],i)=>'<g transform="translate('+(32+i*292)+' 0)"><text y="58" font-size="36" font-weight="bold">'+n+'</text><text x="74" y="55" font-size="23" fill="#cfcfd3">'+l+'</text></g>').join('')+graph+
  (hasData?'<g fill="#bdbcc5" font-size="16"><text x="32" y="192">Public commits · 8 weeks · UTC</text><text x="866" y="192" text-anchor="end">'+iso(today)+'</text></g>':'')+'</svg>'
writeFileSync('dist/activity.svg',svg)
summary.stats=Object.fromEntries(stats.map(([n,label])=>[label,n]))
console.log('Activity',summary.stats,summary.services)
writeFileSync('dist/activity.json',JSON.stringify(summary))
