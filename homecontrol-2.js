
/* HomeControl 2.0 — personal and shared household data, separate from other modules. */
(function(){
'use strict';
const defs={
 residents:{name:'Moradores',fields:[['name','Nome','text',null,false],['role','Responsabilidades','textarea',null,true]]},
 chores:{name:'Tarefas domésticas',fields:[['name','Tarefa','text',null,false],['person','Responsável','ref','residents',true],['due','Data','date',null,false],['status','Situação','select',['Pendente','Concluído'],false],['place','Local','ref','places',true],['notes','Observações','textarea',null,true]]},
 shopping:{name:'Lista de compras',fields:[['name','Produto','text',null,false],['category','Categoria','text',null,true],['quantity','Quantidade','number',[0.01,100000,0.01],false],['unit','Unidade','text',null,false],['price','Preço unitário estimado (R$)','number',[0,1000000,0.01],true],['person','Responsável','ref','residents',true],['due','Data prevista','date',null,true],['status','Situação','select',['Comprar','Comprado'],false],['place','Local','ref','places',true],['notes','Observações','textarea',null,true]]},
 stock:{name:'Estoque doméstico',fields:[['name','Produto','text',null,false],['category','Categoria','text',null,true],['quantity','Estoque','number',[0,100000,0.01],false],['unit','Unidade','text',null,false],['minimum','Estoque mínimo','number',[0,100000,0.01],false],['due','Validade','date',null,true]]},
 expenses:{name:'Despesas domésticas',fields:[['name','Despesa','text',null,false],['category','Categoria','text',null,true],['value','Valor total (R$)','number',[0,1000000000,0.01],false],['due','Vencimento','date',null,false],['person','Responsável pelo pagamento','ref','residents',true],['split','Divisão','select',['Igualitária','Sem divisão'],false],['status','Situação','select',['A pagar','Pago'],false],['notes','Observações','textarea',null,true]]},
 maintenance:{name:'Manutenções',fields:[['name','Manutenção','text',null,false],['person','Responsável','ref','residents',true],['due','Data','date',null,false],['status','Situação','select',['Pendente','Em andamento','Concluído'],false],['place','Local','ref','places',true],['notes','Observações','textarea',null,true]]},
 places:{name:'Locais da casa',fields:[['name','Nome','text',null,false],['address','Endereço','text',null,true],['lat','Latitude','number',[-90,90,.000001],false],['lng','Longitude','number',[-180,180,.000001],false],['notes','Observações','textarea',null,true]]}
};
const key=k=>'house97'+k[0].toUpperCase()+k.slice(1),legacy=['shopping','stock','assets','maintenance','homeDocs'];
for(const [k,v] of Object.entries(defs))xSchemas59[key(k)]=v;
const mod=xMods59.find(m=>m.key==='home59');
mod.desc='Gestão doméstica, moradores e responsabilidades';
mod.sections=Object.keys(defs).map(key);
vcDeleteSections73.HomeControl=[...legacy,...mod.sections];
vcDeleteScopes73.HomeControl='Registros domésticos pessoais e arquivo da versão anterior. Dados da família compartilhada permanecem separados.';
let tab='dashboard',scope='personal',selectedDay='',family=null,availability='unknown',busy=false,readAt=0,generation=0,error='',mapFocus=null;
const tr=s=>esc(vcT79(s)),btn=(label,action,attrs='',cls='small')=>'<button type="button" class="'+cls+'" '+attrs+' onclick="'+action+'">'+tr(label)+'</button>';
const attr=(k,id,sc)=>'data-k="'+esc(k)+'" data-id="'+esc(id)+'" data-scope="'+esc(sc)+'"';
const allowed=sc=>sc==='personal'||(sc==='family'&&family?.status==='active');
const rows=(k,sc=scope)=>sc==='family'?(family?.status==='active'?family.payload[k]||[]:[]):xRows59(key(k));
const me=sc=>sc==='family'?cloud?.id:'me';
function people(sc=scope){
 const accounts=sc==='family'?(family?.members||[]).filter(m=>m.status==='active').map(m=>({id:m.id,name:m.name,role:m.owner?'Administrador':'Membro',account:true})):[{id:'me',name:'Eu',role:'Minha conta',account:true}];
 return [...accounts,...rows('residents',sc).filter(r=>!accounts.some(m=>m.id===r.id))]
}
const refs=(k,sc)=>k==='residents'?people(sc):rows(k,sc);
const name=(k,id,sc)=>id?refs(k,sc).find(r=>r.id===id)?.name||'Referência indisponível':'—';
const money97=v=>xMoney59(v);
function normalize(p){
 if(!p||typeof p!=='object'||Array.isArray(p))throw Error('Dados compartilhados incompatíveis.');
 const out={};for(const [k,d] of Object.entries(defs)){
 const r=p[k]??[];
 if(!Array.isArray(r)||r.length>5000||!fitUnique53(r,'id')||!r.every(x=>xRecordValid59(key(k),x)))throw Error('Dados compartilhados incompatíveis.');
 out[k]=r.map(x=>Object.fromEntries(['id','updated',...d.fields.map(f=>f[0])].map(f=>[f,x[f]])))
 }return out
}
function clearFamily(){family=null;scope='personal';availability='unknown';error='';readAt=0;mapFocus=null}
function relevant(){return ['home59','task59','calendar40','map89','lifehome'].includes(page)}
function redraw(){if(relevant()&&!el('modal')?.open)render()}
async function rpc(action,args={},notify=true){
 if(!unlocked37||!cloud||busy)return false;
 const session=cloud,gen=++generation,previous=family;busy=true;
 try{
  const r=await request('/rest/v1/rpc/vc_household_action','POST',{p_action:action,p_args:args},true);
  if(cloud!==session||generation!==gen)return false;
  if(r?.error){
   if(action==='save'||['approve','remove','code','delete','leave'].includes(action)){clearFamily();availability='error';error=r.error}
   if(notify)toast(vcT79(r.error));redraw();return false
  }
  if(!r||!['none','pending','active'].includes(r.status))throw Error('Resposta da família inválida.');
  if(r.status==='active'){
   if(!lifeId40(r.id)||!lifeId40(r.revision)||typeof r.name!=='string'||!Array.isArray(r.members)||!r.members.every(m=>lifeId40(m.id)&&typeof m.name==='string'&&['active','pending'].includes(m.status)))throw Error('Resposta da família inválida.');
   r.payload=normalize(r.payload);
  }
  family=r;availability='ready';readAt=Date.now();error='';
  if(r.status!=='active'&&scope==='family')scope='personal';
  if(r.status==='active'&&(action==='create'||(!previous&&page==='home59')))scope='family';
  if(notify&&action!=='read')toast(vcT79('Dados da família atualizados.'));
  if(notify||stable37(previous)!==stable37(r))redraw();return true
 }catch(e){
  if(cloud!==session||generation!==gen)return false;
  clearFamily();availability='error';error='Banco da família indisponível. Confira a configuração do Supabase e tente atualizar.';
  if(notify)toast(vcT79(error));redraw();return false
 }finally{if(cloud===session&&generation===gen)busy=false}
}
function refresh(force=false){
 if(!unlocked37||!cloud||busy||(!force&&(!relevant()||Date.now()-readAt<30000||availability==='error')))return;
 rpc('read',{},force)
}
async function save(sc,k,list,id,revision){
 if(!allowed(sc))throw Error('Espaço indisponível.');
 if(list.length>5000||!list.every(r=>xRecordValid59(key(k),r))||!fitUnique53(list,'id'))throw Error('Dados domésticos inválidos.');
 if(sc==='family'){
  if(family.revision!==revision)throw Error('A família foi atualizada. Reabra o registro.');
  return rpc('save',{revision,payload:{...family.payload,[k]:list}})
 }
 const next=structuredClone(state);next.lifePlus59??={};next.lifePlus59[key(k)]=list;
 if(!validData(next))throw Error('Dados domésticos inválidos.');
 state=next;xCommit59(key(k),'atualizado',id);return true
}
function customField(f,v,sc){
 if(f[2]!=='ref')return xField59(f,v);
 return '<div><label>'+tr(f[1])+'</label><select name="x59-'+f[0]+'"><option value="">—</option>'+refs(f[3],sc).map(r=>'<option value="'+esc(r.id)+'" '+(r.id===v?'selected':'')+'>'+esc(r.name)+'</option>').join('')+(v&&!refs(f[3],sc).some(r=>r.id===v)?'<option value="'+esc(v)+'" selected>Referência indisponível</option>':'')+'</select></div>'
}
function edit(k,id='',sc=scope,date='',taskName=''){
 if(!unlocked37||!cloud||!Object.hasOwn(defs,k)||!allowed(sc))return;
 const d=defs[k],old=id?rows(k,sc).find(r=>r.id===id):null,session=cloud,revision=family?.revision;if(id&&!old)return;
 const vals=Object.fromEntries(d.fields.map(f=>[f[0],old?.[f[0]]??(f[0]==='due'&&date?date:f[0]==='name'&&taskName?taskName:xDefault59(f))]));
 if(!old&&k==='shopping'){vals.quantity='1';vals.unit='un.'}if(!old&&k==='stock')vals.unit='un.';
 if(!old&&k==='chores')vals.person=me(sc)||'';
 const repeat=!old&&k==='chores'?'<div class="wide"><label>Recorrência</label><select name="houseRepeat"><option value="none">Não repetir</option><option value="daily">Diariamente</option><option value="weekly">Semanalmente</option></select><label>Repetir até</label><input type="date" name="houseUntil" value="'+esc(dayMove40(vals.due||today(),28))+'"><label><input type="checkbox" name="rotate" style="width:auto"> Rodízio entre moradores a cada ocorrência</label></div>':'';
 const importPlace=k==='places'&&!old?'<div class="wide"><label>Copiar um local do MapControl (opcional)</label><select onchange="vcHouse97.copyPlace(this)"><option value="">Selecione</option>'+vcMapPlaces89().map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join('')+'</select><p class="muted">Somente o local escolhido será copiado.</p></div>':'';
 openModal((old?'Editar · ':'Novo · ')+d.name,'<form id="vcHouseForm97"><p class="muted">'+tr(sc==='family'?'Visível para os membros da família.':'Registro doméstico pessoal.')+'</p><div class="formgrid">'+importPlace+d.fields.map(f=>customField(f,vals[f[0]],sc)).join('')+repeat+'</div><div class="bottom">'+(old?'<button type="button" class="danger" id="vcHouseDelete97">Excluir</button>':'')+'<button type="submit" class="primary">Salvar</button></div></form>');
 const f=el('vcHouseForm97');f.onsubmit=async e=>{
 e.preventDefault();if(cloud!==session||f.vcBusy)return;f.vcBusy=true;
 try{
 const form=new FormData(f),item={id:old?.id||crypto.randomUUID(),updated:xNow59()};for(const field of d.fields)item[field[0]]=String(form.get('x59-'+field[0])??'').trim();
 if(!xRecordValid59(key(k),item))throw Error('Confira os campos obrigatórios.');
 for(const field of d.fields)if(field[2]==='ref'&&item[field[0]]&&!refs(field[3],sc).some(r=>r.id===item[field[0]])&&old?.[field[0]]!==item[field[0]])throw Error('Referência indisponível.');
 const list=rows(k,sc).slice(),index=old?list.findIndex(r=>r.id===id):-1;if(old&&index<0)throw Error('Registro removido.');
 const mode=String(form.get('houseRepeat')||'none'),until=String(form.get('houseUntil')||'');
 if(mode!=='none'&&(!dateOK(until)||until>dayMove40(item.due,366)))throw Error('Escolha uma data final de até um ano.');
 const dates=mode==='none'?[item.due]:vcRepeatDates78(item.due,until,mode,[new Date(item.due+'T12:00:00').getDay()]);
 const rotation=form.has('rotate')&&k==='chores'&&mode!=='none'?people(sc):[],first=Math.max(0,rotation.findIndex(r=>r.id===item.person));
 const items=dates.map((due,i)=>({...item,...(k==='chores'?{due,person:rotation.length?rotation[(first+i)%rotation.length].id:item.person}:{}),id:i?crypto.randomUUID():item.id,...(i?{status:'Pendente'}:{})}));
 if(index<0)list.push(...items);else list.splice(index,1,...items);
 if(await save(sc,k,list,item.id,revision)&&cloud===session){el('modal').close();render()}
 }catch(err){toast(vcT79(err.message))}finally{f.vcBusy=false}
 };
 const del=el('vcHouseDelete97');if(del)del.onclick=async()=>{if(cloud!==session||f.vcBusy||!confirm(vcT79('Excluir este registro?')))return;f.vcBusy=true;try{if(await save(sc,k,rows(k,sc).filter(r=>r.id!==id),id,revision)&&cloud===session){el('modal').close();render()}}catch(e){toast(vcT79(e.message))}finally{f.vcBusy=false}}
}
function copyPlace(select){const p=vcMapPlace89(select.value);if(p)for(const k of ['name','address','lat','lng']){const f=select.form.elements.namedItem('x59-'+k);if(f)f.value=String(p[k]??'')}}
async function toggle(k,id,sc){
 const r=rows(k,sc).find(r=>r.id===id);if(!r||!allowed(sc))return;
 const status=k==='shopping'?(r.status==='Comprado'?'Comprar':'Comprado'):k==='expenses'?(r.status==='Pago'?'A pagar':'Pago'):(r.status==='Concluído'?'Pendente':'Concluído');
 try{await save(sc,k,rows(k,sc).map(r=>r.id===id?{...r,status,updated:xNow59()}:r),id,family?.revision)}catch(e){toast(vcT79(e.message))}
}
const action=(k,r,sc)=>btn('Editar','vcHouse97.edit(this.dataset.k,this.dataset.id,this.dataset.scope)',attr(k,r.id,sc));
const check=(k,r,sc)=>btn(['Concluído','Comprado','Pago'].includes(r.status)?'Reabrir':'Concluir','vcHouse97.toggle(this.dataset.k,this.dataset.id,this.dataset.scope)',attr(k,r.id,sc));
function cell(f,r,sc){
 if(f[2]==='ref')return esc(name(f[3],r[f[0]],sc));
 if(['price','value'].includes(f[0]))return r[f[0]]===''?'—':esc(money97(+r[f[0]]));
 return xCell59(f,r)
}
function list(k,sc){
 const d=defs[k],accountRows=k==='residents'?people(sc).filter(r=>r.account):[],summary=k==='shopping'?'<p><strong>Total estimado: </strong>'+esc(money97(rows(k,sc).reduce((n,r)=>n+ +r.quantity*+r.price,0)))+'</p>':'';
 return panel(d.name,'<div class="controls">'+btn('＋ Novo registro',"vcHouse97.edit('"+k+"','','"+sc+"')",'','primary')+'</div>'+summary+
 (accountRows.length?table(['Morador','Permissão'],accountRows.map(r=>'<tr><td>'+esc(r.name)+'</td><td>'+tr(r.role)+'</td></tr>')):'')+
 table([...d.fields.map(f=>f[1]),...(k==='shopping'?['Total estimado']:[]),...(k==='expenses'?['Por morador (aprox.)']:[]),'Ações'],rows(k,sc).map(r=>'<tr>'+d.fields.map(f=>'<td>'+cell(f,r,sc)+'</td>').join('')+
 (k==='shopping'?'<td>'+(r.price===''?'—':esc(money97(+r.price*+r.quantity)))+'</td>':'')+
 (k==='expenses'?'<td>'+(r.split==='Igualitária'?esc(money97(+r.value/Math.max(1,people(sc).length))):'—')+'</td>':'')+
 '<td><div class="controls">'+action(k,r,sc)+(Object.hasOwn(r,'status')?check(k,r,sc):'')+
 (k==='places'?btn('Ver no mapa','vcHouse97.map(this.dataset.id,this.dataset.scope)',attr(k,r.id,sc)):'')+
 (k==='stock'&&+r.quantity<=+r.minimum?btn('Adicionar à lista','vcHouse97.restock(this.dataset.id,this.dataset.scope)',attr(k,r.id,sc)):'')+'</div></td></tr>')))
}
async function restock(id,sc){
 const r=rows('stock',sc).find(r=>r.id===id);if(!r)return;const a=rows('shopping',sc);
 if(a.some(x=>x.status==='Comprar'&&norm49(x.name)===norm49(r.name)&&x.unit===r.unit))return toast(vcT79('Produto já está na lista de compras.'));
 const item={id:crypto.randomUUID(),updated:xNow59(),name:r.name,category:r.category,quantity:String(Math.max(0.01,+r.minimum- +r.quantity)),unit:r.unit,price:'',person:'',due:'',status:'Comprar',place:'',notes:''};
 try{await save(sc,'shopping',[...a,item],item.id,family?.revision)}catch(e){toast(vcT79(e.message))}
}
const week=()=>vcCalendarWeek72(selectedDay||today());
function grid(sc){
 const start=week(),dates=Array.from({length:7},(_,i)=>dayMove40(start,i)),a=rows('chores',sc),names=[...new Set(a.map(r=>r.name))].sort();
 return panel('Escala semanal de tarefas','<div class="controls">'+btn('‹','vcHouse97.shift(-7)')+btn('Hoje','vcHouse97.today()')+btn('›','vcHouse97.shift(7)')+'<strong>'+esc(fmt(start)+' – '+fmt(dates[6]))+'</strong>'+btn('＋ Nova tarefa',"vcHouse97.edit('chores','','"+sc+"','"+start+"')",'','primary')+'</div><div class="vc-house-grid97">'+table(['Tarefa',...dates.map(d=>dateLabel40(d,{weekday:'short',day:'numeric'}))],names.map(n=>'<tr><td><strong>'+esc(n)+'</strong></td>'+dates.map(d=>'<td>'+a.filter(r=>r.name===n&&r.due===d).map(r=>'<div class="vc-house-cell97 '+(r.status==='Concluído'?'done97':'')+'"><strong>'+esc(name('residents',r.person,sc))+'</strong><small>'+tr(r.status)+'</small>'+action('chores',r,sc)+check('chores',r,sc)+'</div>').join('')+btn('＋',"vcHouse97.edit('chores','','"+sc+"',this.dataset.date,this.dataset.name)",'data-date="'+d+'" data-name="'+esc(n)+'"')+'</td>').join('')+'</tr>'))+'</div>');
}
function dash(sc){
 const a=rows('chores',sc),start=week(),end=dayMove40(start,6),w=a.filter(r=>r.due>=start&&r.due<=end),sh=rows('shopping',sc),st=rows('stock',sc),ex=rows('expenses',sc).filter(r=>r.due.slice(0,7)===today().slice(0,7)),ma=rows('maintenance',sc);
 return xCards59([['Moradores',String(people(sc).length),'Residência'],['Tarefas concluídas',w.filter(r=>r.status==='Concluído').length+' / '+w.length,'Semana'],['Itens a comprar',String(sh.filter(r=>r.status==='Comprar').length),'Pendentes'],['Despesas mensais',money97(ex.reduce((n,r)=>n+ +r.value,0)),'Total doméstico'],['Estoque baixo',String(st.filter(r=>+r.quantity<=+r.minimum).length),'Para repor'],['Manutenções',String(ma.filter(r=>r.status!=='Concluído').length),'Pendentes']])+panel('Distribuição de responsabilidades',people(sc).map(p=>{const assigned=w.filter(r=>r.person===p.id),done=assigned.filter(r=>r.status==='Concluído').length;return '<div class="vc-house-progress97"><strong>'+esc(p.name)+'</strong><span>'+done+' / '+assigned.length+'</span>'+xProgress59(assigned.length?done/assigned.length*100:0)+'</div>'}).join(''))+grid(sc)
}
function familyPanel(){
 const text='<p class="muted">Cada morador entra com sua própria conta. O código de 8 dígitos serve para solicitar entrada; o administrador aprova e remove membros. Nenhum dado pessoal é compartilhado.</p>',reload=btn('Atualizar família','vcHouse97.refresh(true)');
 if(availability!=='ready')return panel('Família',text+'<p class="notice">'+tr(error||'Verificando disponibilidade do banco compartilhado.')+'</p>'+reload);
 if(family?.status==='pending')return panel('Família',text+'<strong>'+esc(family.name)+'</strong><p>Aguardando aprovação do administrador.</p>'+reload+btn('Cancelar solicitação',"vcHouse97.end('leave')"));
 if(family?.status==='active')return panel('Família',text+'<h3>'+esc(family.name)+'</h3><p>'+tr(family.owner?'Você é o administrador.':'Você é membro da família.')+'</p>'+
 (family.owner?'<p class="notice">Código de acesso: <strong class="vc-house-code97">'+esc(family.code)+'</strong> '+btn('Alterar código',"vcHouse97.familyForm('code')")+'</p>':'')+reload+
 table(['Morador','Permissão','Ações'],family.members.map(m=>'<tr><td>'+esc(m.name)+'</td><td>'+tr(m.owner?'Administrador':m.status==='pending'?'Aguardando aprovação':'Membro')+'</td><td>'+(family.owner&&!m.owner?(m.status==='pending'?btn('Aprovar',"vcHouse97.member('approve',this.dataset.id)",'data-id="'+esc(m.id)+'"','small primary'):'')+btn('Remover',"vcHouse97.member('remove',this.dataset.id)",'data-id="'+esc(m.id)+'"','small danger'):'—')+'</td></tr>'))+
 btn(family.owner?'Excluir família':'Sair da família',"vcHouse97.end('"+(family.owner?'delete':'leave')+"')",'','danger'));
 return panel('Família',text+'<div class="controls">'+btn('Criar família',"vcHouse97.familyForm('create')",'','primary')+btn('Entrar com código',"vcHouse97.familyForm('join')")+reload+'</div>')
}
function familyForm(mode){
 if(availability!=='ready')return;const create=mode==='create',join=mode==='join',session=cloud;
 openModal(create?'Criar família':join?'Entrar na família':'Alterar código','<form id="vcHouseFamilyForm97"><div class="formgrid">'+(create?field('Nome da família','name','','text','required maxlength="100"'):'')+((create||join)?field('Seu nome na família','display','','text','required maxlength="100"'):'')+'<div><label>Código de acesso (8 números)</label><input name="code" inputmode="numeric" type="text" pattern="[0-9]{8}" maxlength="8" minlength="8" required autocomplete="off"></div></div><p class="muted">'+(join?'A entrada depende da aprovação do administrador.':'Evite códigos fáceis de adivinhar.')+'</p><div class="bottom"><button class="primary" type="submit">Confirmar</button></div></form>');
 const f=el('vcHouseFamilyForm97');f.onsubmit=async e=>{e.preventDefault();if(cloud!==session)return;const b=f.querySelector('button[type=submit]');b.disabled=true;if(await rpc(mode,Object.fromEntries(new FormData(f)))&&cloud===session){el('modal').close();render()}else b.disabled=false}
}
function member(mode,id){if(mode==='remove'&&!confirm(vcT79('Remover este membro da família?')))return;rpc(mode,{user_id:id})}
function end(mode){if(confirm(vcT79(mode==='delete'?'Excluir permanentemente a família e seus registros compartilhados?':'Sair da família ou cancelar a solicitação?')))rpc(mode)}
function householdCalendar(sc){
 const start=(selectedDay||today()).slice(0,7)+'-01',end=dayMove40(monthMove40(start,1),-1),days=vcCalDates75(start,'month'),a=items(sc,false).filter(e=>e.date>=start&&e.date<=end);
 return panel('Calendário doméstico','<div class="controls">'+btn('‹','vcHouse97.month(-1)')+btn('Hoje','vcHouse97.today()')+btn('›','vcHouse97.month(1)')+'<strong>'+esc(dateLabel40(start,{month:'long',year:'numeric'}))+'</strong></div><div class="vc-house-calendar97">'+vcCalendarDays72().map(d=>'<small>'+tr(d)+'</small>').join('')+days.map(d=>'<div class="vc-house-day97 '+(d.slice(0,7)!==start.slice(0,7)?'outside97':'')+'"><strong>'+Number(d.slice(-2))+'</strong>'+a.filter(e=>e.date===d).map(e=>btn(e.title,"vcHouse97.edit(this.dataset.k,this.dataset.id,this.dataset.scope)",attr(e.k,e.id,sc),'vc-house-calbtn97')).join('')+'</div>').join('')+'</div>')
}
function oldData(){return panel('Arquivo da versão anterior','<p class="muted">Os registros anteriores foram preservados, mas não entram nos indicadores e calendários novos.</p>'+legacy.map(k=>'<h3>'+tr(xSchemas59[k].name)+'</h3>'+table(xSchemas59[k].fields.map(f=>f[1]),xRows59(k).map(r=>'<tr>'+xSchemas59[k].fields.map(f=>'<td>'+xCell59(f,r)+'</td>').join('')+'</tr>'))).join(''))}
function screen(){
 const tabs=[['dashboard','Dashboard'],['family','Família'],['residents','Moradores'],['chores','Tarefas domésticas'],['shopping','Lista de compras'],['stock','Estoque doméstico'],['expenses','Despesas domésticas'],['maintenance','Manutenções'],['calendar','Calendário doméstico'],['places','Locais'],['legacy','Arquivo anterior']];
 return '<section class="life-hero40"><div class="eyebrow">VITACONTROL</div><h2>HomeControl 2.0</h2><p class="muted">Gestão doméstica, moradores e responsabilidades.</p></section><div class="controls vc-house-scopes97">'+btn('Minha casa',"vcHouse97.switchScope('personal')",'',scope==='personal'?'primary':'')+(family?.status==='active'?btn(family.name,"vcHouse97.switchScope('family')",'',scope==='family'?'primary':''):'')+'</div><nav class="finance-nav43">'+tabs.map(([k,n])=>btn(n,"vcHouse97.tab('"+k+"')",'',tab===k?'active':'')).join('')+'</nav>'+
 (tab==='family'?familyPanel():tab==='legacy'?oldData():tab==='dashboard'?dash(scope):tab==='calendar'?householdCalendar(scope):tab==='chores'?grid(scope)+list(tab,scope):list(tab,scope))
}
// Household entries are projected, never duplicated into a personal task or calendar record.
function items(sc,own=true){
 if(!allowed(sc))return [];
 return ['chores','shopping','maintenance'].flatMap(k=>rows(k,sc).filter(r=>r.due&&(!own||r.person===me(sc))).map(r=>({k,id:r.id,scope:sc,date:r.due,title:r.name,status:r.status,person:r.person,place:r.place?rows('places',sc).find(p=>p.id===r.place):null,details:r.notes||'',complete:['Concluído','Comprado'].includes(r.status)})))
}
const allOwn=()=>[...items('personal'),...items('family')];
const allActive=()=>allOwn().filter(e=>!e.complete);
const event=e=>({...e,id:e.id,title:e.title,category:vcCategoryActive77(life40(),'Pessoal')?'Pessoal':'sem-categoria',start:'',end:'',xModule:'home59',xSection:'house97',house97:true});
const screenOld=xScreen59;xScreen59=function(k){return k==='home59'?screen():screenOld(k)};
const groupOld=homeGroups61;homeGroups61=function(cards){const sc=family?.status==='active'?'family':'personal',r=rows('chores',sc).filter(r=>r.due===today());cards.HomeControl=homeWidget58('HomeControl','Gestão doméstica',r.filter(r=>r.status==='Concluído').length+' / '+r.length,'Tarefas de hoje',homeLine58('Itens a comprar',String(rows('shopping',sc).filter(r=>r.status==='Comprar').length)),"pick('home59')");return groupOld(cards)};
const taskOld=xDash59.task59;xDash59.task59=function(){
 const [from,to]=vcTaskBounds82(vcTaskDate82,vcTaskPeriod82),r=allOwn().filter(e=>e.date>=from&&e.date<=to&&(vcTaskCategory83==='*'||vcTaskCategory83===(vcCategoryActive77(life40(),'Pessoal')?'Pessoal':'sem-categoria')));
 return taskOld()+panel('Minhas tarefas domésticas',r.length?table(['Tarefa','Data','Casa','Situação','Ações'],r.map(e=>'<tr><td>'+esc(e.title)+'</td><td>'+esc(fmt(e.date))+'</td><td>'+esc(e.scope==='family'?family.name:'Minha casa')+'</td><td>'+tr(e.status)+'</td><td>'+action(e.k,e,e.scope)+check(e.k,e,e.scope)+'</td></tr>')):'<p class="muted">Nenhuma tarefa doméstica atribuída a você neste período.</p>')
};
const calendarOld=xCalendar60;xCalendar60=function(){return [...calendarOld(),...allActive().map(event)]};
const calOld=vcCalEvent76;vcCalEvent76=function(e){if(!e.house97)return calOld(e);return '<button type="button" class="life-event40 vc-cal-event76" style="--vc-event-color76:#0d9488" '+attr(e.k,e.id,e.scope)+' onclick="event.stopPropagation();vcHouse97.edit(this.dataset.k,this.dataset.id,this.dataset.scope)"><small>HomeControl · '+tr(e.scope==='family'?'Família':'Minha casa')+'</small><strong>'+esc(e.title)+'</strong></button>'};
const geoOld=vcGeoRows92;vcGeoRows92=function(){
 const [from,to]=vcGeoBounds92(vcGeoDay92||today(),vcGeoPeriod92),cat=vcCategoryActive77(life40(),'Pessoal')?'Pessoal':'sem-categoria';
 return [...geoOld(),...allActive().filter(e=>e.date>=from&&e.date<=to&&(!vcGeoOnlyLocated92||e.place)&&(vcGeoCat92==='*'||vcGeoCat92===cat)&&['*','task'].includes(vcGeoType92)).map(e=>({...event(e),kind:'house97',key:'home97:'+e.scope+':'+e.k+':'+e.id}))].sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start)||a.title.localeCompare(b.title))
};
const kindOld=vcGeoKind92;vcGeoKind92=e=>e.kind==='house97'?'Tarefa doméstica':kindOld(e);
const geoEditOld=vcGeoEdit92;vcGeoEdit92=function(k){if(!k.startsWith('home97:'))return geoEditOld(k);const [,sc,kind,id]=k.split(':');edit(kind,id,sc)};
function showMap(id,sc){
 const p=rows('places',sc).find(p=>p.id===id);if(!p||!allowed(sc))return;
 if(el('modal')?.open)el('modal').close();mapFocus={id,scope:sc};vcMapTab89='map';vcMapFocus89='';vcMapPoint89=null;vcMapRoute89=null;vcMapResult91=null;pick('map89')
}
const mountOld=vcMapMount89;vcMapMount89=async function(){
 await mountOld();const map=vcMapInstance89;if(!map||page!=='map89'||vcMapTab89!=='map')return;
 const places=['personal','family'].filter(allowed).flatMap(sc=>rows('places',sc).map(p=>({...p,scope:sc})));
 for(const p of places){
 const marker=vcMapMarker91(map,vcMapCoordinates89(p),'#0d9488',p.name),popup=document.createElement('div'),title=document.createElement('strong'),desc=document.createElement('p');title.textContent=p.name;desc.textContent=p.address||'HomeControl';popup.append(title,desc);marker.setPopup(new window.maplibregl.Popup({offset:12}).setDOMContent(popup));
 if(mapFocus?.id===p.id&&mapFocus.scope===p.scope){map.flyTo({center:vcMapLngLat91(vcMapCoordinates89(p)),zoom:16});marker.togglePopup()}
 }mapFocus=null
};
const mapScreenOld=vcMapScreen89;vcMapScreen89=function(){const old=mapScreenOld();if(vcMapTab89!=='map')return old;const a=['personal','family'].filter(allowed).flatMap(sc=>rows('places',sc).map(p=>({...p,scope:sc})));return old+panel('Locais domésticos',a.length?table(['Local','Casa','Ações'],a.map(p=>'<tr><td>'+esc(p.name)+'</td><td>'+esc(p.scope==='family'?family.name:'Minha casa')+'</td><td>'+btn('Ver no mapa','vcHouse97.map(this.dataset.id,this.dataset.scope)',attr('places',p.id,p.scope))+'</td></tr>')):'<p class="muted">Nenhum local doméstico cadastrado.</p>')};
const lockOld=lock37;lock37=function(){generation++;busy=false;tab='dashboard';selectedDay='';clearFamily();lockOld()};
const renderOld=render;render=function(){const out=renderOld();if(unlocked37&&cloud&&relevant()&&availability==='unknown'&&!busy)Promise.resolve().then(()=>refresh());return out};
setInterval(()=>{if(!el('modal')?.open)refresh()},30000);
window.vcHouse97={edit,toggle,restock,copyPlace,refresh,familyForm,member,end,map:showMap,tab:t=>{tab=t;render();if(t==='family')refresh(true)},switchScope:sc=>{if(allowed(sc)){scope=sc;tab='dashboard';render()}},shift:n=>{selectedDay=dayMove40(week(),n);render()},today:()=>{selectedDay=today();render()},month:n=>{selectedDay=monthMove40(selectedDay||today(),n);render()}};
const css=document.createElement('style');css.textContent='.vc-house-scopes97,.vc-house-progress97{margin:10px 0}.vc-house-progress97{display:grid;grid-template-columns:1fr auto;gap:8px}.vc-house-progress97 .x-track59{grid-column:1/-1}.vc-house-grid97{overflow-x:auto}.vc-house-grid97 table{min-width:840px}.vc-house-grid97 td{vertical-align:top;min-width:105px}.vc-house-cell97{display:grid;gap:5px;padding:7px;border:1px solid var(--line);border-left:3px solid #0284c7;border-radius:6px;margin-bottom:6px}.vc-house-cell97.done97{border-left-color:#16a34a}.vc-house-cell97 small{font-size:11px;color:var(--muted)}.vc-house-code97{font-variant-numeric:tabular-nums;letter-spacing:.12em}.vc-house-calendar97{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}.vc-house-calendar97>small{text-align:center;color:var(--muted)}.vc-house-day97{border:1px solid var(--line);min-height:86px;border-radius:7px;padding:5px;min-width:0;overflow:hidden}.vc-house-day97.outside97{opacity:.55}.vc-house-calbtn97{display:block;width:100%;margin-top:4px;padding:4px;font-size:11px;text-align:left;white-space:normal;overflow-wrap:anywhere;border-left:3px solid #0d9488}@media(max-width:700px){.vc-house-calendar97{grid-template-columns:repeat(7,minmax(48px,1fr));overflow:auto}.vc-house-day97{min-height:70px}}';document.head.append(css);
Object.assign(vcLangDict79,{
 'Minha casa':['My home','Mi casa'],'Família':['Family','Familia'],'Criar família':['Create family','Crear familia'],'Entrar com código':['Join with code','Entrar con código'],'Atualizar família':['Refresh family','Actualizar familia'],'Alterar código':['Change code','Cambiar código'],'Aguardando aprovação':['Pending approval','Pendiente de aprobación'],'Aprovar':['Approve','Aprobar'],'Remover':['Remove','Eliminar'],'Sair da família':['Leave family','Salir de la familia'],'Excluir família':['Delete family','Eliminar familia'],'Moradores':['Residents','Residentes'],'Tarefas domésticas':['Household chores','Tareas domésticas'],'Calendário doméstico':['Household calendar','Calendario doméstico'],'Despesas domésticas':['Household expenses','Gastos domésticos'],'Locais da casa':['Household places','Lugares del hogar'],'Minhas tarefas domésticas':['My household tasks','Mis tareas domésticas'],'Escala semanal de tarefas':['Weekly chore schedule','Horario semanal de tareas'],'Arquivo anterior':['Previous archive','Archivo anterior'],'Locais domésticos':['Household locations','Lugares domésticos'],'Adicionar à lista':['Add to shopping list','Añadir a la lista'],'Registro doméstico pessoal.':['Personal household record.','Registro doméstico personal.'],'Visível para os membros da família.':['Visible to family members.','Visible para los miembros de la familia.']
});
})();
