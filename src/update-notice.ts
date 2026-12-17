import './update-notice.css';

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
      const notice = document.createElement('aside'); notice.id='update-notice'; notice.setAttribute('role','status');
      const message=document.createElement('p');message.textContent='Hay una actualización. Recarga para instalarla; la partida se reiniciará.';
      const reload=document.createElement('button');reload.textContent='Actualizar';reload.onclick=()=>location.reload();
      const later=document.createElement('button');later.textContent='Después';later.onclick=()=>notice.remove();
      const actions=document.createElement('div');actions.className='update-notice-actions';actions.append(reload,later);
      notice.append(message,actions);document.body.append(notice);
    } catch {} finally { checking=false; }
  }
  void check();window.setInterval(()=>void check(),60000);
  document.addEventListener('visibilitychange',()=>void check());
}
