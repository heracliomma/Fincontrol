// VitaControl — browser-managed installation on desktop, Android and iOS.
(() => {
  'use strict';
  const note = 'Instale o VitaControl no Windows pela tela de login ou pelo menu principal. Abra o app pelo menu Iniciar e use a mesma conta para acessar o FinControl e os demais módulos.';
  vcReleases69.unshift({version:'VitaControl 4.5.0',date:'2026-12-21',description:note});
  Object.assign(vcLangDict79, {
    [note]:['Install VitaControl on Windows from the login screen or main menu. Open it from Start and sign in with the same account for FinControl and all other modules.','Instala VitaControl en Windows desde el inicio de sesión o el menú principal. Ábrelo desde Inicio y usa la misma cuenta para acceder a FinControl y los demás módulos.'],
    'Instalar VitaControl':['Install VitaControl','Instalar VitaControl'],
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

  const mobile = {
    'pt-BR': {
      intro:'Use a mesma conta no celular e no computador. Aguarde “Sincronizado” antes de trocar de dispositivo.',
      android:'Abra este link no Chrome. Toque em ⋮ e escolha “Instalar e criar atalho” ou “Adicionar à tela inicial”.',
      androidEnd:'Toque em “Instalar” e confirme. Se aparecer “Criar atalho”, ele abrirá a versão web.',
      ios:'Abra este link no Safari e toque em Compartilhar. Se necessário, abra o menu (…) primeiro.',
      iosEnd:'Toque em “Adicionar à Tela de Início”, ative “Abrir como App da Web” se aparecer e toque em “Adicionar”.',
      start:'Abra o VitaControl pela tela inicial e entre com sua conta.',
      confirm:'Na tela inicial',qr:'Escaneie com a câmera do celular para abrir este link.'
    },
    'en-US': {
      intro:'Use the same account on your phone and computer. Wait for sync to finish before switching devices.',
      android:'Open this link in Chrome. Tap ⋮ and select Install and create shortcut or Add to Home screen.',
      androidEnd:'Tap Install and confirm. Create shortcut opens the web version.',
      ios:'Open this link in Safari and tap Share. Open the (…) menu first if needed.',
      iosEnd:'Tap Add to Home Screen. Turn on Open as Web App if available and tap Add.',
      start:'Open VitaControl from the Home Screen and sign in.',
      confirm:'Home Screen',qr:'Scan with your phone camera to open this link.'
    },
    'es-ES': {
      intro:'Usa la misma cuenta en el móvil y el ordenador. Espera a que termine la sincronización antes de cambiar de dispositivo.',
      android:'Abre este enlace en Chrome. Pulsa ⋮ y selecciona Instalar y crear acceso directo o Añadir a la pantalla de inicio.',
      androidEnd:'Pulsa Instalar y confirma. Crear acceso directo abre la versión web.',
      ios:'Abre el enlace en Safari y pulsa Compartir. Si hace falta, abre antes el menú (…).',
      iosEnd:'Pulsa Añadir a pantalla de inicio. Activa Abrir como app web si aparece y pulsa Añadir.',
      start:'Abre VitaControl desde la pantalla de inicio e inicia sesión.',
      confirm:'Pantalla de inicio',qr:'Escanea con la cámara del móvil para abrir este enlace.'
    }
  };
  const query=new URLSearchParams(location.search);
  const target=query.get('instalar');
  const ua=navigator.userAgent||'';
  const device=/iPhone|iPad|iPod/i.test(ua)||(/Macintosh/i.test(ua)&&navigator.maxTouchPoints>1)?'ios':
    /Android/i.test(ua)?'android':'windows';
  let platform=['android','ios','windows'].includes(target)?target:
    target==='mobile'&&device==='windows'?'android':device;
  const elem = suffix => document.getElementById('vcInstall'+suffix+'450');
  const dialog=elem(''), go=elem('Go'), close=elem('Close');
  const standalone = window.matchMedia?.('(display-mode: standalone)');
  let installed=!!standalone?.matches || navigator.standalone===true;
  let offer=null, busy=false;

  function render() {
    const lang=vcLang79(),t=copy[lang]||copy['pt-BR'],m=mobile[lang]||mobile['pt-BR'];
    const desktop=platform==='windows',ios=platform==='ios';
    const canPrompt=!!offer && platform===device && !ios;
    elem('Title').textContent=installed?t.done:desktop?t.title:t.install+' VitaControl';
    elem('Intro').textContent=installed?(desktop?t.start:m.start):(desktop?t.intro:m.intro);
    elem('First').textContent=desktop?'Microsoft Edge':ios?'1 · Safari':'1 · Google Chrome';
    elem('Second').textContent=desktop?'Google Chrome':'2 · '+m.confirm;
    elem('Edge').textContent=desktop?t.edge:ios?m.ios:m.android;
    elem('Chrome').textContent=desktop?t.chrome:ios?m.iosEnd:m.androidEnd;
    elem('Steps').hidden=installed || canPrompt;
    elem('Platform').hidden=installed;
    for(const name of ['Android','Ios','Windows'])
      elem(name).setAttribute('aria-pressed',String(platform===name.toLowerCase()));
    elem('Qr').hidden=installed || desktop || device!=='windows';
    elem('QrText').textContent=m.qr;
    elem('Hint').textContent=t.hint;
    close.textContent=t.close;
    go.textContent=t.install;
    go.hidden=installed || !canPrompt;
  }
  for(const name of ['Android','Ios','Windows']){
    elem(name).addEventListener('click',()=>{platform=name.toLowerCase();render()});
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
    if (!offer || platform!==device || platform==='ios') {show();return}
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
  if (!installed && ['mobile','android','ios','windows'].includes(target) && !query.has('recovery') && !location.hash) show();
})();
