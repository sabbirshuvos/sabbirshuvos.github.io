import {$,escape as esc,icon,badge,pill,action,link,option,info,range,chart,plot,breakdown,table,sum,num,date,rate,time,caseRef} from './widgets.js';

export const pages = {
    overview:['LayoutDashboard','Overview','Security overview'],
    incidents:['Inbox','Incidents','Incident queue'],
    logs:['Rows3','Event log','Event log'],
    files:['FolderLock','File integrity','File integrity'],
    network:['Network','Network','Network activity'],
    auth:['Fingerprint','Sign-ins','Windows sign-ins'],
    model:['Activity','Behavior AI','Behavior analysis'],
    reports:['FileText','Reports','Security reports'],
    settings:['Settings','Settings','Monitor settings']
};

function contours(){
    // An engraved contour pattern at the foot of the navigation rail.
    let paths='';
    for(let j=0;j<22;j++){
        const p=j*4;
        paths+=`<path opacity="${.09+.017*j}" d="M-20 ${88+p*.72} C52 ${92+p*.59} 62 ${-5+p*1.4} 131 ${34+p*.93} S213 ${14+p*1.25} 255 ${1+p}"/>`;
    }
    return `<svg class="contours" viewBox="0 0 230 154" fill="none" stroke="currentColor" aria-hidden="true">${paths}</svg>`;
}

export function shell(state,d){
    const {page,mode}=state, demo=mode==='demo', s=d.status;
    const total=sum(Object.values(d.levels));
    const item = id=>`<button data-page="${id}" class="${page===id?'active':''}" ${page===id?'aria-current="page"':''}>
      ${icon(pages[id][0],17)}<span>${pages[id][1]}</span>
      ${id==='incidents'&&total?`<b class="count">${total}</b>`:''}</button>`;
    const group=(name,items)=>`<div class="groupname">${name}</div>${items.map(item).join('')}`;
    const nav=`<div class="brand"><img src="/static/mark.svg" alt=""><span>CyberSentinel</span></div>
        <nav>${group('Workspace',['overview','incidents','logs'])}
        ${group('Monitoring',['files','network','auth','model'])}
        ${group('Tools',['reports','settings'])}
        <a href="/guide" target="_blank" rel="noopener">${icon('BookOpen',17)}<span>Bangla guide</span>${icon('ArrowUpRight',14)}</a></nav>
        <div class="sideend">${contours()}<div class="signature"><div class="monogram">SS</div>
        <div><b>Md. Sabbir Shuvo</b><span>Project author</span></div></div></div>`;
    if($('#sidebar').dataset?.signature!==page+total){
        $('#sidebar').innerHTML=nav;
        if($('#sidebar').dataset)$('#sidebar').dataset.signature=page+total;
    }
    const light=document.documentElement.classList.contains('light');
    const modes=state.standalone
        ? `<div class="training">${icon('FlaskConical',16)}<span>Demo data</span></div>`
        : `<div class="switch"><button aria-pressed="${!demo}" data-action="live">${icon('Laptop',15)}<span>This PC</span></button>
            <button aria-pressed="${demo}" data-action="demo">${icon('FlaskConical',15)}<span>Demo</span></button></div>`;
    const top=`<div class="flex">
        <button class="icon mobile" aria-label="Menu" data-action="menu">${icon('Menu',21)}</button>
        <button class="quick" data-action="find" aria-label="Search events or pages">
        ${icon('Search',18)}<span>Search events or pages</span><kbd>Ctrl K</kbd></button></div>
        <div class="right">${modes}<i class="divider"></i>
        <button class="icon" data-action="theme" aria-label="Change theme" title="Switch to ${light?'dark':'light'} theme">${icon(light?'Moon':'Sun',18)}</button>
        <button class="icon" data-action="open-queue" title="Open incidents" aria-label="Open incidents">${icon('Bell',18)}
        ${total?'<i class="notice"></i>':''}</button></div>`;
    const bar=$('#top');
    if(bar.dataset?.signature!==top){
        bar.innerHTML=top;
        if(bar.dataset)bar.dataset.signature=top;
    }
    document.title=pages[page][2]+' · CyberSentinel';
}

const pdf = ()=>action('pdf','Export PDF','Download','btn primary');

function heading(state,sub,controls=''){
    return `<div class="heading"><div><h1>${pages[state.page][2]}</h1>
        ${sub?`<p>${sub}</p>`:''}</div><div class="controls">${controls}</div></div>`;
}

function sensors(s,d,demo){
    const meter=(id,label,value,ok=true)=>`<button data-page="${id}" title="${label} · ${esc(value)}">
      ${icon(pages[id][0],16)}<span>${label}</span><b class="${ok?'':'warn'}">${esc(value)}</b></button>`;
    return `<div class="sensorbar">
        ${meter('files','Files watched',demo||s.file.status==='Monitoring'?num(d.files):'Check folder',demo||s.file.status==='Monitoring')}
        ${meter('network','TCP sessions',demo||s.network==='Monitoring'?s.connections:'Limited',demo||s.network==='Monitoring')}
        ${meter('auth','Sign-ins',demo?'Sample':s.auth.startsWith('Reading')?'Reading':'Limited',demo||s.auth.startsWith('Reading'))}
        ${meter('model','Behavior AI',s.model.status,s.model.status==='Active'||s.model.status==='Learning')}
    </div>`;
}

export function overview(state,d,subset){
    const {series:a,status:s}=d, demo=state.mode==='demo';
    const windowText={1:'75 seconds',6:'7.5 minutes',24:'30 minutes',168:'3.5 hours'}[state.hours];
    const tab=state.tab||'Active';
    const tabs=[['Active','Open'],['Alerts','All'],['Resolved','Resolved']].map(([id,name])=>
        `<button data-tab="${id}" aria-pressed="${tab===id}">${name}</button>`).join('');
    const rows=(subset?.rows||d.recent).slice(0,6);
    const series=state.series||'events';
    const trend=series==='events'?[a.events,a.alerts]:[a[series]];
    const title={events:'All events',files:'File events',alerts:'Alerts'}[series];
    const metric=(key,label)=>`<button class="metric" title="Chart ${label.toLowerCase()}" data-series="${key}" aria-pressed="${series===key}">
        <span><i class="key ${key}"></i>${label}</span><b>${num(sum(a[key]))}</b></button>`;
    const caption=demo
        ? (state.standalone?'Simulated endpoint · Changes reset on reload.':'<span class="training">Demo data</span> · Live monitoring continues in the background.')
        : `<span class="stream">Monitoring</span> · Updated at ${time(d.now)}`;
    return heading(state,caption,range(state.hours)+pdf())+`
    <section class="panel overview">
        <div class="overviewgrid">
            <section class="trend" data-chart="${series}"><div class="between"><h2>Event activity</h2><small class="grain">Every ${windowText}</small></div>
            <div class="totals">${metric('events','Events') + metric('alerts','Alerts') + metric('files','File events')}</div>
            ${plot(series==='events'?['Events','Alerts']:[title],trend,d.since,d.now,'',true)}
            </section>
            ${breakdown(d.levels)}
        </div>
        ${sensors(s,d,demo)}
    </section>
    <section class="panel inbox">
        <div class="panelhead"><div class="between wrap"><h2>Incident inbox</h2>
        <div class="tablist">${tabs}</div></div>
        <div class="controls"><button class="icon small density" data-action="density" aria-label="Toggle compact rows" title="Toggle compact rows" aria-pressed="${!!state.compact}">${icon(state.compact?'Rows2':'Rows3',17)}</button>
        <button class="link" data-action="view-tab">View queue ${icon('ArrowRight',15)}</button></div></div>
        ${table(rows,tab==='Active'?'No open incidents':tab==='Resolved'?'No resolved cases yet':'No incidents yet',true)}
    </section>`;
}

const choice=(name,items,sel)=>`<select aria-label="${items[0][1]}" name="${name}">${option(items,sel)}</select>`;
const opts=keys=>keys.map(v=>[v,v]);
export const sourceFor={files:'Files',auth:'Sign-ins'};
export function eventPage(st,d){
    const {page:p,mode,filters:f}=st, demo=mode==='demo', s=d.status;
    let html='';
    if(p==='files'){
        html+=heading(st,'Compare each file with its last recorded SHA-256 digest.',demo?'':action('scan','Verify now','ScanLine','btn primary'));
        html+=`<section class="panel feature stack"><div class="between wrap"><div class="flex">${badge('FolderOpen')}<div>
        <h3>Watch folder</h3><small>${s.file.mode} · ${esc(s.file.status)}</small></div></div>
        <div class="dim">${d.files} tracked &nbsp;·&nbsp; ${s.file.skipped} skipped</div></div>
        <div class="mutedbox mono">${esc(s.folder)}</div>
        ${demo?'':`<p>Use a small local folder. Changing folders replaces the baseline and preserves prior cases.
        Up to 3,000 files, 32 MiB each and 512 MiB total.</p>
        <form id="folder" class="flex wrap"><input class="grow" name="folder" placeholder="Paste an absolute folder path" aria-label="Folder path" required>
        <button class="btn">Watch folder</button></form>`}</section>`;
    }else if(p==='auth'){
        html+=heading(st,'Review successful and failed sign-ins from the local Windows Security log.');
        html+=`<div class="panel feature stack"><div class="flex">${badge('Fingerprint','purple')}<h3>${esc(s.auth)}</h3></div>
        ${!demo&&!s.auth.startsWith('Reading')?'<p class="warn">Visibility is limited. Security log access and Windows auditing are required. No audit settings are changed.</p>':''}
        <p>Five failures for the same account and source within five minutes raise an alert.
        A following success in that window is flagged for urgent review.</p></div>`;
    }else if(p==='incidents'){
        html+=heading(st,'Review evidence, record a decision and follow up on open cases.',
            demo?action('simulate','Simulate alert','Play','btn primary'):'');
    }else html+=heading(st,'Search recorded events across all collectors.');
    return html+`<section class="panel"><form id="filters" class="flex filterbar">
    <div class="search">${icon('Search',16)}<input type="search" maxlength="100" name="q" placeholder="Search events or case ID" aria-label="Search events" value="${esc(f.q)}"></div>
    ${sourceFor[p]?'':choice('source',[['','All sources'],...opts(['Files','Network','Sign-ins','Behavior','System'])],f.source)}
    ${choice('severity',[['','All severities'],...opts(['Critical','High','Medium','Low',...(p==='incidents'?[]:['Info'])])],f.severity)}
    ${choice('status',[[p==='incidents'?'Alerts':'','All statuses'],['Active','Unresolved'],...opts(['Open','Reviewing','Resolved','Expected',...(p==='incidents'?[]:['Logged'])])],f.status)}
    <button class="btn">Filter</button></form><div id="matches"></div></section>`;
}

export function matches(result,page) {
    return table(result.rows,'No matching events')+`<div class="footline"><div class="flex">${result.total} results</div>
    <div class="flex"><button data-action="prev" aria-label="Previous page" ${page?'':'disabled'}>${icon('ChevronLeft')}</button>
    Page ${page+1} of ${Math.max(1,Math.ceil(result.total/30))}
    <button data-action="next" aria-label="Next page" ${(page+1)*30>=result.total?'disabled':''}>${icon('ChevronRight')}</button></div></div>`;
}

export function network(st,d,peers) {
    const {status:s,samples:a}=d, rx=a.map(x=>+(x.rx/1024).toFixed(1)),tx=a.map(x=>+(x.tx/1024).toFixed(1));
    return heading(st,'Local interface totals and established TCP connections.')+`<div class="grid pair">
      ${chart('Throughput · KiB/s',['In','Out'],[rx,tx],a[0]?.ts||d.now,a[a.length-1]?.ts||d.now,'KiB/s')}
      <div class="panel pad"><h2>Network snapshot</h2>
      ${info('Sensor',s.network)}${info('Receive',rate(s.rate[0]))}${info('Send',rate(s.rate[1]))}
      ${info('Established TCP',s.connections)}<small>Refreshed every 5 seconds in live mode. No packet contents recorded.</small></div></div>
      <section class="panel"><div class="panelhead tabletop"><h2>Connected applications</h2><small>Up to 100 · in memory</small></div>
      <div class="scroll"><table class="table"><thead><tr><th>Process</th><th>PID</th><th>Remote address</th><th>Remote port</th></tr></thead>
      <tbody>${peers.map(r=>`<tr><td>${esc(r.process)}</td><td>${esc(r.pid)}</td><td class="mono">${esc(r.peer)}</td><td>${r.port}</td></tr>`).join('')}</tbody></table>
      ${peers.length?'':'<div class="empty dim">No established sessions visible.</div>'}</div></section>`;
}

export function model(st,d){
    const m=d.status.model;
    return heading(st,'An on-device Isolation Forest compares each new sample with recent activity.')+
    `<div class="grid halves"><section class="panel pad stack"><div class="flex">${badge('BrainCircuit','purple')}<h2>${esc(m.status)}</h2></div>
    <div class="value">${m.score??'—'} <small>Outlier score</small></div>
    <div class="pipeline"><div style="width:${Math.min(100,100*m.size/m.warmup)}%"></div></div>
    <p>${m.size} prior samples · ${m.warmup} required to start</p>
    <p>Learning takes about five minutes. The model uses up to 360 earlier observations from the last hour, with no cloud API.</p>
    </section><section class="panel pad stack"><h2>How to read the score</h2>
    <p>A higher value means the activity looks more unusual. The score is not a probability of compromise.</p>
    <p>A score of 0.65 or three extreme increases can trigger an alert, at most once every five minutes. Confirm unusual activity against updates, downloads and other expected changes.</p>
    ${link('incidents','Review incidents')}</section></div>
    <section class="panel pad stack"><h2>Recent deviations</h2><p>Ordered by distance from the training median on a log scale. Rates are in bytes per second. These comparisons give context, not model explanations.</p>
    ${m.signals.length?m.signals.map(s=>info(s.name,s.value+' now  /  '+s.baseline+' median')).join(''):'<p>Waiting for the baseline…</p>'}</section>`;
}

export function reports(st,d){
    return heading(st,'Generate a private one-page security briefing.',range(st.hours)+pdf())+
    `<div class="grid halves"><section class="panel pad stack"><div class="flex">${badge('FileText')}<h2>Report preview</h2></div>
    ${info('Source',st.mode==='demo'?'Synthetic events':'This PC')+info('Events',sum(d.series.events))+info('Alerts',sum(d.series.alerts))+info('Unresolved · all time',sum(Object.values(d.levels)))}
    <p>Includes severity totals and the ten most recent alerts in the selected period. Account names, paths, addresses and analyst notes are omitted.</p>
    </section><section class="panel pad stack"><div class="flex">${badge('Clock3','aqua')}<h2>Daily briefing</h2></div>
    ${st.mode==='demo'?'<p>Scheduled reports are disabled in the demo. Use Export PDF for a labelled sample.</p>':
    `<p>${d.status.daily?'Enabled':'Disabled'} · Last report: ${esc(d.status.last)}</p><p>One snapshot of the preceding 24 hours is saved each local day while the monitor is running. Starts after one minute.</p>
    <div class="mutedbox mono">${esc(d.status.reports)}</div>${link('settings','Manage reports')}`}
    </section></div>`;
}

export function settings(st,d) {
    const s=d.status;
    const toggle=(name,title,detail,disabled=false)=>`<label class="setting"><span><b>${title}</b><br><small>${detail}</small></span>
    <input type="checkbox" name="${name}" ${s[name]?'checked':''} ${disabled?'disabled':''}></label>`;
    return heading(st,'Control local monitoring, notifications and reporting.')+(st.mode==='demo'?
    `<div class="panel empty"><p>Settings apply to your real device. Exit the demo to edit them.</p>${action('live','Use this PC','Laptop','btn primary')}</div>`:
    `<div class="grid halves"><form class="panel pad stack" id="preferences"><h2>Preferences</h2>
    ${toggle('desktop','Desktop notifications',s.tray?'High and critical incidents via the Windows tray.':'Windows tray unavailable in this session.',!s.tray)}
    ${toggle('daily','Automatic daily PDF','Save one summary each day while running.')}
    ${toggle('email','Email summaries',s.smtp?'Send only priority and case ID over SMTP with TLS. '+esc(s.mail):'Requires SMTP environment variables. See the setup guide.',!s.smtp)}
    <button class="btn primary">Save preferences</button></form>
    <section class="panel pad stack"><h2>Local workspace</h2><p>One Windows account, one local dashboard. No cloud account required.</p>
    ${info('File integrity',s.file.status)+info('Network',s.network)+info('Sign-ins',s.auth)+info('Behavior AI',s.model.status)}
    ${link('files','Manage watch folder')}<p>Resolved events and scheduled reports expire after 30 days. Open incidents stay available.</p>
    </section></div>`);
}

function explainCase(r) {
    const advice = {
        'Sign-in after repeated failures':'একই অ্যাকাউন্ট ও উৎস থেকে বারবার লগইন ব্যর্থ হওয়ার পর সফল হয়েছে। সময় ও উৎস দেখিয়ে অ্যাকাউন্টের মালিককে জিজ্ঞেস করো তিনি নিজে লগইন করেছেন কি না।',
        'Repeated sign-in failures':'একই অ্যাকাউন্টে অল্প সময়ে কয়েকবার লগইন ব্যর্থ হয়েছে। ভুল পাসওয়ার্ড বা কোনো অ্যাপে সেভ থাকা পুরোনো পাসওয়ার্ডও এর কারণ হতে পারে।',
        'File modified':'ফাইলের আগের ও বর্তমান SHA-256 আলাদা। এর মানে ভেতরের তথ্য বদলেছে। বিশ্বস্ত কপি বা আপডেটের ইতিহাস দেখে মিলিয়ে নাও।',
        'File created':'ফোল্ডারে নতুন একটি ফাইল পাওয়া গেছে। এটি তুমি নিজে তৈরি করেছ বা কোনো অ্যাপ তৈরি করেছে কি না দেখো।',
        'File deleted':'আগের তালিকায় থাকা ফাইলটি এখন একই জায়গায় নেই। অন্য ফোল্ডারে সরানো বা নাম বদলানো হয়েছে কি না দেখো।',
        'Bulk file changes':'একটি স্ক্যানে অনেকগুলো ফাইলে পরিবর্তন ধরা পড়েছে। কোনো আপডেট বা সিঙ্ক চলছিল কি না যাচাই করো।',
        'High outbound throughput':'কম্পিউটার থেকে অল্প সময়ে অনেক ডেটা বাইরে যাচ্ছে। ব্যাকআপ, ভিডিও কল বা ফাইল আপলোড চলছিল কি না দেখো।',
        'Unusual activity pattern':'সাম্প্রতিক ব্যবহার আগের নমুনা থেকে আলাদা। Behavior AI-তে বর্তমান মান এবং আগের সাধারণ মান মিলিয়ে দেখো। শুধু স্কোর দিয়ে আক্রমণ নিশ্চিত করা যায় না।'
    };
    return advice[r.title] || 'এটি ঘটনার রেকর্ড। সময় ও উৎস মিলিয়ে অন্য রেকর্ডের সঙ্গে তুলনা করো।';
}

export function detail(r,mode){
    return `<div class="detail stack"><div class="between"><span class="overline">${mode==='demo'?'Demo · ':''}${caseRef(r.id)}</span>
    <button class="icon" data-action="close" aria-label="Close">${icon('X',22)}</button></div>
    <div class="flex">${pill(r.severity)}<span class="dim">${r.source} · ${date(r.ts)}</span></div>
    <h2>${esc(r.title)}</h2><p>${esc(r.detail)}</p>
    <details class="bangla" lang="bn"><summary>বাংলায় বুঝি</summary><p>${explainCase(r)}</p></details>
    ${r.action?`<div class="mutedbox"><h3>Suggested review</h3><p>${esc(r.action)}</p></div>`:''}
    ${Object.keys(r.evidence).length?`<section><h3>Evidence</h3>${Object.entries(r.evidence).map(([k,v])=>info(k,v)).join('')}</section>`:''}
    ${r.severity==='Info'?'':`<form class="decision" id="decision" data-id="${r.id}"><h3>Record a decision</h3><label for="state">Status</label>
    <select name="status" id="state">${option(opts(['Open','Reviewing','Resolved','Expected']),r.status)}</select>
    <label for="note">Investigation note</label><textarea placeholder="What did you confirm?" id="note" maxlength="1000" name="note"></textarea>
    <div class="between"><button class="btn primary">Save decision</button><span id="saved" class="green" role="status"></span></div></form>`}
    <h3>Investigation history</h3><div class="timeline">
    ${r.history.slice().reverse().map(h=>`<div><strong>${esc(h.status)}</strong> <small>· ${date(h.ts)}</small><p>${esc(h.note)}</p></div>`).join('')}
    <div>Detected <small>· ${date(r.ts)}</small></div></div></div>`;
}
