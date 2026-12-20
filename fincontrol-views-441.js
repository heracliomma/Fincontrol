/* VitaControl 4.4.1 — separate realized and planned ledgers, with existing reconciliation and targets retained. */
const VCFinanceViews441=(()=>{
'use strict';
const t=s=>esc(vcT79(s));
const cols=['Data','Classificação do item','Banco','Descrição','Valor','Forma de pagamento','Cliente/Fornecedor'];
const ledgerTypes={actual:'Realizado',budget:'Orçamento',forecast:'Forecast'};
const oldBank=bankScreen, oldPlan=planScreen;
let actualTab='ledger',planTab='ledger',planMode441='forecast';
const oldLock=lock37;
lock37=function(){actualTab='ledger';planTab='ledger';planMode441='forecast';bankView=rb35='*';return oldLock()};
function validBank(){if(bankView!=='*'&&!state.catalog.banks.includes(bankView))bankView='*'}
function selected(date,bank){return period(date)&&(bankView==='*'||bank===bankView)}
function subnav(which){
 const plans=which==='plan', current=plans?planTab:actualTab, choices=[['ledger','Lançamentos'],['tools',plans?'Metas e fechamento':'Conciliação bancária']];
 return '<div class="controls" role="group" aria-label="'+t(plans?'Previsto':'Realizado')+'">'+choices.map(([k,name])=>'<button type="button" '+(k===current?'class="primary" aria-current="page"':'')+' onclick="VCFinanceViews441.tab(\''+which+'\',\''+k+'\')">'+t(name)+'</button>').join('')+'</div>';
}
function tab(which,value){
 if(!unlocked37||!cloud||!['ledger','tools'].includes(value))return;
 if(which==='actual')actualTab=value;else if(which==='plan')planTab=value;
 render();
}
function mode(value){if(['budget','forecast'].includes(value)){planMode441=value;render()}}
function actualRows(){
 validBank();
 const out=[];
 for(const r of state.rows)for(const p of r.payments){
  const bank=p.bank||r.bank||'';
  if(!selected(p.date,bank)||isTransferPayment(p))continue;
  out.push({date:p.date,category:r.category,bank,description:r.description,amount:p.amount,direction:r.direction,method:r.method||'',party:r.party||''});
 }
 return out.sort((a,b)=>a.date.localeCompare(b.date));
}
function plannedRows(mode){
 validBank();
 const plans=new Map(state.plans.map(p=>[planKey(p),p])), legacy=new Map(), out=[];
 for(const r of state.rows)if(r.budget>0){
  const key=JSON.stringify([r.budgetDate.slice(0,7),r.category,r.direction,r.bank||'']);
  if(!legacy.has(key))legacy.set(key,[]);
  legacy.get(key).push(r);
 }
 for(const q of buckets()){
  if(!selected(q.m+'-01',q.bank))continue;
  const p=plans.get(planKey({month:q.m,category:q.c,bank:q.bank})), source=mode==='forecast'&&q.target!==null?'forecast':'budget';
  const amount=mode==='budget'?q.b:q.target??q.b;
  if(!amount)continue;
  const common={category:q.c,bank:q.bank,direction:q.d};
  const items=p?.[source+'Items44'];
  if(items?.length&&p[source]===amount){for(const item of items)out.push({...common,...item});continue}
  if(source==='budget'&&!q.explicitB&&q.legacyB===amount){
   const rows=legacy.get(JSON.stringify([q.m,q.c,q.d,q.bank]))||[];
   if(rows.length){for(const r of rows)out.push({...common,date:r.budgetDate,description:r.description,amount:r.budget,method:r.method||'',party:r.party||''});continue}
  }
  // Old monthly targets have a month only; do not invent a day.
  out.push({...common,date:q.m,description:'Meta mensal',amount,method:'',party:''});
 }
 return out.sort((a,b)=>a.date.localeCompare(b.date)||a.category.localeCompare(b.category,'pt-BR',{numeric:true}));
}
const signed=r=>r.amount*(r.direction==='in'?1:-1);
function totals(rows,label){
 const incomes=rows.reduce((n,r)=>n+(r.direction==='in'?r.amount:0),0), expenses=rows.reduce((n,r)=>n+(r.direction==='out'?r.amount:0),0);
 return '<div class="grid">'+card(t('Receitas'),money(incomes),t(label),'positive')+card(t('Despesas'),money(-expenses),t(label),'negative')+card(t('Resultado líquido'),money(incomes-expenses),t(label))+card(t('Lançamentos'),String(rows.length),t('No período selecionado'))+'</div>';
}
function dateText(d){return d.length===7?d.slice(5)+'/'+d.slice(0,4):fmt(d)}
function ledger(rows,title){
 const cells=rows.map(r=>'<tr><td>'+esc(dateText(r.date))+'</td><td>'+accountHtml33(r.category)+'</td><td>'+bankText(r.bank)+'</td><td>'+esc(r.description)+'</td><td class="num '+(signed(r)<0?'negative':'positive')+'">'+money(signed(r))+'</td><td>'+esc(r.method||'—')+'</td><td>'+esc(r.party||'—')+'</td></tr>');
 return panel(t(title),table(cols.map(t),cells)+(rows.some(r=>!r.bank)?'<p class="muted">'+t('Registros antigos com o banco em branco permanecem nos totais de todos os bancos.')+'</p>':''));
}
function actual(){
 validBank();
 const nav=subnav('actual');
 if(actualTab==='tools')return nav+oldBank();
 const rows=actualRows();
 return nav+VCFinanceImport44.controls('actual')+bankFilter()+totals(rows,'Realizado')+ledger(rows,'Lançamentos realizados');
}
function planned(){
 validBank();
 const nav=subnav('plan');
 if(planTab==='tools')return nav+oldPlan();
 const rows=plannedRows(planMode441);
 const choices='<div class="controls"><label>'+t('Base')+'</label><select aria-label="'+t('Base')+'" onchange="VCFinanceViews441.mode(this.value)">'+['forecast','budget'].map(k=>'<option value="'+k+'" '+(k===planMode441?'selected':'')+'>'+t(ledgerTypes[k])+'</option>').join('')+'</select></div>';
 const hint=planMode441==='forecast'?'O forecast lista a meta prevista por conta. Na ausência de uma meta, usa o orçamento. Consulte Metas e fechamento para o forecast final, ajustado pelo realizado.':'O orçamento lista os valores originais planejados.';
 return nav+VCFinanceImport44.controls(planMode441)+bankFilter()+choices+totals(rows,ledgerTypes[planMode441])+ledger(rows,planMode441==='forecast'?'Lançamentos previstos':'Lançamentos orçados')+'<p class="muted">'+t(hint)+'</p>';
}
bankScreen=actual;planScreen=planned;
const note='FinControl: abas Realizado e Previsto, com lançamentos detalhados, filtros somente por bancos cadastrados e banco obrigatório nas novas importações e metas.';
vcReleases69.unshift({version:'VitaControl 4.4.1',date:'2026-12-20',description:note});
Object.assign(vcLangDict79,{
 [note]:['FinControl: Actuals and Planned tabs with detailed transactions, filters for registered banks only, and required bank for new imports and targets.','FinControl: pestañas Realizado y Previsto, con movimientos detallados, filtros solo por bancos registrados y banco obligatorio en importaciones y metas nuevas.'],
 'Previsto':['Planned','Previsto'],'Realizado':['Actuals','Realizado'],
 'Lançamentos':['Transactions','Movimientos'],'Lançamentos realizados':['Actual transactions','Movimientos realizados'],
 'Lançamentos previstos':['Planned transactions','Movimientos previstos'],'Lançamentos orçados':['Budgeted transactions','Movimientos presupuestados'],
 'Metas e fechamento':['Targets and closing','Metas y cierre'],'Conciliação bancária':['Bank reconciliation','Conciliación bancaria'],
 'Selecione um banco':['Select a bank','Selecciona un banco'],
 'Selecione o banco da meta. Você pode cadastrar bancos em Cadastros.':['Select the target bank. You can add banks in Registers.','Selecciona el banco de la meta. Puedes registrar bancos en Cadastros.'],
 'Registros antigos com o banco em branco permanecem nos totais de todos os bancos.':['Old records with a blank bank remain in all-bank totals.','Los registros antiguos con banco en blanco permanecen en los totales de todos los bancos.'],
 'O forecast lista a meta prevista por conta. Na ausência de uma meta, usa o orçamento. Consulte Metas e fechamento para o forecast final, ajustado pelo realizado.':['The forecast lists the target per account. When no target exists, it uses the budget. See Targets and closing for the final forecast adjusted by actuals.','El forecast muestra la meta por cuenta. Si no existe una meta, usa el presupuesto. Consulta Metas y cierre para el forecast final ajustado por el realizado.'],
 'O orçamento lista os valores originais planejados.':['The budget shows original planned amounts.','El presupuesto muestra los importes originales planificados.']
});
return {tab,mode,actualRows,plannedRows};
})();
