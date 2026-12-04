import { useCallback, useEffect, useState } from 'react';
import { useApp } from '../App.jsx';
import { formatMemeDate, formatStamp, go, memeLink, safeLink, useSignedUrls } from '../lib.js';
import { Avatar, Icon, Names, Overlay } from './Bits.jsx';

export default function MemeModal({ meme, list }) {
  const { api, profileMap } = useApp();
  const [copied, setCopied] = useState(false);
  const [zoom, setZoom] = useState(null);
  const urls = useSignedUrls(api, meme.media.map((m) => m.path));

  const idx = list.findIndex((m) => m.id === meme.id);
  const prev = idx > 0 ? list[idx - 1] : null;
  const next = idx >= 0 && idx < list.length - 1 ? list[idx + 1] : null;

  const close = useCallback(() => (zoom ? setZoom(null) : go('/')), [zoom]);

  useEffect(() => {
    const onKey = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
      if (e.key === 'ArrowLeft' && prev) go(`/m/${prev.no}`);
      if (e.key === 'ArrowRight' && next) go(`/m/${next.no}`);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [prev, next]);

  const share = async () => {
    const url = memeLink(meme.no);
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: meme.title, url });
      else { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    } catch { /* user closed the share sheet */ }
  };

  const images = meme.media.filter((m) => m.kind === 'image');
  const audios = meme.media.filter((m) => m.kind === 'audio');
  const videos = meme.media.filter((m) => m.kind === 'video');
  const links = (meme.links || []).filter(safeLink);
  const edited = meme.updated_by && meme.updated_at !== meme.created_at;

  return (
    <Overlay onClose={close} size="wide">
      <div className="sheet-bar">
        <span className="catalog">№ {meme.no}</span>
        <div className="sheet-actions">
          <button className="icon-btn" onClick={share} title="Copy link to this meme">
            <Icon name="link" /> <span className="hide-sm">{copied ? 'Link copied' : 'Share'}</span>
          </button>
          <button className="icon-btn" onClick={() => go(`/m/${meme.no}/history`)} title="Edit history"><Icon name="history" /></button>
          <button className="icon-btn" onClick={() => go(`/m/${meme.no}/edit`)} title="Edit"><Icon name="edit" /> <span className="hide-sm">Edit</span></button>
          <button className="icon-btn" onClick={() => go('/')} title="Close (Esc)"><Icon name="close" /></button>
        </div>
      </div>

      <article className="meme">
        {meme.quote && (
          <figure className="meme-quote">
            <blockquote>{meme.quote}</blockquote>
            {(meme.said_by.length > 0 || meme.said_by_other) && (
              <figcaption>
                {meme.said_by.map((id) => <Avatar key={id} id={id} size={26} />)}
                <span>— <Names ids={meme.said_by} />{meme.said_by.length > 0 && meme.said_by_other ? ', ' : ''}{meme.said_by_other}</span>
              </figcaption>
            )}
          </figure>
        )}
        <h2 className="meme-title">{meme.title}</h2>
        <div className="meme-meta">
          <span>{formatMemeDate(meme.occurred_on, meme.date_precision)}</span>
          {meme.place && <span>· {meme.place}</span>}
          {meme.tags.map((t) => <span key={t} className="tag">#{t}</span>)}
        </div>

        {meme.story && <div className="meme-story">{meme.story.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}</div>}

        {images.length > 0 && (
          <div className={`gallery n${Math.min(images.length, 3)}`}>
            {images.map((m) => (
              <figure key={m.id}>
                {urls[m.path] ? <img src={urls[m.path]} alt={m.caption || meme.title} onClick={() => setZoom(urls[m.path])} loading="lazy" /> : <div className="img-ph" />}
                {m.caption && <figcaption>{m.caption}</figcaption>}
              </figure>
            ))}
          </div>
        )}
        {audios.map((m) => (
          <div className="audio" key={m.id}>
            <Icon name="audio" />
            <div>
              {m.caption && <div className="small">{m.caption}</div>}
              {urls[m.path] && <audio controls preload="metadata" src={urls[m.path]} />}
            </div>
          </div>
        ))}
        {videos.map((m) => (
          <figure className="video" key={m.id}>
            {urls[m.path] && <video controls preload="metadata" playsInline src={urls[m.path]} />}
            {m.caption && <figcaption>{m.caption}</figcaption>}
          </figure>
        ))}
        {links.length > 0 && (
          <ul className="links">
            {links.map((u) => <li key={u}><Icon name="globe" size={15} /> <a href={u} target="_blank" rel="noreferrer noopener">{u.replace(/^https?:\/\/(www\.)?/, '').slice(0, 60)}</a></li>)}
          </ul>
        )}

        {meme.people.length > 0 && (
          <div className="involved">
            <span className="label">In this memory</span>
            <div className="involved-list">
              {meme.people.map((id) => <span key={id} className="person"><Avatar id={id} size={24} />{profileMap[id]?.display_name}</span>)}
            </div>
          </div>
        )}

        <footer className="meme-foot small muted">
          Added by {profileMap[meme.created_by]?.display_name || 'someone'} · {formatStamp(meme.created_at)}
          {edited && <> · edited by {profileMap[meme.updated_by]?.display_name || 'someone'} {formatStamp(meme.updated_at)}</>}
        </footer>
      </article>

      <nav className="pager">
        <button className="btn ghost" disabled={!prev} onClick={() => prev && go(`/m/${prev.no}`)}><Icon name="left" size={16} /> {prev ? `№ ${prev.no}` : ''}</button>
        <button className="btn ghost" onClick={() => go('/random')}><Icon name="shuffle" size={16} /> Random</button>
        <button className="btn ghost" disabled={!next} onClick={() => next && go(`/m/${next.no}`)}>{next ? `№ ${next.no}` : ''} <Icon name="right" size={16} /></button>
      </nav>

      {zoom && <div className="lightbox" onClick={() => setZoom(null)}><img src={zoom} alt="" /></div>}
    </Overlay>
  );
}
