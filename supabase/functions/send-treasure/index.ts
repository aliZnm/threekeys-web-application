// Supabase Edge Function: anonymous treasure submission.
// Deploy: supabase functions deploy send-treasure --no-verify-jwt
import { createClient } from 'npm:@supabase/supabase-js@2'
import { createHandler } from './handler.ts'

const url = Deno.env.get('SUPABASE_URL')
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
if (!url || !serviceKey) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set')

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const handler = createHandler({
  submitMessage: async (args) => {
    const { data, error } = await admin.rpc('submit_message', args)
    return { data, error: error ? { message: error.message, code: error.code } : null }
  },
  fingerprintSecret: Deno.env.get('FINGERPRINT_SECRET') ?? serviceKey,
  turnstileSecret: Deno.env.get('TURNSTILE_SECRET_KEY') || undefined,
  allowedOrigins: Deno.env.get('ALLOWED_ORIGINS') ?? '*',
})

Deno.serve(handler)
