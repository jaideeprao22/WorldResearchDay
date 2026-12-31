'use strict';

const byId = id => document.getElementById(id);
const menu = byId('menu');
if (menu) {
  const nav = menu.closest('nav');
  function toggleMenu(open) {
    nav.classList.toggle('expanded',open);
    menu.setAttribute('aria-expanded',String(open));
    menu.querySelector('span').textContent = open?'Close':'Menu';
  }
  menu.addEventListener('click',()=>toggleMenu(!nav.classList.contains('expanded')));
  document.addEventListener('click',event=>{
    if (!nav.contains(event.target) || event.target.closest('a')) toggleMenu(false);
  });
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape' && nav.classList.contains('expanded')) {
      toggleMenu(false);
      menu.focus();
    }
  });
  nav.addEventListener('focusout',event=>{
    if (event.relatedTarget && !nav.contains(event.relatedTarget)) toggleMenu(false);
  });
}

async function copyText(value,node) {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    const temp=document.createElement('textarea');
    temp.value=value;
    temp.className='sr';
    temp.readOnly=true;
    document.body.append(temp);
    const active=document.activeElement;
    temp.select();
    let ok=false;
    try { ok=document.execCommand('copy'); } catch {}
    temp.remove();
    active?.focus({preventScroll:true});
    if (!ok && node) {
      if (node.select) node.select();
      else {
        const range=document.createRange();
        range.selectNodeContents(node);
        getSelection().removeAllRanges();
        getSelection().addRange(range);
      }
    }
    return ok;
  }
}
document.addEventListener('click',async e=>{
  const btn=e.target.closest('[data-link]');
  if (!btn) return;
  const status=btn.closest('.share').querySelector('.copy-feedback');
  const ok=await copyText(btn.dataset.link);
  status.textContent=ok?'Link copied.':btn.dataset.link;
  if (ok) setTimeout(()=>{status.textContent='';},2400);
});
const sqlCopy=document.querySelector('[data-sql]');
if (sqlCopy) sqlCopy.addEventListener('click',async()=>{
  byId('sql-status').textContent=await copyText(byId('sql').value,byId('sql')) ?
    ' SQL copied.' : ' Text selected. Choose Copy.';
});

document.querySelectorAll('.field textarea[maxlength]').forEach(input=>{
  const count=input.parentElement.querySelector('.meter');
  if (!count) return;
  function updateCount() {
    count.textContent=input.value.length+' / '+input.maxLength;
    count.classList.toggle('near',input.value.length>input.maxLength-30);
  }
  updateCount();
  input.addEventListener('input',updateCount);
});

const form=byId('post-form');
if (form) {
  const f=form.elements;
  const preview=byId('post-preview');
  const copyFeedback=byId('copy-message');
  const formStatus=byId('form-status');
  const send=byId('send');
  const thankYou=byId('thanks');
  const question=byId('question');
  const text=value=>value.trim();
  function draft() {
    const lines=[];
    if (text(f.finding.value)) lines.push(text(f.finding.value));
    if (text(f.method.value)) lines.push(text(f.method.value));
    if (text(question.value)) lines.push(text(question.value));
    return lines.length ? [...lines,'#WorldResearchDay'].join('\n\n') : '';
  }
  function updateDraft() {
    const value=draft();
    preview.textContent=value||'Your words will appear here.';
    preview.classList.toggle('empty',!value);
    copyFeedback.textContent='';
    f.finding.setCustomValidity('');
    question.setCustomValidity('');
    formStatus.textContent='';
  }
  form.addEventListener('input',updateDraft);
  updateDraft();
  function reveal(hash) {
    const panel=byId(hash.slice(1))?.closest('.take-part > details');
    if(panel) panel.open=true;
  }
  function followLink() {
    reveal(location.hash);
    if (location.hash!=='#question') return;
    if (form.hidden) { location.href='/?again=1#question'; return; }
    f.nominated.checked=true;
    question.focus({preventScroll:true});
    question.scrollIntoView({block:'center'});
  }
  window.addEventListener('hashchange',followLink);
  window.addEventListener('load',followLink,{once:true});
  reveal(location.hash);
  // Open the panel before the browser positions the fragment, even on a repeat visit.
  document.addEventListener('click',e=>{
    const link=e.target.closest('a[href*="#"]');
    if(!link || !link.hash || link.origin!==location.origin || link.pathname!==location.pathname ||
        e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    reveal(link.hash);
    if(link.hash===location.hash) followLink();
  });
  byId('copy-post').addEventListener('click',async()=>{
    const value=draft();
    if(!value) { copyFeedback.textContent='Write something first.'; f.finding.focus(); return; }
    const ok=await copyText(value,preview);
    copyFeedback.textContent=ok?'Copied.':'Text selected. Choose Copy.';
  });
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    if (send.disabled) return;
    if (!text(question.value) && f.nominated.checked) {
      question.setCustomValidity('Add a question or untick the box for the People’s Question.');
      question.reportValidity(); return;
    }
    if (!text(f.finding.value) && !text(question.value)) {
      f.finding.setCustomValidity('Write a finding or a question first.');
      f.finding.reportValidity(); return;
    }
    const data=Object.fromEntries(new FormData(form));
    send.disabled=true;
    formStatus.textContent='Sending…';
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),22000);
    try {
      const response=await fetch('/submit',{
        method:'POST',body:JSON.stringify(data),credentials:'same-origin',signal:controller.signal,
        headers:{'Content-Type':'application/json','Accept':'application/json'}
      });
      const result=await response.json();
      if (response.status!==201) {
        formStatus.textContent=result.message||'Please try again later';
        formStatus.focus();
        return;
      }
      form.reset();
      form.hidden=true;
      thankYou.hidden=false;
      thankYou.focus();
    } catch {
      formStatus.textContent='Please try again later';
      formStatus.focus();
    } finally {
      clearTimeout(timer);
      send.disabled=false;
    }
  });
}

const pager=byId('pager');
if(pager) pager.addEventListener('click',async e=>{
  const link=e.target.closest('#load-more');
  if (!link) return;
  e.preventDefault();
  if (link.getAttribute('aria-busy')==='true') return;
  link.setAttribute('aria-busy','true');
  const status=byId('load-message');
  status.textContent='Loading posts…';
  try {
    const res=await fetch(link.href,{credentials:'same-origin'});
    if (!res.ok) throw new Error();
    const page=new DOMParser().parseFromString(await res.text(),'text/html');
    const incoming=page.getElementById('results');
    if (!incoming) throw new Error();
    const first=incoming.querySelector('article');
    const count=incoming.querySelectorAll('article').length;
    const list=byId('results');
    for (const group of Array.from(incoming.children)) {
      const last=list.lastElementChild;
      if (last && last.dataset.edition===group.dataset.edition) {
        last.querySelector('.cardgrid').append(...group.querySelectorAll('article'));
      } else list.append(group);
    }
    const next=page.getElementById('load-more');
    if (next) link.href=next.getAttribute('href');
    else link.remove();
    if (first) {
      first.tabIndex=-1;
      first.focus();
    }
    status.textContent=count+' more '+(count===1?'post':'posts')+' loaded.';
  } catch {
    status.classList.remove('sr');
    status.textContent='Please try again later';
  } finally {
    link.removeAttribute('aria-busy');
  }
});
// Do not restore a signed-in page from history after sign-out.
window.addEventListener('pageshow',event=>{
  if(event.persisted && document.querySelector('.private, .admin')) location.reload();
});
const journey=document.querySelector('.journey');
if(journey) {
  import('/assets/ride.js?v=8').then(({startRide})=>startRide(journey)).catch(()=>{
    // If drawing or loading fails the text, picture and navigation still work.
    journey.querySelector('canvas').hidden=true;
    for(const button of journey.querySelectorAll('.movie-actions button'))button.hidden=true;
  });
}

const citeButton=byId('copy-citation');
if(citeButton) {
  citeButton.hidden=false;
  citeButton.addEventListener('click',async()=>{
    const line=byId('citation');
    citeButton.nextElementSibling.textContent=await copyText(line.textContent,line)
      ? 'Citation copied.' : 'Citation selected. Choose Copy.';
  });
}
