// Dependency-free component checks. Browser layout is covered separately by ui_smoke.py.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const dom=new Map();
function element(key){
    if(!dom.has(key))dom.set(key,{innerHTML:'',matches:()=>false,closest:()=>null,
        classList:{contains:()=>false,toggle(){},remove(){}},querySelector(){return null;},
        addEventListener(){},remove(){},prepend(){},blur(){},showModal(){},close(){}});
    return dom.get(key);
}
globalThis.document={addEventListener(){},querySelector:element,documentElement:element('html'),
    activeElement:element('focus'),body:element('body')};
globalThis.HTMLElement=class {};
globalThis.window={scrollTo(){}};
const views=await import('../static/pages.js');
const widgets=await import('../static/widgets.js');

test('UI escapes untrusted labels',()=>{
    assert.equal(widgets.escape('<b>&"'), '&lt;b&gt;&amp;&quot;');
    const record={id:9,ts:1,source:'Files',severity:'Low',status:'Open',title:'File modified',
        detail:'<script>alert(1)</script>',history:[{ts:1,status:'Open',note:'<svg>'}],evidence:{name:'<img>'}};
    const body=views.detail(record,'live');
    for(const text of ['<script>','<img>','<svg>'])assert.ok(!body.includes(text));
});
test('incident labels, severity links and keyboard-readable charts',()=>{
    assert.equal(widgets.caseRef(8),'CS-0008');
    assert.equal(widgets.caseRef(12345),'CS-12345');
    const queue=widgets.breakdown({Critical:1,High:2,Medium:7,Low:0});
    assert.match(queue,/3 high or critical/);
    assert.match(queue,/data-level="Critical"/);
    for(const series of [[[0,3,0],[0,1,0]],[[0,0,0]]]){
        const chart=widgets.plot(['Events','Alerts'].slice(0,series.length),series,1,60,'',true);
        assert.match(chart,/tabindex="0"/);
        assert.equal(chart.match(/class="column"/g).length,3);
        assert.doesNotMatch(chart,/NaN|Infinity/);
    }
});
test('all source modules render on a cold start',()=>{
    const st={page:'overview',mode:'live',hours:24,filters:{}};
    const data={status:{file:{status:'Starting'},model:{size:0,warmup:60,signals:[]},auth:'Windows only',
        rate:[0,0],connections:0},series:{alerts:[0],events:[0],files:[0]},levels:{High:0,Low:0},
        samples:[],recent:[],now:100,since:0,files:0};
    for(const name of Object.keys(views.pages)){
        st.page=name;
        views.shell(st,data);
        const html=(views[name]||views.eventPage)(st,data,[]);
        assert.match(html,/<h1>/);
        assert.ok(!html.includes('NaN'));
    }
});
test('offline demo includes navigable pages and isolated case updates',async()=>{
    const page=readFileSync(new URL('../docs/demo.html',import.meta.url),'utf8');
    const code=page.split('<script type="module">')[1].split('</script>')[0];
    assert.ok(!code.includes('fetch('));
    const url='data:text/javascript;base64,'+Buffer.from(code+'\nexport {api,go,showCase,refresh};').toString('base64');
    const interval=globalThis.setInterval;
    globalThis.setInterval=()=>{};
    try{
        const app=await import(url);
        await app.refresh(true);
        const summary=await app.api('overview?hours=24');
        const pending=await app.api('events?status=Active');
        assert.equal(pending.total, widgets.sum(Object.values(summary.levels)));
        assert.ok(pending.rows.length>0);
        assert.ok(element('#content').innerHTML.includes('Sign-in after repeated failures'));
        assert.ok((await app.api('events?q=sync.ps1')).rows.length);
        assert.deepEqual((await app.api('events?q=CS-0001')).rows.map(row=>row.id),[1]);
        for(const name of Object.keys(views.pages)){
            await app.go(name);
            assert.match(element('#content').innerHTML,/<h1>/);
        }
        const {id}=await app.api('scenario',{});
        const saved=await app.api('events/'+id,{status:'Reviewing',note:'Checked'});
        assert.equal(saved.status,'Reviewing');
        await app.showCase(id);
        assert.ok(element('#drawer').innerHTML.includes('Checked'));
        const results=await app.api('events?status=Reviewing&page=0');
        assert.ok(results.rows.some(r=>r.id===id));
        assert.equal((await app.api('events?status=Active')).total,pending.total+1);
        await app.api('events/'+id,{status:'Resolved',note:'Complete'});
        assert.equal((await app.api('events?status=Active')).total,pending.total);
        assert.ok((await app.api('events?status=Resolved')).rows.some(r=>r.id===id));
    }finally{globalThis.setInterval=interval;}
});
