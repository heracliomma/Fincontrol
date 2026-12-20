/* VitaControl 4.4.4 — full FinControl reset with the existing sync-safe deletion flow. */
(()=>{
'use strict';
const t=s=>esc(vcT79(s));
const full=period=>period==='all-keep'||period==='all-reset';
function resetFinance(source,period){
 if(!full(period))throw Error('Escopo de exclusão inválido.');
 const next=structuredClone(source),defaults=blank(),counts=[];
 const clear=(obj,k,label)=>{const list=obj?.[k];if(Array.isArray(list)){counts.push([label,list.length]);obj[k]=[]}};
 const scalar=(k,v,label)=>{counts.push([label,next[k]===v?0:1]);next[k]=v};
 counts.push(['Baixas dos títulos removidos',(next.rows||[]).reduce((n,r)=>n+(r.payments||[]).length,0)]);
 counts.push(['Detalhes de orçamento e forecast',(next.plans||[]).reduce((n,p)=>n+(p.budgetItems44||[]).length+(p.forecastItems44||[]).length,0)]);
 for(const [k,label] of [
  ['rows','Títulos e movimentações'],['bankEntries','Extratos bancários'],
  ['plans','Metas de orçamento e forecast'],['bankChecks','Conferências bancárias'],
  ['bankOpenings','Saldos bancários iniciais'],['rules','Regras de classificação'],
  ['forecastHistory','Histórico de revisões do forecast']
 ])clear(next,k,label);
 scalar('opening',defaults.opening,'Saldo inicial geral');
 scalar('openingDate',defaults.openingDate,'Data-base do saldo inicial');
 scalar('closedThrough','2026-11','Fechamento do forecast');
 if(next.lifePlus59)for(const [k,label] of [['wealth','Patrimônio e investimentos'],['debts','Dívidas'],['financeGoals','Metas financeiras']])clear(next.lifePlus59,k,label);
 if(period==='all-reset'){
  for(const [k,label] of [['income','Contas de receita'],['expense','Contas de despesa'],['banks','Bancos'],['clients','Clientes'],['vendors','Fornecedores'],['methods','Formas de pagamento / recebimento']]){
   const a=next.catalog[k],b=defaults.catalog[k],before=new Set(a),after=new Set(b);
   const differences=a.filter(v=>!after.has(v)).length+b.filter(v=>!before.has(v)).length;
   counts.push([label+' · '+vcT79('alterações dos cadastros'),differences]);
  }
  next.catalog=structuredClone(defaults.catalog);
 }
 // Strategic goals and all other modules and shared preferences remain intact.
 return {next,counts,protectedRows:0,protectedBanks:0,linked:0};
}
const originalModuleDelete=vcModuleDelete73;
vcModuleDelete73=function(source,name,period){
 if(name==='FinControl'&&full(period))return resetFinance(source,period);
 return originalModuleDelete(source,name,period);
};
const originalButton=vcDeleteButton73;
vcDeleteButton73=function(name){
 const ordinary=originalButton(name);
 if(name!=='FinControl')return ordinary;
 const i=vcApps72.findIndex(x=>x[0]===name);
 return ordinary+' <button type="button" class="small danger" onclick="vcOpenDelete73('+i+',\'all-keep\')">'+t('Excluir todos os dados')+'</button>';
};
const originalOpen=vcOpenDelete73;
vcOpenDelete73=function(index,period){
 if(vcApps72[index]?.[0]!=='FinControl'||!full(period))return originalOpen(index,period);
 if(!unlocked37||!cloud)return;
 let result;try{result=vcDeletePreview73(index,period)}catch(e){toast(e.message);return}
 const total=result.counts.reduce((n,[,v])=>n+v,0),reset=period==='all-reset';
 const scope='Todos os períodos: lançamentos, baixas, orçamento, forecast, extratos, saldos iniciais, conferências, regras e patrimônio, dívidas e metas financeiras. Os demais aplicativos e a conta de acesso permanecem.';
 vcDeleteDraft73={session:cloud,index,period,base:stable37(state)};
 const choice='<div><label for="fcDeleteMode444">'+t('Cadastros')+'</label><select id="fcDeleteMode444" onchange="vcOpenDelete73('+index+',this.value)"><option value="all-keep" '+(!reset?'selected':'')+'>'+t('Manter meus cadastros')+'</option><option value="all-reset" '+(reset?'selected':'')+'>'+t('Restaurar cadastros ao padrão inicial')+'</option></select></div>';
 const detail=reset?'Bancos, clientes, fornecedores e personalizações do plano de contas e formas de pagamento serão removidos. O plano de contas e as formas de pagamento originais serão restaurados.':'Seu plano de contas, bancos, clientes, fornecedores e formas de pagamento serão mantidos. Os saldos e as regras de classificação serão zerados.';
 const confirm=total?'<form id="vcDeleteForm73" onsubmit="vcConfirmDelete73(event)"><div><label for="fcDeleteConfirm444">'+t('Digite EXCLUIR TUDO para confirmar')+'</label><input id="fcDeleteConfirm444" type="text" autocomplete="off" required oninput="el(\'fcDeleteSubmit444\').disabled=this.value.trim().toUpperCase()!==\'EXCLUIR TUDO\'"></div><div class="bottom"><button type="button" onclick="el(\'modal\').close()">'+t('Cancelar')+'</button><button id="fcDeleteSubmit444" class="danger" type="submit" disabled>'+t('Excluir todos os dados')+'</button></div><p class="muted" id="vcDeleteStatus73" role="status">'+t('A exclusão exige conexão, sincronização em dia e criação da versão de segurança local.')+'</p></form>':'<div class="bottom"><button type="button" onclick="el(\'modal\').close()">'+t('Fechar')+'</button></div>';
 openModal('FinControl · '+t('Excluir todos os dados'),'<div class="notice"><strong>'+t('Esta ação limpa a base financeira ativa de todos os períodos.')+'</strong><p>'+t(scope)+'</p><p>'+t('A alteração será sincronizada com os demais dispositivos. Os backups e versões de segurança existentes não serão apagados.')+'</p></div>'+choice+'<p class="muted">'+t(detail)+'</p>'+vcDeletePreviewHtml73(result)+confirm);
};
const originalConfirm=vcConfirmDelete73;
vcConfirmDelete73=function(e){
 const d=vcDeleteDraft73;
 if(d&&vcApps72[d.index]?.[0]==='FinControl'&&full(d.period)&&String(el('fcDeleteConfirm444')?.value||'').trim().toUpperCase()!=='EXCLUIR TUDO'){
  e.preventDefault();toast('Digite EXCLUIR TUDO para confirmar');return;
 }
 return originalConfirm(e);
};
const note='FinControl: exclusão de todos os períodos com prévia, confirmação digitada e opção de manter ou restaurar os cadastros, preservando os outros aplicativos.';
vcReleases69.unshift({version:'VitaControl 4.4.4',date:'2026-12-20',description:note});
Object.assign(vcLangDict79,{
 [note]:['FinControl: delete all periods with a preview, typed confirmation and an option to retain or reset catalogs, preserving other apps.','FinControl: eliminación de todos los períodos con vista previa, confirmación escrita y opción de conservar o restaurar los registros, manteniendo las demás aplicaciones.'],
 'Excluir todos os dados':['Delete all data','Eliminar todos los datos'],
 'Apague os registros de um mês ou de todos os períodos do FinControl.':['Delete records for one month or all periods of FinControl.','Elimina los registros de un mes o de todos los períodos de FinControl.'],
 'Manter meus cadastros':['Keep my catalogs','Conservar mis registros'],
 'Restaurar cadastros ao padrão inicial':['Reset catalogs to defaults','Restaurar registros iniciales'],
 'alterações dos cadastros':['catalog changes','cambios de registros'],
 'Digite EXCLUIR TUDO para confirmar':['Type EXCLUIR TUDO to confirm','Escribe EXCLUIR TUDO para confirmar'],
 'Esta ação limpa a base financeira ativa de todos os períodos.':['This clears the active financial database for every period.','Esta acción limpia la base financiera activa de todos los períodos.'],
 'Todos os períodos: lançamentos, baixas, orçamento, forecast, extratos, saldos iniciais, conferências, regras e patrimônio, dívidas e metas financeiras. Os demais aplicativos e a conta de acesso permanecem.':['All periods: transactions, payments, budget, forecast, statements, opening balances, checks, rules, assets, debts and financial goals. Other apps and the login account remain.','Todos los períodos: movimientos, pagos, presupuesto, previsión, extractos, saldos iniciales, comprobaciones, reglas, patrimonio, deudas y objetivos financieros. Las demás aplicaciones y la cuenta de acceso se conservan.'],
 'A alteração será sincronizada com os demais dispositivos. Os backups e versões de segurança existentes não serão apagados.':['Changes will sync to other devices. Existing backups and safety versions are not deleted.','El cambio se sincronizará con los demás dispositivos. Las copias y versiones de seguridad existentes no se eliminarán.'],
 'Bancos, clientes, fornecedores e personalizações do plano de contas e formas de pagamento serão removidos. O plano de contas e as formas de pagamento originais serão restaurados.':['Banks, customers, suppliers and customized accounts and payment methods will be removed. The original chart of accounts and payment methods will be restored.','Se eliminarán bancos, clientes, proveedores y personalizaciones del plan de cuentas y formas de pago. Se restaurarán el plan de cuentas y las formas de pago originales.'],
 'Seu plano de contas, bancos, clientes, fornecedores e formas de pagamento serão mantidos. Os saldos e as regras de classificação serão zerados.':['Your accounts, banks, customers, suppliers and methods are retained. Balances and classification rules are reset.','Se conservan el plan de cuentas, bancos, clientes, proveedores y formas de pago. Se reinician los saldos y las reglas de clasificación.'],
 'A exclusão exige conexão, sincronização em dia e criação da versão de segurança local.':['Deletion requires connectivity, up-to-date sync and a local safety version.','La eliminación requiere conexión, sincronización actualizada y una versión de seguridad local.']
});
})();
