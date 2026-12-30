import {readFileSync} from 'node:fs';
import {html as h,STEPS,check,yearFrom,publicLine,validID,validatePost} from './common.js';
import {page,brand,icon,notice,hidden,field,options} from './frame.js';
import {profile} from './home.js';
import {postBody,postMeta,countVotes,progress} from './community.js';
import {ADMIN_PAGE} from './db.js';

const tabs={pending:'Pending',approved:'Approved',hidden:'Hidden',flagged:'Flagged',all:'All posts',questions:"People's Question",setup:'Setup'};
const messages={approve:'Post approved.',hide:'Post hidden.',restore:'Post restored.',delete:'Post deleted.',edit:'Changes saved.',shortlist:'Shortlist updated.',remove:'Removed from shortlist.',open:'Voting is open.',close:'Voting closed.',choose:'Chosen question published.',progress:'Study update published.'};

export function loginPage(ctx,error='') {
  const tab=ctx.query.get('tab');
  return page(ctx,'Sign in',`<div class="sign-in">
    ${brand}<section class="panel">
    <p class="overline">${icon('lock',15)} Private area</p><h1>Admin sign in</h1>
    ${error?notice(error,'error'):''}
    <form action="/admin/login${Object.hasOwn(tabs,tab)?'?tab='+tab:''}" method="post">
      <input type="text" name="username" value="admin" hidden autocomplete="username">
      <label class="field">Password<input type="password" name="password" required maxlength="512" autocomplete="current-password"></label>
      <button type="submit" class="btn light wide">Sign in ${icon('right')}</button>
    </form></section><a href="/">Back to the home page</a>
  </div>`,{bare:true,noindex:true,bodyClass:'admin'});
}

export function signedInPage(ctx) {
  const tab=ctx.query.get('tab');
  return Object.hasOwn(tabs,tab)?'/admin?tab='+tab:'/admin';
}

function state(input,ctx) {
  const tab=Object.hasOwn(tabs,input.tab)?input.tab:'pending';
  const year=yearFrom(input.year,ctx,tab==='questions'?ctx.season:ctx.year);
  const n=Number(input.page);
  const index=Number.isSafeInteger(n)&&n>0&&n<100000?n:0;
  return {tab,year,index};
}
function uri(view,extra='') {
  return '/admin?tab='+view.tab+'&year='+view.year+'&page='+view.index+extra;
}
function form(v,action,id,body,cls='') {
  return `<form action="/admin/change" method="post" class="${cls}">
    ${hidden('csrf',v.csrf)}${hidden('tab',v.tab)}${hidden('year',v.year)}${hidden('page',v.index)}
    ${hidden('action',action)}${id?hidden('id',id):''}${body}
  </form>`;
}
function button(v,action,id,label,cls='') {
  return form(v,action,id,`<button class="btn small ${cls}" type="submit">${label}</button>`);
}
function renderPost(v,p,b) {
  const status=p.hidden?'Hidden':p.approved?'Approved':'Pending';
  const locked=b && (b.state==='open'||b.chosen||b.total>0);
  const candidate = b && p.nominated && !p.hidden && p.approved;
  const name='post-'+p.id;
  return `<article class="panel review-post" id="${h(name)}">
    <div class="card-top">${postMeta(p)}<p class="badge">${status}</p></div>
    ${p.flags?notice('Review before sharing — '+p.flags,'warn'):''}
    ${postBody(p)}
    ${p.nominated?'<p class="hint">For the People’s Question' + (p.slot?' · Shortlisted':'') + '</p>':''}
    <div class="actions">
    ${p.hidden?button(v,'restore',p.id,'Restore'):(!p.approved?button(v,'approve',p.id,'Approve','light'):'')+ button(v,'hide',p.id,'Hide')}
    ${p.approved&&!p.hidden?`<a class="textlink" href="/wall/${h(p.id)}">View post ${icon('external',14)}</a>`:''}
    </div>
    ${!candidate?'':locked? (p.slot?'<p class="hint">On the shortlist — '+h(p.plain)+'</p>':'') :
      form(v,'shortlist',p.id,`<label class="field">One-line version for the vote<input type="text" name="plain" maxlength="200" required value="${h(p.plain||p.question.slice(0,200))}"></label>
        <button type="submit" class="btn small light">${p.slot?'Update wording':'Add to shortlist'}</button>`,'plain-form')}
    ${b&&!p.approved&&!p.hidden?'<p class="hint">Approve the post to add it to the shortlist.</p>':''}
    <details><summary>Correct typing mistakes</summary>
      ${form(v,'edit',p.id,field('finding','Finding',p.finding)+field('method','How they found it',p.method,2)+field('question','Question',p.question)+profile(p)+
        '<button class="btn small light">Save corrections</button>','edit-form')}
    </details>
    <details class="danger"><summary>Delete post</summary>
    ${form(v,'delete',p.id,`<label class="tick"><input type="checkbox" value="yes" name="confirm" required><span>Permanently delete this post${p.slot?' and its votes':''}. This cannot be undone.</span></label>
      <button class="btn small danger">Delete permanently</button>`)}
    </details>
  </article>`;
}

function shortlist(v,b) {
  const locked = b.state==='open'||b.chosen||b.total>0;
  const entries = b.items.map(x=>`<div class="candidate">
    <div><strong>${h(x.plain)}</strong><p class="hint">${countVotes(x.votes)}${x.hidden?' · Post hidden':''}</p></div>
    ${locked?'':button(v,'remove',x.id,'Remove')}
    ${!x.hidden&&b.state==='closed'&&!b.chosen&&b.total>0&&Number(x.votes)===b.highest?
      form(v,'choose',x.id,`<label class="tick"><input type="checkbox" name="confirm" required value="yes">Confirm the public choice</label><button type="submit" class="btn small light">Publish chosen question</button>`):''}
    </div>`).join('');
  return `<section class="panel manage-vote"><p class="overline">${b.edition} · ${b.items.length} of 5 places filled</p>
    <h2>Shortlist and voting</h2>
    <p class="hint">Check every question for safety. Approve it, then give it a short, clear version below. Open voting when the list is ready. After the first vote, the list and wording are locked.</p>
    ${entries||'<p>There are no shortlisted questions yet.</p>'}
    ${b.items.length && !b.chosen ? `<div class="actions">
      ${b.state==='open'?button(v,'close',null,'Close voting','light'):button(v,'open',null,'Open voting','light')}
      <a class="textlink" href="/vote?year=${v.year}">View vote ${icon('right')}</a></div>
      <p class="hint">Hiding or deleting a shortlisted post pauses an open vote. Restore a hidden post before reopening.</p>`:''}
    ${b.chosen?`${progress(b)}
      ${b.chosen.hidden?notice('The chosen post is hidden. Restore it to show progress again.','warn'):''}
      ${form(v,'progress',b.chosen.id,`<label class="field">Study stage<select name="step">${options(STEPS,b.step)}</select></label>
        ${field('news','Public update or result',b.news,4)}
        <button class="btn light small">Publish update</button>`,'edit-form')}`:''}
  </section>`;
}

function setup(ctx) {
  const script = readFileSync(new URL('./setup.sql',import.meta.url),'utf8');
  return `<section class="panel setup"><h2>Connect Postbase</h2>
   <p>Use a dedicated project at <a href="https://db.clinoble.com/dashboard" target="_blank" rel="noopener">db.clinoble.com</a>. Open its SQL Editor, choose New query, paste this entire box, then choose Run.</p>
   <label class="field">Table setup SQL<textarea id="sql" readonly rows="10" spellcheck="false">${h(script)}</textarea></label>
   <button type="button" class="btn light small" data-sql>Copy SQL</button><span role="status" id="sql-status"></span>
   <h3>Vercel settings</h3>
   <p>In the World Research Day project, open Settings → Environment Variables. Keep <code>ADMIN_PASSWORD</code> private. Under Production, set <code>POSTBASE_PROJECT_ID</code> and <code>POSTBASE_SERVICE_KEY</code> from your Postbase API Keys page. Use the service role key. Never put these values in your website or in a message.</p>
   <p>To change the public address later, set <code>SITE_URL</code> to the full secure address, with no path. Redeploy after changing settings. Sign in again and check the Pending tab.</p>
   <p>${ctx.db.ready?'Both database settings are present.':'The database settings are still missing.'}</p></section>`;
}

export async function adminPage(ctx,error='',status=200) {
  const v = {...state(Object.fromEntries(ctx.query),ctx),csrf:ctx.auth.csrf};
  const saved=ctx.query.get('saved');
  let content = '';
  if (v.tab==='setup') content=setup(ctx);
  else {
    try {
      const [posts,b]=await Promise.all([ctx.db.adminList(v.tab,v.year,v.index),v.tab==='questions'?ctx.db.ballot(v.year,true):null]);
      if (b) content+=`<nav aria-label="Question years" class="tabs">${ctx.years.map(y=>`<a href="/admin?tab=questions&amp;year=${y}"${y===v.year?' aria-current="page"':''}>${y}</a>`).join('')}</nav>${shortlist(v,b)}<h2>Questions sent for consideration</h2>`;
      content+=`<div class="admin-list">${posts.slice(0,ADMIN_PAGE).map(p=>renderPost(v,p,b)).join('')||'<p class="hint">There are no posts in this view.</p>'}</div>
        <div class="actions">${v.index?`<a class="btn" href="${h(uri({...v,index:v.index-1}))}">Previous</a>`:''}
        ${posts.length>ADMIN_PAGE?`<a class="btn" href="${h(uri({...v,index:v.index+1}))}">Next</a>`:''}</div>`;
    } catch {
      content=notice('Posts are unavailable. Please check the database settings and run the setup SQL.','error')+'<a class="btn light" href="/admin?tab=setup">Open setup</a>';
    }
  }
  return {status,body:page(ctx,'Admin',`<div class="wrap admin-wrap">
    <header class="admin-bar">${brand}
      <div class="actions"><a href="/" class="btn small glass">Private preview ${icon('external',14)}</a>
        <form method="post" action="/admin/logout">${hidden('csrf',v.csrf)}<button class="textlink">Sign out</button></form></div>
    </header>
    <div class="admin-name"><h1>Admin</h1><a class="textlink" href="/admin/posts.csv">${icon('download')} Download all posts as CSV</a></div>
    <nav class="tabs" aria-label="Review posts">${Object.entries(tabs).map(([key,label])=>`<a href="/admin?tab=${key}" ${key===v.tab?'aria-current="page"':''}>${h(label)}</a>`).join('')}</nav>
    ${error?notice(error,'error'):Object.hasOwn(messages,saved)?notice(messages[saved],'success'):''}
    ${content}</div>`,{bare:true,noindex:true,bodyClass:'admin'})};
}

export async function update(ctx,input) {
  const {id,action} = input;
  const v = state(input,ctx);
  const db=ctx.db;
  check(Object.hasOwn(messages,action),'Choose an action.');
  if (!['open','close'].includes(action)) check(validID(id),'Choose a post.');
  if (['choose','delete'].includes(action)) check(input.confirm==='yes','Tick the confirmation box first.');
  switch (action) {
    case 'approve': case 'restore': case 'hide': case 'delete':
      await db.moderate(id,action);
      break;
    case 'edit':
      await db.edit(id,validatePost(input,true));
      break;
    case 'shortlist': case 'remove': {
      const plain=action==='remove'?'':publicLine(input.plain);
      check(plain || action==='remove','Give the question a one-line version.');
      await db.shortlist(v.year,id,plain);
      break;
    }
    case 'open': case 'close':
      await db.voting(v.year,action==='open');
      break;
    case 'choose':
      await db.choose(v.year,id);
      break;
    case 'progress': {
      const news=publicLine(input.news,400);
      check(Object.hasOwn(STEPS,input.step),'Choose a study stage.');
      check(input.step!=='result' || news,'Add the result in plain words.');
      await db.progress(v.year,id,input.step,news);
      break;
    }
  }
  return uri(v,'&saved='+action);
}
