import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, siteName } from './api/index.js';
import { go, useRoute, useSignedUrls, yearOf } from './lib.js';
import Login from './components/Login.jsx';
import Header from './components/Header.jsx';
import Library from './components/Library.jsx';
import MemeModal from './components/MemeModal.jsx';
import MemeEditor from './components/MemeEditor.jsx';
import History from './components/History.jsx';
import ProfileEditor from './components/ProfileEditor.jsx';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

export default function App() {
  const [session, setSession] = useState(undefined); // undefined = still checking
  useEffect(() => {
    api.getSession().then(setSession);
    return api.onAuthChange(setSession);
  }, []);

  if (session === undefined) return <div className="splash">{siteName}</div>;
  if (!session) return <Login />;
  return <Shell me={session.user} />;
}

function Shell({ me }) {
  const route = useRoute();
  const [profiles, setProfiles] = useState([]);
  const [memes, setMemes] = useState(null);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({ q: '', person: null, tag: null, group: 'year', sort: 'new' });

  const reload = useCallback(async () => {
    try {
      const [p, m] = await Promise.all([api.listProfiles(), api.listMemes()]);
      setProfiles(p);
      setMemes(m);
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, []);
  useEffect(() => { reload(); }, [reload]);

  const avatarUrls = useSignedUrls(api, profiles.map((p) => p.avatar_path));
  const profileMap = useMemo(() => Object.fromEntries(profiles.map((p) => [p.id, { ...p, avatarUrl: avatarUrls[p.avatar_path] }])), [profiles, avatarUrls]);

  const visible = useMemo(() => filterMemes(memes || [], filters, profileMap), [memes, filters, profileMap]);
  const allTags = useMemo(() => [...new Set((memes || []).flatMap((m) => m.tags))].sort(), [memes]);

  // Random meme: #/random picks one and jumps there.
  useEffect(() => {
    if (route.view === 'random' && memes) {
      const pool = visible.length ? visible : memes;
      if (!pool.length) return go('/');
      const pick = pool[Math.floor(Math.random() * pool.length)];
      window.location.replace(`#/m/${pick.no}`);
    }
  }, [route, memes, visible]);

  const current = route.no != null && memes ? memes.find((m) => m.no === route.no) : null;
  const ctx = { api, me, profiles, profileMap, memes: memes || [], allTags, reload, setMemes };

  const upsert = (saved) => setMemes((list) => [saved, ...(list || []).filter((m) => m.id !== saved.id)].sort((a, b) => b.no - a.no));

  let overlay = null;
  if (memes && route.no != null && !current) {
    overlay = <MissingMeme no={route.no} />;
  } else if (current && route.view === 'meme') {
    overlay = <MemeModal meme={current} list={visible.some((m) => m.id === current.id) ? visible : memes} />;
  } else if (current && route.view === 'edit') {
    overlay = <MemeEditor meme={current} onSaved={(m) => { upsert(m); go(`/m/${m.no}`); }} onDeleted={(id) => { setMemes((l) => l.filter((m) => m.id !== id)); go('/'); }} />;
  } else if (current && route.view === 'history') {
    overlay = <History meme={current} onRestored={(m) => { upsert(m); go(`/m/${m.no}`); }} />;
  } else if (route.view === 'new') {
    overlay = <MemeEditor onSaved={(m) => { upsert(m); go(`/m/${m.no}`); }} />;
  } else if (route.view === 'me') {
    overlay = <ProfileEditor onSaved={reload} />;
  }

  useEffect(() => {
    document.body.classList.toggle('has-overlay', !!overlay);
  }, [overlay]);

  return (
    <Ctx.Provider value={ctx}>
      <Header filters={filters} setFilters={setFilters} />
      <main className="page">
        {error && <div className="banner error">Could not load the library: {error} <button className="link" onClick={reload}>Try again</button></div>}
        {api.mode === 'demo' && (
          <div className="banner">
            Demo mode: this is sample data kept only in this browser. Connect Supabase in <code>site.config.json</code> to make it real.
          </div>
        )}
        {memes ? <Library memes={visible} total={memes.length} filters={filters} setFilters={setFilters} /> : <div className="loading">Opening the library…</div>}
      </main>
      {overlay}
    </Ctx.Provider>
  );
}

function MissingMeme({ no }) {
  return (
    <div className="overlay" onClick={() => go('/')}>
      <div className="sheet small" onClick={(e) => e.stopPropagation()}>
        <h2>№ {no} is not on the shelves</h2>
        <p className="muted">It may have been removed, or the link is wrong.</p>
        <button className="btn" onClick={() => go('/')}>Back to the library</button>
      </div>
    </div>
  );
}

function filterMemes(memes, f, profileMap) {
  const q = f.q.trim().toLowerCase();
  let out = memes.filter((m) => {
    if (f.person && !(m.people.includes(f.person) || m.said_by.includes(f.person))) return false;
    if (f.tag && !m.tags.includes(f.tag)) return false;
    if (!q) return true;
    const names = [...m.said_by, ...m.people].map((id) => profileMap[id]?.display_name || '').join(' ');
    const hay = [m.title, m.quote, m.story, m.place, m.said_by_other, m.tags.join(' '), names, `№${m.no}`, String(m.no)].join(' ').toLowerCase();
    return q.split(/\s+/).every((w) => hay.includes(w));
  });
  const dateKey = (m) => (yearOf(m) ? m.occurred_on : '');
  if (f.sort === 'new') out = out.sort((a, b) => b.no - a.no);
  if (f.sort === 'old') out = out.sort((a, b) => a.no - b.no);
  if (f.sort === 'date') out = out.sort((a, b) => dateKey(b).localeCompare(dateKey(a)) || b.no - a.no);
  return out;
}
