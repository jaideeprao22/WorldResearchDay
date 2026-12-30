export const LAUNCH = Date.parse('2026-12-31T00:00:00+05:30');
export const FIRST = 2026;
export const FOUNDER = 'Dr. Jaideep Rao M.';
export const CONTACT = 'https://jaideeprao.com/contact.html';
export const DOI = '10.5281/zenodo.25782548';
export const LATER = 'Please try again later';
export const KIND = {
  homemaker: 'Homemaker', vendor: 'Vendor', farmer: 'Farmer', worker: 'Worker',
  student: 'Student', teacher: 'Teacher', health_worker: 'Health worker',
  researcher: 'Researcher', other: 'Other'
};
export const STEPS = {chosen: 'Chosen', ethics: 'Ethics approval', running: 'Study running', result: 'Result'};
const countryNames = new Intl.DisplayNames(['en'], {type: 'region'});
const codes = ('AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW').split(' ');
export const COUNTRIES = Object.fromEntries(codes.map(code => [code, countryNames.of(code)]).sort((a,b) => a[1].localeCompare(b[1], 'en')));

export class Problem extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function check(ok, message, status = 400) {
  if (!ok) throw new Problem(status, message);
}

export function html(value) {
  return String(value ?? '').replace(/[&<>"']/g, s => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  })[s]);
}

export function calendar(time) {
  const local = new Date(time + 19800000);
  const year = Math.max(FIRST, local.getUTCFullYear());
  const season = Math.max(FIRST, year - (local.getUTCMonth() === 11 ? 0 : 1));
  const years = Array.from({length: year - FIRST + 1}, (_,i) => year - i);
  return {year, season, years};
}

const formatter = new Intl.DateTimeFormat('en-GB', {day:'numeric', month:'short', year:'numeric', timeZone:'Asia/Kolkata'});
export const dateLabel = d => formatter.format(new Date(d));
export const validID = s => typeof s === 'string' && /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(s);
export const yearFrom = (s,ctx,defaultYear) => ctx.years.includes(Number(s)) ? Number(s) : defaultYear;
export function clean(value, max = 400) {
  check(value == null || typeof value === 'string', 'Please check the text you entered.');
  const s = (value ?? '').normalize('NFC').replace(/\r\n?/g, '\n').replace(/[\x00-\x08\x0B-\x1F\x7f\u202a-\u202e\u2066-\u2069]/gu,'').trim();
  check(Array.from(s).length <= max, 'Keep this field within ' + max + ' characters.');
  return s;
}

const features = [
  ['Email', /[^\s@]+@[^\s@]+/giu],
  ['Phone', /(?:\+?\d[\s().–-]*){6,}\d/gu],
  ['Link', /(?:\b(?:https?|ftp):\/\/|www\.|(?:[\p{L}\d-]+\.)+[\p{L}]{2,}(?=[/\s,;:.!?)]|$))[^\s]*/giu],
  ['Address', /\b\d+[a-z]?(?:\s+[a-z]+){1,6}\s+(?:avenue|street|road|lane|boulevard|way|drive|colony|nagar|apartments)\b/giu]
];
const patients = /\b(?:patients?|cases?\s+(?:id|number)|diagnos\w*|prescri\w*|hospital|admitted|medical\s+(?:record|history)|mrn|registration\s+no|ward|(?:my|his|her|our)\s+(?:symptom\w*|test results?|treatment|doctor|blood pressure|surgery|condition|medicine\w*)|(?:years?[- ]old|aged\s+\d+))\b/i;

export function screen(value, flags) {
  for (const [label, re] of features) {
    value = value.replace(re, () => {
      flags.add(label);
      return '[' + label.toLowerCase() + ' removed]';
    });
  }
  if (patients.test(value)) flags.add('Check for patient details');
  return value;
}

export function validatePost(data, editing = false) {
  const flags = new Set();
  const finding = screen(clean(data.finding), flags);
  const method = screen(clean(data.method), flags);
  const question = screen(clean(data.question), flags);
  const first_name = clean(data.first_name, 60);
  check(!first_name || /^[\p{L}\p{M}]+(?:[’'-][\p{L}\p{M}]+)*$/u.test(first_name),
    'Use just your first name, or leave it blank.');
  check(finding || question, 'Write one finding or one question before sending.');
  check([finding, method, question].every(s => Array.from(s).length <= 400), 'Please shorten the text and leave out contact details.');
  check(typeof data.country === 'string' && Object.hasOwn(COUNTRIES, data.country), 'Choose your country.');
  check(typeof data.kind === 'string' && Object.hasOwn(KIND, data.kind), 'Choose the option that describes you.');
  const nominated = data.nominated === 'yes';
  check(!nominated || question, 'Write a health question or untick the box for the People’s Question.');
  if (!editing) {
    check(data.consent === 'yes' && data.age === 'yes', 'Please tick both boxes before sending.');
  }
  return {finding, method, question, first_name, country:data.country, kind:data.kind, nominated, flags:[...flags].join(', ')};
}

export function publicLine(s,max=200) {
  const value = clean(s,max);
  const flags = new Set();
  check(!value.includes('\n'), 'Use a single line.');
  check(screen(value, flags) === value, 'Leave out links, contact details and addresses.');
  return value;
}

export function csv(rows) {
  const header = ['Post ID','Date (UTC)','Year','Status','First name','Country','I am a','Finding','How','Question','People’s Question','Checks','Shortlist','Plain version'];
  function cell(value) {
    let v = String(value ?? '');
    if (/^[\s\u0000-\u0020\u200b-\u200f\ufeff]*[=+@\-＝＋－＠]/u.test(v) || /^[\r\n\t]/u.test(v)) v = "'" + v;
    return '"' + v.replace(/"/g,'""') + '"';
  }
  const lines = [header, ...rows.map(p => [p.id, new Date(p.created_at).toISOString(), p.edition,
    p.hidden ? 'Hidden' : p.approved ? 'Approved' : 'Pending', p.first_name,
    COUNTRIES[p.country], KIND[p.kind],p.finding,p.method,p.question,p.nominated?'Yes':'No',p.flags,p.slot,p.plain])];
  return '\ufeff' + lines.map(row => row.map(cell).join(',')).join('\r\n') + '\r\n';
}
