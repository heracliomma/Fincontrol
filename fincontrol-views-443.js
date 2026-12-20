/* VitaControl 4.4.2 — one transaction workspace and a read-only forecast agenda. */
const VCFinanceViews442=(()=>{
'use strict';
const t=s=>esc(vcT79(s));
const cols=['Data','Classificação do item','Banco','Descrição','Valor','Forma de pagamento','Cliente/Fornecedor'];
const labels={actual:'Realizado',forecast:'Previsto',budget:'Orçamento',both:'Realizado e Previsto'};
const oldBank=bankScreen,oldPlan=planScreen;
let section='ledger',view='both',horizon='30',agendaBank='*',nature='*',agendaAccount='*';
const oldLock=lock37;
lock37=function(){section='ledger';view='both';horizon='30';agendaBank=nature=agendaAccount=bankView=rb35='*';return oldLock()};
function validBank(){if(bankView!=='*'&&(!bankView||!state.catalog.banks.includes(bankView)))bankView='*'}
function selected(date,bank,allDates,selectedBank){return (allDates||period(date))&&(selectedBank==='*'||bank===selectedBank)}
function actualRows({allDates=false,bank=bankView}={}){
 const out=[];
 for(const r of state.rows)for(const p of r.payments){
  const b=p.bank||r.bank||'';
  if(!selected(p.date,b,allDates,bank)||isTransferPayment(p))continue;
  out.push({date:p.date,category:r.category,bank:b,description:r.description,amount:p.amount,direction:r.direction,method:r.method||'',party:r.party||'',kind:'actual'});
 }
 return out.sort((a,b)=>a.date.localeCompare(b.date));
}
const key=(m,c,d,b)=>JSON.stringify([m,c,d,b||'']);
const rowKey=r=>key(r.date.slice(0,7),r.category,r.direction,r.bank);
function plannedRows(mode,{allDates=false,bank=bankView}={}){
 const plans=new Map(state.plans.map(p=>[planKey(p),p])),legacy=new Map(),out=[];
 for(const r of state.rows)if(r.budget>0){
  const k=key(r.budgetDate.slice(0,7),r.category,r.direction,r.bank);
  if(!legacy.has(k))legacy.set(k,[]);legacy.get(k).push(r);
 }
 for(const q of buckets()){
  if(!selected(q.m+'-01',q.bank,allDates,bank))continue;
  const p=plans.get(planKey({month:q.m,category:q.c,bank:q.bank})),source=mode==='forecast'&&q.target!==null?'forecast':'budget';
  const amount=mode==='budget'?q.b:q.target??q.b;
  if(!amount)continue;
  const common={category:q.c,bank:q.bank,direction:q.d,kind:mode};
  const items=p?.[source+'Items44'];
  if(items?.length&&p[source]===amount){for(const item of items)out.push({...common,...item});continue}
  if(source==='budget'&&!q.explicitB&&q.legacyB===amount){
   const rows=legacy.get(key(q.m,q.c,q.d,q.bank))||[];
   if(rows.length){for(const r of rows)out.push({...common,date:r.budgetDate,description:r.description,amount:r.budget,method:r.method||'',party:r.party||''});continue}
  }
  out.push({...common,date:q.m,description:'Meta mensal',amount,method:'',party:''});
 }
 return out.sort((a,b)=>a.date.localeCompare(b.date)||a.category.localeCompare(b.category,'pt-BR',{numeric:true}));
}
function grouped(rows){const map=new Map();for(const r of rows){const k=rowKey(r);if(!map.has(k))map.set(k,[]);map.get(k).push(r)}return map}
// Exact, unambiguous description/value matches are consumed first, even on another
// day within the same account/month/bank. The remaining monthly realization has
// no link to a specific forecast row; allocate it chronologically as an estimate.
function upcomingRows(){
 const plans=grouped(plannedRows('forecast',{allDates:true,bank:'*'})), actual=grouped(actualRows({allDates:true,bank:'*'})), out=[];
 for(const q of buckets()){
  if(q.extra<=0||q.m<=state.closedThrough)continue;
  const k=key(q.m,q.c,q.d,q.bank);
  const items=(plans.get(k)||[]).map(r=>({...r,originalAmount:r.amount}));
  for(const p of actual.get(k)||[]){
   if(!p.description.trim())continue;
   const compatible=r=>r.amount===p.amount&&norm(r.description)===norm(p.description)&&(!r.party||!p.party||norm(r.party)===norm(p.party));
   const matches=items.filter(compatible), same=matches.filter(r=>r.date===p.date);
   const chosen=same.length===1?same[0]:matches.length===1?matches[0]:null;
   if(chosen)chosen.amount=0;
  }
  let reduction=Math.max(0,items.reduce((a,r)=>a+r.amount,0)-q.extra);
  // Underlying forecast totals remain authoritative; no fabricated due dates.
  for(const r of items){
   if(reduction>0&&r.amount>0){const n=Math.min(reduction,r.amount);r.amount-=n;reduction-=n;r.estimated=true}
   if(r.amount>0)out.push(r);
  }
 }
 return out.sort((a,b)=>a.date.localeCompare(b.date)||a.category.localeCompare(b.category,'pt-BR',{numeric:true}));
}
const signed=r=>r.amount*(r.direction==='in'?1:-1);
function sums(rows){let incomes=0,expenses=0;for(const r of rows){if(r.direction==='in')incomes+=r.amount;else expenses+=r.amount}return {incomes,expenses,net:incomes-expenses}}
function totals(rows,label){
 const {incomes,expenses,net}=sums(rows);
 return '<div class="grid">'+card(t('Receitas'),money(incomes),t(label),'positive')+card(t('Despesas'),money(expenses),t(label),'negative')+card(t('Resultado líquido'),money(net),t(label))+card(t('Lançamentos'),String(rows.length),t(label))+'</div>';
}
function combinedTotals(actual,planned){
 const a=sums(actual),p=sums(planned);
 return '<div class="grid">'+card(t('Receitas realizadas'),money(a.incomes),t('Realizado'),'positive')+card(t('Despesas realizadas'),money(a.expenses),t('Realizado'),'negative')+card(t('Receitas previstas'),money(p.incomes),t('Previsto'),'positive')+card(t('Despesas previstas'),money(p.expenses),t('Previsto'),'negative')+'</div>';
}
function dateText(d){return d.length===7?d.slice(5)+'/'+d.slice(0,4):fmt(d)}
function ledger(rows,title,{kind=false,agenda=false}={}){
 const cells=rows.map(r=>'<tr><td>'+esc(dateText(r.date))+(agenda&&r.date.length===7?'<div class="muted">'+t('Sem dia definido')+'</div>':'')+'</td>'+(kind?'<td><span class="pill">'+t(labels[r.kind])+'</span></td>':'')+'<td>'+accountHtml33(r.category)+'</td><td>'+bankText(r.bank)+'</td><td>'+esc(r.description)+(agenda&&r.estimated?'<div class="muted">'+t('Saldo estimado')+'</div>':'')+'</td><td class="num '+(signed(r)<0?'negative':'positive')+'">'+money(r.amount)+'</td><td>'+esc(r.method||'—')+'</td><td>'+esc(r.party||'—')+'</td></tr>');
 const headers=kind?[cols[0],'Tipo',...cols.slice(1)]:cols;
 return panel(t(title),table(headers.map(t),cells)+(rows.some(r=>!r.bank)?'<p class="muted">'+t('Registros antigos com o banco em branco permanecem nos totais de todos os bancos.')+'</p>':''));
}
function choose(label,options,value,action){
 return '<label>'+t(label)+'</label><select aria-label="'+t(label)+'" onchange="'+action+'(this.value)">'+options.map(([k,v])=>'<option value="'+esc(k)+'" '+(k===value?'selected':'')+'>'+t(v)+'</option>').join('')+'</select>';
}
function tab(value){if(unlocked37&&cloud&&['ledger','reconcile','targets'].includes(value)){section=value;render()}}
function setView(value){if(Object.hasOwn(labels,value)){view=value;render()}}
function setHorizon(value){if(['7','30','90','365','all'].includes(value)){horizon=value;render()}}
function setAgendaBank(value){if(value==='*'||state.catalog.banks.includes(value)){agendaBank=value;render()}}
function agendaAccounts(){return [...new Set([...(nature!=='out'?state.catalog.income:[]),...(nature!=='in'?state.catalog.expense:[])])].filter(Boolean).sort((a,b)=>a.localeCompare(b,'pt-BR',{numeric:true}));}
function setNature(value){if(['*','in','out'].includes(value)){nature=value;if(agendaAccount!=='*'&&!agendaAccounts().includes(agendaAccount))agendaAccount='*';render()}}
function setAgendaAccount(value){if(value==='*'||agendaAccounts().includes(value)){agendaAccount=value;render()}}
function nav(){
 return '<div class="controls" role="group" aria-label="'+t('Lançamentos')+'">'+[['ledger','Lançamentos'],['reconcile','Conciliação bancária'],['targets','Metas e fechamento']].map(([k,v])=>'<button type="button" '+(section===k?'class="primary" aria-current="page"':'')+' onclick="VCFinanceViews442.tab(\''+k+'\')">'+t(v)+'</button>').join('')+'</div>';
}
function transactionScreen(){
 validBank();
 const mode=section==='targets'?'forecast':view==='budget'||view==='forecast'?view:'actual';
 const toolbar=panel(t('Inserir dados'),'<div class="actions"><button type="button" class="primary" onclick="VCFinanceImport44.manual(\''+mode+'\')">'+t('Novo lançamento')+'</button><button type="button" onclick="VCFinanceImport44.open(\''+mode+'\')">'+t('Importar arquivo')+'</button><button type="button" onclick="VCFinanceImport44.template(\'xlsx\')">'+t('Modelo Excel com listas')+'</button><button type="button" onclick="VCFinanceImport44.template(\'csv\')">'+t('Modelo CSV')+'</button></div><p class="muted">'+t('Use o mesmo arquivo de sete colunas no Orçamento, Forecast ou Realizado. O Excel inclui listas suspensas atualizadas com as contas cadastradas.')+'</p>');
 if(section==='reconcile')return nav()+toolbar+oldBank();
 if(section==='targets')return nav()+toolbar+oldPlan();
 const a=actualRows(),p=plannedRows('forecast'),rows=view==='both'?[...a,...p].sort((a,b)=>a.date.localeCompare(b.date)||a.kind.localeCompare(b.kind)):view==='actual'?a:view==='forecast'?p:plannedRows('budget');
 const filters='<div class="controls">'+choose('Visualização',Object.entries(labels).sort((a,b)=>a[0]==='both'?-1:b[0]==='both'?1:0),view,'VCFinanceViews442.setView')+'</div>';
 return nav()+toolbar+bankFilter()+filters+(view==='both'?combinedTotals(a,p):totals(rows,labels[view]))+ledger(rows,'Lançamentos',{kind:true})+(view==='both'||view==='forecast'?'<p class="muted">'+t('Previsto usa o forecast e, na ausência dele, o orçamento. Os valores de realizado e previsto são bases distintas.')+'</p>':'');
}
function endDate(start,days){const dt=new Date(start+'T12:00:00Z');dt.setUTCDate(dt.getUTCDate()+days-1);return dt.toISOString().slice(0,10)}
function agenda(){
 if(agendaBank!=='*'&&(!agendaBank||!state.catalog.banks.includes(agendaBank)))agendaBank='*';
 const accounts=agendaAccounts();if(agendaAccount!=='*'&&!accounts.includes(agendaAccount))agendaAccount='*';
 const now=today(),end=horizon==='all'?'9999-12-31':endDate(now,+horizon);
 const all=upcomingRows().filter(r=>(agendaBank==='*'||r.bank===agendaBank)&&(nature==='*'||r.direction===nature)&&(agendaAccount==='*'||r.category===agendaAccount));
 const scheduled=all.filter(r=>r.date.length===10&&r.date>=now&&r.date<=end);
 const undated=all.filter(r=>r.date.length===7&&r.date>=now.slice(0,7)&&r.date<=end.slice(0,7));
 const earlier=all.filter(r=>r.date.length===10?r.date<now:r.date<now.slice(0,7));
 const filters='<div class="controls">'+choose('Período',[['7','Próximos 7 dias'],['30','Próximos 30 dias'],['90','Próximos 90 dias'],['365','Próximos 365 dias'],['all','Todo o futuro']],horizon,'VCFinanceViews442.setHorizon')+choose('Banco',[['*','Todos os bancos'],...state.catalog.banks.filter(Boolean).map(b=>[b,b])],agendaBank,'VCFinanceViews442.setAgendaBank')+choose('Natureza',[['*','Receitas e despesas'],['in','Receitas'],['out','Despesas']],nature,'VCFinanceViews442.setNature')+choose('Conta financeira',[['*','Todas as contas financeiras'],...accounts.map(a=>[a,a])],agendaAccount,'VCFinanceViews442.setAgendaAccount')+'</div>';
 const range=fmt(now)+(horizon==='all'?' · '+t('Todo o futuro'):' — '+fmt(end));
 return filters+'<p class="muted">'+esc(range)+'</p>'+totals(scheduled,'Com data no período')+ledger(scheduled,'Próximas receitas e despesas',{agenda:true})+(undated.length?ledger(undated,'Previsões mensais sem dia definido',{agenda:true}):'')+(earlier.length?'<details class="panel"><summary>'+t('Previsões anteriores em meses não fechados')+' · '+earlier.length+'</summary>'+ledger(earlier,'Previsões anteriores',{agenda:true})+'</details>':'')+'<p class="muted">'+t('Mostra o saldo do previsto ainda não realizado por conta, mês e banco. Sem correspondência individual, o realizado reduz as previsões por ordem de data; o saldo é estimado, não uma confirmação de pagamento. Meses fechados ficam fora. Metas sem dia definido aparecem separadamente.')+'</p>';
}
bankScreen=transactionScreen;
planScreen=agenda;
const previousRender=render;
render=function(){const result=previousRender();if(page==='forecast')el('financeControls40').hidden=true;return result};
const note441='FinControl: abas Realizado e Previsto, com lançamentos detalhados, filtros somente por bancos cadastrados e banco obrigatório nas novas importações e metas.';
const note443='FinControl: receitas e despesas com valores positivos, natureza definida pela conta financeira e filtro de conta nas próximas movimentações.';
const note='FinControl: aba única Lançamentos, inclusão manual e importação centralizadas, agenda de receitas e despesas futuras pelo saldo do forecast.';
vcReleases69.unshift({version:'VitaControl 4.4.1',date:'2026-12-20',description:note441});
vcReleases69.unshift({version:'VitaControl 4.4.2',date:'2026-12-20',description:note});
vcReleases69.unshift({version:'VitaControl 4.4.3',date:'2026-12-20',description:note443});
Object.assign(vcLangDict79,{
 [note443]:['FinControl: positive income and expense amounts, account-based direction and an account filter on upcoming transactions.','FinControl: ingresos y gastos positivos, naturaleza definida por cuenta y filtro de cuenta en próximos movimientos.'],
 'Todas as contas financeiras':['All financial accounts','Todas las cuentas financieras'],
 [note441]:['FinControl: Actuals and Planned tabs with detailed transactions, filters for registered banks only, and required bank for new imports and targets.','FinControl: pestañas Realizado y Previsto, con movimientos detallados, filtros solo por bancos registrados y banco obligatorio en importaciones y metas nuevas.'],
 [note]:['FinControl: one Transactions tab, centralized manual entry and imports, and an upcoming income and expense schedule based on remaining forecast.','FinControl: una pestaña Movimientos, registro manual e importaciones centralizados y agenda de ingresos y gastos según el saldo de la previsión.'],
 'Previsto':['Planned','Previsto'],'Realizado':['Actuals','Realizado'],'Lançamentos':['Transactions','Movimientos'],
 'Realizado e Previsto':['Actuals and planned','Realizado y previsto'],
 'Metas e fechamento':['Targets and closing','Metas y cierre'],'Conciliação bancária':['Bank reconciliation','Conciliación bancaria'],
 'Selecione um banco':['Select a bank','Selecciona un banco'],
 'Selecione o banco da meta. Você pode cadastrar bancos em Cadastros.':['Select the target bank. You can add banks in Registers.','Selecciona el banco de la meta. Puedes registrar bancos en Cadastros.'],
 'Registros antigos com o banco em branco permanecem nos totais de todos os bancos.':['Old records with a blank bank remain in all-bank totals.','Los registros antiguos con banco en blanco permanecen en los totales de todos los bancos.'],
 'Inserir dados':['Enter data','Introducir datos'],'Ir para lançamentos':['Go to transactions','Ir a movimientos'],
 'Receitas realizadas':['Actual income','Ingresos realizados'],'Despesas realizadas':['Actual expenses','Gastos realizados'],
 'Previsto usa o forecast e, na ausência dele, o orçamento. Os valores de realizado e previsto são bases distintas.':['Planned uses forecast, or budget if there is no forecast. Actual and planned amounts are distinct bases.','Previsto usa la previsión o, si no existe, el presupuesto. Realizado y previsto son bases distintas.'],
 'Próximas receitas e despesas':['Upcoming income and expenses','Próximos ingresos y gastos'],
 'Próximos 7 dias':['Next 7 days','Próximos 7 días'],'Próximos 30 dias':['Next 30 days','Próximos 30 días'],'Próximos 90 dias':['Next 90 days','Próximos 90 días'],'Próximos 365 dias':['Next 365 days','Próximos 365 días'],
 'Todo o futuro':['All future dates','Todo el futuro'],'Receitas e despesas':['Income and expenses','Ingresos y gastos'],
 'Com data no período':['Dated within period','Con fecha en el período'],'Sem dia definido':['No day specified','Sin día definido'],'Saldo estimado':['Estimated amount remaining','Saldo estimado'],
 'Previsões mensais sem dia definido':['Monthly projections with no specific day','Previsiones mensuales sin día definido'],
 'Previsões anteriores em meses não fechados':['Earlier projections in open months','Previsiones anteriores en meses abiertos'],
 'Previsões anteriores':['Earlier projections','Previsiones anteriores'],
 'Mostra o saldo do previsto ainda não realizado por conta, mês e banco. Sem correspondência individual, o realizado reduz as previsões por ordem de data; o saldo é estimado, não uma confirmação de pagamento. Meses fechados ficam fora. Metas sem dia definido aparecem separadamente.':['Shows the remaining planned amounts per account, month and bank. When no individual match exists, actuals reduce planned entries in date order; this is an estimate, not payment confirmation. Closed months are excluded. Targets without a specific day appear separately.','Muestra el saldo previsto pendiente por cuenta, mes y banco. Sin coincidencia individual, el realizado reduce las previsiones por orden de fecha; el saldo es estimado, no una confirmación de pago. Se excluyen los meses cerrados. Los objetivos sin día definido aparecen por separado.']
});
return {tab,setView,setHorizon,setAgendaBank,setNature,setAgendaAccount,actualRows,plannedRows,upcomingRows};
})();
