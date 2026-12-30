import {COUNTRIES,KIND,STEPS,FIRST,check,html as h,dateLabel,validID,yearFrom,clean} from './common.js';
import {page,screenTitle,icon,options,hidden,notice} from './frame.js';
import {PAGE} from './db.js';
import {ask} from './home.js';

function filters(ctx) {
  const p = ctx.query;
  const f = { q:clean(p.get('q'),100), type:p.get('type'), country:p.get('country'), kind:p.get('kind'), year:yearFrom(p.get('year'),ctx,0) };
  if (!Object.hasOwn(COUNTRIES,f.country)) f.country='';
  if (!Object.hasOwn(KIND,f.kind)) f.kind='';
  if (!['question','finding'].includes(f.type)) f.type='';
  if (p.has('before')) {
    const [stamp,id] = p.get('before').split('_');
    const t = Number(stamp);
    check(validID(id) && t>0 && t<8640000000000000, 'Please go back to the wall.');
    f.before = {time:new Date(t).toISOString(),id};
  }
  return f;
}

function filterControls(ctx,f) {
  return `<form action="/wall" method="get" class="filters panel" role="search" aria-label="Search the Research Wall">
    <label class="field query"><span>Search the wall</span><span class="search-box">${icon('search')}<input type="search" name="q" maxlength="100" placeholder="A word or phrase" value="${h(f.q)}"></span></label>
    <label class="field"><span>Country</span><select name="country"><option value="">All countries</option>${options(COUNTRIES,f.country)}</select></label>
    <label class="field"><span>Type of person</span><select name="kind"><option value="">Everyone</option>${options(KIND,f.kind)}</select></label>
    <label class="field"><span>Post includes</span><select name="type"><option value="">Either</option>${options({finding:'A finding',question:'A question'}, f.type)}</select></label>
    <label class="field"><span>Year</span><select name="year"><option value="">All years</option>${ctx.years.map(year=>`<option${year===f.year?' selected':''}>${year}</option>`).join('')}</select></label>
    <div class="apply"><button class="btn light small" type="submit">Search</button><a class="textlink" href="/wall">Reset</a></div>
  </form>`;
}

function share(url) {
  const u=encodeURIComponent(url);
  const text=encodeURIComponent('Read this post on the World Research Day wall');
  return `<div class="share"><div class="share-items" role="group" aria-label="Share this post">
    <button type="button" class="link-button" data-link="${h(url)}">${icon('link',16)}<span>Copy link</span></button>
    <a href="https://wa.me/?text=${text}%20${u}" target="_blank" rel="noopener noreferrer">WhatsApp</a>
    <a href="https://www.linkedin.com/sharing/share-offsite/?url=${u}" target="_blank" rel="noopener noreferrer">LinkedIn</a>
    <a aria-label="Share on X" href="https://twitter.com/intent/tweet?url=${u}&amp;text=${text}&amp;hashtags=WorldResearchDay" target="_blank" rel="noopener noreferrer">X</a>
  </div><small class="copy-feedback" role="status"></small></div>`;
}

export function postBody(p) {
  const fields = [[p.finding,'What I found'],[p.method,'How I found it'],[p.question,'My question']];
  return fields.filter(([value]) => value).map(([value,label]) => `<div class="entry"><p class="overline">${label}</p><p class="post-text" dir="auto">${h(value)}</p></div>`).join('');
}

export function postMeta(p) {
  return `<div class="person"><h3>${p.first_name ? h(p.first_name) + ' · ' : ''}${h(KIND[p.kind])}</h3>
    <p>${h(COUNTRIES[p.country])} · ${dateLabel(p.created_at)}</p></div>`;
}
function card(ctx,p) {
  const path = '/wall/' + p.id;
  return `<article class="panel post">
    <div class="card-top">${postMeta(p)}
    <a class="circle" aria-label="Open this post" href="${h(path)}">${icon('external')}</a></div>
    ${postBody(p)}${share(ctx.site + path)}
  </article>`;
}
function yearGroups(ctx,posts) {
  let last;
  let body='';
  for (const p of posts) {
    if (p.edition !== last) {
      if (last) body+='</div></section>';
      last = p.edition;
      body+=`<section class="year-group" data-edition="${h(last)}"><h2>${h(last)}</h2><div class="cardgrid">`;
    }
    body+=card(ctx,p);
  }
  return body + (body ? '</div></section>' : '');
}

export async function researchWall(ctx) {
  const f = filters(ctx);
  const [stats,rows] = await Promise.all([ctx.db.stats(), ctx.db.wall(f)]);
  const more = rows.length > PAGE;
  const posts = rows.slice(0,PAGE);
  const active = f.q || f.type || f.kind || f.year || f.country || f.before;
  const next = new URLSearchParams(ctx.query);
  if (more) {
    const last = posts.at(-1);
    next.set('before',new Date(last.created_at).getTime()+'_'+last.id);
  }
  const intro = `<strong>${stats.posts}</strong> ${Number(stats.posts)===1 ? 'approved post' : 'approved posts'} · <strong>${stats.countries}</strong> ${Number(stats.countries)===1?'country':'countries'}`;
  return page(ctx,'Research Wall',`<div class="wrap interior">
    <div class="wall-header">${screenTitle('Shared by the public','Research <em>Wall</em>',intro)}
      <a class="btn light" href="/#write">${icon('pen')}Write your post</a>
    </div>
    ${filterControls(ctx,f)}
    <div id="results" role="region" aria-label="Approved posts">${yearGroups(ctx,posts)}</div>
    ${!posts.length?`<div class="empty-state">${icon('wall',34)}<h2>${!Number(stats.posts)?'Be the first to share.': 'No posts match your search.'}</h2>
       ${!Number(stats.posts)?'<p>Share a finding or a question. We check each post before it appears here.</p><a class="btn light" href="/#write">Write your post</a>':'<a class="btn" href="/wall">Show all posts</a>'}
    </div>`:''}
    <div class="pager" id="pager">${more?`<a class="btn glass" id="load-more" href="/wall?${h(next.toString())}">Load more ${icon('down')}</a>`:''}</div>
    <p class="sr" role="status" id="load-message"></p>
    <p class="caption">Posts are personal observations. Speak to a doctor before changing your treatment.</p>
  </div>`,{noindex:!!active,desc:'Read approved findings and questions from around the world. Search by country, year and the people who took part.'});
}

export async function singlePost(ctx,id) {
  const post = validID(id) && await ctx.db.post(id);
  check(post, 'This post is not available.',404);
  return page(ctx,'Research Wall post',`<div class="wrap interior narrow">
    ${screenTitle('Research Wall · '+post.edition,'A public <em>post</em>')}
    ${card(ctx,post)}<div class="actions"><a class="btn glass" href="/wall">Back to the wall</a>
    <a class="textlink" href="/#write">Write your post ${icon('right')}</a></div>
    <p class="hint">This post belongs to its author. It does not give medical advice.</p></div>`,
    {desc:'Read an approved finding or question from the World Research Day wall.'});
}

export function progress(b) {
  const current = Object.keys(STEPS).indexOf(b.step);
  return `<div class="panel chosen">
    <p class="overline">The chosen question · ${b.edition}</p>
    <h2>${h(b.chosen.plain)}</h2>
    <ol class="steps">${Object.entries(STEPS).map(([value,label],i)=>`<li${i===current?' aria-current="step"':''} class="${i<=current?'reached':''}"><span>${i<current?icon('check',16):i+1}</span>${label}</li>`).join('')}</ol>
    ${b.news?`<p class="overline">${b.step==='result'?'What we found':'Study update'}</p><p class="post-text">${h(b.news)}</p>`:''}
  </div>`;
}
export const countVotes = count => h(count) + (Number(count)===1?' vote':' votes');

export async function votePage(ctx) {
  const selected = yearFrom(ctx.query.get('year'),ctx,0);
  const year = selected || await ctx.db.activeYear(ctx.season);
  // On the next World Research Day, keep the last study visible beside the new round.
  const [b,previous] = await Promise.all([
    ctx.db.ballot(year),
    !selected && year>FIRST ? ctx.db.ballot(year-1) : null
  ]);
  let panel;
  if (b.chosen) panel = progress(b);
  else if (b.state==='open') {
    ctx.auth.issueReader();
    const voted = await ctx.db.hasVote(year,ctx.auth.ballotIdentity(year));
    panel = `<div class="panel voteform"><h2>Which question matters most to you?</h2>
      ${voted?notice('Thank you. Your vote has been counted.','success'):'<p>You can vote once in this round. Choose one question before sending.</p>'}
      <form action="/vote" method="post">
      ${hidden('edition',year)}
      <fieldset><legend class="sr">Choose one question</legend>
      ${b.items.map(x=>`<label class="choice">${voted?'':`<input type="radio" name="id" value="${h(x.id)}" required>`}<span>${h(x.plain)}</span><small>${countVotes(x.votes)}</small></label>`).join('')}
      </fieldset>
      <div class="actions">${voted?'':'<button type="submit" class="btn light">Send my vote '+icon('right')+'</button>'}
      <span class="hint">${countVotes(b.total)} in all</span></div>
      </form></div>`;
  } else if (b.state==='closed' && ctx.year>year) {
    panel = `<div class="panel closed">${icon('vote',35)}<h2>Voting has closed.</h2><p>The chosen question and study updates will appear here.</p></div>`;
  } else {
    panel = `<div class="panel closed">${icon('calendar',35)}
      <h2>Voting opens in January ${year+1}</h2>
      <p>When voting opens, you’ll see up to five questions here. Vote for the one you most want answered.</p>${ask}</div>`;
  }
  const years = ctx.years.filter(y=>y<=Math.max(ctx.season,year));
  return page(ctx,"The People's Question",`<div class="wrap interior ballot">
    ${screenTitle('World Research Day · '+year,"The People's <em>Question</em>",'You choose a health question for Dr. Jaideep Rao M. to study.')}
    ${years.length>1?`<nav aria-label="Voting years" class="tabs">${years.map(y=>`<a href="/vote?year=${y}" ${year===y?'aria-current="page"':''}>${y}</a>`).join('')}</nav>`:''}
    ${panel}
    ${previous?.chosen&&!b.chosen?progress(previous):''}
    <div class="reading explanation">
      <h2>What happens next?</h2>
      <p>Dr. Jaideep Rao M. checks which questions are safe to study. The question with the most votes goes forward for ethics approval. If questions tie, he chooses between those with the most votes.</p>
      <p>The study starts only after approval. He will share the result here on 31 December ${year+1}, even if there’s no clear difference.</p>
      <p>Ask about health in general. Please leave out names and personal medical details. This is not a place for medical advice.</p>
      <a class="textlink" href="/#question" data-ask>Send your question ${icon('right')}</a>
    </div>
  </div>`,{desc:'Help choose a health question, follow the study and read its results on the next World Research Day.'});
}
