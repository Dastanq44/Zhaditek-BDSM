import { useEffect, useRef, useState } from 'react';
import { siteName } from '../api/index.js';
import { useApp } from '../App.jsx';
import { go } from '../lib.js';
import { Avatar, Icon } from './Bits.jsx';

export default function Header({ filters, setFilters }) {
  const { api, me, profileMap } = useApp();
  const [menu, setMenu] = useState(false);
  const searchRef = useRef(null);

  // "/" focuses search, like in most libraries of the internet.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) && !document.body.classList.contains('has-overlay')) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <button className="brand" onClick={() => { setFilters((f) => ({ ...f, q: '', person: null, tag: null })); go('/'); }}>
          <span className="brand-mark" aria-hidden="true"><span /><span /><span /></span>
          <span className="brand-name">{siteName}</span>
        </button>
        <label className="search">
          <Icon name="search" size={16} />
          <input
            ref={searchRef}
            placeholder="Search quotes, stories, people, tags…"
            value={filters.q}
            onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
          />
          {filters.q && <button className="icon-btn tiny" onClick={() => setFilters((f) => ({ ...f, q: '' }))} aria-label="Clear search"><Icon name="close" size={14} /></button>}
        </label>
        <div className="topbar-actions">
          <button className="btn ghost-dark" onClick={() => go('/random')} title="Open a random meme">
            <Icon name="shuffle" size={16} /> <span className="hide-sm">Random</span>
          </button>
          <button className="btn primary" onClick={() => go('/new')}>
            <Icon name="plus" size={16} /> <span className="hide-sm">Add meme</span>
          </button>
          <div className="menu-wrap">
            <button className="avatar-btn" onClick={() => setMenu((v) => !v)} aria-label="Your profile">
              <Avatar id={me.id} size={34} />
            </button>
            {menu && (
              <div className="menu" onMouseLeave={() => setMenu(false)}>
                <div className="menu-head">{profileMap[me.id]?.display_name}</div>
                <button onClick={() => { setMenu(false); go('/me'); }}>Edit my profile</button>
                <button onClick={() => { setMenu(false); setFilters((f) => ({ ...f, person: me.id })); }}>Memes with me</button>
                <button onClick={() => api.signOut()}>Sign out on this device</button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
