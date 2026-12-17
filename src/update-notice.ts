import { avisarActualizacion } from './ui/aviso-actualizacion';

export function setupUpdateNotice() {
  const system = document.createElement('p');
  system.id = 'system-version';
  system.textContent = 'Sistema';
  system.setAttribute('role', 'status');
  document.querySelector('#game-status')!.append(system);
  const current = import.meta.env.VITE_BUILD_ID;
  if (!current) return;
  let shown = false, checking = false;
  async function check() {
    if (shown || checking || document.hidden) return;
    checking = true;
    try {
      const response = await fetch(import.meta.env.BASE_URL + 'version.json?t=' + Date.now(), {cache:'no-store'});
      if (!response.ok) return;
      const {version} = await response.json();
      if (typeof version !== 'string' || !version) return;
      if (version === current) { system.textContent = 'Sistema (Versión actualizada)'; return; }
      system.textContent = 'Sistema (Versión desactualizada)';
      system.style.color = '#ffcb32';
      shown = true;
      avisarActualizacion();
    } catch {} finally { checking=false; }
  }
  void check();window.setInterval(()=>void check(),60000);
  document.addEventListener('visibilitychange',()=>void check());
}
