import {createClient} from '@supabase/supabase-js';
import {config} from '../lib/config.js';
let client;
export function getClient() {
  if (!config.connected) throw new Error('اتصال به Supabase تنظیم نشده است.');
  if (!client) client=createClient(config.endpoint,config.key,{
    auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storage:window.sessionStorage},
    global:{fetch:(input,init)=>fetch(input,{...init,cache:'no-store'})},
  });
  return client;
}
