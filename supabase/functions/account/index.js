// Edge Function: account, for changing or deleting your own account
// (see _shared/handlers/account.js).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { makeDb } from '../_shared/db.js';
import { handleAccount } from '../_shared/handlers/account.js';
import { withCors } from '../_shared/cors.js';

const env = { get: (k) => Deno.env.get(k) };

function makeStore(admin) {
  const must = ({ data, error, count }) => { if (error) throw new Error(error.message); return data ?? count; };
  const literal = (text) => text.replace(/[\\%_]/g, '\\$&');
  return {
    nameTaken: async (name, id) => {
      const same = (column) => admin.from('profiles').select('id').neq('id', id).ilike(column, literal(name)).limit(1);
      const [names, usernames] = await Promise.all([same('display_name'), same('username')]);
      return must(names).length + must(usernames).length > 0;
    },
    changesToday: async (id) => must(await admin.from('audit_logs').select('id', { count: 'exact', head: true })
      .eq('actor_id', id).eq('action', 'account.profile_changed')
      .gte('created_at', new Date(Date.now() - 86_400_000).toISOString())) ?? 0,
    save: async (id, patch) => must(await admin.from('profiles').update(patch).eq('id', id).select('*').single()),
    remove: async (id) => { must(await admin.rpc('delete_account', { p_user: id })); },
  };
}

Deno.serve((req) => {
  const admin = createClient(env.get('SUPABASE_URL'), env.get('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return handleAccount(req, { db: makeDb(admin), authApi: admin.auth, env, store: makeStore(admin) })
    .catch((err) => {
      console.error('account:', err);
      return new Response(JSON.stringify({ error: 'That did not work. Nothing was changed.' }), { status: 500, headers: { 'Content-Type': 'application/json' } });
    })
    .then((res) => withCors(res, req, env));
});
