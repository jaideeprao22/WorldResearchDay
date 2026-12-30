import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {localServer} from '../local.js';
import {LAUNCH} from '../lib/common.js';

export const setupSQL=readFileSync(new URL('../lib/setup.sql',import.meta.url),'utf8');
export async function fixture() {
  const pg=new PGlite();
  await pg.exec(setupSQL);
  const env={ADMIN_PASSWORD:randomUUID(),POSTBASE_SERVICE_KEY:randomUUID(),POSTBASE_PROJECT_ID:randomUUID(),SITE_URL:'https://example.test'};
  const state={now:LAUNCH+4000, offline:false};
  const query=async(q,params=[])=>{
    if (state.offline) throw new Error('Offline test');
    return (await pg.query(q,params)).rows;
  };
  const server=localServer({env,query,clock:()=>state.now});
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const base='http://127.0.0.1:'+server.address().port;
  async function close() {
    server.closeAllConnections();
    server.close();
    await pg.exec('DELETE FROM wrd_votes; DELETE FROM wrd_ballots; DELETE FROM wrd_posts; DELETE FROM wrd_limits;');
    const [counts]=await pg.query('SELECT (SELECT COUNT(*) FROM wrd_posts)::int AS posts,(SELECT COUNT(*) FROM wrd_votes)::int AS votes').then(r=>r.rows);
    assert.deepEqual(counts,{posts:0,votes:0});
    await pg.close();
  }
  return {env,pg,state,query,base,close};
}
