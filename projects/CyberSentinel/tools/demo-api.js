// This adapter runs only in the exported single-file showcase. No network or file access.
const shift=Date.now()/1000-fixture.ts;
for(const row of fixture.events){
    row.ts+=shift;
    for(const h of row.history)h.ts+=shift;
}
for(const sample of fixture.samples)sample.ts+=shift;
const isOpen=r=>['Open','Reviewing'].includes(r.status);

async function api(path,body){
    const [route,params]=path.split('?');
    const url=new URLSearchParams(params);
    const events=fixture.events;
    if(route==='overview'){
        const now=Date.now()/1000, seconds=Number(url.get('hours'))*3600, since=now-seconds;
        const series={events:Array(48).fill(0),alerts:Array(48).fill(0),files:Array(48).fill(0)};
        const levels={Critical:0,High:0,Medium:0,Low:0};
        for(const row of events){
            if(isOpen(row))levels[row.severity]++;
            if(row.ts<since)continue;
            const i=Math.min(47,Math.floor((row.ts-since)/seconds*48));
            series.events[i]++;
            if(row.severity!=='Info')series.alerts[i]++;
            if(row.source==='Files')series.files[i]++;
        }
        const recent=events.filter(r=>r.severity!=='Info').slice(0,6);
        return {now,since,series,levels,recent,files:1248,status:fixture.status,samples:fixture.samples};
    }
    if(route==='peers')return fixture.peers;
    if(route==='scenario'){
        const r=events.find(v=>v.severity==='Critical');
        const id=Math.max(...events.map(v=>v.id))+1;
        events.unshift({...r,id,status:'Open',ts:Date.now()/1000,history:[]});
        return {id};
    }
    if(route==='events'){
        const {source,severity,status,q,page=0}=Object.fromEntries(url);
        const term=(q||'').trim().toLowerCase();
        const ref=/^cs-([0-9]+)$/.exec(term);
        const filtered=events.filter(r=>(!source||source===r.source) && (!severity||severity===r.severity)
            && (!status||(status==='Alerts'?r.severity!=='Info':status==='Active'?isOpen(r):r.status===status))
            && (ref?r.id===Number(ref[1]):(r.title+' '+r.detail+' '+r.id).toLowerCase().includes(term)));
        return {total:filtered.length,rows:filtered.slice(page*30,page*30+30)};
    }
    if(route.startsWith('events/')){
        const r=events.find(v=>v.id===Number(route.split('/')[1]));
        if(body){
            r.status=body.status;
            r.history.push({...body,ts:Date.now()/1000});
        }
        return r;
    }
    throw Error('Available in the desktop edition.');
}
