import { createClient } from '@supabase/supabase-js';

// Talks to the real Supabase project. Every request is checked by the
// row-level-security rules in supabase/schema.sql, so even though this
// key is public, nothing is readable without logging in.
export function createSupabaseApi(url, anonKey) {
  const sb = createClient(url, anonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
  });

  const urlCache = new Map(); // path -> { url, expires }

  const MEME_FIELDS = [
    'title', 'quote', 'said_by', 'said_by_other', 'story', 'people', 'tags',
    'occurred_on', 'date_precision', 'place', 'links', 'quiz_enabled', 'quiz_snippet',
  ];

  function check({ data, error }) {
    if (error) throw new Error(error.message);
    return data;
  }

  function normalizeMeme(row) {
    const { meme_media, ...rest } = row;
    return { ...rest, media: (meme_media || []).sort((a, b) => a.position - b.position) };
  }

  return {
    mode: 'supabase',

    async getSession() {
      const { data } = await sb.auth.getSession();
      return data.session ? { user: { id: data.session.user.id, email: data.session.user.email } } : null;
    },

    onAuthChange(cb) {
      const { data } = sb.auth.onAuthStateChange((_event, session) => {
        cb(session ? { user: { id: session.user.id, email: session.user.email } } : null);
      });
      return () => data.subscription.unsubscribe();
    },

    async signIn(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Wrong email or password.' : error.message);
    },

    async signOut() {
      await sb.auth.signOut();
    },

    async listProfiles() {
      return check(await sb.from('profiles').select('*').order('created_at'));
    },

    async updateProfile(id, patch) {
      return check(await sb.from('profiles').update(patch).eq('id', id).select().single());
    },

    async listMemes() {
      const rows = check(
        await sb.from('memes').select('*, meme_media(*)').is('deleted_at', null).order('no', { ascending: false }),
      );
      return rows.map(normalizeMeme);
    },

    async getMeme(id) {
      return normalizeMeme(check(await sb.from('memes').select('*, meme_media(*)').eq('id', id).single()));
    },

    // draft: meme fields. media: { add: [{file, kind, caption, width, height}], update: [{id, caption, position}], remove: [ids] }
    async saveMeme(draft, media) {
      const fields = {};
      for (const k of MEME_FIELDS) if (k in draft) fields[k] = draft[k];
      let memeId = draft.id;
      if (memeId) {
        check(await sb.from('memes').update(fields).eq('id', memeId));
      } else {
        memeId = check(await sb.from('memes').insert(fields).select('id').single()).id;
      }

      if (media.remove.length) {
        const gone = check(await sb.from('meme_media').delete().in('id', media.remove).select('path'));
        // Remove the files too (only succeeds for files you uploaded; others just stay in storage).
        if (gone.length) await sb.storage.from('media').remove(gone.map((g) => g.path));
      }
      for (const u of media.update) {
        check(await sb.from('meme_media').update({ caption: u.caption, position: u.position }).eq('id', u.id));
      }
      for (const a of media.add) {
        const path = await this.uploadFile(`memes/${memeId}`, a.file);
        check(
          await sb.from('meme_media').insert({
            meme_id: memeId, kind: a.kind, path, caption: a.caption || null, mime: a.file.type,
            size_bytes: a.file.size, width: a.width || null, height: a.height || null, position: a.position,
          }),
        );
      }
      return this.getMeme(memeId);
    },

    async deleteMeme(id) {
      check(await sb.from('memes').update({ deleted_at: new Date().toISOString() }).eq('id', id));
    },

    async listRevisions(memeId) {
      return check(
        await sb.from('meme_revisions').select('*').eq('meme_id', memeId).order('edited_at', { ascending: false }),
      );
    },

    async uploadFile(folder, file) {
      const ext = (file.name?.split('.').pop() || mimeExt(file.type)).toLowerCase().replace(/[^a-z0-9]/g, '');
      const path = `${folder}/${crypto.randomUUID()}.${ext || 'bin'}`;
      check(await sb.storage.from('media').upload(path, file, { contentType: file.type, upsert: false }));
      return path;
    },

    // Turns private storage paths into short-lived links (1 hour), cached.
    async signUrls(paths) {
      const now = Date.now();
      const need = [...new Set(paths.filter(Boolean))].filter((p) => {
        const c = urlCache.get(p);
        return !c || c.expires < now + 5 * 60 * 1000;
      });
      if (need.length) {
        const res = check(await sb.storage.from('media').createSignedUrls(need, 3600));
        for (const r of res) if (r.signedUrl) urlCache.set(r.path, { url: r.signedUrl, expires: now + 3600 * 1000 });
      }
      const out = {};
      for (const p of paths) if (urlCache.has(p)) out[p] = urlCache.get(p).url;
      return out;
    },
  };
}

function mimeExt(type = '') {
  return { 'image/jpeg': 'jpg', 'image/png': 'png', 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3' }[type] || type.split('/')[1] || 'bin';
}
