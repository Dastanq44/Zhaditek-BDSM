import { useMemo } from 'react';
import { useApp } from '../App.jsx';
import { formatMemeDate, go, yearOf } from '../lib.js';
import { Avatar, AvatarStack, Icon } from './Bits.jsx';

export default function Library({ memes, total, filters, setFilters }) {
  const { profiles, allTags, profileMap } = useApp();
  const set = (patch) => setFilters((f) => ({ ...f, ...patch }));

  const shelves = useMemo(() => groupShelves(memes, filters.group, profileMap), [memes, filters.group, profileMap]);
  const filtered = filters.q || filters.person || filters.tag;

  return (
    <>
      <section className="toolbar">
        <div className="people-filter">
          {profiles.map((p) => (
            <button
              key={p.id}
              className={`person-pill${filters.person === p.id ? ' active' : ''}`}
              onClick={() => set({ person: filters.person === p.id ? null : p.id })}
              title={`Memes with ${p.display_name}`}
            >
              <Avatar id={p.id} size={26} />
              <span>{p.display_name}</span>
            </button>
          ))}
        </div>
        <div className="toolbar-row">
          <label className="select">
            <span>Shelves by</span>
            <select value={filters.group} onChange={(e) => set({ group: e.target.value })}>
              <option value="year">Year</option>
              <option value="tag">Tag</option>
              <option value="person">Who said it</option>
              <option value="none">One big shelf</option>
            </select>
          </label>
          <label className="select">
            <span>Order</span>
            <select value={filters.sort} onChange={(e) => set({ sort: e.target.value })}>
              <option value="new">Newest added</option>
              <option value="old">Oldest added</option>
              <option value="date">When it happened</option>
            </select>
          </label>
          {allTags.length > 0 && (
            <label className="select">
              <span>Tag</span>
              <select value={filters.tag || ''} onChange={(e) => set({ tag: e.target.value || null })}>
                <option value="">All tags</option>
                {allTags.map((t) => <option key={t} value={t}>#{t}</option>)}
              </select>
            </label>
          )}
          <span className="count">
            {filtered ? `${memes.length} of ${total}` : total} {total === 1 ? 'meme' : 'memes'}
            {filtered && <button className="link" onClick={() => set({ q: '', person: null, tag: null })}>clear filters</button>}
          </span>
        </div>
      </section>

      {total === 0 ? (
        <div className="empty">
          <h2>The shelves are empty</h2>
          <p className="muted">Be the first to add a meme, a quote or a moment.</p>
          <button className="btn primary" onClick={() => go('/new')}><Icon name="plus" size={16} /> Add the first meme</button>
        </div>
      ) : memes.length === 0 ? (
        <div className="empty"><h2>Nothing found</h2><p className="muted">Try another word or clear the filters.</p></div>
      ) : (
        shelves.map((s) => (
          <section className="shelf" key={s.key}>
            <h2 className="shelf-label">
              {s.avatar && <Avatar id={s.avatar} size={22} />}
              {s.label} <span className="shelf-count">{s.items.length}</span>
            </h2>
            <div className="shelf-row">
              {s.items.map((m) => <MemeCard key={`${s.key}-${m.id}`} meme={m} />)}
            </div>
          </section>
        ))
      )}
    </>
  );
}

function MemeCard({ meme }) {
  const counts = meme.media.reduce((acc, x) => ({ ...acc, [x.kind]: (acc[x.kind] || 0) + 1 }), {});
  if (meme.links?.length) counts.video = (counts.video || 0) + meme.links.length;
  const speakers = meme.said_by;
  return (
    <a className="card" href={`#/m/${meme.no}`} style={{ '--tilt': `${((meme.no * 37) % 7) - 3}deg` }}>
      <div className="card-top">
        <span className="catalog">№ {meme.no}</span>
        <span className="card-icons">
          {counts.image && <span title={`${counts.image} picture(s)`}><Icon name="image" size={14} /></span>}
          {counts.audio && <span title={`${counts.audio} audio`}><Icon name="audio" size={14} /></span>}
          {counts.video && <span title={`${counts.video} video(s)`}><Icon name="video" size={14} /></span>}
        </span>
      </div>
      <h3 className="card-title">{meme.title}</h3>
      {meme.quote && <blockquote className="card-quote">{meme.quote}</blockquote>}
      <div className="card-foot">
        {speakers.length ? <AvatarStack ids={speakers} size={22} /> : meme.said_by_other ? <span className="small muted">{meme.said_by_other}</span> : <span />}
        <span className="small muted">{formatMemeDate(meme.occurred_on, meme.date_precision)}</span>
      </div>
    </a>
  );
}

function groupShelves(memes, group, profileMap) {
  if (group === 'none') return [{ key: 'all', label: 'All memes', items: memes }];
  const map = new Map();
  const add = (key, label, m, avatar) => {
    if (!map.has(key)) map.set(key, { key, label, items: [], avatar });
    map.get(key).items.push(m);
  };
  for (const m of memes) {
    if (group === 'year') add(yearOf(m) || '~', yearOf(m) || 'Sometime, somewhere', m);
    if (group === 'tag') {
      if (!m.tags.length) add('~', 'Untagged', m);
      m.tags.forEach((t) => add(t, `#${t}`, m));
    }
    if (group === 'person') {
      if (!m.said_by.length) add('~', m.said_by_other ? 'Outsiders' : 'Nobody in particular', m);
      m.said_by.forEach((id) => add(id, profileMap[id]?.display_name || 'Someone', m, id));
    }
  }
  const shelves = [...map.values()];
  return shelves.sort((a, b) => {
    if (a.key === '~') return 1;
    if (b.key === '~') return -1;
    if (group === 'year') return b.key.localeCompare(a.key);
    if (group === 'tag') return b.items.length - a.items.length || a.label.localeCompare(b.label);
    return a.label.localeCompare(b.label);
  });
}
