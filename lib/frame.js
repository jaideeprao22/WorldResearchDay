import {html as h, CONTACT, FOUNDER, LAUNCH, DOI} from './common.js';

const paths = {
  right: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  up: '<path d="M12 20V4m-6 6 6-6 6 6"/>',
  down: '<path d="M12 4v16m-6-6 6 6 6-6"/>',
  external: '<path d="M5 19 19 5M6 5h13v13"/>',
  pen: '<path d="m4 16-1 5 5-1L20.5 7.5q1.3-1.3 0-2.6l-1.4-1.4q-1.3-1.3-2.6 0ZM14 6l4 4m-6 11h9"/>',
  book: '<path d="M12 6C9 4 5 4 2 4v15c3 0 7 0 10 2 3-2 7-2 10-2V4c-3 0-7 0-10 2Zm0 0v15"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M16 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v10a1 1 0 0 0 1 1h1"/>',
  check: '<path d="m4 13 5 5L20 6"/>',
  menu: '<path d="M3 8h18M3 16h18"/>',
  close: '<path d="M5 5l14 14M5 19 19 5"/>',
  star: '<path d="M12 1c1 8 3 10 11 11-8 1-10 3-11 11C11 15 9 13 1 12 9 11 11 9 12 1Z" fill="currentColor" stroke="none"/>',
  screen: '<path d="M12 2 3.5 5v6c0 5 3 9 8.5 11 5.5-2 8.5-6 8.5-11V5ZM8 12l3 3 5-6"/>',
  link: '<path d="m10 14 4-4m-6 1L5 14a4 4 0 1 0 5 5l3-3m-2-8 3-3a4 4 0 1 1 5 5l-3 3"/>',
  search: '<circle cx="10.5" cy="10.5" r="7"/><path d="M16 16l5 5"/>',
  vote: '<path d="m7 10-3-3 7-6 6 6-5 5m-9 2h18v7H3zM1 14l4-5m18 5-4-5M8 17.5h8"/>',
  wall: '<rect x="3" y="3" width="7" height="8" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="3" y="15" width="7" height="6" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3m-5 4v3"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 2v6m10-6v6M3 11h18m-13 5h1m4 0h2"/>',
  download: '<path d="M12 2v13m-5-5 5 5 5-5M4 15v5h16v-5"/>'
};
export function icon(name,size=18) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
}

export const mark = `<svg class="mark" width="37" height="37" viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round">
<path d="M2 23c6.4-3 12.8-2 18 2.3C25.2 21 31.6 20 38 23M4 28c5-2.2 11.1-1.8 16 2.5C24.9 26.2 31 25.8 36 28M8 33c3.6-1.1 8.2-.5 12 2.4 3.8-2.9 8.4-3.5 12-2.4"/>
<path d="M20 1c1.1 9 2.5 10.5 10.8 11.5-8.3 1-9.7 2.6-10.8 11.3-1.1-8.7-2.5-10.3-10.8-11.3C17.5 11.5 18.9 10 20 1Z" fill="currentColor" stroke="none"/>
<path d="m10.4 4.5 2.1 2.4M29.6 4.5l-2.1 2.4M4 14l2.3.8m29.7-.8-2.3.8"/></svg>`;
export const brand = `<a class="brand" href="/" aria-label="World Research Day home">${mark}<span>World Research Day</span></a>`;
export function titleMarkup() {
  return 'World <em>Research</em> Day';
}
export const sky = `<div class="sky" aria-hidden="true"><noscript><span class="rim"></span></noscript></div>
  <canvas class="night" aria-hidden="true"></canvas>
  <button class="circle motion" aria-label="Pause motion" type="button" hidden>
    <svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path class="pause" d="M5 3h3v14H5zM12 3h3v14h-3z"/><path class="play" d="M5 2l12 8L5 18z"/>
    </svg>
  </button>`;

function header(ctx) {
  function link(href,title) {
    return `<a href="${href}"${ctx.path === href ? ' aria-current="page"' : ''}>${title}</a>`;
  }
  return `<header class="mast">
    <nav class="nav glass" aria-label="Main">${brand}
      <button class="mobile-nav" id="menu" type="button" aria-expanded="false" aria-controls="links"><span>Menu</span>${icon('menu',22)}</button>
      <div id="links" class="links">
        ${link('/#about','About')}
        ${link('/wall','Research Wall')}
        ${link('/vote',"The People's Question")}
        ${link('/#join','Join in')}
        <a class="declaration" href="/declaration">${icon('book',16)}<span>Declaration</span></a>
      </div>
    </nav>
  </header>`;
}

const record = `<a href="https://doi.org/${DOI}">DOI ${DOI}</a>`;

function footer() {
  return `<footer class="footer"><div class="wrap">
    <div class="footbar">${brand}
      <nav aria-label="Footer"><a href="/#write">Write your post</a><a href="/wall">Research Wall</a>
      <a href="/vote">Vote</a><a href="/declaration#sources">Sources</a>
      <a href="/privacy">Privacy</a><a href="${CONTACT}">Contact ${icon('external',13)}</a></nav>
      <a class="circle" href="#top" aria-label="Back to top">${icon('up',20)}</a>
    </div>
    <div class="smallprint"><p>Founded by <a href="https://jaideeprao.com/">${FOUNDER}</a> · An independent initiative · ${record}</p>
    <p>Page text <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Posts belong to their authors.</p></div>
  </div></footer>`;
}

export function page(ctx,title,body,options={}) {
  const {holding=false,bare=false,bodyClass='',desc='On 31 December, share one thing you found out this year or ask a question for the next. Research is for everyone.'} = options;
  const name = title ? title + ' · World Research Day' : 'World Research Day';
  const url = h(ctx.site + ctx.path);
  const noindex = ctx.private || options.noindex;
  const image = h(ctx.site + '/share.jpg');
  const rich = !holding && !bare && !ctx.private;
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#050712"><meta name="color-scheme" content="dark"><title>${h(name)}</title>
${noindex ? '<meta name="robots" content="noindex,nofollow,noarchive">' : ''}
${rich ? `<meta name="description" content="${h(desc)}">
<link rel="canonical" href="${url}"><meta name="author" content="${FOUNDER}">
<meta property="og:type" content="website"><meta property="og:site_name" content="World Research Day">
<meta property="og:title" content="${h(name)}"><meta property="og:description" content="${h(desc)}"><meta property="og:url" content="${url}">
<meta property="og:image" content="${image}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:alt" content="World Research Day on 31 December. Sunrise above the Earth.">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${image}">` : ''}
<link rel="icon" href="/assets/icon.svg" type="image/svg+xml">
<link rel="preload" as="font" type="font/woff2" href="/assets/serif.woff2" crossorigin>
<link rel="stylesheet" href="/assets/site.css?v=10">
<script defer src="/assets/${holding?'opens':'site'}.js?v=10"></script>
${holding || bodyClass==='home' ? '<script defer src="/assets/night.js?v=8"></script>' : ''}
</head>
<body id="top" class="${bodyClass}"${holding ? ' data-delay="' + Math.max(0,LAUNCH-ctx.now) + '"' : ''}>
${!bare ? '<a class="skip" href="#main">Skip to content</a>' : ''}
${ctx.auth.admin && !bare ? '<aside class="private">Private admin view <a href="/admin">Back to admin ' + icon('right',14) + '</a></aside>' : ''}
${bare ? '' : header(ctx)}
<main id="main">${body}</main>
${bare ? (holding ? '' : `<footer class="wrap footer">${record}</footer>`) : footer()}
</body></html>`;
}

export function holding(ctx) {
  return page(ctx,'',`<section class="horizon waiting">${sky}
    <div class="welcome">
      <div class="launch-mark">${mark}</div>
      <h1>${titleMarkup()}</h1>
      <p class="opening"><span>Opens on <time datetime="2026-12-31">31 December 2026</time></span></p>
      <p class="byline">${FOUNDER}</p>
    </div></section>`,{bare:true,holding:true,noindex:true});
}

export function notice(text,kind='info') {
  return `<p role="${kind === 'error' ? 'alert' : 'status'}" class="notice ${kind}">${h(text)}</p>`;
}
export function options(map, selected) {
  return Object.entries(map).map(([value,label]) => `<option value="${h(value)}"${String(selected) === value ? ' selected' : ''}>${h(label)}</option>`).join('');
}

export function field(name,label,value='',rows=3,extras='') {
  return `<label class="field"><span>${label}</span><textarea name="${name}" rows="${rows}" maxlength="400" ${extras}>${h(value)}</textarea><small class="meter" aria-hidden="true">${value.length} / 400</small></label>`;
}
export function hidden(name,value) {
  return `<input type="hidden" name="${name}" value="${h(value)}">`;
}
export function screenTitle(tag,title,subtitle='') {
  return `<div class="pageheading"><p class="overline">${tag}</p><h1>${title}</h1>${subtitle?'<p class="intro">' + subtitle + '</p>':''}</div>`;
}
export function problemPage(ctx,message,link='/',label='Go to the home page') {
  return page(ctx,'Please check',`<section class="wrap interior narrow">${screenTitle('World Research Day','Please check')}
    ${notice(message,'error')}<a class="btn" href="${h(link)}">${h(label)} ${icon('right')}</a></section>`,{noindex:true});
}
