/* VitaControl 4.4.5 — selective FinControl deletion, with live counts and protected links. */
const VCFinanceDelete445=(()=>{
'use strict';
const t=s=>esc(vcT79(s));
const types=[
 ['actual','Realizado (baixas e lançamentos realizados)'],
 ['budget','Orçamento'],
 ['forecast','Forecast'],
 ['details','Somente detalhes de orçamento e forecast'],
 ['rows','Títulos e movimentações históricas'],
 ['bankEntries','Extratos bancários'],
 ['bankChecks','Conferências bancárias'],
 ['bankOpenings','Saldos bancários iniciais'],
 ['opening','Saldo inicial geral e data-base'],
 ['rules','Regras de classificação'],
 ['forecastHistory','Histórico de revisões do forecast'],
 ['closedThrough','Fechamento do forecast'],
 ['wealth','Patrimônio e investimentos'],
 ['debts','Dívidas'],
 ['financeGoals','Metas financeiras'],
 ['catalog','Restaurar cadastros ao padrão inicial']
];
const keys=types.map(x=>x[0]),labels=Object.fromEntries(types),prefix='finance-select445:';
const isSelection=p=>typeof p==='string'&&p.startsWith(prefix);
const encode=set=>prefix+keys.filter(k=>set.has(k)).join(',');
function decode(p){
 if(!isSelection(p))throw Error('Seleção inválida.');
 const parts=p.slice(prefix.length).split(',').filter(Boolean);
 if(parts.some(k=>!keys.includes(k))||new Set(parts).size!==parts.length)throw Error('Seleção inválida.');
 return new Set(parts);
}
const detailCount=p=>(p.budgetItems44||[]).length+(p.forecastItems44||[]).length;
function catalogDiff(source){
 const defaults=blank().catalog, groups=source.catalog.groups47||SYNTH33;
 const groupDiff=[...new Set([...Object.keys(groups),...Object.keys(SYNTH33)])].filter(k=>groups[k]!==SYNTH33[k]).length;
 return Object.keys(defaults).reduce((n,k)=>{
  const a=source.catalog[k],b=defaults[k],diff=a.filter(v=>!b.includes(v)).length+b.filter(v=>!a.includes(v)).length;
  return n+diff+(diff===0&&stable37(a)!==stable37(b)?1:0);
 },groupDiff);
}
function available(source){
 const d=blank(),r=source.rows||[],p=source.plans||[],plus=source.lifePlus59||{};
 return {actual:r.reduce((n,x)=>n+x.payments.length,0)+r.filter(x=>x.bankGenerated&&!x.title&&!x.budget&&!x.payments.length).length,
 budget:p.filter(x=>x.budget!==null).length+r.filter(x=>x.budget>0).length,
 forecast:p.filter(x=>x.forecast!==null).length,
 details:p.reduce((n,x)=>n+detailCount(x),0),
 rows:r.length,bankEntries:(source.bankEntries||[]).length,bankChecks:(source.bankChecks||[]).length,
 bankOpenings:(source.bankOpenings||[]).length,opening:source.opening!==d.opening||source.openingDate!==d.openingDate?1:0,
 rules:(source.rules||[]).length,forecastHistory:(source.forecastHistory||[]).length,
 closedThrough:source.closedThrough==='2026-11'?0:1,wealth:(plus.wealth||[]).length,debts:(plus.debts||[]).length,
 financeGoals:(plus.financeGoals||[]).length,catalog:catalogDiff(source)};
}
function selective(source,period){
 const selected=decode(period),next=structuredClone(source),counts=[],defaults=blank();let protectedRows=0,protectedBanks=0;
 const add=(label,n)=>counts.push([label,n]);
 const clear=(obj,k)=>{if(selected.has(k)&&Array.isArray(obj?.[k])){add(labels[k],obj[k].length);obj[k]=[]}};
 // Orçamento and Forecast share a monthly container; remove only the selected field.
 if(selected.has('budget')||selected.has('forecast')){
  const kept=[];let b=0,f=0,details=0;
  for(const p of next.plans||[]){
   let changed=false;
   if(selected.has('budget')&&p.budget!==null){b++;details+=(p.budgetItems44||[]).length;p.budget=null;delete p.budgetItems44;changed=true}
   if(selected.has('forecast')&&p.forecast!==null){f++;details+=(p.forecastItems44||[]).length;p.forecast=null;delete p.forecastItems44;changed=true}
   if(!changed||p.budget!==null||p.forecast!==null)kept.push(p);
  }
  next.plans=kept;
  if(selected.has('budget')){
   for(const r of next.rows)if(r.budget>0){r.budget=0;r.planned=false;b++}
   add(labels.budget,b);
  }
  if(selected.has('forecast'))add(labels.forecast,f);
  if(details)add('Detalhes vinculados às metas selecionadas',details);
 }
 // Remove daily lines only, if specifically selected; leave consolidated targets.
 if(selected.has('details')){
  let count=0;
  for(const p of next.plans||[]){count+=detailCount(p);delete p.budgetItems44;delete p.forecastItems44}
  add(labels.details,count);
 }
 if(selected.has('actual')){
  let payments=0,generated=0;
  next.rows=next.rows.filter(r=>{
   payments+=r.payments.length;r.payments=[];
   if(r.bankGenerated&&!r.title&&!r.budget){generated++;return false}
   // Preserve historical title records, but do not leave a confirmed payment status without a payment.
   if(r.sourceStatus==='Pago (origem confirmada)')r.sourceStatus='Pago';
   return true;
  });
  add('Baixas realizadas',payments);if(generated)add('Lançamentos gerados pelo realizado',generated);
 }
 if(selected.has('rows')){
  const before=next.rows.length;
  // Do not erase a budget or a payment just because its historical title was selected.
  next.rows=next.rows.filter(r=>r.payments.length>0||r.budget>0);
  protectedRows=next.rows.length;add(labels.rows,before-protectedRows);
 }
 if(selected.has('bankEntries')){
  // Retain bank movements linked to surviving payments or their transfer counterpart.
  const entries=next.bankEntries||[],keep=new Set(next.rows.flatMap(r=>r.payments.map(p=>p.bankEntryId)).filter(Boolean));
  let changed=true;
  while(changed){changed=false;for(const b of entries)if(b.transfer?.peer&&(keep.has(b.id)||keep.has(b.transfer.peer))){
    if(!keep.has(b.id)){keep.add(b.id);changed=true}
    if(!keep.has(b.transfer.peer)){keep.add(b.transfer.peer);changed=true}
  }}
  next.bankEntries=entries.filter(b=>keep.has(b.id));protectedBanks=next.bankEntries.length;
  add(labels.bankEntries,entries.length-protectedBanks);
 }
 for(const k of ['bankChecks','bankOpenings','rules','forecastHistory'])clear(next,k);
 if(selected.has('opening')){
  add(labels.opening,next.opening!==defaults.opening||next.openingDate!==defaults.openingDate?1:0);
  next.opening=defaults.opening;next.openingDate=defaults.openingDate;
 }
 if(selected.has('closedThrough')){add(labels.closedThrough,next.closedThrough==='2026-11'?0:1);next.closedThrough='2026-11'}
 for(const k of ['wealth','debts','financeGoals'])clear(next.lifePlus59,k);
 if(selected.has('catalog')){
  const changes=catalogDiff(next);
  // Reset catalogs only if no surviving record needs a custom account/bank/party/method.
  for(const k of Object.keys(defaults.catalog))for(const name of next.catalog[k])if(!defaults.catalog[k].includes(name)&&catalogRefs34(next,k,name).length)throw Error('Cadastros personalizados ainda vinculados a registros preservados. Desmarque a restauração dos cadastros ou selecione os tipos vinculados.');
  add(labels.catalog,changes);next.catalog=structuredClone(defaults.catalog);
 }
 return {next,counts,protectedRows,protectedBanks,linked:0};
}
const previousModuleDelete=vcModuleDelete73;
vcModuleDelete73=function(source,name,period){
 if(name==='FinControl'&&isSelection(period))return selective(source,period);
 return previousModuleDelete(source,name,period);
};
let current=null,canApply=false;
function preview(result){
 const total=result.counts.reduce((n,[,v])=>n+v,0);
 const counts=result.counts.filter(([,n])=>n>0);
 let html=counts.length?'<h3>'+t('Registros selecionados para exclusão')+'</h3>'+table([t('Tipo de registro'),t('Quantidade')],counts.map(([k,n])=>'<tr><td>'+t(k)+'</td><td class="num">'+n+'</td></tr>')):'<p class="muted">'+t('Nenhum registro selecionado para exclusão.')+'</p>';
 if(result.protectedRows)html+='<div class="notice">'+result.protectedRows+' '+t('título(s) preservado(s) por possuir baixas ou orçamento que não foram selecionados.')+'</div>';
 if(result.protectedBanks)html+='<div class="notice">'+result.protectedBanks+' '+t('extrato(s) preservado(s) por vínculo com baixas ou transferências de registros mantidos.')+'</div>';
 canApply=total>0;
 return html;
}
function checklist(source,set){
 const counts=available(source);
 return table([t('Selecionar'),t('Tipo de registro'),t('Quantidade')],types.map(([k,label])=>'<tr><td style="width:44px"><input type="checkbox" style="width:auto" id="fcType445-'+k+'" aria-label="'+t(label)+'" '+(set.has(k)?'checked':'')+' onchange="VCFinanceDelete445.toggle(\''+k+'\',this.checked)"></td><td><label for="fcType445-'+k+'">'+t(label)+'</label></td><td class="num">'+counts[k]+'</td></tr>'));
}
function phraseChanged(){const btn=el('fcDeleteSubmit445');if(btn)btn.disabled=!canApply||String(el('fcDeleteConfirm445')?.value||'').trim().toUpperCase()!=='EXCLUIR'}
function refresh(){
 if(!current||cloud!==current.session||!unlocked37)return;
 const base=stable37(state);
 if(base!==current.base){toast('A base mudou. Revise a nova prévia.');vcOpenDelete73(current.index,encode(current.set));return}
 const period=encode(current.set);canApply=false;vcDeleteDraft73=null;
 let html;
 try{const result=vcDeletePreview73(current.index,period);html=preview(result);vcDeleteDraft73={session:cloud,index:current.index,period,base};}
 catch(e){html='<div class="notice">'+esc(e.message)+'</div>'}
 el('fcDeletePreview445').innerHTML=html;
 el('fcDeleteSelected445').textContent=current.set.size+' '+vcT79('tipo(s) selecionado(s)');
 for(const k of keys)el('fcType445-'+k).checked=current.set.has(k);
 el('fcDeleteConfirm445').value='';phraseChanged();
}
function toggle(k,checked){
 if(!current||!keys.includes(k)||el('vcDeleteForm73')?.vcBusy)return;
 if(checked)current.set.add(k);else current.set.delete(k);
 refresh();
}
function selectAll(checked){
 if(!current||el('vcDeleteForm73')?.vcBusy)return;
 // "Todos os registros" excludes resetting catalogs unless explicitly checked.
 const catalog=current.set.has('catalog');current.set=checked?new Set(keys.filter(k=>k!=='catalog')):new Set();
 if(checked&&catalog)current.set.add('catalog');refresh();
}
const previousOpen=vcOpenDelete73;
vcOpenDelete73=function(index,period){
 const finance=vcApps72[index]?.[0]==='FinControl';
 if(!finance||!['all-keep','all-reset'].includes(period)&&!isSelection(period)){current=null;canApply=false;return previousOpen(index,period)}
 if(!unlocked37||!cloud)return;
 let set;
 try{set=isSelection(period)?decode(period):period==='all-reset'?new Set(keys):new Set()}catch(e){toast(e.message);return}
 current={session:cloud,index,base:stable37(state),set};vcDeleteDraft73=null;canApply=false;
 openModal('FinControl · '+t('Excluir registros por tipo'),
 '<div class="notice"><strong>'+t('Selecione apenas os tipos que deseja excluir em todos os períodos.')+'</strong><p>'+t('Outros tipos de registro, demais aplicativos e backups de segurança serão preservados. Registros vinculados serão protegidos quando necessário.')+'</p></div>'+
 '<div class="actions"><button type="button" onclick="VCFinanceDelete445.selectAll(true)">'+t('Selecionar todos os registros')+'</button><button type="button" onclick="VCFinanceDelete445.selectAll(false)">'+t('Limpar seleção')+'</button><span id="fcDeleteSelected445" class="muted"></span></div>'+
 checklist(state,set)+
 '<p class="muted">'+t('Excluir Orçamento ou Forecast também remove seus detalhes. Excluir somente os detalhes mantém as metas mensais. Se o orçamento permanecer, ainda poderá servir de base para o forecast. A restauração dos cadastros é opcional.')+'</p>'+
 '<div class="vc-delete-preview73" id="fcDeletePreview445" role="status"></div>'+
 '<form id="vcDeleteForm73" onsubmit="vcConfirmDelete73(event)"><div><label for="fcDeleteConfirm445">'+t('Digite EXCLUIR para confirmar a seleção')+'</label><input id="fcDeleteConfirm445" type="text" autocomplete="off" required oninput="VCFinanceDelete445.phraseChanged()"></div><div class="bottom"><button type="button" onclick="el(\'modal\').close()">'+t('Cancelar')+'</button><button id="fcDeleteSubmit445" class="danger" type="submit" disabled>'+t('Excluir selecionados')+'</button></div><p class="muted" id="vcDeleteStatus73">'+t('A exclusão exige sincronização em dia e criação da versão de segurança local.')+'</p></form>');
 refresh();
};
const previousConfirm=vcConfirmDelete73;
vcConfirmDelete73=function(e){
 if(current&&vcApps72[current.index]?.[0]==='FinControl'&&(!vcDeleteDraft73||isSelection(vcDeleteDraft73.period))){
  if(!canApply||!vcDeleteDraft73||String(el('fcDeleteConfirm445')?.value||'').trim().toUpperCase()!=='EXCLUIR'){e.preventDefault();toast('Selecione os registros e digite EXCLUIR para confirmar.');return}
 }
 return previousConfirm(e);
};
const previousLock=lock37;
lock37=function(){current=null;canApply=false;return previousLock()};
const note='FinControl: exclusão seletiva por tipo de registro, com orçamento, forecast e realizado independentes, contagens e proteção de vínculos.';
vcReleases69.unshift({version:'VitaControl 4.4.5',date:'2026-12-20',description:note});
Object.assign(vcLangDict79,{
 [note]:['FinControl: selective deletion by record type, with independent budget, forecast and actuals, counts and link protection.','FinControl: eliminación selectiva por tipo de registro, con presupuesto, previsión y realizado independientes, conteos y protección de vínculos.'],
 'Excluir registros por tipo':['Delete records by type','Eliminar registros por tipo'],
 'Selecionar todos os registros':['Select all records','Seleccionar todos los registros'],
 'Limpar seleção':['Clear selection','Limpiar selección'],
 'tipo(s) selecionado(s)':['selected type(s)','tipo(s) seleccionado(s)'],
 'Realizado (baixas e lançamentos realizados)':['Actuals (payments and actual transactions)','Realizado (pagos y movimientos realizados)'],
 'Somente detalhes de orçamento e forecast':['Budget and forecast details only','Solo detalles de presupuesto y previsión'],
 'Títulos e movimentações históricas':['Historical financial titles and transactions','Títulos y movimientos históricos'],
 'Saldo inicial geral e data-base':['General opening balance and base date','Saldo inicial general y fecha base'],
 'Detalhes vinculados às metas selecionadas':['Details linked to selected targets','Detalles vinculados a los objetivos seleccionados'],
 'Baixas realizadas':['Actual payments','Pagos realizados'],
 'Lançamentos gerados pelo realizado':['Actual-generated transactions','Movimientos generados por el realizado'],
 'Registros selecionados para exclusão':['Records selected for deletion','Registros seleccionados para eliminación'],
 'Nenhum registro selecionado para exclusão.':['No records selected for deletion.','No hay registros seleccionados para eliminar.'],
 'título(s) preservado(s) por possuir baixas ou orçamento que não foram selecionados.':['title(s) retained due to unselected payments or budget.','título(s) conservado(s) por pagos o presupuesto no seleccionados.'],
 'extrato(s) preservado(s) por vínculo com baixas ou transferências de registros mantidos.':['statement entry/entries retained due to links with retained payments or transfers.','extracto(s) conservado(s) por vínculos con pagos o transferencias mantenidos.'],
 'Selecione apenas os tipos que deseja excluir em todos os períodos.':['Select only the types you want to delete across all periods.','Selecciona solo los tipos que deseas eliminar en todos los períodos.'],
 'Outros tipos de registro, demais aplicativos e backups de segurança serão preservados. Registros vinculados serão protegidos quando necessário.':['Other record types, apps and safety backups remain. Linked records are protected when required.','Se conservan los demás tipos, aplicaciones y copias de seguridad. Se protegen los registros vinculados cuando sea necesario.'],
 'Excluir Orçamento ou Forecast também remove seus detalhes. Excluir somente os detalhes mantém as metas mensais. Se o orçamento permanecer, ainda poderá servir de base para o forecast. A restauração dos cadastros é opcional.':['Deleting budget or forecast also removes its details. Deleting details alone keeps monthly targets. A retained budget can still serve as the forecast baseline. Resetting catalogs is optional.','Eliminar presupuesto o previsión también elimina sus detalles. Eliminar solo los detalles conserva los objetivos mensuales. El presupuesto conservado puede servir de base a la previsión. Restaurar registros es opcional.'],
 'Digite EXCLUIR para confirmar a seleção':['Type EXCLUIR to confirm the selection','Escribe EXCLUIR para confirmar la selección'],
 'Excluir selecionados':['Delete selected','Eliminar seleccionados'],
 'A exclusão exige sincronização em dia e criação da versão de segurança local.':['Deletion requires up-to-date sync and a local safety version.','La eliminación requiere sincronización actualizada y una versión de seguridad local.']
});
return {toggle,selectAll,phraseChanged};
})();
