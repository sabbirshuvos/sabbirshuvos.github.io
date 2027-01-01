export function formatProjects(items) {
  return items.map((p,i)=>{
    const slug=(p.slug||p.title).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')||'project-'+(i+1)
    const topics=(p.topics||'').toLowerCase().split(',').map(x=>x.trim()).filter(Boolean)
    const filters=['all',/academic/i.test(p.kind)?'academic':'personal',...topics]
    if(p.featured) filters.push('featured')
    if(p.tech.split(',').some(s=>s.trim()==='Java'))filters.push('java')
    return {...p,slug,filters}
  })
}
export function videoId(raw){
  if(!raw) return ''
  try {
    const u=new URL(raw.trim())
    const host=u.hostname.replace(/^(www\.|m\.)/,'')
    if(u.protocol!=='https:'||!['youtube.com','youtu.be','youtube-nocookie.com'].includes(host))return ''
    const id=host==='youtu.be'?u.pathname.slice(1):u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1]
    return typeof id==='string'&&/^[a-zA-Z0-9_-]{11}$/.test(id)?id:''
  }catch{return ''}
}
