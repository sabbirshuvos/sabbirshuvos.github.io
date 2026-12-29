import {$,escape as esc,icon,caseRef} from './widgets.js';
import * as ui from './pages.js';

const secret=location.hash.slice(1) || sessionStorage.sessionKey;
if(secret) sessionStorage.sessionKey=secret;
history.replaceState(null,'',location.pathname);
const main=$('#content'),drawer=$('#drawer');
const state={page:'overview',mode:'live',hours:24,filters:{},index:0,tab:'Active',series:'events',standalone:false,compact:false};
let data, revision=0, toastTimer, busy=false;
document.documentElement.classList.toggle('light',sessionStorage.theme!=='dark');

function toast(message){
    $('#toast').textContent=message;
    clearTimeout(toastTimer);
    toastTimer=setTimeout(()=>$('#toast').textContent='',4200);
}

async function api(path,body){
    const headers={Authorization:'Bearer '+secret};
    const options={headers,cache:'no-store'};
    if(body!==undefined){
        headers['Content-Type']='application/json';
        options.method='POST';
        options.body=JSON.stringify(body);
    }
    const r=await fetch('/api/'+state.mode+'/'+path,options);
    if(!r.ok){
        if([401,403].includes(r.status))throw Error('Reopen the private dashboard link from the launcher.');
        const detail=(await r.json().catch(()=>({}))).detail;
        throw Error(typeof detail==='string'?detail:'Unable to complete the request.');
    }
    return path.startsWith('briefing')?r.blob():r.json();
}

async function refresh(force=false){
    if(!force && (busy || drawer.open || palette.open || document.hidden || document.body.classList.contains('navopen') ||
       document.activeElement.matches('input,textarea,select,.plot') || $('.plot:hover') || document.activeElement.closest('form')))return;
    const ticket=++revision;
    const p=state.page;
    const list=['files','incidents','logs','auth'].includes(p);
    const query=new URLSearchParams({...state.filters,page:state.index});
    const [info,result]=await Promise.all([api('overview?hours='+state.hours),
        list?api('events?'+query):p==='network'?api('peers'):p==='overview'?api('events?status='+state.tab):null]);
    if(ticket!==revision || !force && (drawer.open || palette.open || document.activeElement.closest('form')))return;
    data=info;
    const focus=document.activeElement;
    const oldForm=main.querySelector('form');
    const fields=oldForm?new FormData(oldForm):null;
    ui.shell(state,data);
    if(list){
        if(!force && p==='files' && fields?.get('folder')){
            $('#matches').innerHTML=ui.matches(result,state.index);
        }else{
            main.innerHTML=ui.eventPage(state,data);
            $('#matches').innerHTML=ui.matches(result,state.index);
        }
    }else if(p!=='settings'||force||!oldForm){
        main.innerHTML=ui[p](state,data,result);
    }
    if(!force && focus.dataset){
        for(const attr of ['page','series','tab','action','level']){
            if(focus.dataset[attr]){
                main.querySelector('[data-'+attr+'="'+focus.dataset[attr]+'"]')?.focus({preventScroll:true});
                break;
            }
        }
    }
    $('#lost')?.remove();
}

function go(p,extra={}){
    document.body.classList.remove('navopen');
    if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
    if(drawer.open)drawer.close();
    state.page=p;
    state.index=0;
    state.filters={source:ui.sourceFor[p]||'',status:p==='incidents'?'Alerts':'',q:'',severity:'',...extra};
    main.innerHTML='<div class="loading">Loading…</div>';
    window.scrollTo(0,0);
    return refresh(true);
}

function offline(error){
    if(!$('#lost')){
        const el=document.createElement('div');
        el.className='alertbox';
        el.id='lost';
        el.setAttribute('role','alert');
        el.textContent='Monitor offline. Readings may be stale. '+error.message;
        main.prepend(el);
    }
}

async function showCase(id) {
    const result=await api('events/'+id);
    drawer.innerHTML=ui.detail(result,state.mode);
    drawer.showModal();
    drawer.scrollTop=0;
}

async function act(el){
    if(palette.open)palette.close();
    if(el.dataset.page)return go(el.dataset.page);
    if(el.dataset.tab){
        state.tab=el.dataset.tab;
        return refresh(true);
    }
    if(el.dataset.series){
        state.series=el.dataset.series;
        return refresh(true);
    }
    if(el.dataset.level)return go('incidents',{severity:el.dataset.level,status:'Active'});
    if(el.dataset.case)return showCase(el.dataset.case);
    const key=el.dataset.action;
    switch(key){
        case 'find':return openSearch();
        case 'dismiss':return;
        case 'view-tab':return go('incidents',{status:state.tab});
        case 'open-queue':return go('incidents',{status:'Active'});
        case 'density':
            state.compact=!state.compact;
            document.body.classList.toggle('compact',state.compact);
            return refresh(true);
        case 'theme':
            sessionStorage.theme=document.documentElement.classList.toggle('light')?'light':'dark';
            ui.shell(state,data);break;
        case 'menu':document.body.classList.toggle('navopen');break;
        case 'close':drawer.close();return refresh(true);
        case 'demo':case 'live':
            state.mode=key;state.tab='Active';state.series='events';return go('overview');
        case 'prev':case 'next':
            state.index+=key==='prev'?-1:1;
            window.scrollTo(0,0);return refresh(true);
        case 'simulate':{
            const result=await api('scenario',{});
            await refresh(true);return showCase(result.id);
        }
        case 'pdf':{
            const file=await api('briefing?hours='+state.hours);
            const link=document.createElement('a');
            link.href=URL.createObjectURL(file);
            link.download='CyberSentinel-'+state.mode+'-'+state.hours+'h.pdf';
            link.click();
            setTimeout(()=>URL.revokeObjectURL(link.href),60000);
            break;
        }
        case 'scan':{
            toast('Checking the full baseline…');
            const {changes}=await api('scan',{});
            toast('Scan complete · '+changes+' additional changes');
            return refresh(true);
        }
    }
}

async function submit(form){
    const vals=Object.fromEntries(new FormData(form));
    if(form.id==='filters'){
        state.filters={...state.filters,...vals};state.index=0;
    }else if(form.id==='decision'){
        const row=await api('events/'+form.dataset.id,vals);
        drawer.innerHTML=ui.detail(row,state.mode);
        $('#saved').textContent='Decision saved';
    }else if(form.id==='preferences'){
        await api('preferences',Object.fromEntries(['desktop','daily','email'].map(k=>[k,
            form.elements[k].checked && (k!=='email'||data.status.smtp)])));
        toast('Preferences saved');
    }else if(form.id==='folder'){
        toast('Building baseline…');
        await api('folder',vals);toast('Watch folder updated');
    }
    return refresh(true);
}

async function run(fn){
    if(busy)return;
    busy=true;
    try{await fn();}
    catch(error){
        if(drawer.open && $('#saved')) $('#saved').textContent=error.message;
        else toast(error.message);
    }finally{busy=false;}
}
document.addEventListener('click',e=>{
    const el=e.target.closest('[data-action],[data-page],[data-case],[data-level],[data-series],[data-tab]');
    if(el)run(()=>act(el));
    if(e.target.id==='shade')document.body.classList.remove('navopen');
    if(e.target===drawer && e.clientX<drawer.getBoundingClientRect().left)drawer.close();
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.body.classList.remove('navopen');});
document.addEventListener('submit',e=>{e.preventDefault();run(()=>submit(e.target));});
document.addEventListener('change',e=>{
    if(e.target.id==='hours'){state.hours=Number(e.target.value);e.target.blur();run(()=>refresh(true));}
    if(e.target.matches('#filters select'))run(()=>submit(e.target.form));
});


// Quick search stays in this workspace. Results include navigation and recent matching events.
const palette=$('#palette');
let queryRevision=0;
async function findItems(input){
    const ticket=++queryRevision;
    const q=input.trim().slice(0,100);
    const result=await api('events?q='+encodeURIComponent(q));
    if(ticket!==queryRevision || !palette.open)return;
    const pages=Object.entries(ui.pages).filter(([id,entry])=>
        (entry[1]+' '+entry[2]).toLowerCase().includes(q.toLowerCase())).slice(0,4);
    const jumps=pages.map(([page,[key,label]])=>`<button data-page="${page}">${icon(key,17)}<span>${label}</span>${icon('ArrowUpRight',15)}</button>`);
    const cases=result.rows.slice(0,5).map(row=>`<button data-case="${row.id}">
        <b class="ref">${caseRef(row.id)}</b><span>${esc(row.title)}<small>${esc(row.detail)}</small></span>
        ${icon('ChevronRight',15)}</button>`);
    $('#suggestions').innerHTML=(jumps.length?'<h3>Jump to</h3>'+jumps.join(''):'')+
        (cases.length?'<h3>Events</h3>'+cases.join(''):'')+
        (jumps.length+cases.length?'':'<p class="empty">No matching events or pages.</p>');
}

function openSearch(){
    document.body.classList.remove('navopen');
    palette.innerHTML=`<div class="lookup">${icon('Search',20)}
        <input id="lookup" placeholder="Search a case, file or page" maxlength="100" aria-label="Quick search" autocomplete="off">
        <button class="icon" data-action="dismiss" aria-label="Close search">${icon('X',19)}</button></div>
        <div id="suggestions"></div><footer>↑ ↓ &nbsp; Navigate &nbsp; · &nbsp; Enter &nbsp; Open &nbsp; · &nbsp; Esc &nbsp; Close</footer>`;
    palette.showModal();
    const input=$('#lookup');
    input.focus();
    let timer;
    input.addEventListener('input',()=>{
        ++queryRevision;
        $('#suggestions').textContent='';
        clearTimeout(timer);
        timer=setTimeout(()=>{
            if(palette.open && input.isConnected) findItems(input.value).catch(()=>$('#suggestions').textContent='Search unavailable');
        },110);
    });
    return findItems('');
}

document.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!drawer.open){
        e.preventDefault();
        if(!palette.open)run(openSearch);
        return;
    }
    if(!palette.open)return;
    const items=Array.from(palette.querySelectorAll('#suggestions button'));
    const at=items.indexOf(document.activeElement);
    if(e.key==='Enter' && e.target.id==='lookup'){
        e.preventDefault();items[0]?.click();
    }else if(['ArrowUp','ArrowDown'].includes(e.key)){
        e.preventDefault();
        const next=at+(e.key==='ArrowUp'?-1:1);
        (items[next]||$('#lookup')).focus();
    }
});
document.addEventListener('click',e=>{
    if(e.target===palette && !palette.querySelector('.lookup').contains(e.target))palette.close();
});


refresh(true).catch(offline);
setInterval(()=>refresh().catch(offline),5000);
