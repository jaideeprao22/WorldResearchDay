import {published, zenodo, steps} from './published.js';
import {html as h, FOUNDER, CONTACT, KIND, COUNTRIES} from './common.js';
import {page, sky, titleMarkup, icon, field, hidden, options, screenTitle, notice} from './frame.js';

const write = `<a class="btn light" href="/#write">${icon('pen')}Write your post</a>`;
const wall = `<a class="btn glass" href="/wall">Explore the wall ${icon('right',19)}</a>`;
export const ask = `<a href="/#question" class="btn light" data-ask>Send your question ${icon('right')}</a>`;
const college = 'This year my colleagues and I asked 100 medical students in Telangana how they look up health information, in January and again in April. Both times, those who searched more often had higher scores for cyberchondria, which means searching about health again and again until you are more worried';
const citation = n => '<sup><a href="/declaration#source-' + n + '" aria-label="Source ' + n + '">[' + n + ']</a></sup>';
const medical = 'Ask a question for everyone. Leave out your own medical details. This is not a place for medical advice.';

// The still landscape is also available when scripting is disabled.
function journey() {
  return `<figure class="journey" id="about">
    <img width="1702" height="924" src="/assets/silver-pass.webp" loading="lazy" decoding="async" alt="A path through golden grass leads into a mountain pass beneath a starry sky.">
    <canvas class="ride" width="1702" height="924" role="img" aria-label="A cyclist rides away from the camera into the pass."></canvas>
    <div class="movie-actions">
      <button type="button" class="circle movie-control" aria-label="Play the ride" hidden>
        <svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
          <path class="pause" d="M5 3h3v14H5zM12 3h3v14h-3z"/><path class="play" d="M5 2l12 8L5 18z"/>
        </svg>
      </button>
      <button type="button" class="circle movie-screen" aria-label="Enter fullscreen" hidden>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path class="expand" d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>
          <path class="shrink" d="M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5"/>
        </svg>
      </button>
    </div>
    <figcaption class="ride-caption">
      <p class="overline">About the day</p>
      <h2>Research is for <em>everyone.</em></h2>
      <p class="intro">Patients answer questions and give a vial of blood for research. Many of them are never told what the study found. The public is also rarely asked what should be studied next. World Research Day gives everyone one day a year to do two things: share what they learnt, in words every family can follow, and say what they want answered.</p>
      <p>World Research Day is the yearly day of the <a href="https://researchmission.org">International Research Mission</a>.</p>
      <p><strong>It belongs to everyone who takes part.</strong></p>
      <a class="textlink" href="#examples">See two examples ${icon('down')}</a>
    </figcaption>
  </figure>`;
}

export function profile(p={}) {
  return `<div class="profile">
    <label class="field"><span>First name <span class="optional">(optional)</span></span><input type="text" name="first_name" maxlength="60" autocomplete="off" value="${h(p.first_name)}" placeholder="First name only"></label>
    <label class="field"><span>Country</span><select name="country" required><option value="">Choose a country</option>${options(COUNTRIES,p.country)}</select></label>
    <label class="field"><span>I am a...</span><select name="kind" required><option value="">Choose one</option>${options(KIND,p.kind)}</select></label></div>`;
}
function postForm(ticket, p={}, error='') {
  const checked = key => p[key] === 'yes' ? ' checked' : '';
  return `<section class="wrap section" id="write"><div class="form-intro">
    <p class="overline">Research Wall</p><h2>Write your <em>post.</em></h2>
    <p class="intro">Share a finding, a question or both. Write it as you would say it to someone at home.</p>
    <p class="safety">${icon('screen',22)}<span>Leave out names, faces and any details about patients. Share only what you have permission to share.</span></p></div>
    ${error ? notice(error,'error') : ''}
    <form id="post-form" action="/submit#write" method="post" autocomplete="off">
      ${hidden('ticket',ticket)}
      <div class="trap" aria-hidden="true"><label>Leave this blank<input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
      <div class="post-form-grid"><div class="form-left">
      ${field('finding','One thing I found out this year',p.finding,3,'placeholder="What did you notice?" id="finding"')}
      ${field('method','How I found it <span class="optional">(optional)</span>',p.method,2,'placeholder="What did you try or compare?"')}
      <div class="question-field">
        ${field('question','One question for next year',p.question,3,'placeholder="What would you like to find out?" id="question" aria-describedby="advice"')}
        <label class="tick nominate"><input type="checkbox" name="nominated" value="yes"${checked('nominated')}><span>Consider this for the People's Question</span></label>
        <p class="hint" id="advice">${medical}</p>
      </div>
      ${profile(p)}
      </div>
      <div class="review"><div class="panel manuscript">
        <p class="overline">Your post</p>
        <div id="post-preview" class="draft empty">Your words will appear here.</div>
        <button id="copy-post" type="button" class="btn small glass">${icon('copy',16)}Copy the post</button>
        <span class="hint" id="copy-message" role="status"></span>
      </div>
      <p class="hint">What you type stays on this page until you press “Send to the wall”. We then store your post and show it only after approval. <a href="/privacy" target="_blank" rel="noopener">Read about privacy</a>.</p>
      <label class="tick"><input type="checkbox" name="consent" value="yes"${checked('consent')} required><span>I agree that my post can be shown publicly on this website</span></label>
      <label class="tick"><input type="checkbox" name="age" value="yes"${checked('age')} required><span>I am 18 or older, or a parent or teacher is posting with me</span></label>
      <button class="btn light wide" id="send" type="submit">Send to the wall ${icon('right')}</button>
      <div id="form-status" role="status" tabindex="-1"></div>
      </div></div>
    </form>
    <div class="after-send panel" id="thanks" tabindex="-1" hidden>
      ${icon('check',32)}<h3>Thank you. Your post will appear after it is checked.</h3>
      <div class="actions">${wall}<a class="textlink" href="/?again=1#write">Write another post</a></div>
    </div></section>`;
}

export function retryPost(ctx,input,error) {
  const draft=Object.fromEntries(Object.entries(input).filter(([,v])=>typeof v==='string'));
  let ticket=draft.ticket;
  try { ctx.auth.readTicket(ticket); }
  catch { ticket=ctx.auth.formTicket(); }
  return page(ctx,'Check your post',`<div class="retry"><h1 class="sr">Check your post</h1>
    ${postForm(ticket,draft,error)}</div>`,{noindex:true});
}

function examples() {
  return `<section id="examples">
    <p>Every 31 December, we look back at what we learnt and choose what to ask next. Tell us what you found, even if nothing changed. That can save someone else a year of work.</p>
    <div class="examples" role="group" aria-label="Two examples">
      <article>
        <img src="/assets/market.webp" width="920" height="613" loading="lazy" decoding="async" alt="Illustration of a shopper comparing tomatoes with a street vendor">
        <div class="example-copy"><p class="overline">At a market · Example</p>
          <h3>What do tomatoes cost?</h3>
          <p>“I wrote down tomato prices at two local markets for a month. Most days I paid less at the evening market. Will that still be true when the rains come?”</p></div>
      </article>
      <article>
        <img src="/assets/college.webp" width="920" height="613" loading="lazy" decoding="async" alt="Illustration of two medical students studying together in a library">
        <div class="example-copy"><p class="overline">At a college · Founder’s example</p>
          <h3>Looking up health information</h3>
          <p>“${college} ${citation(9)}. #WorldResearchDay”</p></div>
      </article>
    </div>
    <p class="caption">Both scenes are illustrations. The people pictured did not take part in the study.</p>
  </section>`;
}

function feature() {
  return `<section class="question-band" id="peoples-question">
    <div class="wrap feature">
      <div class="question-art" aria-hidden="true"><img loading="lazy" decoding="async" src="/assets/question.webp" alt="" width="840" height="840"></div>
      <div class="feature-copy">
        <p class="overline">A public vote on health</p>
        <h2>The People's <em>Question</em></h2>
        <p class="intro">What health question would you like answered?</p>
        <p>Each World Research Day, ${FOUNDER} picks up to five of your questions that can be studied safely. You vote for one.</p>
        <p>Once an ethics committee approves the study, he’ll carry it out and share what he finds on the next World Research Day, whatever the result.</p>
        <p>Any college, hospital, school or local group in any country can run its own People’s Question.</p>
        <details><summary>Ask, Choose, Study, Report</summary><ul>${steps}</ul></details>
        <p class="hint">${medical}</p>
        <div class="actions">${ask}<a class="textlink" href="/vote">Voting and progress ${icon('right')}</a></div>
      </div>
    </div>
  </section>`;
}

function join() {
  return `<section id="join" class="lead-split">
    <div><p class="overline">How to join</p><h2>Make a day <em>of it.</em></h2>
      <p>Take part anywhere, free of charge. Join in on 31 December.</p>
      <a class="textlink" href="${CONTACT}">Tell us what you did ${icon('external',16)}</a></div>
    <div class="disclosures">
      <details open><summary>At home, in a shop or on a farm</summary><p>Ask someone over tea what they tried this year. What worked? What did they decide to do differently?</p></details>
      <details><summary>In schools and colleges</summary><p>Give each class one sheet of paper. Write down a finding and a question, then put the sheets together on a wall for everyone to read.</p></details>
      <details><summary>In a hospital</summary><p>Put a short summary of a local study in the waiting room. Help the people who took part learn what their time made possible. Protect their privacy.</p></details>
      <details><summary>At work or in a community group</summary><p>Invite one person to spend five minutes explaining what they learnt, then let others ask questions. Share a result that surprised you.</p></details>
    </div></section>`;
}

export function home(ctx) {
  return page(ctx,'',`<section class="horizon hero">
      ${sky}
      <div class="welcome">
        <div class="date-line"><span></span>Celebrated every year on 31 Dec<span></span></div>
        <h1>${titleMarkup()}</h1>
        <p>Share one thing you found out this year<br>or one question for the next.</p>
        <div class="actions">${write}${wall}</div>
      </div>
      <a class="discover" aria-label="Discover World Research Day" href="#about">${icon('down',21)}</a>
    </section>
    ${journey()}${feature()}
    <section class="wrap take-part" aria-label="Take part">
      <details><summary>${icon('pen',22)}Write your post</summary>${postForm(ctx.auth.formTicket())}</details>
      <details><summary>${icon('book',22)}Two example posts</summary>${examples()}</details>
      <details><summary>${icon('calendar',22)}More ways to join in</summary>${join()}</details>
    </section>
    <section class="wrap founder">
      <div><p class="overline">First observed on 31 December 2026</p>
      <h2>Founded by <em>${FOUNDER}</em></h2></div>
      <div class="founder-links"><a class="btn glass" href="/declaration">${icon('book')} Read the founding declaration</a>${zenodo}</div>
    </section>`,{bodyClass:'home'});
}

export function declaration(ctx) {
  return page(ctx,'Founding declaration',published);
}

export function privacy(ctx) {
  return page(ctx,'Privacy',`<article class="wrap interior reading">
    ${screenTitle('World Research Day','Your <em>privacy</em>')}
    <h2>What leaves this page?</h2>
    <p>Typing and copying a draft do not send it to us. When you choose “Send to the wall”, we store the text, your country, the type of work you chose, your first name if you gave it, your choice about the People’s Question and the time you sent it. We only accept posts when both consent boxes are ticked.</p>
    <h2>Who can see my post?</h2>
    <p>The site administrator checks your post before it goes public. A post can be corrected, hidden or deleted. Anyone can read, search and share an approved post, including your first name if you supplied it. Other people may keep copies. You still own your words.</p>
    <p>If you ask to take part in the People’s Question, a short version of the question may be put to a public vote or used for a study. We don’t publish who voted for what.</p>
    <h2>What should I leave out?</h2>
    <p>Never include a full name, contact details, address, photos, patient information or personal medical details. We try to remove obvious contact details and flag possible problems for review. These checks can miss things. This site does not give medical advice.</p>
    <h2>Cookies and votes</h2>
    <p>An essential cookie gives your browser a random code for up to a year. We use it to limit spam and count one vote per browser in each round. A vote stores the choice and a coded value for that round. We don’t ask for your identity or use advertising trackers.</p>
    <p>The site uses short-lived codes to limit repeated requests. It does not save readable IP addresses in the database. Our hosting provider processes connections to deliver the site. If you sign in as administrator, a separate cookie lasts up to eight hours.</p>
    <h2>How can I remove a post?</h2>
    <p>We keep posts for review and the yearly archive until they are deleted. To ask for removal, use <a href="${CONTACT}">the contact page at jaideeprao.com ${icon('external',15)}</a>. Include the post link, or its date and a few words that help us find it. Please don’t send medical details.</p>
  </article>`);
}
