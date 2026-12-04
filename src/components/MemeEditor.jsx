import { useEffect, useRef, useState } from 'react';
import { useApp } from '../App.jsx';
import { go, kindOf, MAX_FILE, prepareImage, prettySize, safeLink, useSignedUrls } from '../lib.js';
import { Avatar, Icon, Overlay } from './Bits.jsx';

const EMPTY = {
  title: '', quote: '', said_by: [], said_by_other: '', story: '', people: [], tags: [],
  occurred_on: '', date_precision: 'day', place: '', links: [], quiz_enabled: true, quiz_snippet: '',
};

export default function MemeEditor({ meme, onSaved, onDeleted }) {
  const { api, me, profiles, allTags } = useApp();
  const [d, setD] = useState(() => (meme ? { ...EMPTY, ...nullsToEmpty(meme) } : { ...EMPTY, said_by: [], people: [me.id] }));
  const [media, setMedia] = useState(() => (meme?.media || []).map((m) => ({ ...m, existing: true })));
  const [removed, setRemoved] = useState([]);
  const [tagInput, setTagInput] = useState('');
  const [linksText, setLinksText] = useState((meme?.links || []).join('\n'));
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const urls = useSignedUrls(api, media.filter((m) => m.existing).map((m) => m.path));
  const dirty = useRef(false);

  const set = (patch) => { dirty.current = true; setD((x) => ({ ...x, ...patch })); };
  const toggle = (field, id) => set({ [field]: d[field].includes(id) ? d[field].filter((x) => x !== id) : [...d[field], id] });

  const close = () => {
    if (dirty.current && !window.confirm('Leave without saving your changes?')) return;
    go(meme ? `/m/${meme.no}` : '/');
  };

  const addTag = (raw) => {
    const t = raw.trim().replace(/^#/, '').toLowerCase().replace(/\s+/g, '-');
    if (t && !d.tags.includes(t)) set({ tags: [...d.tags, t] });
    setTagInput('');
  };

  const addFiles = async (files) => {
    setError('');
    for (const file of files) {
      const kind = kindOf(file);
      if (!kind) { setError(`"${file.name}" is not a picture, audio or video.`); continue; }
      let prepared = { file, width: null, height: null };
      if (kind === 'image') {
        setBusy('Shrinking picture…');
        try { prepared = await prepareImage(file); } catch (e) { setError(e.message); continue; } finally { setBusy(''); }
      }
      if (prepared.file.size > MAX_FILE) {
        setError(`"${file.name}" is ${prettySize(prepared.file.size)}. Files must be under 50 MB: trim it, or upload it to YouTube/Drive and paste the link below.`);
        continue;
      }
      dirty.current = true;
      setMedia((list) => [...list, { tmpId: crypto.randomUUID(), kind, file: prepared.file, width: prepared.width, height: prepared.height, caption: '', preview: URL.createObjectURL(prepared.file) }]);
    }
  };

  const move = (i, dir) => setMedia((list) => {
    const j = i + dir;
    if (j < 0 || j >= list.length) return list;
    const copy = [...list];
    [copy[i], copy[j]] = [copy[j], copy[i]];
    dirty.current = true;
    return copy;
  });

  const removeMedia = (i) => setMedia((list) => {
    const m = list[i];
    if (m.existing) setRemoved((r) => [...r, m.id]);
    dirty.current = true;
    return list.filter((_, k) => k !== i);
  });

  const save = async (e) => {
    e.preventDefault();
    if (!d.title.trim()) return setError('Give it a title.');
    if (tagInput.trim()) addTag(tagInput);
    const links = linksText.split(/\s+/).map((s) => s.trim()).filter(Boolean);
    const bad = links.find((l) => !safeLink(l));
    if (bad) return setError(`"${bad}" does not look like a web link (it should start with https://).`);
    setBusy(media.some((m) => !m.existing) ? 'Uploading…' : 'Saving…');
    setError('');
    try {
      const tags = tagInput.trim() ? [...new Set([...d.tags, tagInput.trim().replace(/^#/, '').toLowerCase()])] : d.tags;
      const draft = {
        id: meme?.id,
        title: d.title.trim(),
        quote: d.quote.trim() || null,
        said_by: d.said_by,
        said_by_other: d.said_by_other.trim() || null,
        story: d.story.trim() || null,
        people: d.people,
        tags,
        occurred_on: d.date_precision === 'unknown' ? null : d.occurred_on || null,
        date_precision: d.occurred_on ? d.date_precision : 'unknown',
        place: d.place.trim() || null,
        links,
        quiz_enabled: d.quiz_enabled,
        quiz_snippet: d.quiz_snippet.trim() || null,
      };
      const saved = await api.saveMeme(draft, {
        remove: removed,
        update: media.map((m, i) => ({ m, i })).filter(({ m }) => m.existing).map(({ m, i }) => ({ id: m.id, caption: m.caption || null, position: i })),
        add: media.map((m, i) => ({ m, i })).filter(({ m }) => !m.existing).map(({ m, i }) => ({ file: m.file, kind: m.kind, caption: m.caption, width: m.width, height: m.height, position: i })),
      });
      dirty.current = false;
      onSaved(saved);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  };

  const remove = async () => {
    if (!window.confirm(`Take "${meme.title}" off the shelves? It stays in the database history and can be brought back from Supabase.`)) return;
    setBusy('Removing…');
    try { await api.deleteMeme(meme.id); dirty.current = false; onDeleted(meme.id); } catch (err) { setError(err.message); setBusy(''); }
  };

  const unusedTags = allTags.filter((t) => !d.tags.includes(t));

  return (
    <Overlay onClose={close} size="wide">
      <div className="sheet-bar">
        <span className="catalog">{meme ? `Editing № ${meme.no}` : 'New meme'}</span>
        <button className="icon-btn" onClick={close} title="Close"><Icon name="close" /></button>
      </div>
      <form className="editor" onSubmit={save}>
        <label className="field">
          <span>Title <em>*</em></span>
          <input value={d.title} onChange={(e) => set({ title: e.target.value })} placeholder="What do we call this one?" maxLength={200} autoFocus={!meme} />
        </label>

        <label className="field">
          <span>The phrase or quote</span>
          <textarea className="serif" rows={3} value={d.quote} onChange={(e) => set({ quote: e.target.value })} placeholder="Exactly as it was said…" />
        </label>

        <div className="field">
          <span>Who said it</span>
          <PeoplePicker profiles={profiles} selected={d.said_by} onToggle={(id) => toggle('said_by', id)} />
          <input value={d.said_by_other} onChange={(e) => set({ said_by_other: e.target.value })} placeholder="…or someone outside the group (e.g. the taxi driver)" />
        </div>

        <label className="field">
          <span>The story</span>
          <textarea rows={5} value={d.story} onChange={(e) => set({ story: e.target.value })} placeholder="How did it happen? Why is it funny? Context for future generations." />
        </label>

        <div className="field">
          <span>Who was there</span>
          <PeoplePicker profiles={profiles} selected={d.people} onToggle={(id) => toggle('people', id)} />
        </div>

        <div className="field-row">
          <label className="field">
            <span>When</span>
            <input type="date" value={d.occurred_on} onChange={(e) => set({ occurred_on: e.target.value })} disabled={d.date_precision === 'unknown'} />
          </label>
          <label className="field">
            <span>How sure</span>
            <select value={d.date_precision} onChange={(e) => set({ date_precision: e.target.value })}>
              <option value="day">Exact day</option>
              <option value="month">Only the month</option>
              <option value="year">Only the year</option>
              <option value="unknown">No idea</option>
            </select>
          </label>
          <label className="field">
            <span>Where</span>
            <input value={d.place} onChange={(e) => set({ place: e.target.value })} placeholder="Optional" />
          </label>
        </div>

        <div className="field">
          <span>Tags</span>
          <div className="tags-edit">
            {d.tags.map((t) => (
              <button type="button" key={t} className="chip active" onClick={() => set({ tags: d.tags.filter((x) => x !== t) })} title="Remove">#{t} ×</button>
            ))}
            <input
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(tagInput); } }}
              onBlur={() => tagInput && addTag(tagInput)}
              placeholder="type and press Enter"
              list="tag-suggestions"
            />
            <datalist id="tag-suggestions">{unusedTags.map((t) => <option key={t} value={t} />)}</datalist>
          </div>
          {unusedTags.length > 0 && (
            <div className="tag-suggest small">
              {unusedTags.slice(0, 12).map((t) => <button type="button" key={t} className="chip" onClick={() => addTag(t)}>#{t}</button>)}
            </div>
          )}
        </div>

        <div className="field">
          <span>Pictures, voice and video</span>
          <div className="media-edit">
            {media.map((m, i) => (
              <div className="media-item" key={m.id || m.tmpId}>
                <div className="media-thumb">
                  {m.kind === 'image' && (m.preview || urls[m.path]) ? <img src={m.preview || urls[m.path]} alt="" /> : <Icon name={m.kind} size={26} />}
                </div>
                <div className="media-info">
                  <div className="small muted">{m.kind}{m.file ? ` · ${prettySize(m.file.size)} · new` : ''}</div>
                  {m.kind === 'audio' && (m.preview || urls[m.path]) && <audio controls preload="metadata" src={m.preview || urls[m.path]} />}
                  <input value={m.caption || ''} onChange={(e) => { dirty.current = true; setMedia((l) => l.map((x, k) => (k === i ? { ...x, caption: e.target.value } : x))); }} placeholder="Caption (optional)" />
                </div>
                <div className="media-tools">
                  <button type="button" className="icon-btn tiny" onClick={() => move(i, -1)} disabled={i === 0} title="Move up"><Icon name="up" size={15} /></button>
                  <button type="button" className="icon-btn tiny" onClick={() => move(i, 1)} disabled={i === media.length - 1} title="Move down"><Icon name="down" size={15} /></button>
                  <button type="button" className="icon-btn tiny danger" onClick={() => removeMedia(i)} title="Remove"><Icon name="trash" size={15} /></button>
                </div>
              </div>
            ))}
            <div className="media-add">
              <label className="btn ghost">
                <Icon name="plus" size={16} /> Add files
                <input type="file" hidden multiple accept="image/*,audio/*,video/*" onChange={(e) => { addFiles([...e.target.files]); e.target.value = ''; }} />
              </label>
              <Recorder onDone={(file) => addFiles([file])} />
              <span className="small muted">Photos are shrunk automatically. Max 50 MB per file.</span>
            </div>
          </div>
        </div>

        <label className="field">
          <span>Links (big videos on YouTube, Drive, Instagram…), one per line</span>
          <textarea rows={2} value={linksText} onChange={(e) => { dirty.current = true; setLinksText(e.target.value); }} placeholder="https://…" />
        </label>

        <details className="quiz-box">
          <summary>Quiz settings (for the future guess-the-meme game)</summary>
          <label className="check">
            <input type="checkbox" checked={d.quiz_enabled} onChange={(e) => set({ quiz_enabled: e.target.checked })} />
            Can appear in the quiz
          </label>
          <label className="field">
            <span>Quiz hint (optional): the part shown when guessing. If empty, the quiz will cut the quote itself.</span>
            <input value={d.quiz_snippet} onChange={(e) => set({ quiz_snippet: e.target.value })} placeholder={d.quote ? `e.g. "${d.quote.split(' ').slice(0, 3).join(' ')} …"` : ''} />
          </label>
        </details>

        {error && <div className="form-error">{error}</div>}

        <div className="editor-actions">
          {meme && <button type="button" className="btn danger-ghost" onClick={remove} disabled={!!busy}><Icon name="trash" size={16} /> Remove</button>}
          <span className="spacer" />
          <button type="button" className="btn ghost" onClick={close} disabled={!!busy}>Cancel</button>
          <button className="btn primary" disabled={!!busy}>{busy || (meme ? 'Save changes' : 'Put on the shelf')}</button>
        </div>
      </form>
    </Overlay>
  );
}

function PeoplePicker({ profiles, selected, onToggle }) {
  return (
    <div className="people-pick">
      {profiles.map((p) => (
        <button type="button" key={p.id} className={`person-pill${selected.includes(p.id) ? ' active' : ''}`} onClick={() => onToggle(p.id)}>
          <Avatar id={p.id} size={24} /> <span>{p.display_name}</span>
        </button>
      ))}
    </div>
  );
}

// Records a voice clip straight from the microphone.
function Recorder({ onDone }) {
  const [rec, setRec] = useState(null);
  const [secs, setSecs] = useState(0);
  const [err, setErr] = useState('');
  useEffect(() => {
    if (!rec) return;
    const t = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [rec]);

  if (typeof MediaRecorder === 'undefined') return null;

  const start = async () => {
    setErr('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported(t)) || '';
      const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      const chunks = [];
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const mime = (r.mimeType || 'audio/webm').split(';')[0];
        const ext = mime.includes('mp4') ? 'm4a' : 'webm';
        onDone(new File(chunks, `voice-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.${ext}`, { type: mime }));
      };
      r.start();
      setSecs(0);
      setRec(r);
    } catch {
      setErr('Microphone not allowed.');
    }
  };
  const stop = () => { rec.stop(); setRec(null); };

  return rec ? (
    <button type="button" className="btn recording" onClick={stop}><Icon name="stop" size={16} /> Stop · {Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}</button>
  ) : (
    <>
      <button type="button" className="btn ghost" onClick={start}><Icon name="mic" size={16} /> Record voice</button>
      {err && <span className="small form-error-inline">{err}</span>}
    </>
  );
}

function nullsToEmpty(m) {
  const out = {};
  for (const [k, v] of Object.entries(m)) out[k] = v ?? (k in EMPTY ? EMPTY[k] : v);
  return out;
}
