import {readFileSync} from 'node:fs';
import {LAUNCH,calendar,Problem,check,validID,validatePost,csv,html as h,LATER,yearFrom} from './common.js';
import {postbase,store} from './db.js';
import {security,verifyOrigin} from './security.js';
import {home,privacy,declaration,ask,retryPost} from './home.js';
import {researchWall,singlePost,votePage} from './community.js';
import {loginPage,adminPage,signedInPage,update} from './admin.js';
import {page,holding,problemPage,notice,screenTitle} from './frame.js';

const OK = 'Thank you. Your post will appear after it is checked.';
const MAX_BYTES = 32*1024;
const routes = ['/','/wall','/vote','/declaration','/privacy'];

export function address(env) {
  if (env.SITE_URL) {
    try {
      const u = new URL(env.SITE_URL);
      if (u.protocol==='https:' && !u.username && !u.password) return u.origin;
    } catch { /* Fall back to Vercel's production domain. */ }
  }
  return env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://' + env.VERCEL_PROJECT_PRODUCTION_URL :
    env.VERCEL_URL ? 'https://' + env.VERCEL_URL : 'http://localhost:3000';
}
async function payload(req) {
  check(Number(req.headers['content-length'] || 0)<=MAX_BYTES,'This form is too large.',413);
  const content=(req.headers['content-type'] || '').split(';')[0];
  check(['application/json','application/x-www-form-urlencoded'].includes(content),'Please use the form.',415);
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    check(Buffer.byteLength(JSON.stringify(req.body))<=MAX_BYTES && !Array.isArray(req.body),'Invalid form.',400);
    return req.body;
  }
  let raw='';
  if (req.body!=null) raw=String(req.body);
  else {
    const chunks=[];
    let size=0;
    for await(const chunk of req) {
      size+=chunk.length;
      check(size<=MAX_BYTES,'This form is too large.',413);
      chunks.push(chunk);
    }
    raw=Buffer.concat(chunks).toString('utf8');
  }
  if (content==='application/x-www-form-urlencoded') return Object.fromEntries(new URLSearchParams(raw));
  let data;
  try { data=JSON.parse(raw); } catch {}
  check(data && typeof data==='object' && !Array.isArray(data),'Please use the form.');
  return data;
}
const redirect = location => ({status:303,headers:{Location:location},body:''});
const json = (data,status=200) => ({status,type:'application/json; charset=utf-8',body:JSON.stringify(data)});

async function submit(ctx, input) {
  check(ctx.db.ready,LATER,503);
  check(!input.website,'Please leave the hidden field empty.');
  const id=ctx.auth.readTicket(input.ticket);
  const p=validatePost(input);
  const [browser,network]=ctx.auth.postLimits();
  const hits=await ctx.db.limit(browser,3600000,ctx.now);
  check(hits<=4,'You have sent several posts. Please try again in an hour.',429);
  check(await ctx.db.limit(network,3600000,ctx.now)<=50,'Please try again in an hour.',429);
  await ctx.db.add(id,ctx.year,p);
  if (ctx.json) return json({message:OK},201);
  return {status:201,body:page(ctx,'Thank you','<section class="wrap interior narrow"><h1>' + OK + '</h1><a class="btn light" href="/wall">Visit the Research Wall</a></section>',{noindex:true})};
}
async function admin(ctx,req,post) {
  const {auth,db,path}=ctx;
  if (post && path==='/admin/login') {
    const input=await payload(req);
    try {
      await auth.login(input.password,db);
      return redirect(signedInPage(ctx));
    } catch (e) {
      return {status:e.status||503,body:loginPage(ctx,e instanceof Problem?e.message:LATER)};
    }
  }
  if (!auth.admin) {
    if (!post && path==='/admin') return {body:loginPage(ctx)};
    return {status:403,body:loginPage(ctx,'Please sign in to continue.')};
  }
  if (post) {
    const input=await payload(req);
    auth.assertAdmin(input);
    if (path==='/admin/logout') {
      auth.logout();
      return redirect('/admin');
    }
    if (path==='/admin/change') {
      try { return redirect(await update(ctx,input)); }
      catch (e) {
        ctx.query=new URLSearchParams({tab:input.tab||'pending',year:input.year||ctx.year,page:input.page||0});
        return adminPage(ctx,e instanceof Problem?e.message:LATER,e.status||503);
      }
    }
  } else {
    if (path==='/admin') return adminPage(ctx);
    if (path==='/admin/posts.csv') {
      return {body:csv(await db.all()),type:'text/csv; charset=utf-8',headers:{
        'Content-Disposition':'attachment; filename="world-research-day-posts.csv"'}};
    }
  }
  throw new Problem(404,'Page unavailable.');
}

function outage(ctx) {
  const vote=ctx.path==='/vote';
  const beforeVote=ctx.now<Date.parse('2027-01-01T00:00:00+05:30');
  const heading=vote?"The People's <em>Question</em>":'Research <em>Wall</em>';
  return page(ctx,vote?"The People's Question":'Research Wall',`<section class="wrap interior ballot">
    ${screenTitle('World Research Day',heading)}
    ${vote&&beforeVote?'<h2>Voting opens in January 2027</h2>':''}
    ${notice(vote?'Voting information is unavailable. Please try again later.':'The wall is temporarily unavailable. Please try again later.','error')}
    ${vote?ask:'<a class="btn light" href="/#write">Write your post</a>'}</section>`,{noindex:true});
}

async function handle(ctx,req) {
  const {path,auth,live,site}=ctx;
  const post=req.method==='POST';
  check(post || req.method==='GET' || req.method==='HEAD','Method unavailable.',405);
  if (post) verifyOrigin(req);
  if (path==='/admin'||path.startsWith('/admin/')) return admin(ctx,req,post);
  if (path==='/robots.txt' && !post) return {type:'text/plain; charset=utf-8',body:live?
    'User-agent: *\nDisallow: /admin\nDisallow: /api/\nSitemap: '+site+'/sitemap.xml\n' : 'User-agent: *\nDisallow: /\n'};
  if (path==='/sitemap.xml' && !post) return {type:'application/xml; charset=utf-8',body:
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    (live?routes.map(route=>'<url><loc>'+h(site+route)+'</loc></url>').join(''):'')+'</urlset>'};
  if (!live && !auth.admin) {
    return post ? {status:403,body:'Opens on 31 December 2026'} : {body:holding(ctx)};
  }
  if (post) {
    if (path==='/submit') {
      const input=await payload(req);
      try { return await submit(ctx,input); }
      catch (error) {
        if (ctx.json) throw error;
        const handled=error instanceof Problem;
        return {status:handled?error.status:503,body:retryPost(ctx,input,handled?error.message:LATER)};
      }
    }
    if (path==='/vote') {
      const input=await payload(req);
      const edition=yearFrom(input.edition,ctx,0);
      check(edition && validID(input.id),'Choose one question.');
      const token=auth.ballotIdentity(edition);
      check(await ctx.db.limit(auth.voteLimit(),3600000,ctx.now)<=120,'Please try again in an hour.',429);
      await ctx.db.vote(edition,input.id,token);
      return redirect('/vote?year='+edition);
    }
    throw new Problem(405,'Please use the form.');
  }
  if (path==='/') return {body:home(ctx)};
  if (path==='/wall') return {body:await researchWall(ctx)};
  if (path.startsWith('/wall/')) return {body:await singlePost(ctx,path.slice(6))};
  if (path==='/vote') return {body:await votePage(ctx)};
  if (path==='/privacy') return {body:privacy(ctx)};
  if (path==='/declaration') return {body:declaration(ctx)};
  if (path==='/share.jpg') return {type:'image/jpeg',body:readFileSync(new URL('./share.jpg',import.meta.url))};
  if (path==='/world-research-day.html') return redirect('/');
  throw new Problem(404,'This page could not be found.');
}

export function createApp({env=process.env,clock=Date.now,query=postbase(env)}={}) {
  const db=store(query);
  const site=address(env);
  let nextCheck=0, readiness;
  function storageHealth(now) {
    if (readiness && now < nextCheck) return readiness;
    nextCheck=now+60000;
    readiness=db.checkStorage().then(ok=>ok?'ready':'unavailable',
      error=>error.dbStatus?'backend-'+error.dbStatus:'unavailable');
    return readiness;
  }
  return async function app(req,res) {
    const url=new URL(req.url,'https://internal.invalid');
    const path=url.pathname.replace(/\/+$/,'')||'/';
    const now=clock();
    const auth=security(req,env,now);
    const live=now>=LAUNCH;
    const ctx={path,query:url.searchParams,now,...calendar(now),auth,db,site,live,
      private:!live||auth.admin||path.startsWith('/admin')||req.method==='POST',
      json:path==='/submit' && req.headers.accept?.includes('application/json')};
    let response;
    try {
      if (req.method==='HEAD' && path==='/health') {
        const outcome=auth.hasPassword && db.ready ? await storageHealth(now) : 'settings';
        response={status:outcome==='ready'?204:503,headers:{'X-WRD-Check':outcome},body:''};
      } else {
        response=await handle(ctx,req);
      }
    } catch (error) {
      const known=error instanceof Problem;
      const status=known?error.status:503;
      const message=known?error.message:LATER;
      if (ctx.json) response=json({message},status);
      else if (status===503 && (path==='/wall' || path==='/vote')) response={status,body:outage(ctx)};
      else if (!auth.admin && path.startsWith('/admin')) response={status,body:loginPage(ctx,message)};
      else if (!live && !auth.admin) response={status,body:holding(ctx)};
      else {
        const destination=path==='/vote'?['/vote','Back to voting']:path.startsWith('/wall/')?['/wall','Back to the wall']:['/','Back to the home page'];
        response={status,body:problemPage(ctx,message,...destination)};
      }
    }
    res.statusCode=response.status||200;
    const headers={
      'Content-Type':response.type||'text/html; charset=utf-8',
      'Cache-Control':'private, no-store, max-age=0, must-revalidate',
      'CDN-Cache-Control':'no-store','Vercel-CDN-Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin',
      'X-Frame-Options':'DENY',
      'Content-Security-Policy':"default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'",
      'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
      ...response.headers
    };
    if (ctx.private||res.statusCode>=400) headers['X-Robots-Tag']='noindex, nofollow, noarchive';
    if (auth.cookies.length) headers['Set-Cookie']=auth.cookies;
    for (const [key,value] of Object.entries(headers)) res.setHeader(key,value);
    res.end(req.method==='HEAD'?undefined:response.body);
  };
}
