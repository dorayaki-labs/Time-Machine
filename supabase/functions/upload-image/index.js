// Edge Function: upload-image, puts a staff member's picture on the image host.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { makeDb } from '../_shared/db.js';
import { handleUploadImage } from '../_shared/handlers/uploadImage.js';
import { withCors } from '../_shared/cors.js';

const env = { get: (k) => Deno.env.get(k) };

Deno.serve((req) => {
  const admin = createClient(env.get('SUPABASE_URL'), env.get('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return handleUploadImage(req, { db: makeDb(admin), authApi: admin.auth, env })
    .then((res) => withCors(res, req, env));
});
