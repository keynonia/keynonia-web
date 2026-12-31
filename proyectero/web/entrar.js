const q = location.search; history.replaceState(null, '', location.pathname); new BroadcastChannel('proyectero-entrar').postMessage(q || '?'); setTimeout(() => close(), 400);
