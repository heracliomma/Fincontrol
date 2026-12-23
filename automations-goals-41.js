/* VitaControl 4.1.0 */
(function installVita41(){
'use strict';
const P='vc41', ruleKey='automationRules41', logKey='automationLogs41', goalKey='goalLinks41', reviewKey='goalReviews41';
const field=(k,l,t='text',a=null,o=false)=>[k,l,t,a,o];
const events={'Treino registrado':'FitControl','Sessão de estudo registrada':'StudyControl','Prova cadastrada':'StudyControl','Tarefa concluída':'TaskControl','Hábito concluído':'HabitControl','Compromisso criado':'Calendário','Conta próxima do vencimento':'FinControl'};
const acts=['Concluir hábito','Criar tarefa','Criar lembrete'];
const metrics={'Manual':'','Treinos realizados':'FitControl','Horas estudadas':'StudyControl','Dias de hábito':'HabitControl','Tarefas concluídas da meta':'TaskControl','Valor acumulado em meta financeira':'FinControl','Certificações obtidas':'CareerControl','Etapas concluídas':'GoalControl'};
const select=(k,l,choices)=>field(k,l,'select',choices);
Object.assign(xSchemas59,{
 [ruleKey]:{name:'Automações',fields:[field('name','Nome'),select('trigger','Gatilho',Object.keys(events)),select('action','Ação',acts),select('status','Situação',['Ativa','Inativa']),field('minimum','Valor mínimo (opcional)','number',[0,1000000000,.01],true),field('days','Dias de antecedência (contas)','number',[0,365,1]),field('habit','Hábito de destino','ref','habits',true),field('title','Título da ação','text',null,true)]},
 [logKey]:{name:'Histórico de automações',fields:[field('name','Automação'),field('rule','Regra'),field('source','Evento'),select('status','Resultado',['Executada','Ignorada','Erro']),field('date','Data','date'),field('notes','Detalhes','textarea',null,true)]},
 [goalKey]:{name:'Integrações de metas',fields:[field('goal','Meta','ref','goals'),select('metric','Indicador',Object.keys(metrics)),field('start','Início','date',null,true),select('horizon','Horizonte',['Curto prazo','Médio prazo','Longo prazo']),select('frequency','Revisão',['Semanal','Mensal','Anual']),field('habit','Hábito','ref','habits',true),field('finance','Meta financeira','ref','financeGoals',true)]},
 [reviewKey]:{name:'Histórico de metas',fields:[field('goal','Meta','ref','goals'),field('date','Data','date'),field('current','Realizado','number',[0,1000000000000,.01]),field('target','Meta','number',[.01,1000000000000,.01]),field('notes','Reflexão','textarea',null,true)]}
});
const authorized=()=>!!(unlocked37&&cloud);
const btn=(label,method,id='',cls='small')=>'<button type="button" class="'+cls+'" data-id="'+esc(id)+'" onclick="VC41.'+method+'(this.dataset.id)">'+esc(label)+'</button>';
const base=(id)=>({id:id||crypto.randomUUID(),updated:xNow59()});
const row=(k,id)=>xGet59(k,id);
const rows=k=>xRows59(k);
const key=(rule,source)=>{let a=2166136261,b=0x9e3779b9;for(const c of rule+'|'+source){a=Math.imul(a^c.charCodeAt(0),16777619);b=Math.imul(b^c.charCodeAt(0),2246822519)}return 'auto41-'+(a>>>0).toString(16)+'-'+(b>>>0).toString(16)};
const isAuto=id=>String(id||'').startsWith('auto41-');
const arr=(s,k)=>s?.lifePlus59?.[k]||[];
function collect(before,after){
 const out=[];
 const add=(type,r,value=1,date=r.date||r.due||today(),name=r.name||r.title||r.planName||'Registro')=>{if(!isAuto(r.id))out.push({type,id:r.id,key:r.id,date,name,value})};
 const fresh=(a,b,fn)=>{const ids=new Set(a.map(r=>r.id));for(const r of b)if(!ids.has(r.id))fn(r)};
 fresh(before?.fitness?.sessions||[],after?.fitness?.sessions||[],r=>add('Treino registrado',r,1));
 fresh(arr(before,'studySessions'),arr(after,'studySessions'),r=>add('Sessão de estudo registrada',r,Number(r.minutes)));
 fresh(arr(before,'assessments'),arr(after,'assessments'),r=>add('Prova cadastrada',r,1,r.due));
 fresh(arr(before,'habitChecks'),arr(after,'habitChecks'),r=>add('Hábito concluído',r,1,r.date,row('habits',r.habit)?.name||'Hábito'));
 fresh(before?.life?.events||[],after?.life?.events||[],r=>{if(!r.reminder88)add('Compromisso criado',r,1,r.date)});
 const old=new Map(arr(before,'tasks').map(r=>[r.id,r.status]));
 for(const r of arr(after,'tasks'))if(r.status==='Concluído'&&old.get(r.id)!=='Concluído')add('Tarefa concluída',r,1,r.completed474?.slice(0,10)||today());
 return out;
}
function dueEvents(rule){
 const d=today(),end=dayMove40(d,+rule.days);
 return (state.rows||[]).filter(r=>r.direction==='out'&&r.date>=d&&r.date<=end&&remaining(r)>0&&!r.needsReview).map(r=>({type:'Conta próxima do vencimento',id:r.id,key:r.id+'-'+r.date,date:r.date,name:r.description||r.party||r.id,value:remaining(r)/100}));
}
function check(rule,event){
 if(rule.trigger!==event.type||rule.status!=='Ativa')return false;
 return rule.minimum===''||event.value>=Number(rule.minimum);
}
function execute(rule,e,preview=false){
 const id=key(rule.id,e.key), date=e.date&&e.date>=today()?e.date:today(),title=(rule.title||e.name||rule.name).slice(0,180);
 if(rule.action==='Concluir hábito'){
  const h=row('habits',rule.habit),d=e.date<=today()?e.date:today();
  if(!h||!dateOK(d)||!xHabitDue60(h,d))return ['Ignorada','Hábito indisponível ou não programado para a data.'];
  if(xHabitDone60(h.id,d))return ['Ignorada','Hábito já cumprido nesta data.'];
  if(!preview)xPut59('habitChecks',{...base(id),habit:h.id,date:d});
  return ['Executada','Hábito: '+h.name+' · '+d];
 }
 if(rule.action==='Criar tarefa'){
  if(row('tasks',id))return ['Ignorada','Tarefa já existente.'];
  if(!preview)xPut59('tasks',{...base(id),name:title,status:'A fazer',priority:'Média',due:date,repeat:'Não',goal:'',notes:'Automação: '+rule.name,category83:'Outros',deadline83:''});
  return ['Executada','Tarefa: '+title+' · '+date];
 }
 if(rule.action==='Criar lembrete'){
  if(life40().events.some(r=>r.id===id))return ['Ignorada','Lembrete já existente.'];
  if(vcBusyAt94(vcBusyIndex94('Outros'),date).length)return ['Erro','Data ocupada no calendário.'];
  const reminder=vcReminderBuild88({date,title,category:'Outros',details:'Automação: '+rule.name,allDay:true},id);
  if(!preview)lifeWrite40().events.push(reminder);
  return ['Executada','Lembrete: '+title+' · '+date];
 }
 throw Error('Ação indisponível.');
}
function process(eventsList,onlyRule=null){
 let count=0;
 for(const r of onlyRule?[onlyRule]:rows(ruleKey).slice()){
  if(r.status!=='Ativa')continue;
  for(const e of r.trigger==='Conta próxima do vencimento'?dueEvents(r):eventsList){
   if(!check(r,e))continue;
   const id=key(r.id,e.key);
   if(row(logKey,id))continue;
   let result;
   try{result=execute(r,e)}catch(err){result=['Erro',String(err.message||err).slice(0,1000)]}
   xPut59(logKey,{...base(id),name:r.name,rule:r.id,source:e.type+' · '+e.name.slice(0,500),status:result[0],date:today(),notes:result[1]});
   count++;
  }
 }
 return count;
}
let working=false;
const oldSave=save;
save=function(action,id=''){
 if(!authorized()||working||!action||/restaur|exclu|desfaz|undo|redo|import|reset|backup|sincron|automaç/i.test(action))return oldSave(action,id);
 const before=vcSavedState74();
 if(!before)return oldSave(action,id);
 working=true;
 try{process(collect(before,state))}catch(e){console.error('VitaControl automações',e)}
 finally{working=false}
 return oldSave(action,id);
};
function scan(){
 if(!authorized()||working||!rows(ruleKey).some(r=>r.status==='Ativa'&&r.trigger==='Conta próxima do vencimento'))return;
 working=true;
 try{if(process([])){oldSave('Automações: verificação de vencimentos','');queueSync();if(page==='settings'||page==='task59'||page==='calendar40')render()}}
 catch(e){console.error('VitaControl automações',e)}
 finally{working=false}
}
setInterval(scan,60000);
const oldFinish=finishAuth37;
finishAuth37=async function(...args){await oldFinish(...args);if(authorized())scan()};
function remove(k,id){
 if(!authorized()||!row(k,id)||!confirm('Excluir este registro?'))return;
 xWrite59()[k]=rows(k).filter(r=>r.id!==id);commit('Automações: registro excluído',id);
}
function form(k,title,old,defaults,validate,done){
 if(!authorized())return;
 const owner=cloud.id,s=xSchemas59[k];
 openModal(title,'<form id="vc41Form"><div class="formgrid">'+s.fields.map(f=>xField59(f,old?.[f[0]]??defaults[f[0]]??xDefault59(f))).join('')+'</div><div class="bottom"><button class="primary">Salvar</button></div></form>');
 el('vc41Form').onsubmit=e=>{
  e.preventDefault();if(!authorized()||cloud.id!==owner)return;
  try{const f=new FormData(e.target),r=base(old?.id||defaults.id);
   for(const p of s.fields)r[p[0]]=String(f.get('x59-'+p[0])??'').trim();
   validate(r);xPut59(k,r);el('modal').close();commit(k===ruleKey?'Automações: regra salva':'GoalControl: configuração salva',r.id);if(done)done(r);
  }catch(err){toast(err.message)}
 };
}
function editRule(id='',preset={}){
 const old=id?row(ruleKey,id):null;if(id&&!old)return;
 form(ruleKey,old?'Editar automação':'Nova automação',old,{status:'Ativa',days:'3',...preset},r=>{
  if(r.action==='Concluir hábito'&&!row('habits',r.habit))throw Error('Selecione um hábito cadastrado.');
  if(r.action!=='Concluir hábito')r.habit='';
 },r=>{if(r.trigger==='Conta próxima do vencimento')scan()});
}
function toggle(id){
 const r=row(ruleKey,id);if(!authorized()||!r)return;
 xPut59(ruleKey,{...r,status:r.status==='Ativa'?'Inativa':'Ativa',updated:xNow59()});commit('Automações: situação alterada',id);scan();
}
function test(id){
 const r=row(ruleKey,id);if(!authorized()||!r)return;
 let event=r.trigger==='Conta próxima do vencimento'?dueEvents(r)[0]:null;
 if(!event)event={id:'teste',key:'teste',type:r.trigger,date:today(),name:'Exemplo de teste',value:r.minimum?+r.minimum:60};
 try{const result=execute(r,event,true);toast('Simulação: '+result.join(' · '))}catch(e){toast('Simulação: '+e.message)}
}
const guide=()=>panel('Guia de automações','<p>1. Crie uma regra e escolha o gatilho (o que acontece). 2. Se desejar, informe um valor mínimo: minutos no estudo, valor em reais nas contas ou quantidade nos demais gatilhos. 3. Escolha a ação e, para concluir um hábito, selecione um hábito existente. 4. Salve, use Testar e ative a regra.</p><p>As regras operam nos registros pessoais. Ações disponíveis: concluir hábito, criar tarefa (visível no calendário) ou criar lembrete. O teste não grava dados. Contas são verificadas ao entrar e a cada minuto enquanto o aplicativo estiver aberto. Não há execução com o aplicativo fechado. Ações não disparam outras regras. Eventos anteriores não são reprocessados, exceto contas dentro da janela de vencimento. Erros e ações ignoradas ficam no histórico; não há repetição automática de erros. Alterar ou excluir uma regra não apaga ações já realizadas.</p><p>HomeControl familiar não participa desta versão da central; seus vínculos existentes com TaskControl, Calendário e MapControl permanecem separados.</p>');
function automationView(){
 const a=rows(ruleKey),l=rows(logKey);
 return '<div class="controls"><button onclick="vcOpenSettings72(\'root\')">← Configurações</button></div>'+panel('Automações e integrações',xCards59([['Regras',a.length,'Cadastradas'],['Ativas',a.filter(r=>r.status==='Ativa').length,'Em execução'],['Execuções',l.filter(r=>r.status==='Executada').length,'Histórico']])+'<div class="controls">'+btn('Nova automação','editRule','','primary')+btn('Treino → hábito','preset','fit')+btn('Estudo → hábito','preset','study')+btn('Contas → tarefa','preset','bill')+btn('Prova → tarefa','preset','exam')+'</div>')+guide()+panel('Minhas automações',a.map(r=>'<div class="fit-row53"><strong>'+esc(r.name)+'</strong><p>'+esc(events[r.trigger]+' · '+r.trigger+' → '+r.action)+' · '+esc(r.status)+'</p><p class="muted">'+esc(r.minimum?'Mínimo: '+r.minimum:'Sem condição mínima')+'</p><div class="controls">'+btn('Editar','editRule',r.id)+btn(r.status==='Ativa'?'Desativar':'Ativar','toggle',r.id)+btn('Testar','test',r.id)+btn('Excluir','deleteRule',r.id,'small danger')+'</div></div>').join('')||'<p>Nenhuma automação cadastrada.</p>')+panel('Histórico de execuções',table(['Data','Automação','Evento','Resultado','Detalhes'],l.slice().sort((a,b)=>b.updated.localeCompare(a.updated)).slice(0,150).map(r=>'<tr><td>'+esc(fmt(r.date))+'</td><td>'+esc(r.name)+'</td><td>'+esc(r.source)+'</td><td>'+esc(r.status)+'</td><td>'+esc(r.notes)+'</td></tr>')));
}
function preset(id){
 const templates={fit:{name:'Treino → hábito',trigger:'Treino registrado',action:'Concluir hábito'},study:{name:'Estudo → hábito',trigger:'Sessão de estudo registrada',action:'Concluir hábito',minimum:'60'},bill:{name:'Contas → tarefa',trigger:'Conta próxima do vencimento',action:'Criar tarefa',days:'3'},exam:{name:'Prova → tarefa',trigger:'Prova cadastrada',action:'Criar tarefa'}};
 if(templates[id])editRule('',templates[id]);
}
const oldSettings=settings;
settings=function(){
 if(vcSection72==='automation41'&&authorized())return automationView();
 const html=oldSettings();
 if(vcSection72!=='root'||!authorized())return html;
 const tile='<button class="vc-setting72" onclick="vcOpenSettings72(\'automation41\')"><span class="life-icon40" aria-hidden="true">⚡</span><span><strong>Automações e integrações</strong><small>Criar regras entre módulos e consultar o guia</small></span><span>›</span></button>';
 return html.includes('<div class="vc-settingsgrid72">')?html.replace('<div class="vc-settingsgrid72">','<div class="vc-settingsgrid72">'+tile):tile+html;
};
function config(g){return rows(goalKey).find(x=>x.goal===g.id)}
function measure(g){
 const c=config(g),metric=c?.metric||'Manual',from=c?.start||'0001-01-01',to=g.due&&g.due<today()?g.due:today();
 const within=d=>typeof d==='string'&&d>=from&&d<=to;
 let value=Number(g.current),unit=g.unit,available=true;
 switch(metric){
 case 'Treinos realizados':value=fit53().sessions.filter(s=>within(s.date)).length;unit='treinos';break;
 case 'Horas estudadas':value=rows('studySessions').filter(s=>within(s.date)).reduce((n,s)=>n+Number(s.minutes),0)/60;unit='h';break;
 case 'Dias de hábito':{
  const h=row('habits',c.habit);available=!!h;
  const dates=new Set(rows('habitChecks').filter(s=>s.habit===c.habit&&within(s.date)).map(s=>s.date));
  for(const s of fit53().sessions)if(s.habit96===c.habit&&within(s.date))dates.add(s.date);
  value=dates.size;unit='dias';break;
 }
 case 'Tarefas concluídas da meta':value=rows('tasks').filter(s=>s.goal===g.id&&s.status==='Concluído'&&within((s.completed474||s.updated).slice(0,10))).length;unit='tarefas';break;
 case 'Valor acumulado em meta financeira':{const f=row('financeGoals',c.finance);available=!!f;value=Number(f?.current||0);unit='R$';break}
 case 'Certificações obtidas':value=rows('certs').filter(s=>within(s.date)).length;unit='certificações';break;
 case 'Etapas concluídas':value=rows('milestones').filter(s=>s.goal===g.id&&s.status==='Concluído'&&within(s.updated.slice(0,10))).length;unit='etapas';break;
 }
 const pct=available?Math.max(0,Math.min(100,value/Number(g.target)*100)):0;
 return {value,unit,pct,metric,available};
}
function editGoal(id){
 const g=row('goals',id);if(!authorized()||!g)return;
 const c=config(g);
 form(goalKey,'Configurar integração da meta',c,{id:g.id,goal:g.id,metric:'Manual',horizon:'Médio prazo',frequency:'Mensal'},r=>{
  if(r.goal!==g.id)throw Error('Mantenha a meta selecionada.');
  if(r.start&&g.due&&r.start>g.due)throw Error('Início posterior ao prazo da meta.');
  if(r.metric==='Dias de hábito'&&!row('habits',r.habit))throw Error('Selecione um hábito.');
  if(r.metric==='Valor acumulado em meta financeira'&&!row('financeGoals',r.finance))throw Error('Selecione uma meta financeira.');
  if(r.metric!=='Dias de hábito')r.habit='';
  if(r.metric!=='Valor acumulado em meta financeira')r.finance='';
 });
}
function review(id){
 const g=row('goals',id);if(!authorized()||!g)return;
 const m=measure(g);if(!m.available)return toast('Indicador indisponível.');
 const owner=cloud.id;
 openModal('Registrar revisão','<form id="vc41Review"><p>'+esc(g.name)+' · '+esc(hNum56(m.pct,1))+'%</p><label>Reflexão e próximos passos</label><textarea name="notes" maxlength="12000" rows="5"></textarea><div class="bottom"><button class="primary">Salvar revisão</button></div></form>');
 el('vc41Review').onsubmit=e=>{e.preventDefault();if(!authorized()||cloud.id!==owner||!row('goals',id))return;const now=measure(row('goals',id));if(!now.available)return toast('Indicador indisponível.');xPut59(reviewKey,{...base(),goal:id,date:today(),current:String(Math.round(now.value*100)/100),target:g.target,notes:String(new FormData(e.target).get('notes')||'')});el('modal').close();commit('GoalControl: revisão registrada',id)};
}
function linkTask(id){
 const g=row('goals',id);if(!authorized()||!g)return;
 const owner=cloud.id;
 const candidates=rows('tasks').filter(t=>!t.goal||t.goal===id||!row('goals',t.goal));
 openModal('Vincular tarefas à meta','<form id="vc41Tasks"><p>Selecione as tarefas já cadastradas. O campo de texto livre das tarefas será preservado.</p>'+candidates.map(t=>'<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="task" value="'+esc(t.id)+'" '+(t.goal===id?'checked':'')+'>'+esc(t.name)+'</label>').join('')+'<div class="bottom"><button class="primary">Salvar vínculos</button></div></form>');
 el('vc41Tasks').onsubmit=e=>{e.preventDefault();if(!authorized()||cloud.id!==owner||!row('goals',id))return;
 const selected=new Set(new FormData(e.target).getAll('task'));
 for(const t of rows('tasks').slice()){if(t.goal&&t.goal!==id&&row('goals',t.goal))continue;const dest=selected.has(t.id)?id:t.goal===id?'':t.goal;if(dest!==t.goal)xPut59('tasks',{...t,goal:dest,updated:t.updated})}
 el('modal').close();commit('GoalControl: vínculos de tarefas atualizados',id)};
}
function goalsView(){
 const a=rows('goals'),done=a.filter(g=>measure(g).pct>=100).length;
 return xCards59([['Metas',a.length,'Todas as áreas'],['Meta atingida',done,'Indicador calculado'],['Em andamento',a.filter(g=>g.status==='Em andamento'&&measure(g).pct<100).length,'Acompanhamento']])+panel('Guia do GoalControl','<p>Crie uma meta SMART: específica, mensurável, alcançável, relevante e com prazo. Informe o valor alvo e a unidade. Em Configurar integração, escolha Manual ou um indicador de outro módulo, a data inicial, o horizonte e a frequência de revisão. O progresso integrado é recalculado a partir dos registros existentes; não altera esses registros. Valores manuais continuam editáveis em Metas. Registre revisões para criar um histórico e vincule tarefas pelo TaskControl ou etapas pela aba Etapas.</p><p>Metas financeiras usam o acumulado atual da meta selecionada, sem filtro de datas. Tarefas e etapas usam a data da última alteração; certificações usam a data de emissão. Revisões são lembretes visuais, não notificações externas.</p>')+panel('Progresso das metas',a.map(g=>{
  const m=measure(g),c=config(g),hist=rows(reviewKey).filter(r=>r.goal===g.id).sort((a,b)=>b.updated.localeCompare(a.updated)),last=hist[0],interval=c?.frequency==='Semanal'?7:c?.frequency==='Anual'?365:30,next=last?dayMove40(last.date,interval):c?.start||today(),t=rows('tasks').filter(r=>r.goal===g.id),s=rows('milestones').filter(r=>r.goal===g.id);
  return '<div class="fit-row53"><strong>'+esc(g.name)+'</strong><p>'+esc(g.area+' · '+(c?.horizon||'Sem horizonte definido')+' · '+(metrics[m.metric]||'Manual'))+'</p><p>'+esc(m.available?hNum56(m.value,2)+' / '+g.target+' '+m.unit+' · '+hNum56(m.pct,1)+'%':'Indicador indisponível')+'</p>'+xProgress59(m.pct)+'<p class="muted">'+esc('Prazo: '+(g.due?fmt(g.due):'Sem prazo')+' · Revisão: '+fmt(next)+(next<=today()?' · Revisão pendente':'')+' · Etapas '+s.filter(r=>r.status==='Concluído').length+'/'+s.length+' · Tarefas '+t.filter(r=>r.status==='Concluído').length+'/'+t.length)+'</p><div class="controls"><button class="small" data-id="'+esc(g.id)+'" onclick="xEdit59(\'goals\',this.dataset.id)">Editar meta</button>'+btn('Configurar integração','editGoal',g.id)+btn('Registrar revisão','review',g.id)+btn('Vincular tarefas','linkTask',g.id)+'</div>'+(hist.length?'<details><summary>Histórico de revisões</summary>'+table(['Data','Realizado','Meta','Reflexão'],hist.map(r=>'<tr><td>'+esc(fmt(r.date))+'</td><td>'+esc(r.current)+'</td><td>'+esc(r.target)+'</td><td>'+esc(r.notes)+'</td></tr>'))+'</details>':'')+'</div>';
 }).join('')||'<p>Crie uma meta para começar.</p>');
}
xDash59.goal59=goalsView;
window.VC41={editRule,preset,toggle,test,deleteRule:id=>remove(ruleKey,id),editGoal,review,linkTask};
vcReleases69.unshift({version:'VitaControl 4.1.0',date:'2026-12-14',description:'Central de automações pessoais com gatilhos, condição mínima, ações, teste, histórico e guia. GoalControl com indicadores integrados, horizonte, revisões e histórico. Dados existentes preservados. Verificações de contas dependem do aplicativo aberto.'});
Object.assign(vcLangDict79,{'Automações e integrações':['Automations and integrations','Automatizaciones e integraciones'],'Abrir central de automações':['Open automation center','Abrir centro de automatizaciones'],'Nova automação':['New automation','Nueva automatización'],'Minhas automações':['My automations','Mis automatizaciones'],'Guia de automações':['Automation guide','Guía de automatizaciones'],'Histórico de execuções':['Execution history','Historial de ejecuciones'],'Configurar integração':['Configure integration','Configurar integración'],'Registrar revisão':['Record review','Registrar revisión'],'Guia do GoalControl':['GoalControl guide','Guía de GoalControl'],'Progresso das metas':['Goal progress','Progreso de metas'],'Meta atingida':['Goal reached','Meta alcanzada'],'Horizonte':['Time horizon','Horizonte'],'Revisão':['Review','Revisión'],'Histórico de revisões':['Review history','Historial de revisiones']});
})();
