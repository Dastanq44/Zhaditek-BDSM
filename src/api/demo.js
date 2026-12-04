// Demo backend: used automatically while site.config.json has no Supabase
// keys. Everything lives in this browser only (localStorage), so you can
// look around and try the design before the real database exists.

const KEY = 'zl-demo-v1';
const SESSION_KEY = 'zl-demo-session';

const FRIENDS = [
  ['Friend 1', '#b5653d'], ['Friend 2', '#6b7f5e'], ['Friend 3', '#4f6d8a'], ['Friend 4', '#9a6b8f'],
  ['Friend 5', '#c39a5a'], ['Friend 6', '#7a5a45'], ['Friend 7', '#5e8a86'],
].map(([display_name, color], i) => ({
  id: `demo-${i + 1}`, display_name, color, avatar_path: null, bio: '', email: `friend${i + 1}@demo`,
  created_at: new Date(2020, 0, i + 1).toISOString(),
}));

function sampleMemes() {
  const f = (n) => `demo-${n}`;
  const base = [
    { title: 'Sample: the eternal "five more minutes"', quote: 'I\'m literally already outside.', said_by: [f(2)], story: 'Was not, in fact, outside. Was in the shower. This is sample text: edit or delete it.', people: [f(2), f(1), f(4)], tags: ['lateness', 'classic'], occurred_on: '2022-03-12', date_precision: 'month', place: 'Group chat' },
    { title: 'Sample: the shawarma detour', quote: 'It\'s on the way. Trust me.', said_by: [f(5)], story: 'It was not on the way. A 40-minute walk for one shawarma.', people: [f(5), f(3), f(6), f(7)], tags: ['food', 'trips'], occurred_on: '2023-07-01', date_precision: 'year', place: 'Somewhere far' },
    { title: 'Sample: a quote from a stranger', quote: 'Young people, are you a band?', said_by: [], said_by_other: 'A random grandma at the bus stop', story: 'Nobody had an instrument.', people: [f(1), f(2), f(3)], tags: ['strangers'], occurred_on: '2021-10-05', date_precision: 'day' },
    { title: 'Sample: the plan that was never followed', quote: 'Okay, this time we actually stick to the plan.', said_by: [f(1)], story: 'We did not stick to the plan.', people: FRIENDS.map((p) => p.id), tags: ['classic', 'plans'], occurred_on: '2024-01-01', date_precision: 'day', place: 'New Year\'s' },
    { title: 'Sample: an inside joke with no explanation', quote: 'Bring the chair.', said_by: [f(6)], story: 'If you know, you know.', people: [f(6), f(4)], tags: ['iykyk'], occurred_on: null, date_precision: 'unknown' },
    { title: 'Sample: winning the argument', quote: 'Technically, I was right.', said_by: [f(3)], story: 'Narrator: they were not. Add your real memes and delete these samples.', people: [f(3), f(7)], tags: ['arguments'], occurred_on: '2024-09-18', date_precision: 'day' },
  ];
  return base.map((m, i) => ({
    id: `m-${i + 1}`, no: i + 1, said_by_other: null, links: [], quiz_enabled: true, quiz_snippet: null,
    place: null, ...m, created_by: m.said_by[0] || f(1), created_at: new Date(2024, 10, i + 1).toISOString(),
    updated_by: null, updated_at: new Date(2024, 10, i + 1).toISOString(), deleted_at: null, media: [],
  }));
}

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s?.memes) return s;
  } catch { /* fresh start */ }
  return { profiles: FRIENDS, memes: sampleMemes(), revisions: [], nextNo: 7 };
}

export function createDemoApi() {
  let db = load();
  const blobs = new Map(); // path -> object URL (files are not kept after reload in demo)
  const listeners = new Set();
  const save = () => {
    const slim = { ...db, memes: db.memes.map((m) => ({ ...m, media: m.media.filter((x) => !x.path.startsWith('blob:')) })) };
    localStorage.setItem(KEY, JSON.stringify(slim));
  };
  const session = () => {
    const id = localStorage.getItem(SESSION_KEY);
    const p = db.profiles.find((x) => x.id === id);
    return p ? { user: { id: p.id, email: p.email } } : null;
  };
  const emit = () => listeners.forEach((cb) => cb(session()));
  const clone = (x) => JSON.parse(JSON.stringify(x));

  return {
    mode: 'demo',
    demoProfiles: () => db.profiles,
    async getSession() { return session(); },
    onAuthChange(cb) { listeners.add(cb); return () => listeners.delete(cb); },
    async signIn(id) { localStorage.setItem(SESSION_KEY, id); emit(); },
    async signOut() { localStorage.removeItem(SESSION_KEY); emit(); },
    async listProfiles() { return clone(db.profiles); },
    async updateProfile(id, patch) {
      db.profiles = db.profiles.map((p) => (p.id === id ? { ...p, ...patch } : p));
      save();
      return db.profiles.find((p) => p.id === id);
    },
    async listMemes() { return clone(db.memes.filter((m) => !m.deleted_at)).sort((a, b) => b.no - a.no); },
    async getMeme(id) { return clone(db.memes.find((m) => m.id === id)); },
    async saveMeme(draft, media) {
      const me = session().user.id;
      const now = new Date().toISOString();
      let m = draft.id && db.memes.find((x) => x.id === draft.id);
      if (m) {
        const { media: _omit, ...snapshot } = m;
        db.revisions.push({ id: Date.now(), meme_id: m.id, edited_by: me, edited_at: now, snapshot });
        Object.assign(m, draft, { updated_by: me, updated_at: now });
      } else {
        m = { ...draft, id: `m-${Date.now()}`, no: db.nextNo++, created_by: me, created_at: now, updated_at: now, updated_by: null, deleted_at: null, media: [] };
        db.memes.push(m);
      }
      m.media = m.media.filter((x) => !media.remove.includes(x.id));
      for (const u of media.update) Object.assign(m.media.find((x) => x.id === u.id) || {}, u);
      for (const a of media.add) {
        const url = URL.createObjectURL(a.file);
        blobs.set(url, url);
        m.media.push({ id: `f-${Math.random()}`, kind: a.kind, path: url, caption: a.caption, mime: a.file.type, width: a.width, height: a.height, position: a.position, created_by: me });
      }
      m.media.sort((a, b) => a.position - b.position);
      save();
      return clone(m);
    },
    async deleteMeme(id) {
      const m = db.memes.find((x) => x.id === id);
      if (m) m.deleted_at = new Date().toISOString();
      save();
    },
    async listRevisions(memeId) {
      return clone(db.revisions.filter((r) => r.meme_id === memeId)).reverse();
    },
    async uploadFile(_folder, file) {
      const url = URL.createObjectURL(file);
      blobs.set(url, url);
      return url;
    },
    async signUrls(paths) {
      const out = {};
      for (const p of paths) if (p && blobs.has(p)) out[p] = p;
      return out;
    },
    resetDemo() { localStorage.removeItem(KEY); db = load(); },
  };
}
