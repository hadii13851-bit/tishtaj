const topic = 'tishtaj-menu-content-changed';

// Only signal invalidation. Every guest reads a fresh public response under anonymous RLS.
export function notifyMenuUpdate() {
  if (!('BroadcastChannel' in globalThis)) return;
  try {
    const channel = new BroadcastChannel(topic);
    channel.postMessage('refresh');
    channel.close();
  } catch { /* The public polling fallback remains available in private browsing. */ }
}
