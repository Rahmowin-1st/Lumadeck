import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import postgres from 'npm:postgres@3.4.5';
import { createStudioHandler } from '../server/handler.mjs';
import { postgresStore } from '../server/postgres-store.mjs';
const sql=postgres(Deno.env.get('SUPABASE_DB_URL')!,{prepare:false,max:1,connect_timeout:8,idle_timeout:3});
Deno.serve(createStudioHandler({store:postgresStore(sql),apiKey:Deno.env.get('GEMINI_API_KEY')||'',modelOverride:Deno.env.get('LUMADECK_GEMINI_MODEL')||undefined,waitUntil:task=>EdgeRuntime.waitUntil(task)}));
