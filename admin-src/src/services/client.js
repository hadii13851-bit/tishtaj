import {createClient} from '@supabase/supabase-js';
import {config} from '../lib/config.js';
let client;
// Keep cancellation active through response body reads, including stalled JSON.
function panelFetch(input, init = {}) {
  const parent = init.signal || input?.signal;
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (parent?.aborted) cancel();
  else parent?.addEventListener('abort', cancel, {once:true});
  const auth = String(input?.url || input).includes('/auth/v1/');
  setTimeout(() => {
    parent?.removeEventListener('abort', cancel);
    cancel();
  }, auth ? 12000 : 25000);
  return fetch(input, {...init, cache:'no-store', signal:controller.signal});
}
export function getClient() {
  if (!config.connected) throw new Error('اتصال به Supabase تنظیم نشده است.');
  if (!client) client=createClient(config.endpoint,config.key,{
    auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storage:window.sessionStorage},
    global:{fetch:panelFetch},
  });
  return client;
}
