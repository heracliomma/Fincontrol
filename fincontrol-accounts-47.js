// FinControl 4.7 — user-defined account groups and contiguous sibling codes.
const VCAccounts47 = (() => {
 'use strict';
 const kinds=['income','expense'];
 const root=code=>code==='1'||code==='2';
 const kind=code=>code.startsWith('1')?'income':'expense';
 const inside=(code,parent)=>code===parent||code.startsWith(parent+'.');
 const fail=message=>{throw Error(vcT79(message))};
 const description=(label,code)=>label.slice(code.length).trim();
 const validBefore=extensionValid;
 extensionValid=function(x){
   if(!validBefore(x))return false;
   const g=x.catalog.groups47;
   if(g===undefined)return true;
   return !!g && typeof g==='object' && !Array.isArray(g) && !!g['1'] && !!g['2'] &&
    Object.entries(g).every(([code,label])=>/^[12](?:\.\d+)*$/.test(code) &&
      (root(code)||Object.hasOwn(g,parent33(code))) && typeof label==='string' &&
      label.startsWith(code+' ') && label.length<=180 && !!description(label,code)) &&
    kinds.every(k=>x.catalog[k].every(s=>!Object.hasOwn(g,accountCode33(s))));
 };

 // Build the old tree once. Codes stay stable here until all moves have finished.
 function tree(c){
   const nodes=new Map(), indexes=new Map();
   for(const k of kinds)c[k].forEach((s,i)=>{
     if(indexes.has(s)&&/^[12](?:\.\d+)+$/.test(accountCode33(s)))fail('Há códigos de conta em conflito. Revise o plano de contas.');
     indexes.set(s,{k,i});
   });
   for(const entry of hierarchy33([...c.income,...c.expense],c)){
     const {code,group,label}=entry;
     if(!code)continue; // Older unnumbered names are kept verbatim.
     const pos=group?{}:indexes.get(label);
     if(nodes.has(code)||(!group&&pos.k!==kind(code)))fail('Há códigos de conta em conflito. Revise o plano de contas.');
     nodes.set(code,{code,group,label,name:description(label.trim(),code),children:[],...pos});
   }
   for(const n of nodes.values()){
     if(root(n.code))continue;
     const parent=nodes.get(parent33(n.code));
     if(!parent?.group)fail('Conta superior inválida.');
     parent.children.push(n);
   }
   return nodes;
 }
 function optionsFor(nodes,source){
   return [...nodes.values()].filter(n=>n.group&&(!source||
     (source[0]===n.code[0]&&!inside(n.code,source))));
 }
 function change(nodes,op){
   const n=nodes.get(op.code),dest=nodes.get(op.parent);
   if(op.type!=='create'&&!n)fail('Conta não encontrada.');
   const name=String(op.name||'').trim().replace(/\s+/g,' ');
   if(['create','edit'].includes(op.type)&&!norm(name))fail('Informe o nome da conta.');
   const checkDest=()=>{
     if(!dest?.group||(n&&(inside(dest.code,n.code)||dest.code[0]!==n.code[0])))fail('Conta superior inválida.');
   };
   if(op.type==='create'){
     checkDest();
     dest.children.push({name,group:!!op.group,children:[]});
     return;
   }
   if(op.type==='edit'&&n.group){
     n.name=name;
     if(!root(n.code)&&op.parent&&op.parent!==parent33(n.code)){
       checkDest();
       const siblings=nodes.get(parent33(n.code)).children;
       siblings.splice(siblings.indexOf(n),1);
       dest.children.push(n);
     }
     return;
   }
   if(op.type!=='remove'||root(n.code)||!n.group)fail('Esta conta não pode ser excluída.');
   if(n.children.length){checkDest();dest.children.push(...n.children)}
   const siblings=nodes.get(parent33(n.code)).children;
   siblings.splice(siblings.indexOf(n),1);
 }
 function rewrite(x,nodes){
   const c=x.catalog,g={},renamed=new Map(),added=new Set();
   function visit(n,code){
     const unchanged=n.code===code&&n.name===description(n.label.trim(),code);
     const label=unchanged?n.label:code+' '+n.name;
     if(label!==n.label&&label.length>180)fail('Nome da conta muito longo.');
     if(n.group){
       g[code]=label;
       n.children.forEach((child,i)=>visit(child,code+'.'+(i+1)));
     }else if(!n.code){
       added.add(label);c[kind(code)].push(label);
     }else if(n.label!==label){
       renamed.set(n.label,label);
       c[n.k][n.i]=label;
     }
   }
   for(const r of ['1','2'])visit(nodes.get(r),r);
   if(same45(g,SYNTH33))delete c.groups47;
   else c.groups47=g;
   if(!renamed.size&&!added.size)return;
   const targets=new Set([...renamed.values(),...added]);
   // One lookup per original reference prevents cascading replacements (4→3, 5→4).
   function remap(o){
     if(renamed.has(o.category))o.category=renamed.get(o.category);
     else if(targets.has(o.category))fail('O novo código e nome já possuem registros vinculados.');
   }
   for(const list of [x.rows,x.plans,x.rules])for(const o of list||[])remap(o);
   for(const h of x.forecastHistory||[])for(const o of h.plans||[])remap(o);
   for(const k of kinds)c[k].sort((a,b)=>a.localeCompare(b,'pt-BR',{numeric:true}));
 }
 function apply(base,op){
   const next=structuredClone(base),nodes=tree(next.catalog);
   change(nodes,op);
   rewrite(next,nodes);
   if(!validData(next))fail('Não foi possível validar o plano de contas.');
   return next;
 }
 function compact(x){rewrite(x,tree(x.catalog))}
 function removeLeaf(x,k,i){
   const c=x.catalog;
   // Materialize inferred parents before deleting their last child.
   const nodes=tree(c);
   c.groups47=Object.fromEntries([...nodes.values()].filter(n=>n.group).map(n=>[n.code,n.label]));
   c[k].splice(i,1);
   compact(x);
 }
 // Run only after successful reconciliation, leaving the remote baseline intact.
 function repair(session){
   if(!session||session!==cloud||!syncReady||conflict39||editing45()||storageError)return;
   try{
     const nodes=tree(state.catalog);
     if(![...nodes.values()].some(n=>n.children.some((a,i)=>a.code!==n.code+'.'+(i+1))))return;
     const next=structuredClone(state);
     rewrite(next,nodes);
     if(!validData(next))fail('Não foi possível validar o plano de contas.');
     const previous=state;state=next;rg35='*';
     save('Renumeração automática do plano de contas','catalog');
     if(storageError){state=previous;return}
     queueSync();
     if(unlocked37)render();
   }catch(e){toast(e.message)}
 }

 function accountPanel(){
   const c=state.catalog;
   const actions=n=>{
     if(!n.group){
       const k=c.income.includes(n.cat)?'income':'expense';
       return catalogActions34(k,c[k].indexOf(n.cat));
     }
     const button=(action,text,cls='')=>`<button type="button" class="small ${cls}" onclick="VCAccounts47.open('${action}','${n.code}')">${text}</button>`;
     return button('edit','Editar')+' '+(root(n.code)?'<span class="muted">Raiz fixa</span>':button('remove','Excluir','danger'));
   };
   const rows=hierarchy33([...c.income,...c.expense]).map(n=>
     `<tr class="${n.group?'synthetic33':''}"><td style="padding-left:${12+n.depth*18}px">${esc(n.label)}</td><td>${n.group?'Sintética':'Analítica'}</td><td style="white-space:nowrap">${actions(n)}</td></tr>`);
   return panel('Plano de contas · hierarquia',`
     <div class="controls"><button class="primary" onclick="VCAccounts47.open('group')">Nova conta sintética</button>
     <button onclick="VCAccounts47.open('leaf')">Nova conta analítica</button></div>
     <p class="muted">Contas sintéticas agrupam contas. As analíticas recebem lançamentos. A numeração é automática.</p>`+
     table(['Código e descrição','Tipo','Ações'],rows));
 }
 function open(mode,code){
   try{
     if(syncBusy)fail('Sincronização em andamento.');
     const stamp=stable37(state.catalog),nodes=tree(state.catalog),n=nodes.get(code);
     const creating=mode==='group'||mode==='leaf',deleting=mode==='remove';
     if(!creating&&!n?.group)fail('Conta não encontrada.');
     if(deleting&&root(code))fail('Esta conta não pode ser excluída.');
     const choose=creating||(!root(code)&&(!deleting||n.children.length));
     const titles={group:'Nova conta sintética',leaf:'Nova conta analítica',edit:'Editar conta sintética',remove:'Excluir conta sintética'};
     const title=titles[mode];
     const options=choose?optionsFor(nodes,code).map(p=>
       `<option value="${p.code}" ${!deleting&&n&&parent33(code)===p.code?'selected':''}>${esc(p.label)}</option>`).join(''):'';
     const destination=choose?`<div><label for="accountParent47">${deleting?'Transferir contas para':'Conta sintética superior'}</label>
       <select required id="accountParent47"><option value="">Selecione uma conta</option>${options}</select></div>`:'';
     const info=deleting?`<p><strong>${esc(n.label)}</strong></p><p class="muted">${choose?
       'As contas deste grupo serão transferidas com todo o histórico. Os códigos serão atualizados.':
       'Este grupo está vazio. As contas seguintes serão renumeradas.'}</p>`:'';
     openModal(title,`<form id="accountForm47">${info}${destination}
       ${deleting?'':field('Nome da conta','accountName47',n?.name||'','text','required maxlength="180" autocomplete="off"')}
       <p aria-live="polite" class="muted" id="accountPreview47"></p>
       <div class="bottom"><button type="button" onclick="el('modal').close()">Cancelar</button>
       <button class="${deleting?'danger':'primary'}" type="submit">${deleting?'Excluir conta sintética':creating?'Criar conta':'Salvar alteração'}</button></div></form>`);
     const select=choose?el('accountParent47'):null,input=deleting?null:el('accountName47');
     function preview(){
       const p=nodes.get(select?.value);
       let value=code||'';
       if(p&&(!n||p.code!==parent33(code))){
         // Moving a group can renumber the destination itself.
         const parts=p.code.split('.');
         if(n){
           const depth=code.split('.').length-1;
           if(inside(p.code,parent33(code))&&Number(parts[depth])>Number(code.split('.').at(-1)))parts[depth]--;
         }
         value=parts.join('.')+'.'+(p.children.length+1);
       }
       el('accountPreview47').textContent=value&&!deleting?value+' '+input.value.trim():'';
     }
     if(select)select.onchange=preview;
     if(input)input.oninput=preview;
     preview();
     el('accountForm47').onsubmit=e=>{
       e.preventDefault();
       try{
         if(syncBusy)fail('Sincronização em andamento.');
         if(stamp!==stable37(state.catalog))fail('O plano de contas mudou. Abra o formulário novamente.');
         const op={type:creating?'create':mode,code,parent:select?.value,name:input?.value,group:mode==='group'};
         const next=apply(state,op);
         if(deleting&&!confirm(vcT79('Excluir conta sintética')+' “'+n.label+'”?'))return;
         el('modal').close();
         if(same45(next.catalog,state.catalog))return;
         state=next;rg35='*';commit(title+' · '+(n?.label||op.name.trim()),'catalog');
       }catch(err){toast(err.message)}
     };
   }catch(e){toast(e.message)}
 }
 Object.assign(vcLangDict79,{
   'Nova conta sintética':['New group account','Nueva cuenta sintética'],
   'Nova conta analítica':['New detail account','Nueva cuenta analítica'],
   'Editar conta sintética':['Edit group account','Editar cuenta sintética'],
   'Excluir conta sintética':['Delete group account','Eliminar cuenta sintética'],
   'Conta sintética superior':['Parent group','Cuenta sintética superior'],
   'Nome da conta':['Account name','Nombre de la cuenta'],
   'Criar conta':['Create account','Crear cuenta'],
   'Raiz fixa':['Fixed root','Raíz fija'],
   'Transferir contas para':['Move accounts to','Transferir cuentas a'],
   'Selecione uma conta':['Select an account','Seleccione una cuenta'],
   'Contas sintéticas agrupam contas. As analíticas recebem lançamentos. A numeração é automática.':['Group accounts organize detail accounts. Detail accounts receive entries. Numbering is automatic.','Las cuentas sintéticas agrupan cuentas. Las analíticas reciben movimientos. La numeración es automática.'],
   'As contas deste grupo serão transferidas com todo o histórico. Os códigos serão atualizados.':['Accounts will move with their full history. Codes will be updated.','Las cuentas se transferirán con todo su historial. Los códigos se actualizarán.'],
   'Este grupo está vazio. As contas seguintes serão renumeradas.':['This group is empty. Subsequent accounts will be renumbered.','Este grupo está vacío. Las cuentas siguientes se renumerarán.']
 });
 return {accountPanel,open,compact,removeLeaf,repair,apply};
})();
