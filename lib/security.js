import {createHmac, randomBytes, randomUUID, timingSafeEqual} from 'node:crypto';
import {check, Problem, validID} from './common.js';

const SECOND = 1000;
export const VISITOR = '__Host-wrd-reader';
export const SESSION = '__Host-wrd-admin';
export const SESSION_AGE = 8 * 60 * 60;
const readerAge = 365 * 86400;
const loginWindow = 15 * 60 * SECOND;
const localAttempts = new Map();

export function digest(key, message) {
  return createHmac('sha256', key).update(message, 'utf8').digest('base64url');
}
function equal(a, b) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x,y);
}
const nonce = () => randomBytes(24).toString('base64url');
function sign(key, purpose, value) {
  return value + '.' + digest(key, purpose + ':' + value);
}
function verified(key, purpose, token) {
  if (!key || typeof token !== 'string' || token.length > 250) return '';
  const value = token.slice(0, token.lastIndexOf('.'));
  return value && equal(token,sign(key, purpose, value)) ? value : '';
}
function cookie(name, value, lifetime, strict = true) {
  return name + '=' + value + '; Path=/; HttpOnly; Secure; SameSite=' + (strict ? 'Strict' : 'Lax') + '; Max-Age=' + lifetime;
}
function getCookie(req,name) {
  return (req.headers.cookie || '').split(';').map(c => c.trim()).find(c => c.startsWith(name + '='))?.slice(name.length+1) || '';
}

export function verifyOrigin(req) {
  const site = req.headers['sec-fetch-site'];
  check(!site || site === 'same-origin', 'Open the form on this website and try again.', 403);
  let origin;
  try { origin = new URL(req.headers.origin); } catch { /* Missing or untrusted origin */ }
  check(origin && origin.host === req.headers.host && (origin.protocol === 'https:' ||
    (origin.protocol === 'http:' && ['localhost','127.0.0.1','[::1]'].includes(origin.hostname))),
  'Open the form on this website and try again.', 403);
}

export function security(req, env, now) {
  const adminKey = env.ADMIN_PASSWORD ? digest(env.ADMIN_PASSWORD, 'admin:' + (env.POSTBASE_SERVICE_KEY || '')) : '';
  const key = env.POSTBASE_SERVICE_KEY ? digest(env.POSTBASE_SERVICE_KEY,'reader:' + env.POSTBASE_PROJECT_ID) : adminKey;
  const session = verified(adminKey,'session',getCookie(req,SESSION));
  const admin = !!session && Number(session.split('.')[0]) > now;
  const csrf = admin ? digest(adminKey,'csrf:' + session) : '';
  const reader = verified(key,'reader',getCookie(req,VISITOR));
  const network = (req.headers['x-vercel-forwarded-for'] || req.headers['x-real-ip'] ||
    req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'local').split(',')[0].trim();
  let visitor = reader;
  const cookies = [];
  function issueReader() {
    if (!visitor && key) {
      visitor = nonce();
      cookies.push(cookie(VISITOR, sign(key,'reader',visitor),readerAge,false));
    }
  }
  function networkToken(purpose, ms) {
    return digest(key, purpose + ':' + Math.floor(now/ms) + ':' + network);
  }
  return {
    admin, csrf, cookies, hasPassword:!!adminKey, issueReader,
    assertAdmin(data) {
      check(admin, 'Please sign in again.',403);
      check(typeof data.csrf === 'string' && equal(csrf,data.csrf), 'Refresh this page and try again.', 403);
    },
    formTicket() {
      issueReader();
      return key ? sign(key,'form:' + visitor,now + '.' + randomUUID()) : '';
    },
    readTicket(ticket) {
      const value = verified(key,'form:' + reader,ticket);
      const [started,id] = value.split('.');
      const elapsed = now - Number(started);
      check(reader && validID(id) && elapsed >= 0 && elapsed <= 24 * 3600 * SECOND,
        'The form has expired. Copy your post, reload the page and try again.',403);
      check(elapsed >= 2500,'Please take a moment to check your post, then send it again.',429);
      return id;
    },
    postLimits() {
      return [digest(key,'post:' + reader + ':' + Math.floor(now/3600000)),networkToken('post-network',3600000)];
    },
    ballotIdentity(year) {
      check(visitor, 'Allow cookies and reload the voting page before you vote.', 403);
      return digest(key,'vote:' + year + ':' + visitor);
    },
    voteLimit() { return networkToken('ballot-network',3600000); },
    async login(password,db) {
      check(adminKey, 'Set the admin password in Vercel before signing in.',503);
      const token = networkToken('login',loginWindow);
      for (const [id, bucket] of localAttempts) if (bucket.until <= now) localAttempts.delete(id);
      const bucket = localAttempts.get(token) || {count:0,until:now+loginWindow};
      if (localAttempts.size < 5000) localAttempts.set(token,bucket);
      const message = 'Too many sign-in attempts. Please wait 15 minutes and try again.';
      check(++bucket.count <= 5, message,429);
      // The short in-process limit also covers initial setup when there are no tables yet.
      if (db.ready) {
        try {
          const attempts = await db.limit(token,loginWindow,now);
          check(attempts <= 5,message,429);
        } catch (error) {
          if (error instanceof Problem) throw error;
          // Keep private preview available during database setup or an outage.
        }
      }
      const entered = typeof password === 'string' ? password : '';
      check(equal(digest(adminKey, entered), digest(adminKey, env.ADMIN_PASSWORD)), 'The password is incorrect.',401);
      localAttempts.delete(token);
      if (db.ready) await db.resetLimit(token).catch(() => {});
      const until = now + SESSION_AGE * SECOND;
      cookies.push(cookie(SESSION,sign(adminKey,'session',until + '.' + nonce()), SESSION_AGE));
    },
    logout() { cookies.push(cookie(SESSION,'',0)); }
  };
}
