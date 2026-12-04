import { useState } from 'react';
import { useApp } from '../App.jsx';
import { go, prepareAvatar } from '../lib.js';
import { Avatar, Icon, Overlay } from './Bits.jsx';

const COLORS = ['#b5653d', '#c39a5a', '#6b7f5e', '#5e8a86', '#4f6d8a', '#9a6b8f', '#7a5a45', '#8a4f4f', '#4a4a4a'];

export default function ProfileEditor({ onSaved }) {
  const { api, me, profileMap } = useApp();
  const p = profileMap[me.id] || {};
  const [name, setName] = useState(p.display_name || '');
  const [color, setColor] = useState(p.color || COLORS[0]);
  const [bio, setBio] = useState(p.bio || '');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pick = async (f) => {
    if (!f) return;
    try {
      const out = await prepareAvatar(f);
      setFile(out);
      setPreview(URL.createObjectURL(out));
    } catch (e) { setError(e.message); }
  };

  const save = async (e) => {
    e.preventDefault();
    if (!name.trim()) return setError('Your name cannot be empty.');
    setBusy(true);
    try {
      const patch = { display_name: name.trim(), color, bio: bio.trim() || null };
      if (file) patch.avatar_path = await api.uploadFile(`avatars/${me.id}`, file);
      await api.updateProfile(me.id, patch);
      await onSaved();
      go('/');
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Overlay onClose={() => go('/')}>
      <div className="sheet-bar">
        <span className="catalog">Your library card</span>
        <button className="icon-btn" onClick={() => go('/')}><Icon name="close" /></button>
      </div>
      <form className="editor" onSubmit={save}>
        <div className="profile-pic">
          {preview ? <span className="avatar" style={{ width: 96, height: 96 }}><img src={preview} alt="" /></span> : <Avatar id={me.id} size={96} />}
          <label className="btn ghost">
            Change picture
            <input type="file" hidden accept="image/*" onChange={(e) => pick(e.target.files[0])} />
          </label>
        </div>
        <label className="field">
          <span>Name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} />
        </label>
        <div className="field">
          <span>Colour</span>
          <div className="swatches">
            {COLORS.map((c) => (
              <button type="button" key={c} className={`swatch${c === color ? ' active' : ''}`} style={{ background: c }} onClick={() => setColor(c)} aria-label={c} />
            ))}
          </div>
        </div>
        <label className="field">
          <span>About you (optional)</span>
          <input value={bio} onChange={(e) => setBio(e.target.value)} maxLength={140} placeholder="Known for…" />
        </label>
        <p className="small muted">Signed in as {me.email}</p>
        {error && <div className="form-error">{error}</div>}
        <div className="editor-actions">
          <span className="spacer" />
          <button type="button" className="btn ghost" onClick={() => go('/')}>Cancel</button>
          <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Overlay>
  );
}
