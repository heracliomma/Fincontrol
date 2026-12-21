// VitaControl 4.6.0 — keep the existing revision-checked write and three-way merge.
const VCSync46 = (() => {
 'use strict';
 const refreshes = new WeakMap();
 const changed = () => Error('A sessão mudou. Entre novamente.');
 const active = session => !!session && cloud===session && unlocked37;

 function expire(session) {
   if (!session || cloud!==session) return;
   stopSync('Sessão encerrada');
   syncReady=false;
   clearSession37();
   cloud=null;
   lock37();
   msg37('A sessão expirou ou foi encerrada. Entre novamente. As alterações locais foram preservadas.',true);
 }

 async function refresh(session) {
   if (refreshes.has(session)) return refreshes.get(session);
   const token=session.refresh;
   const job=(async()=>{
     try {
       const data=await send('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:token});
       if (cloud!==session || token!==session.refresh) throw changed();
       if (!data?.access_token || !data.refresh_token || data.user?.id!==session.id) {
         expire(session);throw changed();
       }
       session.token=data.access_token;
       session.refresh=data.refresh_token;
       session.expires=Date.now()+Number(data.expires_in||3600)*1000;
       if (active(session)) saveSession37();
     } catch(e) {
       if (token===session.refresh && [400,401,403].includes(e.status)) expire(session);
       throw e;
     }
   })();
   refreshes.set(session,job);
   try {await job} finally {refreshes.delete(session)}
 }

 async function send(path,method='GET',body,auth=false,extra={}) {
   if (!configured37() || !/^\/(auth|rest)\/v1\//.test(path)) throw Error('Conexão não configurada.');
   const session=auth?cloud:null;
   const headers={...extra,apikey:config.key,'Content-Type':'application/json'};
   if (auth) {
     if (!session) throw changed();
     if (Date.now()>=session.expires-60000) await refresh(session);
     if (cloud!==session) throw changed();
     headers.Authorization='Bearer '+session.token;
   } else if (config.key.startsWith('eyJ')) headers.Authorization='Bearer '+config.key;
   const response=await fetch(PROJECT37+path,{
     method,headers,body:body===undefined?undefined:JSON.stringify(body),
     cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',
     signal:globalThis.AbortSignal?.timeout?.(30000)
   });
   const data=await response.json().catch(()=>null);
   if (auth && session!==cloud) throw changed();
   if (!response.ok) {
     if (auth && response.status===401 && headers.Authorization==='Bearer '+session.token) expire(session);
     const error=Error(data?.msg||data?.message||data?.error_description||data?.error||'Erro HTTP '+response.status);
     error.status=response.status;throw error;
   }
   return data;
 }

 // Only a confirmed server response can authorize a session. No private content in the probe.
 async function probe(session) {
   if (!session || cloud!==session) throw changed();
   const result=await request('/rest/v1/rpc/vc_sync_status_46','POST',{},true);
   if (cloud!==session) throw changed();
   if (result?.active===false || (result?.active===true && result.owner!==session.id)) {
     expire(session);throw changed();
   }
   if (result?.active!==true || !(result.revision===null || typeof result.revision==='string'))
     throw Error('Não foi possível confirmar a sessão. Tente novamente.');
   return result.revision;
 }

 // Avoid fetching the entire personal database when the remote revision is unchanged.
 const probes=new WeakSet();
 let pending=false;
 async function poll() {
   const session=cloud;
   if (!active(session) || !autoSync || syncBusy || document.hidden || probes.has(session)) return;
   if (navigator.onLine===false) {offline();return}
   probes.add(session);
   try {
     const revision=await probe(session);
     if (!active(session) || syncBusy || conflict39 || !autoSync) return;
     if (revision!==session.rev || syncDirty || !syncReady || deferred45) {
       if (deferred45 && editing45()) return;
       await autoPush();
     } else if (pending) {
       authNotice37='';synced39();
     }
     pending=false;
   } catch {
     if (active(session) && !syncBusy && !conflict39) offline();
   } finally {probes.delete(session)}
 }
 function offline() {
   if (!active(cloud) || conflict39) return;
   pending=true;
   status39(syncDirty?'Alterações locais · aguardando conexão':'Sem conexão com a nuvem');
 }
 function visibility() {
   if (!active(cloud)) return;
   if (!document.hidden) return poll();
   if (syncDirty && !syncBusy && !conflict39 && navigator.onLine!==false) autoPush();
 }
 window.addEventListener('focus',poll);
 window.addEventListener('pageshow',poll);
 window.addEventListener('online',poll);
 window.addEventListener('offline',offline);
 document.addEventListener('visibilitychange',visibility);
 setInterval(poll,6000);
 return {send,probe,poll};
})();
