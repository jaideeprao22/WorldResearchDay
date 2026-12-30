import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {fixture} from './fixture.js';
import {LAUNCH} from '../lib/common.js';
import {store} from '../lib/db.js';
import {randomUUID} from 'node:crypto';

const executablePath=process.env.CHROMIUM_PATH||['/usr/bin/chromium','/usr/bin/google-chrome'].find(existsSync);
const browser=await chromium.launch({executablePath,headless:true});
const f=await fixture();
const {env,state,base,query}=f;
const db=store(query);
const issues=[];
const consoleErrors=[];
async function inspect(p,title) {
  await p.route('**/assets/axe.test.js',route=>route.fulfill({path:'node_modules/axe-core/axe.min.js',contentType:'text/javascript'}),{times:1});
  await p.addScriptTag({url:'/assets/axe.test.js'});
  const violations=await p.evaluate(async()=>{
    const r=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});
    return r.violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>n.target.join(' '))]);
  });
  if(violations.length) issues.push([title,violations]);
}
async function fit(p,title) {
  await p.evaluate(()=>document.fonts.ready);
  const width=await p.evaluate(()=>[document.documentElement.scrollWidth,window.innerWidth]);
  assert.ok(width[0]<=width[1],title+' overflows '+width);
}
async function newView(width,height) {
  const context=await browser.newContext({viewport:{width,height},reducedMotion:'reduce',permissions:['clipboard-read','clipboard-write']});
  const p=await context.newPage();
  p.setDefaultTimeout(6500);
  p.on('pageerror',error=>consoleErrors.push(error.message));
  p.on('response',async r=>{
    if (r.status()>=400 && r.url()!==base+'/submit' && r.status()!==404) console.log('HTTP issue',r.url(),r.status());
  });
  return p;
}
const click=async(p,text)=>p.getByRole('button',{name:text,exact:true}).first().click();
const body=p=>p.locator('body').innerText();
let user,owner;
try {
  state.now=LAUNCH-60000;
  user=await newView(390,844);
  owner=await newView(1440,900);
  await user.goto(base+'/');
  await fit(user,'Holding page');
  assert.match(await body(user),/Opens on 31 December 2026/);
  assert.equal(await user.locator('form').count(),0);
  assert.equal(await user.locator('video').count(),0);
  await inspect(user,'Holding page');
  await owner.goto(base+'/admin');
  await inspect(owner,'Login');
  await owner.fill('[name=password]',env.ADMIN_PASSWORD);
  await click(owner,'Sign in');
  await owner.getByText('Private preview',{exact:false}).first().waitFor();
  const cookie=(await owner.context().cookies()).find(c=>c.name==='__Host-wrd-admin');
  assert.ok(cookie?.httpOnly && cookie.secure && cookie.sameSite==='Strict');
  await owner.getByText('Private preview',{exact:false}).first().click();
  await owner.waitForSelector('#post-form',{state:'attached'});
  await user.reload();
  assert.doesNotMatch(await body(user),/Write your post/);
  console.log('Private preview isolated, password cookie secure');
  state.now=LAUNCH-450;
  await user.reload();
  assert.match(await body(user),/Opens on/);
  state.now=LAUNCH;
  await user.waitForSelector('#post-form',{state:'attached'});
  assert.equal(await user.locator('.hero .date-line').textContent(),'Celebrated every year on 31 Dec');
  console.log('Open tab switched from the notice at launch without a manual refresh');
  await inspect(user,'Mobile home');
  assert.ok(await user.evaluate(()=>document.documentElement.scrollHeight<4*innerHeight),
    'Collapsed home should fit in four phone screens');
  const form=user.locator('#post-form');
  assert.ok(await form.isHidden());
  assert.equal(await form.locator('input:checked').count(),0);
  await user.keyboard.press('Tab');
  assert.equal(await user.evaluate(()=>document.activeElement.textContent.trim()),'Skip to content');
  await user.keyboard.press('Tab');
  await user.keyboard.press('Tab');
  assert.equal(await user.evaluate(()=>document.activeElement.id),'menu');
  await user.keyboard.press('Enter');
  assert.equal(await user.locator('#menu').getAttribute('aria-expanded'),'true');
  await user.keyboard.press('Escape');
  assert.equal(await user.locator('#menu').getAttribute('aria-expanded'),'false');
  await user.locator('.hero a[href="/#write"]').click();
  await form.waitFor();
  assert.ok(!await user.isChecked('[name=nominated]'));
  await user.locator('.take-part summary').first().click();
  assert.ok(await form.isHidden());
  await user.locator('.ride-caption a').click();
  await user.locator('#examples').waitFor();
  assert.match(await body(user),/100 medical students/);
  await user.locator('#menu').click();
  await user.getByRole('link',{name:'Join in',exact:true}).click();
  await user.locator('#join').waitFor();
  const school=user.locator('#join details').nth(1);
  const indicator=()=>school.locator('summary').evaluate(s=>getComputedStyle(s,'::after').content);
  assert.match(await indicator(),/\+/);
  await school.locator('summary').click();
  assert.match(await indicator(),/−/);
  await user.locator('a[data-ask]').first().click();
  await user.waitForFunction(()=>document.activeElement.id==='question');
  await inspect(user,'Open post form');
  assert.ok(await user.isChecked('[name=nominated]'));
  const question='Would a morning walk change sleep quality?';
  const finding='I compared two walking routes.';
  await user.fill('#question',question);
  await user.fill('#finding',finding);
  await user.fill('[name=method]','I wrote the times down.');
  await user.fill('[name=first_name]','Mira');
  await user.selectOption('[name=country]','IN');
  await user.selectOption('[name=kind]','teacher');
  await click(user,'Copy the post');
  await user.getByText('Copied.',{exact:true}).waitFor();
  assert.match(await user.evaluate(()=>navigator.clipboard.readText()),/#WorldResearchDay/);
  assert.equal((await query('SELECT id FROM wrd_posts')).length,0);
  await click(user,'Send to the wall');
  assert.equal(await user.evaluate(()=>document.activeElement.name),'consent');
  await user.check('[name=consent]');
  await user.check('[name=age]');
  state.now+=4000;
  state.offline=true;
  await click(user,'Send to the wall');
  await user.getByText('Please try again later',{exact:true}).waitFor();
  assert.equal(await user.inputValue('#question'),question);
  assert.equal(await user.inputValue('#finding'),finding);
  assert.ok(await user.isChecked('[name=consent]'));
  state.offline=false;
  await click(user,'Send to the wall');
  await user.locator('#thanks').waitFor();
  await user.goto(base+'/wall');
  assert.match(await body(user),/Be the first to share/);
  await inspect(user,'Empty wall');
  await user.goto(base+'/vote');
  assert.match(await body(user),/Voting opens in January 2027/);
  await inspect(user,'Closed vote');
  console.log('Mobile keyboard, copy, required consent, outage retry, privacy and pending post passed');
  await owner.goto(base+'/admin');
  await inspect(owner,'Moderation');
  const item=owner.locator('.review-post').first();
  await item.locator('summary').first().click();
  await item.locator('[name=finding]').fill('I compared three walking routes.');
  await click(owner,'Save corrections');
  await owner.getByText('Changes saved.').waitFor();
  await click(owner,'Approve');
  await owner.getByText('Post approved.').waitFor();
  await user.goto(base+'/wall');
  assert.match(await body(user),/1 approved post/);
  assert.match(await body(user),/three walking routes/);
  await user.fill('[name=q]','three');
  await user.selectOption('[name=country]','IN');
  await user.selectOption('[name=kind]','teacher');
  await user.selectOption('[name=type]','question');
  await user.selectOption('[name=year]','2026');
  await click(user,'Search');
  await user.locator('article.post').waitFor();
  await user.getByLabel('Open this post').click();
  await user.waitForURL('**/wall/*');
  assert.equal(await user.locator('.share-items a').count(),3);
  const detail=user.url();
  await inspect(user,'Single post');
  await owner.goto(base+'/admin?tab=approved');
  await click(owner,'Hide');
  await owner.getByText('Post hidden.').waitFor();
  assert.equal((await user.goto(detail)).status(),404);
  assert.ok(!(await body(user)).includes(question));
  await owner.goto(base+'/admin?tab=hidden');
  await click(owner,'Restore');
  await owner.getByText('Post restored.').waitFor();
  assert.equal((await user.goto(detail)).status(),200);
  const downloadEvent=owner.waitForEvent('download');
  await owner.getByText('Download all posts as CSV').click();
  const download=await downloadEvent;
  assert.equal(download.suggestedFilename(),'world-research-day-posts.csv');
  await download.delete();
  console.log('Editing, approval, country/year/type/search filters, share links, withdrawal, restore and CSV passed');
  await owner.goto(base+'/admin?tab=questions');
  const plain='Can a morning walk help us sleep?';
  await owner.fill('[name=plain]',plain);
  await click(owner,'Add to shortlist');
  await owner.getByText('Shortlist updated.').waitFor();
  await inspect(owner,'Shortlist');
  await click(owner,'Open voting');
  await owner.getByText('Voting is open.').waitFor();
  await user.goto(base+'/vote');
  assert.match(await body(user),/Can a morning walk/);
  await inspect(user,'Open voting');
  await user.locator('input[type=radio]').check();
  await click(user,'Send my vote');
  await user.getByText('Thank you. Your vote has been counted.').waitFor();
  assert.equal(await user.locator('input[type=radio]').count(),0);
  await click(owner,'Close voting');
  await owner.getByText('Voting closed.').waitFor();
  await user.reload();
  assert.ok(!(await body(user)).includes(plain));
  await owner.check('[name=confirm]:visible');
  await click(owner,'Publish chosen question');
  await owner.getByText('Chosen question published.').waitFor();
  for(const step of ['ethics','running','result']){
    await owner.selectOption('select[name=step]',step);
    await owner.fill('[name=news]',step==='result'?'The two groups reported much the same sleep.':'Study update '+step);
    await click(owner,'Publish update');
    await owner.getByText('Study update published.').waitFor();
    await user.reload();
    assert.ok((await body(user)).includes(plain));
    assert.equal(await user.locator('.steps [aria-current=step]').count(),1);
  }
  await inspect(user,'Result');
  await owner.locator('.danger summary').click();
  await owner.locator('.danger [name=confirm]').check();
  await click(owner,'Delete permanently');
  await owner.getByText('Post deleted.').waitFor();
  await user.reload();
  assert.ok(!(await body(user)).includes(plain));
  assert.equal((await query('SELECT * FROM wrd_votes')).length,0);
  await click(owner,'Sign out');
  await owner.waitForSelector('input[type=password]');
  console.log('Shortlist, vote, counts, closure, winner, three updates, deletion of votes and posts, sign-out passed');
  for(let i=0;i<14;i++) {
    await db.add(randomUUID(),2026,{finding:'Local observation '+i,method:'',question:'',first_name:'',country:'GB',kind:'vendor',nominated:false,flags:''});
  }
  await query('UPDATE wrd_posts SET approved=true');
  await user.goto(base+'/wall');
  assert.equal(await user.locator('.post').count(),12);
  await user.locator('#load-more').click();
  await user.locator('#load-more').waitFor({state:'detached'});
  assert.equal(await user.locator('.post').count(),14);
  assert.equal(await user.locator('.year-group').count(),1);
  await inspect(user,'Populated wall');
  for(const path of ['/','/vote','/privacy','/declaration','/wall','/admin']) {
    await user.goto(base+path);
    for(const w of [320,360,390,430,600,768,880,1024,1280,1440]) {
      await user.setViewportSize({width:w,height:w>760?900:780});
      await fit(user,path+' at '+w);
      if(path==='/') assert.ok(await user.locator('.date-line').evaluate(el=>
        el.clientHeight<=Math.ceil(parseFloat(getComputedStyle(el).lineHeight))
      ),'Annual date wrapped at '+w);
    }
    if (['/','/privacy','/declaration'].includes(path)) await inspect(user,path);
  }
  console.log('Load more and 60 responsive page checks passed');
  const ride=await newView(390,844);
  ride.setDefaultTimeout(14000);
  await ride.goto(base+'/#about');
  const scene=ride.locator('.journey canvas');
  const playing=ride.locator('.movie-control.playing');
  const sample=()=>scene.evaluate(c=>{
    const data=c.getContext('2d').getImageData(650,490,555,434).data;
    let count=0;
    for(let i=0;i<data.length;i+=4) {
      if(data[i+3]===255 && data[i]+data[i+1]+data[i+2]===0)count++;
    }
    return count;
  });
  await ride.locator('.movie-control').waitFor();
  await ride.locator('.journey img').evaluate(img=>img.decode());
  assert.equal(await ride.locator('.sky img,video').count(),0);
  const still=await sample();
  await ride.waitForTimeout(250);
  assert.ok(still>0 && await sample()===still,'Reduced motion draws a stationary cyclist');
  await click(ride,'Play the ride');
  await playing.waitFor();
  await ride.waitForTimeout(450);
  assert.notEqual(await sample(),still);
  await click(ride,'Pause the ride');
  await playing.waitFor({state:'hidden'});
  const frozen=await sample();
  await ride.waitForTimeout(280);
  assert.equal(await sample(),frozen);
  const loop=await scene.evaluate(async c=>{
    const {renderer}=await import('/assets/ride.js?v=9');
    const {DURATION}=await import('/assets/cyclist.js?v=8');
    const draw=renderer(c,document.querySelector('.journey img'));
    // Sample the left slope away from the rider, the trail and the stars.
    const veil=()=>c.getContext('2d').getImageData(30,440,210,75).data;
    draw(0);
    const start=c.toDataURL();
    const first=veil();
    draw(DURATION/4);
    const next=veil();
    draw(DURATION);
    return {
      seamless:start===c.toDataURL(),
      drifts:first.some((value,i)=>Math.abs(value-next[i])>2),
      translucent:first.every((value,i)=>i%4!==3 || value>0 && value<255)
    };
  });
  assert.ok(loop.seamless,'The entire scene repeats without a cut');
  assert.ok(loop.drifts && loop.translucent,'The slope is visible through moving mist');
  // A fresh document clears the manual pause from the previous check.
  await ride.goto(base+'/?view=home');
  await ride.emulateMedia({reducedMotion:'no-preference'});
  if (await ride.evaluate(()=>!!document.createElement('canvas').getContext('webgl'))) {
    const globe=ride.locator('canvas.earth');
    const angle=()=>globe.evaluate(canvas=>{
      const gl=canvas.getContext('webgl');
      const program=gl.getParameter(gl.CURRENT_PROGRAM);
      return gl.getUniform(program,gl.getUniformLocation(program,'turn'));
    });
    await globe.waitFor();
    const initial=await angle();
    await ride.waitForTimeout(450);
    assert.notEqual(await angle(),initial,'The Earth rotates on its own');
    await click(ride,'Pause motion');
    const paused=await angle();
    await ride.waitForTimeout(300);
    assert.equal(await angle(),paused);
    await click(ride,'Play motion');
    await ride.waitForTimeout(450);
    assert.notEqual(await angle(),paused);
    await click(ride,'Pause motion');
    console.log('Earth rotation, pause and resume passed');
  }
  await ride.setViewportSize({width:915,height:360});
  await scene.evaluate(el=>el.scrollIntoView({behavior:'instant',block:'start'}));
  await playing.waitFor();
  assert.ok(await scene.evaluate(c=>c.clientHeight===innerHeight && c.clientWidth===innerWidth));
  await ride.waitForTimeout(1450);
  const close=await sample();
  await ride.waitForTimeout(1100);
  const further=await sample();
  assert.ok(close>further && further>0,'The cyclist starts automatically, then recedes');
  if(await ride.evaluate(()=>document.fullscreenEnabled)) {
    await click(ride,'Enter fullscreen');
    await ride.waitForFunction(()=>document.fullscreenElement?.classList.contains('journey'));
    assert.ok(await ride.locator('.ride-caption').isHidden());
    await click(ride,'Exit fullscreen');
    await ride.waitForFunction(()=>!document.fullscreenElement);
  }
  await ride.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  await playing.waitFor({state:'hidden'});
  await ride.close();
  console.log('Reduced motion, phone playback, landscape autoplay, fullscreen, loop and pause on scroll passed');
  const simple=await browser.newPage({javaScriptEnabled:false,viewport:{width:360,height:740}});
  simple.setDefaultTimeout(12000);
  await simple.goto(base+'/#write');
  assert.ok(await simple.locator('.movie-control').isHidden());
  assert.equal(await simple.locator('.journey video').count(),0);
  assert.ok(await simple.locator('.journey img').isVisible());
  await simple.fill('#question','How much time do we spend walking?');
  await simple.selectOption('[name=country]','IN');
  await simple.selectOption('[name=kind]','other');
  await simple.check('[name=consent]');
  await simple.check('[name=age]');
  state.now+=4000;
  state.offline=true;
  await click(simple,'Send to the wall');
  await simple.getByText('Please try again later',{exact:true}).waitFor();
  assert.equal(await simple.inputValue('#question'),'How much time do we spend walking?');
  assert.equal(await simple.inputValue('[name=kind]'),'other');
  state.offline=false;
  await click(simple,'Send to the wall');
  await simple.getByText('Thank you. Your post will appear after it is checked.').waitFor();
  await simple.close();
  console.log('Draft recovery and retry with scripting disabled passed');
  assert.deepEqual(issues,[]);
  assert.deepEqual(consoleErrors,[]);
  console.log('Automated WCAG checks passed with no script errors');
} catch(error) {
  console.error(error.message.replaceAll(env.ADMIN_PASSWORD,'[hidden]'));
  console.error('Accessibility checks',JSON.stringify(issues));
  if (user && owner) {
    console.error('User',user.url(),(await body(user)).slice(-550));
    console.error('Admin',owner.url(),(await body(owner)).slice(0,450));
  }
  process.exitCode=1;
} finally {
  await browser.close();
  await f.close();
  console.log('Local test records removed and verified.');
}
