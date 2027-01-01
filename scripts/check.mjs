import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {formatProjects,videoId} from '../src/lib/catalog.mjs'
const read=path=>readFileSync(path,'utf8')
const projects=formatProjects(JSON.parse(read('src/data/projects.json')).items)
const site=JSON.parse(read('src/data/site.json'))
const html=read('dist/index.html')
for(const key of ['title','repo','demo','slug']){
  const values=projects.map(p=>p[key]?.trim().replace(/\/$/,'').toLowerCase()).filter(Boolean)
  assert.equal(new Set(values).size,values.length,'Duplicate '+key)
}
for(const p of projects){
  assert.match(p.slug,/^[a-z0-9][a-z0-9-]*$/)
  assert.equal(html.split('id="'+p.slug+'"').length,2,p.slug)
  for(const u of [p.repo,p.demo].filter(Boolean)){
    assert.equal(new URL(u).protocol,'https:')
    assert.ok(html.includes(u.replaceAll('&','&amp;')),u)
  }
  assert.ok(p.features&&p.workflow,p.title)
}
assert.equal(formatProjects([{title:'Script',tech:'JavaScript',kind:'Web'}])[0].filters.includes('java'),false)
assert.equal(videoId('https://youtu.be/12345678901?share=1'),'12345678901')
assert.equal(videoId('https://www.youtube.com/watch?v=12345678901'),'12345678901')
assert.equal(videoId('https://example.org/watch?v=12345678901'),'')
if(site.videoUrl)assert.ok(videoId(site.videoUrl),'Use a valid YouTube video URL')
if(site.cvFile)assert.ok(html.includes(site.cvFile))
for(const file of ['dist/admin/index.html','dist/admin/config.yml','dist/activity.svg','dist/activity.json','dist'+site.photo])assert.ok(existsSync(file),file)
for(const id of ['projects','skills','contact','activity','studio','project-list']) assert.ok(html.includes('id="'+id+'"'),id)
console.log('Passed project uniqueness, publishing links, filters, video, admin and page checks')
assert.equal((html.match(/class="architecture"/g)||[]).length,projects.filter(p=>p.architecture?.length).length)
