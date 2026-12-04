import { useEffect } from 'react';
import { useApp } from '../App.jsx';

export function Avatar({ id, size = 28, ring = false, title }) {
  const { profileMap } = useApp();
  const p = profileMap[id];
  const name = p?.display_name || '?';
  const initials = name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <span
      className={`avatar${ring ? ' ring' : ''}`}
      style={{ width: size, height: size, fontSize: size * 0.4, background: p?.color || '#8a8178' }}
      title={title ?? name}
    >
      {p?.avatarUrl ? <img src={p.avatarUrl} alt={name} /> : initials}
    </span>
  );
}

export function AvatarStack({ ids, size = 24, max = 5 }) {
  if (!ids?.length) return null;
  return (
    <span className="avatar-stack">
      {ids.slice(0, max).map((id) => <Avatar key={id} id={id} size={size} ring />)}
      {ids.length > max && <span className="avatar more" style={{ width: size, height: size, fontSize: size * 0.4 }}>+{ids.length - max}</span>}
    </span>
  );
}

export function Names({ ids }) {
  const { profileMap } = useApp();
  return ids.map((id) => profileMap[id]?.display_name || 'Someone').join(', ');
}

// Full-screen layer opened on top of the library. Esc or a click outside closes it.
export function Overlay({ onClose, children, size = '' }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`sheet ${size}`} role="dialog" aria-modal="true">{children}</div>
    </div>
  );
}

const PATHS = {
  close: 'M6 6l12 12M18 6L6 18',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  edit: 'M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4',
  history: 'M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 7v5l3 2',
  left: 'M15 6l-6 6 6 6',
  right: 'M9 6l6 6-6 6',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9.5h.01',
  audio: 'M12 3v18M8 8v8M4 11v2M16 6v12M20 10v4',
  video: 'M4 6h12v12H4zM16 10l5-3v10l-5-3',
  shuffle: 'M4 7h3c5 0 5 10 10 10h3M4 17h3c2 0 3-1.5 4-3.5M17 4l3 3-3 3M17 14l3 3-3 3M13 9.5C14 8 15 7 17 7h3',
  plus: 'M12 5v14M5 12h14',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5',
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  stop: 'M7 7h10v10H7z',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
};

export function Icon({ name, size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

export function Chip({ active, onClick, children, title }) {
  return <button type="button" className={`chip${active ? ' active' : ''}`} onClick={onClick} title={title}>{children}</button>;
}
