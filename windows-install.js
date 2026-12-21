// VitaControl 4.5.0 — browser-managed installation on Windows.
(() => {
  'use strict';
  const note = 'Instale o VitaControl no Windows pela tela de login ou pelo menu principal. Abra o app pelo menu Iniciar e use a mesma conta para acessar o FinControl e os demais módulos.';
  vcReleases69.unshift({version:'VitaControl 4.5.0',date:'2026-12-21',description:note});
  Object.assign(vcLangDict79, {
    [note]:['Install VitaControl on Windows from the login screen or main menu. Open it from Start and sign in with the same account for FinControl and all other modules.','Instala VitaControl en Windows desde el inicio de sesión o el menú principal. Ábrelo desde Inicio y usa la misma cuenta para acceder a FinControl y los demás módulos.'],
    'Instalar no Windows':['Install on Windows','Instalar en Windows'],
    'As preferências desta central ficam no dispositivo. Os módulos continuam sincronizados na nuvem.':['These preferences are stored on this device. Modules stay synced to the cloud.','Estas preferencias se guardan en el dispositivo. Los módulos se mantienen sincronizados en la nube.']
  });
  const copy = {
    'pt-BR': {
      title:'Instalar no Windows',
      intro:'Abra o VitaControl pelo menu Iniciar, em uma janela própria. Use a mesma conta para acessar o FinControl e os demais módulos.',
      edge:'Abra o menu (…) → Mais ferramentas → Aplicativos → Instale este site como um aplicativo.',
      chrome:'Abra o menu (⋮) → Transmitir, salvar e compartilhar → Instalar esta página como um app.',
      hint:'É preciso estar conectado à internet para entrar e sincronizar seus dados.',
      done:'VitaControl instalado', start:'Procure por VitaControl no menu Iniciar do Windows.',
      install:'Instalar',close:'Fechar'
    },
    'en-US': {
      title:'Install on Windows',
      intro:'Open VitaControl from Start in its own window. Use the same account for FinControl and the other modules.',
      edge:'Open the menu (…) → More tools → Apps → Install this site as an app.',
      chrome:'Open the menu (⋮) → Cast, save, and share → Install page as app.',
      hint:'You need an internet connection to sign in and sync your data.',
      done:'VitaControl installed',start:'Search for VitaControl in the Windows Start menu.',
      install:'Install',close:'Close'
    },
    'es-ES': {
      title:'Instalar en Windows',
      intro:'Abre VitaControl desde Inicio en su propia ventana. Usa la misma cuenta para acceder a FinControl y los demás módulos.',
      edge:'Abre el menú (…) → Más herramientas → Aplicaciones → Instalar este sitio como una aplicación.',
      chrome:'Abre el menú (⋮) → Enviar, guardar y compartir → Instalar página como aplicación.',
      hint:'Necesitas conexión a internet para iniciar sesión y sincronizar tus datos.',
      done:'VitaControl instalado',start:'Busca VitaControl en el menú Inicio de Windows.',
      install:'Instalar',close:'Cerrar'
    }
  };

  const elem = suffix => document.getElementById('vcInstall'+suffix+'450');
  const dialog=elem(''), go=elem('Go'), close=elem('Close');
  const standalone = window.matchMedia?.('(display-mode: standalone)');
  let installed=!!standalone?.matches || navigator.standalone===true;
  let offer=null, busy=false;

  function render() {
    const t=copy[vcLang79()] || copy['pt-BR'];
    elem('Title').textContent=installed?t.done:t.title;
    elem('Intro').textContent=installed?t.start:t.intro;
    elem('Edge').textContent=t.edge;
    elem('Chrome').textContent=t.chrome;
    elem('Steps').hidden=installed || !!offer;
    elem('Hint').textContent=t.hint;
    close.textContent=t.close;
    go.textContent=t.install;
    go.hidden=installed || !offer;
  }
  function show() {
    render();
    if (!dialog.open) dialog.showModal();
    (go.hidden?close:go).focus();
  }
  function markInstalled() {
    installed=true;
    offer=null;
    document.documentElement.setAttribute('data-vc-installed','');
    if (dialog.open) render();
  }
  async function requestInstall() {
    if (busy || installed) return;
    if (!offer) {show();return}
    const promptEvent=offer;
    offer=null;
    busy=true;
    if (dialog.open) dialog.close();
    try {
      await promptEvent.prompt();
      const choice=await promptEvent.userChoice;
      if (choice.outcome==='accepted') markInstalled();
    } catch {
      if (!installed) show();
    } finally {busy=false}
  }

  if (installed) markInstalled();
  window.addEventListener('beforeinstallprompt',event=>{
    if (installed) return;
    event.preventDefault();
    offer=event;
    if (dialog.open) render();
  });
  window.addEventListener('appinstalled',markInstalled);
  standalone?.addEventListener?.('change',e=>{if(e.matches)markInstalled()});
  document.addEventListener('click',event=>{
    if (event.target.closest?.('[data-vc-install]')) requestInstall();
  });
  close.addEventListener('click',()=>dialog.close());
  go.addEventListener('click',requestInstall);

  if (location.protocol==='https:' && navigator.serviceWorker) {
    navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
      .catch(()=>console.warn('VitaControl: o aviso de conexão indisponível não foi ativado.'));
  }
  const query=new URLSearchParams(location.search);
  if (!installed && query.get('instalar')==='windows' && !query.has('recovery') && !location.hash) show();
})();
