import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://tnkvlxhfxtqfcssztzlx.supabase.co'
const supabaseKey = 'sb_publishable_K1BN2pvEfh2TmsOIdZwa1A_oU1wvi1h'

export const supabase = createClient(supabaseUrl, supabaseKey)