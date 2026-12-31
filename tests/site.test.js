import test,{after,before,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {posture,DURATION} from '../public/assets/cyclist.js';
import {fixture,setupSQL} from './fixture.js';
import {address} from '../lib/app.js';
import {postbase,store} from '../lib/db.js';
import {LAUNCH,calendar,validID,csv,html,validatePost,publicLine} from '../lib/common.js';

let f, db;
before(async()=>{ f=await fixture(); db=store(f.query); });
beforeEach(async()=>{
  f.state.now=LAUNCH+1000;
  f.state.offline=false;
  await f.pg.exec('DELETE FROM wrd_votes;DELETE FROM wrd_ballots;DELETE FROM wrd_posts;DELETE FROM wrd_limits;');
});
after(async()=>{await f?.close()});

const basePost={finding:'',method:'',question:'A question about sleep?',first_name:'',country:'IN',kind:'student',nominated:true,flags:''};
const requestData={...basePost,nominated:'yes',consent:'yes',age:'yes'};
async function create(p={},year=2026) {
  const id=randomUUID();
  await db.add(id,year,{...basePost,...p});
  return id;
}
async function approved(p={},year=2026) {
  const id=await create(p,year);
  await db.moderate(id,'approve');
  return id;
}
function browser() {
  const cookies={};
  return async function send(path,{data,headers={},json=false}={}) {
    const r=await fetch(f.base+path,{
      method:data?'POST':'GET',redirect:'manual',
      headers:{...(data?{origin:f.base}:{}),
        ...(json?{'Content-Type':'application/json','Accept':'application/json'}:{}),
        cookie:Object.entries(cookies).map(([k,v])=>k+'='+v).join('; '),...headers},
      body:data?json?JSON.stringify(data):new URLSearchParams(data):undefined
    });
    for (const part of r.headers.getSetCookie()) {
      const [k,v]=part.split(';')[0].split('=');
      cookies[k]=v;
    }
    return {status:r.status,headers:r.headers,body:await r.text()};
  };
}
const field=(s,name)=>s.match(new RegExp('name="'+name+'" value="([^"]+)"'))?.[1];

test('Setup script can be run twice without changing posts',async()=>{
  const id=await approved();
  await f.pg.exec(setupSQL);
  assert.equal((await db.post(id)).id,id);
});

test('Midnight in India gates the site, posting routes, canonical links, share image and crawlers',async()=>{
  assert.equal(new Date(LAUNCH).toISOString(),'2026-12-30T18:30:00.000Z');
  const read=browser();
  f.state.now=LAUNCH-1;
  for(const route of ['/','/wall','/vote','/privacy','/declaration','/wall/'+randomUUID(),'/share.jpg','/unknown']) {
    const r=await read(route);
    assert.equal(r.status,200);
    assert.match(r.body,/Opens on <time/);
    assert.doesNotMatch(r.body,/post-form|Research Wall|shortlist|doi.org/);
    assert.match(r.headers.get('x-robots-tag'),/noindex/);
    assert.match(r.headers.get('cache-control'),/no-store/);
  }
  assert.equal((await read('/submit',{data:{}})).status,403);
  assert.match((await read('/robots.txt')).body,/Disallow: \/\n/);
  assert.doesNotMatch((await read('/sitemap.xml')).body,/<loc>/);
  f.state.now=LAUNCH;
  for (const route of ['/','/wall','/vote','/privacy','/declaration']) {
    const r=await read(route);
    assert.equal(r.status,200);
    assert.doesNotMatch(r.body,/Opens on <time/);
    assert.ok(r.body.includes('https://worldresearchday.org'+route));
    assert.equal(r.headers.get('x-robots-tag'),null);
    assert.ok(![f.env.ADMIN_PASSWORD,f.env.POSTBASE_PROJECT_ID,f.env.POSTBASE_SERVICE_KEY].some(s=>r.body.includes(s)));
  }
  assert.match((await read('/robots.txt')).body,/Sitemap: https:\/\/worldresearchday\.org\/sitemap.xml/);
  assert.equal((await read('/sitemap.xml')).body.match(/<loc>/g).length,5);
  assert.equal((await read('/share.jpg')).headers.get('content-type'),'image/jpeg');
  assert.equal((await read('/private')).status,404);
});

test('The revised declaration is linked, with the corrected example and ten sources',async()=>{
  const read=browser();
  const home=(await read('/')).body;
  const declaration=(await read('/declaration')).body;
  assert.match(home,/100 medical students in Telangana/);
  assert.doesNotMatch(home,/does teaching students/);
  assert.equal(declaration.match(/<li id="source-/g).length,10);
  for(const source of ['10.5281/zenodo.25782548','10.1186/s13063-021-05984-1','10.7759/cureus.110631','MNR Medical College &amp; Hospital','MBBS, MD Community Medicine','Clinoble Innovations','0009-0003-7421-8280']) assert.ok(declaration.includes(source));
  assert.ok(home.includes("Consider this for the People's Question"));
  assert.ok(home.includes("I agree that my post can be shown publicly on this website"));
  assert.ok(home.includes("I am 18 or older, or a parent or teacher is posting with me"));
});

test('The two scenes fit the byte budget without video files or the old globe picture',async()=>{
  const home=(await browser()('/')).body;
  assert.match(home,/class="ride"/);
  assert.doesNotMatch(home,/<video|\.mp4|\/assets\/sky(-small)?\.webp/);
  async function total(files){
    let bytes=0;
    for(const file of files) {
      const r=await fetch(f.base+'/assets/'+file);
      assert.equal(r.status,200,file);
      bytes+=(await r.arrayBuffer()).byteLength;
    }
    return bytes;
  }
  const ride=await total(['ride.js','cyclist.js','silver-pass.webp']);
  const globe=await total(['earth.js','night.js','clouds.webp','lights.webp','stars.svg']);
  assert.ok(ride<500000);
  assert.ok(ride+globe<1000000);
});

test('The cyclist only travels forward and leaves the view before the wrap',()=>{
  const start=posture(0);
  assert.ok(start.z<0);
  let previous=start.z;
  for(let frame=1;frame<Math.round(30*DURATION);frame++){
    const m=posture(frame/30);
    assert.ok(m.z>previous);
    previous=m.z;
    const a=m.limbs[0].pedal,b=m.limbs[1].pedal;
    assert.ok(Math.abs(Math.hypot(a[1]-b[1],a[2]-b[2])-.34)<.00001);
  }
  assert.equal(posture(DURATION-.01).opacity,0);
  assert.deepEqual(posture(DURATION).bones,start.bones);
  const size=t=>{
    const m=posture(t);
    return m.at([0,0,0])[1]-m.at(m.head)[1];
  };
  assert.ok(size(2)>240 && size(15)<20);
});

test('Annual archives use the Indian calendar, keeping the December vote available into January',()=>{
  assert.deepEqual(calendar(Date.parse('2026-12-31T18:29:59Z')),{year:2026,season:2026,years:[2026]});
  assert.deepEqual(calendar(Date.parse('2026-12-31T18:30:00Z')),{year:2027,season:2026,years:[2027,2026]});
  assert.equal(calendar(Date.parse('2027-12-01T00:00:00+05:30')).season,2027);
  assert.equal(address({SITE_URL:'https://worldresearchday.org/'}),'https://worldresearchday.org');
  assert.equal(address({VERCEL_PROJECT_PRODUCTION_URL:'example.test'}),'https://worldresearchday.org');
});

test('Admin preview, signout, session expiry and server checks',async()=>{
  f.state.now=LAUNCH-500;
  const send=browser();
  assert.equal((await send('/admin/posts.csv')).status,403);
  assert.equal((await send('/admin/change',{data:{action:'open'}})).status,403);
  const r=await send('/admin/login',{data:{password:f.env.ADMIN_PASSWORD}});
  assert.equal(r.status,303);
  assert.match(r.headers.get('set-cookie'),/HttpOnly; Secure; SameSite=Strict/);
  assert.match((await send('/')).body,/Private admin view/);
  assert.doesNotMatch((await browser()('/')).body,/Private admin view/);
  assert.equal((await send('/admin/logout',{data:{csrf:'unknown'}})).status,403);
  const csrf=field((await send('/admin')).body,'csrf');
  assert.ok(csrf);
  assert.equal((await send('/admin/logout',{data:{csrf},headers:{origin:'https://example.test'}})).status,403);
  assert.match((await send('/admin?tab=setup')).body,/CREATE TABLE IF NOT EXISTS wrd_votes/);
  assert.equal((await send('/admin/logout',{data:{csrf}})).status,303);
  assert.equal((await send('/admin/posts.csv')).status,403);
  await send('/admin/login',{data:{password:f.env.ADMIN_PASSWORD}});
  f.state.now+=8*3600*1000;
  assert.equal((await send('/admin/posts.csv')).status,403);
});

test('Repeated incorrect passwords are limited without storing the network address',async()=>{
  const headers={'x-vercel-forwarded-for':'192.0.2.12'};
  const send=browser();
  for (let i=0;i<6;i++) {
    const r=await send('/admin/login',{data:{password:randomUUID()},headers});
    assert.equal(r.status,i===5?429:401);
    assert.ok(!r.headers.get('set-cookie'));
  }
  const rows=await f.query('SELECT * FROM wrd_limits');
  assert.ok(rows.length);
  assert.ok(!JSON.stringify(rows).includes(headers['x-vercel-forwarded-for']));
  f.state.now+=16*60000;
  assert.equal((await send('/admin/login',{data:{password:f.env.ADMIN_PASSWORD},headers})).status,303);
});

test('A protected setup link returns to the SQL box after sign-in',async()=>{
  const read=browser();
  const locked=await read('/admin?tab=setup');
  assert.match(locked.body,/action="\/admin\/login\?tab=setup"/);
  assert.doesNotMatch(locked.body,/CREATE TABLE/);
  const data={password:f.env.ADMIN_PASSWORD};
  const login=await read('/admin/login?tab=setup',{data});
  assert.equal(login.headers.get('location'),'/admin?tab=setup');
  const setup=await read(login.headers.get('location'));
  assert.match(setup.body,/CREATE TABLE IF NOT EXISTS wrd_votes/);
  const unlisted=await browser()('/admin/login?tab=unlisted',{data});
  assert.equal(unlisted.headers.get('location'),'/admin');
});

test('Form enforces consent, nomination, length, privacy, start time, honeypot, browser limit and retries',async()=>{
  const send=browser();
  const payload={...requestData,ticket:field((await send('/')).body,'ticket')};
  const post=changes=>send('/submit',{data:{...payload,...changes},json:true});
  assert.equal((await post({})).status,429);
  f.state.now+=3000;
  for(const changes of [{age:'no'},{consent:''},{kind:'unknown'},{website:'filled'},{finding:'',question:'   '},
    {question:'a'.repeat(401)},{method:'a'.repeat(401)},{finding:'a'.repeat(401)},
    {country:'undefined'},{first_name:'Two Words'},{question:'',finding:'A single finding'}]) {
    assert.equal((await post(changes)).status,400);
  }
  assert.equal((await post({ticket:'invalid'})).status,403);
  const response=await post({question:'a'.repeat(400)});
  assert.equal(response.status,201);
  assert.equal(JSON.parse(response.body).message,'Thank you. Your post will appear after it is checked.');
  assert.equal((await post({question:'a'.repeat(400)})).status,201);
  assert.equal((await queryAll()).length,1);
  assert.deepEqual(await db.stats(),{posts:0,countries:0});
  for(let i=0;i<3;i++){
    const ticket=field((await send('/')).body,'ticket');
    f.state.now+=3200;
    const x=await post({ticket,nominated:'',question:'',finding:'Finding alone'});
    assert.equal(x.status,i===2?429:201);
  }
  async function queryAll(){return f.query('SELECT * FROM wrd_posts')}
});

test('Database outage never takes down the homepage or announces false counts',async()=>{
  f.state.offline=true;
  const send=browser();
  const r=await send('/');
  const ticket=field(r.body,'ticket');
  assert.equal(r.status,200);
  f.state.now+=4000;
  const data={ticket,...requestData};
  const response=await send('/submit',{data,json:true});
  assert.equal(response.status,503);
  assert.equal(JSON.parse(response.body).message,'Please try again later');
  const wall=await send('/wall');
  assert.equal(wall.status,503);
  assert.doesNotMatch(wall.body,/Be the first|0 approved posts/);
  f.state.offline=false;
  assert.equal((await send('/submit',{data,json:true})).status,201);
});

test('Public posts escape text and withhold nominations, contact information and review flags',async()=>{
  const p=validatePost({...requestData,finding:'<b>notes</b> user@example.org +1 212-555-0192 http://example.org a patient with symptoms'});
  for(const flag of ['Email','Phone','Link','patient']) assert.ok(p.flags.includes(flag));
  assert.doesNotMatch(p.finding,/example.org|555-0192/);
  const id=await create(p);
  const read=browser();
  assert.equal((await read('/wall/'+id)).status,404);
  await db.moderate(id,'approve');
  const r=await read('/wall/'+id);
  assert.ok(r.body.includes('&lt;b&gt;notes&lt;/b&gt;'));
  assert.doesNotMatch(r.body,/Check for patient|nominated|<b>notes/);
  assert.equal(html('A & B'), 'A &amp; B');
  assert.throws(()=>publicLine('See example.org'));
  assert.throws(()=>publicLine('Two\nlines'));
  await db.moderate(id,'hide');
  assert.equal((await read('/wall/'+id)).status,404);
  await db.moderate(id,'restore');
  assert.equal((await read('/wall/'+id)).status,200);
});

test('Search, yearly archive and filters only include approved posts, sorted most recent first',async()=>{
  const first=await approved({finding:'Rain by the river',country:'GB'});
  await f.query("UPDATE wrd_posts SET created_at='2026-12-31T07:00:00Z' WHERE id=$1",[first]);
  const second=await approved({finding:'A result!',question:'',nominated:false,kind:'vendor'},2027);
  await f.query("UPDATE wrd_posts SET created_at='2027-12-31T09:00:00Z' WHERE id=$1",[second]);
  await create({finding:'An unapproved observation',country:'US'});
  assert.deepEqual(await db.stats(),{posts:2,countries:2});
  assert.deepEqual((await db.wall({})).map(x=>x.id),[second,first]);
  for(const filters of [{type:'question'},{year:2026},{kind:'student'},{country:'GB'},{q:'RiVeR'}]){
    assert.deepEqual((await db.wall(filters)).map(x=>x.id),[first]);
  }
  assert.deepEqual(await db.wall({q:'%'}),[]);
  assert.deepEqual((await db.wall({country:'IN',type:'finding',year:2027})).map(x=>x.id),[second]);
  f.state.now=Date.parse('2027-12-31T12:00:00Z');
  assert.equal((await browser()('/wall')).body.match(/class="year-group"/g).length,2);
  assert.equal((await db.adminList('questions',2026,0)).length,2);
});

test('Five slots, plain wording, no early access, one vote, no late vote, only the top choice and public progress',async()=>{
  const ids=[];
  const read=browser();
  for(let n=0;n<6;n++){
    const id=await approved({question:'Question '+n+'?'});
    ids.push(id);
    if(n<5) await db.shortlist(2026,id,'Version '+n+'?');
    else await assert.rejects(db.shortlist(2026,id,'Sixth?'),{status:409});
  }
  assert.equal((await db.ballot(2026,true)).items.length,5);
  await db.shortlist(2026,ids[4],'');
  await db.shortlist(2026,ids[5],'Replacement?');
  const notNominated=await approved({nominated:false});
  await assert.rejects(db.shortlist(2026,notNominated,'Must not appear'),{status:409});
  assert.doesNotMatch((await read('/vote')).body,/Version 1/);
  await assert.rejects(db.vote(2026,ids[0],'before'),{status:409});
  await db.voting(2026,true);
  const votePage=await read('/vote');
  assert.equal(votePage.body.match(/type="radio"/g).length,5);
  assert.doesNotMatch(votePage.body,/Question 1\?|Version 4|first_name/);
  const submit=id=>read('/vote',{data:{id,edition:2026}});
  assert.equal((await submit(ids[4])).status,409);
  assert.equal((await submit(ids[0])).status,303);
  assert.equal((await submit(ids[1])).status,409);
  await db.vote(2026,ids[0],'second');
  await db.vote(2026,ids[1],'third');
  assert.equal((await db.ballot(2026)).total,3);
  await db.voting(2026,false);
  const december=(await read('/vote')).body;
  assert.doesNotMatch(december,/Version 1/);
  assert.match(december,/Voting opens in January 2027/);
  f.state.now=Date.parse('2027-01-25T12:00:00Z');
  const january=(await read('/vote')).body;
  assert.doesNotMatch(january,/Version 1/);
  assert.match(january,/Voting has closed/);
  await assert.rejects(db.vote(2026,ids[2],'late'),{status:409});
  await assert.rejects(db.shortlist(2026,ids[0],'Changed after votes'),{status:409});
  await assert.rejects(db.choose(2026,ids[1]),{status:409});
  await db.choose(2026,ids[0]);
  await db.progress(2026,ids[0],'result','Study result text');
  const result=(await read('/vote')).body;
  assert.match(result,/Version 0/);
  assert.match(result,/Study result text/);
  assert.doesNotMatch(result,/Version 1/);
  f.state.now=Date.parse('2027-12-31T00:01:00+05:30');
  const nextDay=(await read('/vote')).body;
  assert.match(nextDay,/Voting opens in January 2028/);
  assert.match(nextDay,/Study result text/);
  assert.doesNotMatch(nextDay,/Version 1/);
  assert.doesNotMatch((await read('/vote?year=2027')).body,/Study result text/);
  assert.match((await read('/vote?year=2026')).body,/Study result text/);
  await db.moderate(ids[0],'hide');
  assert.doesNotMatch((await read('/vote')).body,/Study result text|Version 0/);
  await db.moderate(ids[0],'delete');
  assert.equal((await f.query('SELECT * FROM wrd_votes')).length,1);
});

test('An open ballot pauses if a shortlisted post is hidden and one ballot can be open at a time',async()=>{
  const first=await approved();
  const second=await approved({},2027);
  await db.shortlist(2026,first,'First year?');
  await db.shortlist(2027,second,'Second year?');
  await db.voting(2026,true);
  await assert.rejects(db.voting(2027,true),{status:409});
  await db.moderate(first,'hide');
  assert.equal((await db.ballot(2026)).state,'closed');
  assert.equal((await db.ballot(2026)).items.length,0);
  await db.voting(2027,true);
  assert.equal(await db.activeYear(2026),2027);
  await db.moderate(second,'delete');
  assert.equal((await db.ballot(2027)).state,'closed');
});

test('CSV is Excel-friendly, including leading spaces and embedded quotes or newlines',()=>{
  const dangerous=['=1','+1','-1','@sum',' \t=1','\t1','＝1','\r\n1'];
  const data=csv(dangerous.map(finding=>({...basePost,finding,method:'x"y\nz',created_at:LAUNCH})));
  assert.equal(data[0],'\ufeff');
  for(const text of dangerous) assert.ok(data.includes(`"'${text}"`));
  assert.match(data,/x""y\nz/);
});

test('Postbase client sends parameters only to the configured backend and hides failures',async()=>{
  const run=postbase(f.env,async (url,init)=>{
    assert.equal(url,'https://db.clinoble.com/api/db/sql');
    assert.ok(init.headers.Authorization==='Bearer '+f.env.POSTBASE_SERVICE_KEY);
    assert.ok(init.headers['X-Project-Id']===f.env.POSTBASE_PROJECT_ID);
    assert.equal(init.redirect,'error');
    const {query,params}=JSON.parse(init.body);
    assert.doesNotMatch(query,/O'Malley/);
    assert.deepEqual(params,["O'Malley"]);
    return Response.json({data:[{ok:true}]});
  });
  assert.ok((await run('SELECT $1',["O'Malley"]))[0].ok);
  assert.equal(postbase({}),null);
  const failing=postbase(f.env,async()=>Response.json({error:'internal detail'}, {status:500}));
  await assert.rejects(failing('SELECT 1'),/Postbase request failed/);
  assert.equal(validID(randomUUID()),true);
});
test('The pre-launch readiness check returns no data and creates no records',async()=>{
  f.state.now=LAUNCH-1;
  const response=await fetch(f.base+'/health',{method:'HEAD'});
  assert.equal(response.status,204);
  assert.equal(response.headers.get('x-wrd-check'),'ready');
  assert.equal(await response.text(),'');
  assert.match((await browser()('/health')).body,/Opens on/);
  for(const name of ['wrd_posts','wrd_ballots','wrd_votes','wrd_limits']) {
    assert.deepEqual(await f.query('SELECT * FROM '+name),[]);
  }
});
test('A form sent without JavaScript preserves the draft during an outage and allows retry',async()=>{
  const send=browser();
  const ticket=field((await send('/')).body,'ticket');
  f.state.now+=3500;
  f.state.offline=true;
  const data={...requestData,ticket,finding:'Plain <text> and content',first_name:'Mira'};
  const r=await send('/submit',{data});
  assert.equal(r.status,503);
  assert.match(r.body,/Please try again later/);
  assert.match(r.body,/Plain &lt;text&gt; and content/);
  assert.ok(!r.body.includes('Plain <text>'));
  assert.match(r.body,/name="consent" value="yes" checked required/);
  assert.match(r.body,/value="IN" selected/);
  assert.equal(field(r.body,'ticket'),ticket);
  f.state.offline=false;
  assert.equal((await send('/submit',{data})).status,201);
  assert.equal((await db.all()).length,1);
});
