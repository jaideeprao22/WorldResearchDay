import {check} from './common.js';

const ENDPOINT = 'https://db.clinoble.com/api/db/sql';
export const PAGE = 12;
export const ADMIN_PAGE = 24;
const visible = 'approved AND NOT hidden';
const columns = 'id,created_at,edition,finding,method,question,first_name,country,kind';
const noChange = 'This item has changed. Please refresh the page and check it again.';

export function postbase(env, transport = fetch) {
  const project = env.POSTBASE_PROJECT_ID?.trim();
  const key = env.POSTBASE_SERVICE_KEY?.trim();
  if (!key || !project) return null;
  return async (query,params = []) => {
    const response = await transport(ENDPOINT,{
      method:'POST', cache:'no-store', redirect:'error',
      headers: {
        'Content-Type':'application/json',
        'Authorization':'Bearer ' + key,
        'X-Project-Id':project
      },
      body:JSON.stringify({query, params}),
      signal:AbortSignal.timeout(5500)
    });
    if (!response.ok) {
      const error = new Error('Postbase request failed');
      error.dbStatus = response.status;
      throw error;
    }
    const result = await response.json();
    if (result.error || !Array.isArray(result.data)) throw new Error('Unexpected database response');
    return result.data;
  };
}

export function store(run) {
  const ready = !!run;
  const sql = run || (async () => { throw new Error('Storage is not configured'); });
  async function one(q,args) { return (await sql(q,args))[0]; }
  async function changed(q,args,message = noChange) {
    const row = await one(q,args);
    check(row,message,409);
    return row;
  }
  return {
    ready,
    async checkStorage() {
      // Verify the query endpoint, permissions, schema and parameter binding
      // without reading or modifying any records.
      const row = await one(`WITH permissions AS (
          UPDATE wrd_limits SET hits=hits WHERE false RETURNING token
        ) SELECT $1::int AS ready WHERE NOT EXISTS (
          SELECT p.slot,p.nominated,p.approved,p.hidden,b.chosen_id,b.news,v.voter
          FROM wrd_posts p, wrd_ballots b, wrd_votes v WHERE false
        )`,[1]);
      return Number(row?.ready)===1;
    },
    async limit(token,ms,now) {
      const expires = new Date((Math.floor(now/ms)+1)*ms).toISOString();
      const row = await one(`WITH expired AS (
          DELETE FROM wrd_limits WHERE expires_at <= $3::timestamptz AND token <> $1
        )
        INSERT INTO wrd_limits(token,expires_at) VALUES($1,$2)
        ON CONFLICT(token) DO UPDATE SET hits = wrd_limits.hits + 1 RETURNING hits`,
        [token,expires,new Date(now).toISOString()]);
      return row.hits;
    },
    async resetLimit(token) {
      await sql('DELETE FROM wrd_limits WHERE token=$1 RETURNING token',[token]);
    },
    async add(id,edition,p) {
      // One ticket becomes one post even if the network drops after a successful save.
      await sql(`INSERT INTO wrd_posts(id,edition,finding,method,question,first_name,country,kind,nominated,flags)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
        ON CONFLICT(id) DO NOTHING RETURNING id`,
        [id,edition,p.finding,p.method,p.question,p.first_name,p.country,p.kind,p.nominated,p.flags]);
    },
    stats() {
      return one(`SELECT count(*)::int AS posts, count(DISTINCT country)::int AS countries
        FROM wrd_posts WHERE ${visible}`);
    },
    async wall(filters) {
      const conditions = [visible];
      const params = [];
      function arg(value) { params.push(value); return '$' + params.length; }
      if (filters.year) conditions.push('edition=' + arg(filters.year));
      if (filters.kind) conditions.push('kind=' + arg(filters.kind));
      if (filters.country) conditions.push('country=' + arg(filters.country));
      if (filters.type === 'finding') conditions.push("finding <> ''");
      if (filters.type === 'question') conditions.push("question <> ''");
      if (filters.q) conditions.push(`strpos(lower(concat_ws(' ',finding,method,question,first_name)), lower(${arg(filters.q)})) > 0`);
      if (filters.before) {
        conditions.push(`(created_at,id) < (${arg(filters.before.time)}::timestamptz,${arg(filters.before.id)}::uuid)`);
      }
      return sql(`SELECT ${columns} FROM wrd_posts WHERE ${conditions.join(' AND ')}
        ORDER BY created_at DESC, id DESC LIMIT ${PAGE + 1}`,params);
    },
    post(id) {
      return one(`SELECT ${columns} FROM wrd_posts WHERE id=$1 AND ${visible}`,[id]);
    },
    async adminList(tab,edition,page) {
      const views = {
        pending:'NOT approved AND NOT hidden', approved:visible,
        hidden:'hidden', flagged:"flags <> ''", questions:'nominated AND edition=$1', all:'true'
      };
      const params = tab === 'questions' ? [edition] : [];
      params.push(page * ADMIN_PAGE);
      return sql(`SELECT * FROM wrd_posts WHERE ${views[tab]}
        ORDER BY created_at DESC,id DESC LIMIT ${ADMIN_PAGE+1} OFFSET $${params.length}`,params);
    },
    async all() {
      const result = [];
      let offset = 0;
      while (true) {
        const batch = await sql('SELECT * FROM wrd_posts ORDER BY created_at,id LIMIT 300 OFFSET $1',[offset]);
        if (!batch.length) break;
        result.push(...batch);
        offset += batch.length;
        if (batch.length < 300) break;
      }
      return result;
    },
    async moderate(id,action) {
      if (action === 'approve') return changed('UPDATE wrd_posts SET approved=true WHERE id=$1 AND NOT hidden RETURNING id',[id]);
      if (action === 'restore') return changed('UPDATE wrd_posts SET hidden=false WHERE id=$1 AND hidden RETURNING id',[id]);
      check(action === 'hide' || action === 'delete','Choose a moderation action.');
      // Withdrawing a candidate also pauses the ballot, in the same statement.
      const write = action === 'hide' ? 'UPDATE wrd_posts SET hidden=true' : 'DELETE FROM wrd_posts';
      return changed(`WITH withdrawn AS (
          ${write} WHERE id=$1 RETURNING id,edition,slot
        ), paused AS (
          UPDATE wrd_ballots b SET state='closed' FROM withdrawn w
          WHERE b.edition=w.edition AND w.slot IS NOT NULL AND b.state='open'
        ) SELECT id FROM withdrawn`,[id]);
    },
    async edit(id,p) {
      return changed(`UPDATE wrd_posts SET finding=$2,method=$3,question=$4,first_name=$5,country=$6,kind=$7,
        flags=$8 WHERE id=$1 AND (NOT nominated OR $4 <> '') RETURNING id`,
        [id,p.finding,p.method,p.question,p.first_name,p.country,p.kind,p.flags],
        'A nominated post must keep its question.');
    },
    async activeYear(fallback) {
      const row = await one("SELECT edition FROM wrd_ballots WHERE state='open'");
      return row?.edition || fallback;
    },
    async ballot(edition,admin = false) {
      // A closed public ballot returns only the chosen, approved question, if any.
      const ballot = await one(`SELECT b.state, b.chosen_id, b.step, b.news FROM wrd_ballots b
        WHERE edition=$1`,[edition]) || {state:'planned',chosen_id:null,step:'chosen',news:''};
      const open = ballot.state === 'open';
      let items = [];
      if (admin || open || ballot.chosen_id) {
        const published = admin ? '' : `AND p.approved AND NOT p.hidden
          AND ((b.state='open' AND $2::boolean) OR (b.state='closed' AND p.id=b.chosen_id))`;
        items = await sql(`SELECT p.id,p.plain,p.slot,p.hidden,
            (SELECT count(*)::int FROM wrd_votes v WHERE v.post_id=p.id) AS votes
          FROM wrd_posts p JOIN wrd_ballots b ON p.edition=b.edition
          WHERE p.edition=$1 AND p.slot IS NOT NULL ${published} ORDER BY p.slot`,
          admin ? [edition] : [edition,open]);
      }
      const chosen = items.find(item => item.id === ballot.chosen_id);
      const total = items.reduce((sum,item) => sum + Number(item.votes),0);
      const highest = items.reduce((n,item) => Math.max(n,Number(item.votes)),0);
      return {edition,state:ballot.state,chosen,step:chosen ? ballot.step : 'chosen',
        news:chosen ? ballot.news : '',items,total,highest};
    },
    async shortlist(edition,id,plain) {
      await sql(`INSERT INTO wrd_ballots(edition) VALUES($1)
        ON CONFLICT(edition) DO NOTHING RETURNING edition`,[edition]);
      const message = 'Use an approved question and a free place on the shortlist. Up to five questions are allowed. The list locks when people vote.';
      return changed(`WITH unlocked AS (
          SELECT edition FROM wrd_ballots WHERE edition=$1 AND state<>'open' AND chosen_id IS NULL
          AND NOT EXISTS(SELECT 1 FROM wrd_votes WHERE edition=$1) FOR UPDATE
        ), pos AS (
          SELECT n FROM generate_series(1,5) n WHERE NOT EXISTS(
            SELECT 1 FROM wrd_posts WHERE edition=$1 AND slot=n) ORDER BY n LIMIT 1
        )
        UPDATE wrd_posts p SET plain=$3, slot=CASE WHEN $3='' THEN NULL ELSE coalesce(p.slot,(SELECT n FROM pos)) END
        FROM unlocked u WHERE p.id=$2 AND p.edition=u.edition AND p.nominated AND p.approved
          AND ($3='' OR (NOT p.hidden AND (p.slot IS NOT NULL OR EXISTS(SELECT 1 FROM pos)))) RETURNING p.id`,
        [edition,id,plain],message);
    },
    async voting(edition,open) {
      if (!open) return changed("UPDATE wrd_ballots SET state='closed' WHERE edition=$1 AND state='open' RETURNING edition",[edition]);
      return changed(`UPDATE wrd_ballots SET state='open' WHERE edition=$1 AND chosen_id IS NULL
        AND EXISTS(SELECT 1 FROM wrd_posts WHERE edition=$1 AND slot IS NOT NULL AND approved AND NOT hidden)
        AND NOT EXISTS(SELECT 1 FROM wrd_posts WHERE edition=$1 AND slot IS NOT NULL AND hidden)
        AND NOT EXISTS(SELECT 1 FROM wrd_ballots WHERE edition<>$1 AND state='open') RETURNING edition`,
        [edition], 'Check the shortlist and close any other open vote first.');
    },
    async hasVote(edition,token) {
      return !!(await one('SELECT 1 FROM wrd_votes WHERE edition=$1 AND voter=$2',[edition,token]));
    },
    async vote(edition,id,token) {
      const result = await one(`WITH eligible AS (
          SELECT p.id FROM wrd_posts p JOIN wrd_ballots b ON b.edition=p.edition
          WHERE b.state='open' AND b.edition=$1 AND p.id=$2 AND p.slot IS NOT NULL AND p.approved AND NOT p.hidden
          FOR SHARE OF b,p
        ), added AS (
          INSERT INTO wrd_votes(edition,post_id,voter) SELECT $1,id,$3 FROM eligible
          ON CONFLICT (edition,voter) DO NOTHING RETURNING post_id
        ) SELECT EXISTS(SELECT 1 FROM eligible) AS eligible, EXISTS(SELECT 1 FROM added) AS counted`,
        [edition,id,token]);
      check(result.eligible, 'Voting is closed or that question is no longer on the shortlist.',409);
      check(result.counted, 'You have already voted in this round.',409);
    },
    async choose(edition,id) {
      return changed(`WITH tally AS (
          SELECT post_id, count(*) AS votes FROM wrd_votes WHERE edition=$1 GROUP BY post_id
        ) UPDATE wrd_ballots SET chosen_id=$2,step='chosen',news=''
          WHERE edition=$1 AND state='closed' AND chosen_id IS NULL AND EXISTS (
            SELECT 1 FROM wrd_posts p JOIN tally t ON p.id=t.post_id
            WHERE p.id=$2 AND p.edition=$1 AND p.approved AND NOT p.hidden AND p.slot IS NOT NULL
              AND t.votes=(SELECT max(votes) FROM tally)) RETURNING chosen_id`,
        [edition,id],'Close voting and choose a question with the most votes.');
    },
    async progress(edition,id,step,news) {
      return changed(`UPDATE wrd_ballots SET step=$3,news=$4
        WHERE edition=$1 AND chosen_id=$2 AND state='closed' RETURNING edition`,[edition,id,step,news]);
    }
  };
}
