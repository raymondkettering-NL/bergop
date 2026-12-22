// Terugkeerpagina voor het inloggen van de widget. intervals.icu stuurt alleen naar een https-adres;
// deze pagina geeft de eenmalige code door aan het script in Scriptable. Zonder het geheime
// deel dat in Scriptable is gebleven (PKCE), kan niemand iets met die code.

// state = "<willekeurig>.<naam van het script in base64url>"
export function backUrl(search) {
  const q = new URLSearchParams(search);
  const state = q.get('state') || '';
  if (!q.has('code') && !q.has('error')) return null;
  let name;
  try {
    const b = state.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    name = new TextDecoder().decode(Uint8Array.from(atob(b), (c) => c.charCodeAt(0)));
  } catch { return null; }
  if (!name) return null;
  const pass = ['code', 'error', 'state'].filter((k) => q.has(k)).map((k) => `${k}=${encodeURIComponent(q.get(k))}`);
  return `scriptable:///run/${encodeURIComponent(name)}?${pass.join('&')}`;
}

const go = document.getElementById('go');
if (go) {
  const url = backUrl(location.search);
  if (location.search) history.replaceState(null, '', location.pathname); // de code niet in de adresbalk laten staan
  if (url) {
    document.getElementById('msg').textContent = 'Bijna klaar. Ga terug naar Scriptable om het inloggen af te maken.';
    go.href = url; go.hidden = false;
    location.href = url; // iOS vraagt of Scriptable open mag; anders is er de knop
  }
}
