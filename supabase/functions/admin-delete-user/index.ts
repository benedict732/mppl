import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: corsHeaders });

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const authorization = request.headers.get('Authorization');
  if (!authorization) return Response.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders });

  const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization } } });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) return Response.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders });

  const { data: profile } = await userClient.from('profiles').select('role,status').eq('id', userData.user.id).single();
  if (profile?.role !== 'superadmin' || profile.status !== 'aktif') return Response.json({ error: 'Forbidden' }, { status: 403, headers: corsHeaders });

  const { userId } = await request.json().catch(() => ({}));
  if (typeof userId !== 'string' || !userId) return Response.json({ error: 'userId wajib diisi.' }, { status: 400, headers: corsHeaders });
  if (userId === userData.user.id) return Response.json({ error: 'Super Admin tidak dapat menghapus akunnya sendiri.' }, { status: 400, headers: corsHeaders });

  const adminClient = createClient(supabaseUrl, serviceRoleKey);
  const { error: deleteError } = await adminClient.auth.admin.deleteUser(userId);
  if (deleteError) return Response.json({ error: deleteError.message }, { status: 400, headers: corsHeaders });
  return Response.json({ success: true }, { headers: corsHeaders });
});
