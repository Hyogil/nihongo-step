import {createClient} from '@supabase/supabase-js';
export const dynamic='force-dynamic';
export async function GET(){try{const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SECRET_KEY,{auth:{persistSession:false}});const {error}=await db.from('lessons').select('lesson_date').limit(1);return Response.json({database:!error,api_key_configured:!!process.env.OPENAI_API_KEY,cron_configured:!!process.env.CRON_SECRET},{status:error?503:200});}catch{return Response.json({database:false},{status:503});}}
