import { useEffect, useState } from 'react';
import { useApp } from '../App.jsx';
import { formatMemeDate, formatStamp, go } from '../lib.js';
import { Avatar, Icon, Overlay } from './Bits.jsx';

const LABELS = {
  title: 'Title', quote: 'Quote', said_by: 'Said by', said_by_other: 'Said by (outsider)', story: 'Story',
  people: 'Who was there', tags: 'Tags', occurred_on: 'Date', date_precision: 'Date accuracy', place: 'Place',
  links: 'Links', quiz_enabled: 'In quiz', quiz_snippet: 'Quiz hint', deleted_at: 'Removed',
};

export default function History({ meme, onRestored }) {
  const { api, profileMap } = useApp();
  const [revs, setRevs] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { api.listRevisions(meme.id).then(setRevs).catch((e) => setError(e.message)); }, [api, meme.id, meme.updated_at]);

  const show = (field, v) => {
    if (v == null || v === '' || (Array.isArray(v) && !v.length)) return <em className="muted">empty</em>;
    if (field === 'said_by' || field === 'people') return v.map((id) => profileMap[id]?.display_name || 'someone').join(', ');
    if (field === 'tags') return v.map((t) => `#${t}`).join(' ');
    if (field === 'links') return v.join(', ');
    if (field === 'quiz_enabled') return v ? 'yes' : 'no';
    if (field === 'occurred_on') return formatMemeDate(v, 'day');
    return String(v);
  };

  const restore = async (snap) => {
    if (!window.confirm('Bring back this version? The current one will be kept in history too.')) return;
    setBusy(true);
    try {
      const draft = { id: meme.id };
      for (const k of Object.keys(LABELS)) if (k !== 'deleted_at') draft[k] = snap[k] ?? (Array.isArray(meme[k]) ? [] : null);
      onRestored(await api.saveMeme(draft, { add: [], update: [], remove: [] }));
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <Overlay onClose={() => go(`/m/${meme.no}`)}>
      <div className="sheet-bar">
        <span className="catalog">History of № {meme.no}</span>
        <button className="icon-btn" onClick={() => go(`/m/${meme.no}`)} title="Back"><Icon name="close" /></button>
      </div>
      <div className="history">
        <h2>{meme.title}</h2>
        {error && <div className="form-error">{error}</div>}
        {!revs ? <p className="muted">Loading…</p> : (
          <ol className="timeline">
            {revs.map((r, i) => {
              const after = i === 0 ? meme : revs[i - 1].snapshot;
              const changes = Object.keys(LABELS).filter((k) => JSON.stringify(r.snapshot[k] ?? null) !== JSON.stringify(after[k] ?? null));
              return (
                <li key={r.id}>
                  <div className="tl-head">
                    <Avatar id={r.edited_by} size={22} />
                    <strong>{profileMap[r.edited_by]?.display_name || 'Someone'}</strong>
                    <span className="muted small">edited · {formatStamp(r.edited_at)}</span>
                  </div>
                  {changes.length ? (
                    <dl className="diff">
                      {changes.map((k) => (
                        <div key={k}>
                          <dt>{LABELS[k]}</dt>
                          <dd><del>{show(k, r.snapshot[k])}</del><ins>{show(k, after[k])}</ins></dd>
                        </div>
                      ))}
                    </dl>
                  ) : <p className="small muted">Only pictures, audio or video changed.</p>}
                  <button className="btn ghost small-btn" disabled={busy} onClick={() => restore(r.snapshot)}>Restore the version before this edit</button>
                </li>
              );
            })}
            <li>
              <div className="tl-head">
                <Avatar id={meme.created_by} size={22} />
                <strong>{profileMap[meme.created_by]?.display_name || 'Someone'}</strong>
                <span className="muted small">put it on the shelf · {formatStamp(meme.created_at)}</span>
              </div>
            </li>
          </ol>
        )}
      </div>
    </Overlay>
  );
}
