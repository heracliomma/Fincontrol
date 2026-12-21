/* VitaControl 4.2 security and data */
(function installSecurity42(){
'use strict';
const active=()=>!!(unlocked37&&cloud);
const prefKey=(owner=cloud?.id)=> 'vc-security42-'+owner;
function prefs(owner){try{const p=JSON.parse(storeRead37(localStorage,prefKey(owner))||'{}');return {idle:[1,5,15,30,60,0].includes(p.idle)?p.idle:15}}catch{return {idle:15}}}
let activity=Date.now(),busy=false,sessionRows=null,sessionError='',factorInfo=null,accessRows=null,accessError='';
const esc42=s=>esc(String(s??''));
const button=(text,method,extra='')=>'<button type="button" class="small '+extra+'" onclick="VCSecurity42.'+method+'">'+esc42(text)+'</button>';
const crumb='<div class="controls"><button onclick="vcOpenSettings72(\'root\')">← Configurações</button></div>';
let recorded=0;
function recordActivity(){
 if(!active())return;
 recorded=activity;
 storeWrite37(remember37?localStorage:sessionStorage,'vc-last-active-46-'+cloud.id,String(activity));
}
function expired(s){
 if(!s?.owner)return false; // Legacy sessions are validated by the server on upgrade.
 const limit=prefs(s.owner).idle;
 const last=Math.max(Number(s.savedAt)||0,Number(storeRead37(s.remember?localStorage:sessionStorage,'vc-last-active-46-'+s.owner))||0);
 return !!limit && (Date.now()-last>=limit*60000 || last>Date.now()+60000);
}
function touch(e){
 if(!e.isTrusted||!active())return;
 tick();
 if(!active())return;
 activity=Date.now();
 if(activity-recorded>5000)recordActivity();
}
for(const type of ['pointerdown','keydown','touchstart','wheel'])document.addEventListener(type,touch,{passive:true,capture:true});
function lockNow(){
 if(!active())return;
 const old=cloud;stopSync('Sessão bloqueada');syncReady=false;clearSession37();cloud=null;sessionRows=null;factorInfo=null;lock37();el('password37').value='';msg37('Sessão bloqueada. Entre novamente. Os dados locais foram preservados.');
 fetch(PROJECT37+'/auth/v1/logout?scope=local',{method:'POST',redirect:'error',cache:'no-store',headers:{apikey:config.key,Authorization:'Bearer '+old.token}}).catch(()=>{});
}
function tick(){if(active()&&prefs().idle&&Date.now()-activity>=prefs().idle*60000)lockNow()}
function protect(){
 if(active()){
  recordActivity();
  document.documentElement.setAttribute('data-vc-private','');
 }
}
function resume(){
 tick();
 document.documentElement.removeAttribute('data-vc-private');
}
setInterval(tick,1000);
document.addEventListener('visibilitychange',()=>document.hidden?protect():resume());
window.addEventListener('pagehide',protect);
window.addEventListener('pageshow',resume);
window.addEventListener('focus',tick);
function idle(n){if(!active()||![0,1,5,15,30,60].includes(Number(n)))return;storeWrite37(localStorage,prefKey(),JSON.stringify({idle:Number(n)}));activity=Date.now();render()}
function jwt(token){try{let s=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(atob(s+'='.repeat((4-s.length%4)%4)))}catch{return {}}}
async function auth(path,method,body,token){
 const res=await fetch(PROJECT37+'/auth/v1'+path,{method,headers:{apikey:config.key,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',redirect:'error',credentials:'omit',referrerPolicy:'no-referrer'});
 const data=await res.json().catch(()=>null);if(!res.ok)throw Error(data?.msg||data?.message||data?.error_description||'Falha de autenticação (HTTP '+res.status+')');return data;
}
async function verifyFactor(token,id,code){
 if(!/^[0-9]{6}$/.test(code))throw Error('Informe seis dígitos.');
 const c=await auth('/factors/'+encodeURIComponent(id)+'/challenge','POST',{},token);
 if(!c?.id)throw Error('Desafio inválido.');
 const v=await auth('/factors/'+encodeURIComponent(id)+'/verify','POST',{challenge_id:c.id,code},token);
 if(!v?.access_token||!v.refresh_token||jwt(v.access_token).aal!=='aal2')throw Error('Verificação incompleta.');
 return v;
}
function challengeDialog(factors,token){
 return new Promise((resolve,reject)=>{
  const d=document.createElement('dialog');d.style.cssText='max-width:440px;width:90%;padding:24px;border-radius:14px';
  d.innerHTML='<h2>Verificação em duas etapas</h2><p>Informe o código do seu aplicativo autenticador.</p><form><label>Autenticador</label><select name="factor">'+factors.map(f=>'<option value="'+esc42(f.id)+'">'+esc42(f.friendly_name||'Autenticador')+'</option>').join('')+'</select><label>Código de seis dígitos</label><input name="code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required><p role="alert" class="muted"></p><div class="controls"><button type="submit" class="primary">Verificar</button><button type="button">Cancelar</button></div></form>';
  document.body.append(d);const f=d.querySelector('form'),err=d.querySelector('[role=alert]');let done=false;
  const finish=(v,e)=>{if(done)return;done=true;d.close();d.remove();e?reject(e):resolve(v)};
  d.addEventListener('cancel',e=>{e.preventDefault();finish(null,Error('Verificação cancelada.'))});
  f.querySelector('[type=button]').onclick=()=>finish(null,Error('Verificação cancelada.'));
  f.onsubmit=async e=>{e.preventDefault();const b=f.querySelector('[type=submit]');b.disabled=true;try{const data=new FormData(f),v=await verifyFactor(token,String(data.get('factor')),String(data.get('code')));finish(v)}catch(e){err.textContent=e.message;b.disabled=false;f.elements.code.value='';f.elements.code.focus()}};
  d.showModal();f.elements.code.focus()
 });
}
const finishOld=finishAuth37;
finishAuth37=async function(data,remember){
 if(!data?.access_token||!data.user?.id)throw Error('Sessão inválida.');
 let user=await auth('/user','GET',undefined,data.access_token);
 if(user?.id!==data.user.id)throw Error('Identidade da sessão inválida.');
 const verified=(user.factors||[]).filter(f=>f.status==='verified');
 if(verified.length&&jwt(data.access_token).aal!=='aal2'){
  const totp=verified.filter(f=>f.factor_type==='totp');
  if(!totp.length)throw Error('Esta conta usa um método de MFA não suportado nesta versão.');
  clearSession37();const v=await challengeDialog(totp,data.access_token);data={...data,...v,user:v.user||user};user=await auth('/user','GET',undefined,data.access_token);
 }
 if(user?.id!==data.user?.id)throw Error('Identidade da sessão inválida.');
 factorInfo=user.factors||[];activity=Date.now();await finishOld(data,remember);activity=Date.now();recordActivity();
 if(document.hidden)protect();
 const owner=cloud;if(active()){try{const h=await request('/rest/v1/rpc/vc_security_access_history','POST',{},true);if(cloud===owner)accessRows=h}catch(e){if(cloud===owner)accessError=e.message}}
};
function updateTokens(v){if(!active()||!v?.access_token||!v.refresh_token||jwt(v.access_token).sub!==cloud.id)throw Error('Sessão alterada.');cloud.token=v.access_token;cloud.refresh=v.refresh_token;cloud.expires=Date.now()+Number(v.expires_in||3600)*1000;saveSession37()}
async function load(){
 if(!active())return;const owner=cloud;
 try{const u=await request('/auth/v1/user','GET',undefined,true);if(cloud!==owner)return;factorInfo=u.factors||[];sessionError='';try{const rows=await request('/rest/v1/rpc/vc_security_sessions','POST',{},true);if(cloud!==owner)return;sessionRows=rows}catch(e){if(cloud!==owner)return;sessionRows=null;sessionError=e.message}try{const h=await request('/rest/v1/rpc/vc_security_access_history','POST',{},true);if(cloud===owner){accessRows=h;accessError=''}}catch(e){if(cloud===owner){accessRows=null;accessError=e.message}}if(cloud===owner&&page==='settings')render()}catch(e){toast(e.message)}
}
async function enroll(){
 if(!active()||busy)return;
 busy=true;const owner=cloud;
 try{
  if(!confirm('Ative apenas se tiver acesso permanente ao seu aplicativo autenticador. Se perder o autenticador, poderá precisar de recuperação administrativa.'))return;
  const r=await request('/auth/v1/factors','POST',{factor_type:'totp',friendly_name:'VitaControl '+new Date().toISOString().slice(0,10)},true);
  if(cloud!==owner||!r?.id||!r.totp?.secret)throw Error('Não foi possível iniciar o cadastro.');
  openModal('Configurar autenticador','<p>No Google Authenticator ou Microsoft Authenticator, adicione uma conta com chave de configuração. Use o tipo baseado em tempo (TOTP).</p><p><strong>Chave secreta (não compartilhe):</strong> <code style="overflow-wrap:anywhere">'+esc42(r.totp.secret)+'</code></p><form id="vc42Enroll"><label>Código de seis dígitos</label><input name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required><p id="vc42Error" role="alert"></p><button class="primary">Ativar 2FA</button></form>');
  const f=el('vc42Enroll');f.onsubmit=async e=>{e.preventDefault();if(cloud!==owner||busy)return;busy=true;const b=f.querySelector('button');b.disabled=true;try{
   const v=await verifyFactor(owner.token,r.id,String(new FormData(f).get('code')));if(cloud!==owner)return;updateTokens(v);el('modal').close();toast('Autenticação em duas etapas ativada.');await load();
  }catch(e){const msg=el('vc42Error');if(msg)msg.textContent=e.message;b.disabled=false}finally{busy=false}};
 }catch(e){toast(e.message)}finally{busy=false}
}
async function removeFactor(id){
 if(!active()||busy||!(factorInfo||[]).some(f=>f.id===id))return;
 if(!confirm('Remover este autenticador? A proteção da conta poderá diminuir.'))return;
 busy=true;const owner=cloud;
 try{await request('/auth/v1/factors/'+encodeURIComponent(id),'DELETE',undefined,true);if(cloud===owner){toast('Autenticador removido.');await load()}}catch(e){toast(e.message)}finally{busy=false}
}
async function others(){
 if(!active()||busy||!confirm('Encerrar todas as outras sessões? Este dispositivo continuará conectado.'))return;busy=true;
 const owner=cloud;
 try{await request('/auth/v1/logout?scope=others','POST',undefined,true);if(cloud===owner){toast('Outras sessões revogadas.');await load()}}catch(e){toast(e.message)}finally{busy=false}
}
async function recoverPassword(){
 if(!active()||busy||!cloud.email||!confirm('Enviar um link de redefinição de senha para o e-mail da sua conta?'))return;
 busy=true;try{await request('/auth/v1/recover?redirect_to='+encodeURIComponent(REDIRECT38),'POST',{email:cloud.email});toast('Solicitação enviada. Confira o e-mail e o spam.')}catch(e){toast('Não foi possível solicitar o link: '+e.message)}finally{busy=false}
}
function b64(bytes){let s='';for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(s)}
function from64(s){if(typeof s!=='string')throw Error('Backup inválido.');return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
const rounds=600000,encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true}),aad=encoder.encode('VitaControl backup v1');
async function key(pass,salt){const material=await crypto.subtle.importKey('raw',encoder.encode(pass),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:rounds},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function seal(data,pass,owner){
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),k=await key(pass,salt);
 const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},k,encoder.encode(JSON.stringify({owner,payload:data})));
 return {format:'vitacontrol-encrypted-backup',version:1,kdf:'PBKDF2-SHA256',iterations:rounds,cipher:'AES-256-GCM',salt:b64(salt),iv:b64(iv),data:b64(new Uint8Array(encrypted))}
}
async function unseal(o,pass,owner){
 if(o?.format!=='vitacontrol-encrypted-backup'||o.version!==1||o.iterations!==rounds||o.kdf!=='PBKDF2-SHA256'||o.cipher!=='AES-256-GCM'||typeof o.data!=='string'||o.data.length>100000000)throw Error('Formato de backup incompatível.');
 const salt=from64(o.salt),iv=from64(o.iv);if(salt.length!==16||iv.length!==12)throw Error('Backup inválido.');
 let x;try{const k=await key(pass,salt),plain=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad},k,from64(o.data));x=JSON.parse(decoder.decode(plain))}catch{throw Error('Senha incorreta ou arquivo alterado.')}
 if(x.owner!==owner||!validData(x.payload))throw Error('Backup inválido ou de outra conta.');
 return x.payload;
}
function passwordForm(restore=false){
 if(!active()||busy)return;const owner=cloud;
 openModal(restore?'Restaurar backup criptografado':'Criar backup criptografado','<p>O arquivo será protegido por senha. O VitaControl não guarda a senha nem consegue recuperá-la. Escolha uma senha diferente da sua senha de login.</p><form id="vc42Backup">'+(restore?'<label>Arquivo criptografado</label><input type="file" name="file" accept=".json,application/json" required>':'')+'<label>Senha do backup</label><input type="password" name="pass" autocomplete="new-password" minlength="12" required>'+(restore?'':'<label>Confirmar senha</label><input type="password" name="repeat" autocomplete="new-password" minlength="12" required>')+'<p role="alert" id="vc42BackupMsg"></p><button class="primary">'+(restore?'Validar e restaurar':'Criptografar e baixar')+'</button></form>');
 const f=el('vc42Backup');f.onsubmit=async e=>{e.preventDefault();if(cloud!==owner||busy)return;busy=true;const b=f.querySelector('button');b.disabled=true;
  try{const d=new FormData(f),pass=String(d.get('pass'));if(pass.length<12)throw Error('Use pelo menos 12 caracteres.');
   if(restore){
    const file=d.get('file');if(!file||file.size>100000000)throw Error('Arquivo inválido ou muito grande.');
    const data=await unseal(JSON.parse(await file.text()),pass,owner.id);if(cloud!==owner||syncBusy||conflict39)throw Error('Resolva a sincronização antes de restaurar.');
    if(!confirm('Substituir os dados pessoais pelo backup? Uma cópia criptografada da base atual será baixada antes. A família compartilhada não será alterada.'))return;
    const snapshot=structuredClone(state),safety=await seal(snapshot,pass,owner.id);
    if(cloud!==owner||syncBusy||conflict39||stable37(snapshot)!==stable37(state))throw Error('Os dados mudaram durante a operação. Tente novamente.');
    download('vitacontrol-antes-restauracao-'+today()+'.json',JSON.stringify(safety),'application/json');state=upgrade(data);el('modal').close();commit('Importação de backup criptografado');toast('Backup restaurado localmente. Confira a sincronização.');
   }else{
    if(pass!==String(d.get('repeat')))throw Error('As senhas não coincidem.');
    const encrypted=await seal(structuredClone(state),pass,owner.id);if(cloud!==owner)return;download('vitacontrol-seguro-'+today()+'.json',JSON.stringify(encrypted),'application/json');el('modal').close();toast('Backup criptografado gerado.');
   }
  }catch(e){const msg=el('vc42BackupMsg');if(msg)msg.textContent=e.message}finally{busy=false;b.disabled=false}
 };
}
function securityView(){
 const factors=factorInfo,verified=(factors||[]).filter(f=>f.status==='verified'),aal=jwt(cloud.token).aal||'aal1';
 return crumb+panel('Segurança e privacidade','<p>Proteja a sua conta, revise sessões e configure o bloqueio deste dispositivo.</p>'+xCards59([['Autenticação',factors===null?'Consultar':verified.length?'2FA ativa':'Senha','Supabase Auth'],['Sessão',aal==='aal2'?'2FA verificada':'Senha','Sessão atual'],['Bloqueio',prefs().idle?prefs().idle+' min':'Desativado','Neste navegador']])+button('Atualizar diagnóstico','load()','primary'))+
 panel('Autenticação em duas etapas','<p>Use um autenticador TOTP. A ativação é opcional e requer a confirmação de um código.</p>'+button('Adicionar autenticador','enroll()')+(factors===null?'<p>Atualize o diagnóstico para consultar os autenticadores.</p>':factors.map(f=>'<p>'+esc42(f.friendly_name||f.factor_type)+' · '+esc42(f.status==='verified'?'Verificado':'Pendente')+' <button type="button" class="small danger" data-id="'+esc42(f.id)+'" onclick="VCSecurity42.removeFactor(this.dataset.id)">Remover</button></p>').join('')))+
 panel('Dispositivos e sessões','<p>Lista de sessões retornada pelo servidor. Revogar outras sessões não apaga dados.</p>'+button('Encerrar outras sessões','others()','danger')+(sessionError?'<p>'+esc42(sessionError)+'</p>':'')+(Array.isArray(sessionRows)?table(['Dispositivo / navegador','Criada','Última atualização','Sessão'],sessionRows.map(s=>'<tr><td>'+esc42(s.agent||'Desconhecido')+'</td><td>'+esc42(s.created_at)+'</td><td>'+esc42(s.updated_at)+'</td><td>'+esc42(s.current?'Atual':'Outra')+'</td></tr>')):'<p>Atualize o diagnóstico para consultar as sessões.</p>'))+
 panel('Senha e autenticação','<p>Para alterar a senha, solicite um link de redefinição enviado ao e-mail da conta. Use uma senha longa e exclusiva.</p>'+button('Solicitar alteração de senha','recoverPassword()'))+
 panel('Histórico de acessos','<p>Sessões registradas pelo servidor a partir desta atualização. Exibe as últimas 100 sessões observadas nos últimos 180 dias; não inclui todas as tentativas de login.</p>'+(accessError?'<p>'+esc42(accessError)+'</p>':'')+(Array.isArray(accessRows)?table(['Dispositivo / navegador','Início da sessão','Último acesso registrado'],accessRows.map(r=>'<tr><td>'+esc42(r.agent)+'</td><td>'+esc42(r.started_at)+'</td><td>'+esc42(r.last_seen)+'</td></tr>')):'<p>Atualize o diagnóstico para consultar o histórico.</p>'))+
 panel('Bloqueio automático','<p>Encerra a sessão local e exige novo login após inatividade. Os dados locais são preservados. Não é criptografia do navegador.</p><label>Tempo de inatividade</label><select onchange="VCSecurity42.idle(this.value)">'+[1,5,15,30,60,0].map(n=>'<option value="'+n+'" '+(prefs().idle===n?'selected':'')+'>'+(n?n+' min':'Nunca')+'</option>').join('')+'</select>'+button('Bloquear agora','lockNow()'))+
 panel('Guia de segurança','<p>Ative 2FA, mantenha seu autenticador seguro, use senha exclusiva, revise sessões e faça backups criptografados. Evite Lembrar-me em computadores compartilhados. A base local e os backups antigos sem senha não são criptografados. Não compartilhe códigos familiares ou a chave do autenticador. Para senha esquecida, use o fluxo de recuperação na tela de login.</p>');
}
function dataView(){
 const bytes=encoder.encode(JSON.stringify(state)).length;
 return panel('Central de dados','<p>Base pessoal: '+esc42((bytes/1024).toFixed(1))+' KB · '+esc42(syncMessage)+'</p><div class="controls">'+button('Criar backup criptografado','backup()','primary')+button('Restaurar backup criptografado','restore()')+'</div><p>Os backups protegidos usam AES-256-GCM, senha de 12 caracteres ou mais e derivação PBKDF2-SHA256 com 600 mil iterações. A senha não é armazenada. Os backups abrangem os registros pessoais, não os dados compartilhados da família ou o histórico local de versões.</p><p>As opções antigas de exportação e sincronização abaixo continuam disponíveis. Exportações sem senha devem ser guardadas com cuidado.</p>');
}
const oldSettings=settings;
settings=function(){
 if(active()&&vcSection72==='security42')return securityView();
 const html=oldSettings();
 if(!active())return html;
 if(vcSection72==='data')return html.replace('</div>', '</div>'+dataView());
 if(vcSection72==='root'){
  const tile='<button class="vc-setting72" onclick="vcOpenSettings72(\'security42\')"><span class="life-icon40">🔒</span><span><strong>Segurança e privacidade</strong><small>Autenticadores, sessões e bloqueio</small></span><span>›</span></button>';
  return html.replace('<div class="vc-settingsgrid72">','<div class="vc-settingsgrid72">'+tile);
 }
 return html;
};
const oldLock=lock37;lock37=function(){sessionRows=null;sessionError='';factorInfo=null;accessRows=null;accessError='';
 el('password37').value='';el('password37').type='password';
 const eye=el('login37').querySelector('.login-eye37');
 if(eye){eye.textContent=vcT79('Mostrar');eye.setAttribute('aria-label',vcT79('Mostrar senha'))}
 el('toast').hidden=true;el('toast').textContent='';
 document.documentElement.removeAttribute('data-vc-private');
 return oldLock()};
window.VCSecurity42={expired,idle,lockNow,load,enroll,removeFactor,others,recoverPassword,backup:()=>passwordForm(false),restore:()=>passwordForm(true)};
vcReleases69.unshift({version:'VitaControl 4.2.0',date:'2026-12-14',description:'Central de segurança e privacidade, MFA TOTP opcional, sessões, bloqueio por inatividade, backup e restauração criptografados, histórico de sessões observadas, recuperação de senha e central de dados. Proteção estrutural do Supabase e política de conteúdo inicial.'});
Object.assign(vcLangDict79,{'Segurança e privacidade':['Security and privacy','Seguridad y privacidad'],'Autenticação em duas etapas':['Two-factor authentication','Autenticación en dos pasos'],'Dispositivos e sessões':['Devices and sessions','Dispositivos y sesiones'],'Bloqueio automático':['Automatic lock','Bloqueo automático'],'Central de dados':['Data center','Centro de datos'],'Criar backup criptografado':['Create encrypted backup','Crear copia cifrada'],'Restaurar backup criptografado':['Restore encrypted backup','Restaurar copia cifrada'],'Atualizar diagnóstico':['Refresh security status','Actualizar diagnóstico'],'Encerrar outras sessões':['Sign out other sessions','Cerrar otras sesiones'],'Bloquear agora':['Lock now','Bloquear ahora']});
})();
