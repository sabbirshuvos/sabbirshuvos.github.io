import {icons} from './icons.js';

export const $ = s => document.querySelector(s);
export const escape = s => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[c]);
export const sum = a => a.reduce((acc,b)=>acc+b,0);
export const num = n => n.toLocaleString('en-US');
export const date = t => new Date(t*1000).toLocaleString('en-GB',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
export const time = t => new Date(t*1000).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
export const rate = v => v >= 1048576 ? (v/1048576).toFixed(2)+' MiB/s' : v >= 1024 ?
    (v/1024).toFixed(1)+' KiB/s' : Math.round(v)+' B/s';
export const caseRef = id => 'CS-'+String(id).padStart(4,'0');
export function ago(t) {
    const m = Math.max(0,Math.floor(Date.now()/60000-t/60));
    return m < 1 ? 'Just now' : m < 60 ? m+' min ago' : m < 1440 ? Math.floor(m/60)+' hr ago' : date(t);
}
export const icon = (key,size=18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[key]||icons.Activity}</svg>`;
export const badge = key => `<span class="badgeicon">${icon(key,20)}</span>`;
export const action = (key,title,ico,kind='btn') => `<button class="${kind}" data-action="${key}">${ico?icon(ico,16):''}<span>${title}</span></button>`;
export const link = (page,title) => `<button class="link" data-page="${page}"><span>${title}</span>${icon('ArrowRight',15)}</button>`;
export const option = (list,sel) => list.map(([v,t])=>`<option value="${v}" ${String(sel)===String(v)?'selected':''}>${t}</option>`).join('');
export const info = (name,v) => `<div class="infoitem"><span class="dim">${escape(name)}</span><span>${escape(v)}</span></div>`;
export const range = hours => `<label class="range">${icon('CalendarDays',16)}<select id="hours" aria-label="Time range">${option([[1,'Last hour'],[6,'Last 6 hours'],[24,'Last 24 hours'],[168,'Last 7 days']],hours)}</select>${icon('ChevronDown',14)}</label>`;

const sourceIcons = {'Files':'FolderClosed','Network':'Network','Sign-ins':'Fingerprint','Behavior':'Activity','System':'Monitor'};
export function pill(level){
    const strength={Critical:4,High:3,Medium:2,Low:1}[level] || 0;
    const bars=[1,2,3,4].map(n=>`<i style="height:${3*n+1}px" class="${n<=strength?'filled':''}"></i>`).join('');
    return `<span class="severity ${escape(level)}"><span class="strength" aria-hidden="true">${bars}</span>${escape(level)}</span>`;
}

export function breakdown(levels){
    const total=sum(Object.values(levels));
    const urgent=(levels.Critical||0)+(levels.High||0);
    const segments=Object.entries(levels).filter(([,n])=>n>0).map(([level,n])=>
      `<span class="${level}" style="flex:${n}"></span>`).join('');
    const rows=Object.entries(levels).map(([level,n])=>`<button data-level="${level}" class="level-row">
        ${pill(level)}<b>${num(n)}</b>${icon('ChevronRight',14)}</button>`).join('');
    return `<section class="queue"><div class="between"><h2>Open incidents</h2>
        <button class="icon small" data-action="open-queue" title="Open queue" aria-label="Open queue">${icon('ArrowUpRight',18)}</button></div>
        <div class="queue-title"><b>${num(total)}</b><span>${urgent ? urgent+' high or critical':'No urgent cases'}</span></div>
        <div class="segments" aria-hidden="true">${segments}</div>${rows}</section>`;
}

function ticks(max) {
    const factor=10**Math.floor(Math.log10(Math.max(1,max)/4));
    const step=[1,1.5,2,2.5,3,4,5,6,8,10].map(n=>Math.ceil(n*factor)).find(n=>4*n>=max);
    return Math.max(1,step||Math.ceil(max/4));
}

function axisLabel(n){
    return n>=1e6 ? +(n/1e6).toFixed(1)+'m' : n>=1000 ? +(n/1000).toFixed(1)+'k' : n;
}

// A second binned series represents the subset that raised alerts.
export function plot(names,data,from,to,unit='',binned=false){
    const n = data[0].length;
    const step = ticks(Math.max(1,...data.flat()));
    const labels = Array.from({length:7},(_,i)=>from+(to-from)*i/6);
    const tick = t=>to-from>90000 ? date(t).slice(0,6) : time(t);
    const grid = [0,1,2,3,4].map(i=>`<div class="rule" style="top:${i*25}%"><span>${axisLabel(step*(4-i))}</span></div>`).join('');
    let marks='';
    if(binned){
        marks=data[0].map((v,i)=>{
            const alertCount=data[1]?.[i]||0;
            return `<span class="column"><span class="fill" style="height:${v/step*25}%">
                <span class="tipmark" style="height:${v?alertCount/v*100:0}%"></span>
            </span></span>`;
        }).join('');
    }else if(n){
        marks=`<svg viewBox="0 0 600 180" class="lines" preserveAspectRatio="none" fill="none">${
            data.map((arr,i)=>`<polyline vector-effect="non-scaling-stroke" stroke-width="2.2" stroke-linejoin="round"
            stroke="var(--line${i})" points="${arr.map((v,j)=>[600*j/Math.max(1,n-1),179-v/step*44].join(',')).join(' ')}"/>`).join('')
        }</svg>`;
    }
    return `<div class="graph"><div class="plot" data-values="${escape(JSON.stringify({names,data,from,to,unit,binned}))}"
        aria-label="${names.join(' and ')} from ${date(from)} to ${date(to)}. Use arrow keys for values." tabindex="0" role="group">
        ${grid}<div class="marks">${marks}</div><div class="tooltip" role="status"></div>
        </div><div class="times">${labels.map(t=>`<span>${tick(t)}</span>`).join('')}</div></div>`;
}

export function chart(title, names, data, from, to, unit=''){
    const keys=names.map((v,i)=>`<span><i style="background:var(--line${i})"></i>${v}</span>`).join('');
    return `<section class="panel pad"><div class="between wrap"><h2>${title}</h2><div class="legend">${keys}</div></div>
        ${plot(names,data,from,to,unit)}</section>`;
}

function showReading(el,position){
    const {data,names,from,to,unit,binned}=JSON.parse(el.dataset.values);
    const count=data[0].length;
    if(!count)return;
    const i=Math.min(count-1,Math.max(0,position));
    el.dataset.index=i;
    const left=(i+(binned ? .5 : 0))/Math.max(1,count-(binned?0:1))*el.clientWidth;
    const tip=el.querySelector('.tooltip');
    const when=from+(to-from)*i/Math.max(1,count-(binned?0:1));
    const end=binned?' – '+time(when+(to-from)/count):'';
    tip.innerHTML=`<b>${date(when)}${end}</b>`+names.map((name,j)=>
        `<div><span>${escape(name)}</span> <strong>${num(data[j][i])} ${escape(unit)}</strong></div>`).join('');
    tip.style.display='block';
    tip.style.left=Math.max(0,Math.min(left+10,el.clientWidth-tip.offsetWidth))+'px';
    el.querySelectorAll('.column').forEach((col,j)=>col.classList.toggle('peek',i===j));
}

function dismiss(el){
    if(!el)return;
    el.querySelector('.tooltip').style.display='none';
    el.querySelector('.peek')?.classList.remove('peek');
}
document.addEventListener('pointermove',e=>{
    const root=e.target.closest?.('.plot');
    if(!root)return;
    const n=JSON.parse(root.dataset.values).data[0].length;
    showReading(root,Math.floor((e.clientX-root.getBoundingClientRect().left)*n/root.clientWidth));
});
document.addEventListener('pointerout',e=>{
    const root=e.target.closest?.('.plot');
    if(root && !root.contains(e.relatedTarget))dismiss(root);
});
document.addEventListener('focusout',e=>dismiss(e.target.closest?.('.plot')));
document.addEventListener('keydown',e=>{
    const plot=e.target.closest?.('.plot');
    if(!plot)return;
    if(e.key==='Escape')dismiss(plot);
    if(['ArrowRight','ArrowLeft'].includes(e.key)){
        e.preventDefault();
        showReading(plot,plot.dataset.index===undefined?0:Number(plot.dataset.index)+(e.key==='ArrowRight'?1:-1));
    }
});

export function table(rows,empty,overview=false){
    if(!rows.length)return `<div class="empty">${badge('Inbox')}<h3>${empty}</h3>
        <p>${overview?'You can review all incidents or try a sample case.':'Try a different filter or wait for the next event.'}</p>
        ${overview?link('incidents','View incidents'):''}</div>`;
    const entries=rows.map(r=>`<tr data-case="${r.id}">
      <td class="ref">${caseRef(r.id)}</td>
      <td class="subject"><button class="headline" aria-label="${escape(r.title)}">${escape(r.title)}</button>
          <div title="${escape(r.detail)}">${escape(r.detail)}</div></td>
      <td class="priority">${pill(r.severity)}</td>
      <td class="origin"><span>${icon(sourceIcons[r.source]||'Monitor',16)}${escape(r.source)}</span></td>
      <td class="phase"><span class="state ${escape(r.status)}"><i></i>${escape(r.status)}</span></td>
      <td class="when" title="${date(r.ts)}">${overview?ago(r.ts):date(r.ts)}</td>
      <td class="chev">${icon('ChevronRight',16)}</td></tr>`).join('');
    return `<div class="event-wrap"><table class="table events"><thead><tr>
        <th class="ref">ID</th><th>${overview?'Incident':'Event'}</th><th>Severity</th><th class="origin">Source</th>
        <th class="phase">Status</th><th>Detected</th><th class="chev"></th></tr></thead>
        <tbody>${entries}</tbody></table></div>`;
}
