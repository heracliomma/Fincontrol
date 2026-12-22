/* VitaControl 4.4.0 — one seven-column import for budget, forecast and actuals. */
const VCFinanceImport44 = (() => {
'use strict';
const headers=['Data','Classificação do item','Banco','Descrição','Valor','Forma de pagamento','Cliente/Fornecedor'];
const modes={budget:'Orçamento',forecast:'Forecast',actual:'Realizado'};
const MIME='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const textKeys=[['data'],['classificacaodoitem','classificacao','contafinanceira','conta'],['banco'],['descricao'],['valor'],['formadepagamento','formadepagamentorecebimento','forma'],['clientefornecedor']];
const t=s=>esc(vcT79(s));
const utf8=new TextEncoder(), decode=new TextDecoder('utf-8');
const signed=r=>r.direction==='in'?r.amount:-r.amount;
const active=()=>!!(unlocked37&&cloud&&page==='bank');
const fail=(msg,i)=>{throw Error((i?'Linha '+i+': ':'')+msg)};
function checkHeader(h) {
 if(h.length!==7||!h.every((v,i)=>textKeys[i].includes(norm(v))))fail('Use o modelo único com as sete colunas, na ordem indicada.');
}
function csvRows(raw) {
 const parsed=parseCSV(raw), keys=Object.keys(parsed[0]);
 checkHeader(keys);
 return parsed.map((r,i)=>({line:i+2,cells:keys.map(k=>r[k])}));
}
function matchCatalog(list,input,label,allowNew=false) {
 const s=String(input??'').trim();
 if(!s)return '';
 if(s.length>180||!norm(s))fail(label+' inválido.');
 const all=list.filter(x=>norm(x)===norm(s));
 if(all.length>1)fail(label+' ambíguo: '+s);
 if(all.length===1)return all[0];
 if(allowNew)return s;
 fail(label+' não cadastrado: '+s);
}
function account(catalog,input) {
 const s=String(input??'').trim(), all=[...catalog.income.map(category=>({category,direction:'in'})),...catalog.expense.map(category=>({category,direction:'out'}))];
 const exact=all.filter(x=>x.category===s);
 const found=exact.length?exact:all.filter(x=>norm(x.category)===norm(s)||accountCode33(x.category)===s);
 if(found.length!==1)fail('Classificação não cadastrada ou ambígua: '+s+'. Selecione o código e nome da conta analítica.');
 const a=found[0];
 if(hierarchy33(all.map(x=>x.category),catalog).some(n=>n.group&&n.code===accountCode33(a.category)))fail('Use uma conta analítica.');
 return a;
}
function validateRows(input,base,mode) {
 if(!Object.hasOwn(modes,mode))fail('Selecione o destino da importação.');
 if(!input.length)fail('O arquivo não possui dados.');
 const cat=structuredClone(base.catalog);
 const register=(k,v)=>{if(v&&!cat[k].includes(v))cat[k].push(v);return v};
 const arr=input.map(({line,cells:c})=>{
  try {
   if(c.length!==7)fail('Quantidade de colunas inválida.');
   const date=parseDate(c[0]), {category,direction}=account(cat,c[1]);
   if(mode==='actual'&&date>today())fail('O realizado não aceita datas futuras.');
   const bank=register('banks',matchCatalog(cat.banks,c[2],'Banco',true));
   if(!bank)fail('Informe o banco.');
   const description=String(c[3]??'').trim();
   if(mode==='actual'&&!description)fail('Informe a descrição do realizado.');
   const amount=parseAmount(c[4]);
   if(!amount)fail('O valor deve ser diferente de zero.');
   if(direction==='in'&&amount<0)fail('Receita deve ter valor positivo.');
   // Account determines direction; old signed expense files are normalized to positive magnitudes.
   const method=register('methods',matchCatalog(cat.methods,c[5],'Forma de pagamento',true));
   const partyKey=direction==='in'?'clients':'vendors';
   const party=register(partyKey,matchCatalog(cat[partyKey],c[6],'Cliente/Fornecedor',true));
   return {line,date,category,direction,bank,description,amount:Math.abs(amount),method,party};
  }catch(e){fail(e.message,line)}
 });
 return {rows:arr,catalog:cat};
}
const detailKey=m=>m+'Items44';
const item=r=>({date:r.date,description:r.description,amount:r.amount,method:r.method,party:r.party});
function planGroups(rows,mode) {
 const groups=new Map(), key=detailKey(mode);
 for(const r of rows) {
  const p={month:r.date.slice(0,7),category:r.category,bank:r.bank}, k=planKey(p);
  if(!groups.has(k))groups.set(k,{...p,[mode]:0,[key]:[]});
  const g=groups.get(k);g[mode]+=r.amount;
  if(!Number.isSafeInteger(g[mode]))fail('Valor mensal excede o limite.',r.line);
  g[key].push(item(r));
 }
 return [...groups.values()];
}
function forecastSnapshot(base) {
 base.forecastHistory.unshift({at:new Date().toISOString(),label:'Antes da importação unificada',closedThrough:base.closedThrough,plans:base.plans.filter(p=>p.forecast!==null).map(p=>({month:p.month,category:p.category,bank:p.bank||'',forecast:p.forecast,...(p.forecastItems44?{forecastItems44:structuredClone(p.forecastItems44)}:{})}))});
}
function preparePlans(next,rows,mode) {
 const groups=planGroups(rows,mode), byKey=new Map(next.plans.map(p=>[planKey(p),p]));
 if(mode==='forecast')forecastSnapshot(next);
 for(const g of groups) {
  let p=byKey.get(planKey(g));
  if(p)Object.assign(p,g);else next.plans.push({budget:null,forecast:null,...g});
 }
 return {groups};
}
// Match the raw statement format's identity, including repeated equal movements.
// Existing classified, historical and excluded transfers require explicit reconciliation
// if there is any disagreement. Never create a second payment for a matched bank row.
const bankIdentity=(bank,date,amount,description)=>JSON.stringify([norm(bank),['dados',date,amount,norm(description)]]);
const paymentIdentity=(dir,date,amount)=>JSON.stringify([dir,date,amount]);
function prepareActual(next,rows) {
 const existing=new Map(), keys=new Set(next.bankEntries.map(b=>b.key)), linked=new Map(), legacy=new Map();
 const put=(m,k,v)=>{if(!m.has(k))m.set(k,[]);m.get(k).push(v)};
 for(const b of next.bankEntries)put(existing,bankIdentity(b.bank,b.date,b.amount,b.description),b);
 for(const r of next.rows)for(const p of r.payments) {
  if(p.bankEntryId)put(linked,p.bankEntryId,{r,p});
  else put(legacy,paymentIdentity(r.direction,p.date,p.amount),{r,p});
 }
 let max=next.rows.reduce((n,r)=>r.id.startsWith('OU')?Math.max(n,Number(r.id.slice(2))||0):n,0);
 const seen=new Map();let added=0,classified=0,reused=0;
 function applyFields(r,imp) {
  for(const k of ['method','party']) {
   if(!imp[k])continue;
   if(r[k]&&norm(r[k])!==norm(imp[k]))fail('O movimento existente tem '+(k==='party'?'cliente/fornecedor':'forma de pagamento')+' diferente. Confira o extrato.',imp.line);
   if(!r[k])r[k]=imp[k];
  }
 }
 for(const imp of rows) {
  const ident=bankIdentity(imp.bank,imp.date,signed(imp),imp.description);
  const i=seen.get(ident)||0;seen.set(ident,i+1);
  const matches=existing.get(ident)||[];
  let b=matches[i];
  if(!b) {
   let ordinal=i+1,key=ident+'#'+ordinal;
   while(keys.has(key))key=ident+'#'+(++ordinal);
   keys.add(key);
   b={id:crypto.randomUUID(),key,bank:imp.bank,date:imp.date,amount:signed(imp),description:imp.description,external:'',ignored:''};
   next.bankEntries.push(b);
   added++;
  }
  if(b.transfer||b.ignored)fail('O movimento já está registrado como transferência ou está excluído. Confira o extrato antes de importar.',imp.line);
  const links=linked.get(b.id)||[];
  if(links.length) {
   const {r,p}=links[0];
   if(links.length!==1||r.category!==imp.category||r.direction!==imp.direction||p.amount!==imp.amount||p.date!==imp.date)fail('Movimento já conciliado com classificação ou baixa diferente. Confira o extrato antes de importar.',imp.line);
   applyFields(r,imp);reused++;imp.result='Já registrado';continue;
  }
  const candidates=(legacy.get(paymentIdentity(imp.direction,imp.date,imp.amount))||[]).filter(({p})=>!p.bankEntryId&&(!p.bank||norm(p.bank)===norm(imp.bank)));
  if(candidates.length) {
   const exact=candidates.filter(({r})=>r.category===imp.category&&norm(r.description)===norm(imp.description));
   if(exact.length!==1)fail('Possível baixa antiga duplicada. Faça a conciliação dessa movimentação antes de importar.',imp.line);
   const {r,p}=exact[0];applyFields(r,imp);p.bankEntryId=b.id;p.bank=imp.bank;
   if(!r.bank)r.bank=imp.bank;
   imp.result='Baixa vinculada';classified++;continue;
  }
  const id='OU'+String(++max).padStart(5,'0');
  next.rows.push({id,direction:imp.direction,date:imp.date,budgetDate:imp.date,category:imp.category,party:imp.party,description:imp.description,forecast:imp.amount,budget:0,planned:false,title:false,bank:imp.bank,method:imp.method,installment:'',sourceStatus:'',bankGenerated:true,payments:[{date:imp.date,amount:imp.amount,bank:imp.bank,bankEntryId:b.id}]});
  imp.result='Classificado';classified++;
 }
 return {added,classified,reused};
}
function build(base,input,mode) {
 const {rows,catalog}=validateRows(input,base,mode), next=structuredClone(base);
 next.catalog=catalog;
 const result=mode==='actual'?prepareActual(next,rows):preparePlans(next,rows,mode);
 if(!validData(next))fail('A importação resultaria em uma base inválida. Nenhum dado foi alterado.');
 return {next,rows,...result};
}
const oldValidation=extensionValid;
extensionValid=function(base) {
 if(!oldValidation(base))return false;
 function details(p,mode) {
  const items=p[detailKey(mode)];
  if(items===undefined)return true;
  return Array.isArray(items)&&items.length>0&&items.every(i=>i&&dateOK(i.date)&&i.date.slice(0,7)===p.month&&Number.isSafeInteger(i.amount)&&i.amount>0&&['description','method','party'].every(k=>typeof i[k]==='string'))&&items.reduce((sum,i)=>sum+i.amount,0)===p[mode];
 }
 return (base.plans||[]).every(p=>details(p,'budget')&&details(p,'forecast'))&&(base.forecastHistory||[]).every(h=>h.plans.every(p=>details(p,'forecast')));
};
const oldSnapshot=snapshotForecast;
snapshotForecast=function(label) {
 oldSnapshot(label);
 const h=state.forecastHistory[0], byKey=new Map(state.plans.map(p=>[planKey(p),p]));
 for(const p of h.plans){const original=byKey.get(planKey(p));if(original?.forecastItems44)p.forecastItems44=structuredClone(original.forecastItems44)}
};
const oldRefs=catalogRefs34;
catalogRefs34=function(base,k,value) {
 const refs=oldRefs(base,k,value);
 for(const p of [...(base.plans||[]),...(base.forecastHistory||[]).flatMap(h=>h.plans)]) {
  const f=k==='methods'?'method':(k==='clients'&&base.catalog.income.includes(p.category)||k==='vendors'&&base.catalog.expense.includes(p.category))?'party':'';
  if(f)for(const mode of ['budget','forecast'])for(const r of p[detailKey(mode)]||[])if(r[f]===value)refs.push({o:r,f,label:'detalhes do planejamento'});
 }
 return refs;
};
// Minimal OOXML workbook: inline strings and named ranges for Excel data validation.
// No account data is sent to a third-party library or service.
const xml=s=>String(s??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const XML='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const NS='http://schemas.openxmlformats.org/spreadsheetml/2006/main',REL='http://schemas.openxmlformats.org/officeDocument/2006/relationships',PKG='http://schemas.openxmlformats.org/package/2006/relationships';
const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=(n&1)?(0xedb88320^(n>>>1)):(n>>>1);return n>>>0});
function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0}
function joinBytes(parts){const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let i=0;for(const p of parts){out.set(p,i);i+=p.length}return out}
function zipStore(files) {
 const local=[],central=[];let offset=0;
 for(const [name,value] of Object.entries(files)){
  const n=utf8.encode(name),b=utf8.encode(value),crc=crc32(b),h=new Uint8Array(30),c=new Uint8Array(46),v=new DataView(h.buffer),w=new DataView(c.buffer);
  v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint32(14,crc,true);v.setUint32(18,b.length,true);v.setUint32(22,b.length,true);v.setUint16(26,n.length,true);
  w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint16(8,0x800,true);w.setUint32(16,crc,true);w.setUint32(20,b.length,true);w.setUint32(24,b.length,true);w.setUint16(28,n.length,true);w.setUint32(42,offset,true);
  local.push(h,n,b);central.push(c,n);offset+=h.length+n.length+b.length;
 }
 const cd=joinBytes(central),end=new Uint8Array(22),v=new DataView(end.buffer),count=Object.keys(files).length;
 v.setUint32(0,0x06054b50,true);v.setUint16(8,count,true);v.setUint16(10,count,true);v.setUint32(12,cd.length,true);v.setUint32(16,offset,true);
 return joinBytes([...local,cd,end]);
}
// Keep worksheet validation, editor selections and stale-value checks aligned.
const listColumns=[1,2,5,6];
const listNames=['ContasFinControl','BancosFinControl','FormasFinControl','ClientesFornecedoresFinControl'];
function templateFiles(catalog,rows=[]) {
 const lists=choices(catalog);
 const col=n=>String.fromCharCode(65+n), cell=(ref,v,style=0)=>'<c r="'+ref+'" s="'+style+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>';
 const listRows=Array.from({length:Math.max(1,...lists.map(x=>x.length))},(_,i)=>'<row r="'+(i+1)+'">'+lists.map((l,j)=>l[i]===undefined?'':cell(col(j)+(i+1),l[i])).join('')+'</row>').join('');
 const named=lists.map((l,i)=>'<definedName name="'+listNames[i]+'">Cadastros!$'+col(i)+'$1:$'+col(i)+'$'+Math.max(1,l.length)+'</definedName>').join('');
 const filled=rows.map((row,j)=>{
   const n=j+2;
   return '<row r="'+n+'">'+row.map((v,i)=>{
     if(!v)return '';
     const ref=col(i)+n;
     if(i===4){
       try{return '<c r="'+ref+'" s="3"><v>'+(parseAmount(v)/100).toFixed(2)+'</v></c>'}catch{}
     }
     if(i===0){
       try{return '<c r="'+ref+'" s="2"><v>'+(Date.parse(parseDate(v)+'T00:00:00Z')/86400000+25569)+'</v></c>'}catch{}
     }
     return cell(ref,v);
   }).join('')+'</row>';
 }).join('');
 const validation=(range,name,strict)=>'<dataValidation type="list" errorStyle="stop" allowBlank="1" showDropDown="0" showErrorMessage="'+(strict?'1':'0')+'" errorTitle="Seleção inválida" error="Selecione uma opção da lista." sqref="'+range+'"><formula1>'+name+'</formula1></dataValidation>';
 const val=listColumns.map((column,i)=>validation(col(column)+'2:'+col(column)+'1048576',listNames[i],column===1||lists[i].length>0));
 val.push('<dataValidation type="decimal" operator="greaterThan" allowBlank="1" showErrorMessage="1" errorStyle="stop" errorTitle="Valor inválido" error="Informe um valor positivo para receita ou despesa." sqref="E2:E1048576"><formula1>0</formula1></dataValidation>');
 const types='http://schemas.openxmlformats.org/package/2006/content-types';
 const overrides={'/xl/workbook.xml':'sheet.main','/xl/worksheets/sheet1.xml':'worksheet','/xl/worksheets/sheet2.xml':'worksheet','/xl/styles.xml':'styles'};
 return {
 '[Content_Types].xml':XML+'<Types xmlns="'+types+'"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+Object.entries(overrides).map(([p,k])=>'<Override PartName="'+p+'" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.'+k+'+xml"/>').join('')+'</Types>',
 '_rels/.rels':XML+'<Relationships xmlns="'+PKG+'"><Relationship Id="rId1" Type="'+REL+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
 'xl/workbook.xml':XML+'<workbook xmlns="'+NS+'" xmlns:r="'+REL+'"><bookViews><workbookView activeTab="0"/></bookViews><sheets><sheet name="Importação" sheetId="1" r:id="rId1"/><sheet name="Cadastros" sheetId="2" state="hidden" r:id="rId2"/></sheets><definedNames>'+named+'</definedNames></workbook>',
 'xl/_rels/workbook.xml.rels':XML+'<Relationships xmlns="'+PKG+'"><Relationship Id="rId1" Type="'+REL+'/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="'+REL+'/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="'+REL+'/styles" Target="styles.xml"/></Relationships>',
 'xl/styles.xml':XML+'<styleSheet xmlns="'+NS+'"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF163D63"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="2" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
 'xl/worksheets/sheet1.xml':XML+'<worksheet xmlns="'+NS+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="B2" sqref="B2"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>'+[16,44,25,46,18,26,30].map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"'+(i===0?' style="2"':i===4?' style="3"':'')+'/>').join('')+'</cols><sheetData><row r="1" ht="24" customHeight="1">'+headers.map((h,i)=>cell(col(i)+'1',h,1)).join('')+'</row>'+filled+'</sheetData><dataValidations count="'+val.length+'">'+val.join('')+'</dataValidations></worksheet>',
 'xl/worksheets/sheet2.xml':XML+'<worksheet xmlns="'+NS+'"><sheetData>'+listRows+'</sheetData></worksheet>'
 };
}
// Both the interactive CSV editor and every Excel download read the current catalog.
function choices(catalog){
 const sort=items=>[...new Set(items.filter(s=>s.trim()))].sort((a,b)=>a.localeCompare(b,'pt-BR',{numeric:true}));
 const all=[...catalog.income,...catalog.expense];
 const groups=new Set(hierarchy33(all,catalog).filter(n=>n.group).map(n=>n.code));
 return [sort(all.filter(a=>!groups.has(accountCode33(a)))),sort(catalog.banks),sort(catalog.methods),sort([...catalog.clients,...catalog.vendors])];
}
function listInfo(){
 const lists=choices(state.catalog);
 const counts=lists.map((a,i)=>t(headers[listColumns[i]])+' ('+a.length+')').join(' · ');
 const missing=lists.some(a=>!a.length)?'<p class="notice">'+t('Lista vazia? Adicione as opções em FinControl → Cadastros.')+'</p>':'';
 return '<p class="muted">'+counts+'</p>'+missing;
}
function template(format,mode='actual'){
 if(!active())return;
 if(format==='editor')return editor(mode);
 if(format==='xlsx')download('Modelo_FinControl.xlsx',zipStore(templateFiles(state.catalog)),MIME);
 else if(format==='csv')download('Modelo_FinControl.csv','\ufeff'+headers.join(';')+'\r\n','text/csv;charset=utf-8');
}
function csvText(rows){
 const encodeCell=(value,i)=>{
   const s=String(value??'');
   if(/^[\s\uFEFF]*[=+@-]/.test(s)){
     if(i!==4)fail('Há texto que o Excel pode interpretar como fórmula. Use o arquivo Excel com listas.');
     parseAmount(s);
   }
   return '"'+s.replace(/"/g,'""')+'"';
 };
 return '\ufeff'+[headers,...rows].map(row=>row.map(encodeCell).join(';')).join('\r\n')+'\r\n';
}
async function fileRecords(file,allowBlank=false){
 if(file.size>5e6)fail('Selecione um arquivo de até 5 MB.');
 if(/\.xlsx$/i.test(file.name))return xlsxRows(new Uint8Array(await file.arrayBuffer()));
 if(/\.csv$/i.test(file.name)){
   const raw=await textFile(file);
   if(allowBlank&&raw.trim()===headers.join(';'))return [];
   return csvRows(raw);
 }
 fail('Use um arquivo CSV ou Excel (.xlsx).');
}
function editor(mode){
 draft=null;
 const session=cloud, id=++requestId, size=10, blank=()=>headers.map(()=>'');
 const live=()=>active()&&cloud===session&&id===requestId;
 let rows=[blank()],start=0;
 function show(){
  if(!live())return;
  draft=null;
  const lists=choices(state.catalog), columns=Object.fromEntries(listColumns.map((column,i)=>[column,lists[i]]));
  const fieldHtml=(value,i,r)=>{
   const attrs=' data-row="'+r+'" data-col="'+i+'" aria-label="'+t(headers[i])+' '+(r+2)+'"';
   const list=columns[i];
   if(list){
     const stale=value&&!list.includes(value);
     const old=stale?'<option selected value="'+esc(value)+'">'+t('Revisar')+' · '+esc(value)+'</option>':'';
     return '<select'+attrs+(stale?' aria-invalid="true"':'')+'><option value="">'+t(list.length?'Selecione':'Sem cadastro')+'</option>'+old+opt(list,value)+'</select>';
   }
   return '<input'+attrs+' value="'+esc(value)+'"'+(i===0?' placeholder="DD/MM/AAAA"':i===4?' inputmode="decimal" placeholder="0,00"':'')+'>';
  };
  const end=Math.min(rows.length,start+size);
  const body=rows.slice(start,end).map((row,j)=>{
   const r=start+j;
   return '<tr>'+row.map((v,i)=>'<td data-label="'+t(headers[i])+'">'+fieldHtml(v,i,r)+'</td>').join('')+
   '<td><button type="button" class="danger small" data-remove="'+r+'" aria-label="'+t('Excluir linha')+' '+(r+2)+'">'+t('Excluir')+'</button></td></tr>';
  });
  const btn=(key,label,extra='')=>'<button type="button" id="fc471'+key+'" '+extra+'>'+t(label)+'</button>';
  openModal(t('Preencher CSV com listas'),'<div id="fcSheet471"><div class="formgrid"><div><label for="fc471Mode">'+t('Destino da importação')+'</label><select id="fc471Mode">'+Object.entries(modes).map(([k,v])=>'<option value="'+k+'" '+(k===mode?'selected':'')+'>'+t(v)+'</option>').join('')+'</select></div>'+
    '<div><label for="fc471File">'+t('Abrir CSV ou Excel para editar')+'</label><input id="fc471File" type="file" accept=".csv,.xlsx"></div></div>'+
    listInfo()+table([...headers.map(t),''],body)+
    '<div class="actions">'+btn('Add','Adicionar linha')+(rows.length>size?btn('Prev','Anterior',start?'':'disabled')+'<span>'+(start+1)+'–'+end+' / '+rows.length+'</span>'+btn('Next','Próxima',end<rows.length?'':'disabled'):'')+'</div>'+
    '<p class="muted">'+t('O Excel mantém as listas. O CSV salva apenas os valores escolhidos.')+'</p>'+
    '<p id="fc471Error" class="notice" role="alert" hidden></p><div class="actions">'+btn('Xlsx','Baixar Excel com listas')+btn('Csv','Baixar CSV')+btn('Preview','Conferir importação','class="primary"')+'</div></div>');
  const error=message=>{const p=el('fc471Error');p.hidden=false;p.textContent=vcT79(message)};
  const sheet=el('fcSheet471');
  function edit(e){
   const {row,col}=e.target.dataset;
   if(row===undefined||!live())return;
   rows[row][col]=e.target.value;
   e.target.removeAttribute('aria-invalid');
  }
  sheet.oninput=sheet.onchange=edit;
  el('fc471Mode').onchange=e=>{mode=e.target.value};
  el('fc471Add').onclick=()=>{start=Math.floor(rows.length/size)*size;rows.push(blank());show();el('fcSheet471').querySelector('input[data-row="'+(rows.length-1)+'"]').focus()};
  if(rows.length>size){
   el('fc471Prev').onclick=()=>{start-=size;show()};
   el('fc471Next').onclick=()=>{start+=size;show()};
  }
  sheet.onclick=e=>{
   const index=e.target.dataset.remove;
   if(index===undefined)return;
   rows.splice(Number(index),1);
   if(!rows.length)rows.push(blank());
   if(start>=rows.length)start=Math.max(0,start-size);
   show();
  };
  el('fc471File').onchange=async e=>{
   const input=e.target,file=input.files[0];
   if(!file)return;
   input.disabled=true;
   try{
    const records=await fileRecords(file,true);
    if(!live()||!input.isConnected||!el('modal').open)return;
    if(!records.length&&rows.some(r=>r.some(Boolean)))fail('O arquivo não possui dados.');
    if(rows.some(r=>r.some(Boolean))&&!confirm(vcT79('Substituir as linhas em edição pelo arquivo selecionado?')))return;
    rows=records.length?records.map(r=>r.cells):[blank()];start=0;show();
   }catch(err){if(live()&&input.isConnected)error(err.message)}
   finally{input.value='';input.disabled=false}
  };
  function finish(action){
   if(!live())return;
   try{
    const records=rows.map((cells,i)=>({line:i+2,cells})).filter(r=>r.cells.some(v=>v.trim()));
    const filled=records.map(r=>r.cells);
    if(action==='xlsx')return download('FinControl_com_listas.xlsx',zipStore(templateFiles(state.catalog,filled)),MIME);
    if(action==='csv')return download('FinControl.csv',csvText(filled),'text/csv;charset=utf-8');
    const current=choices(state.catalog);
    for(const {line,cells} of records)for(const [j,i] of listColumns.entries()){
      if(cells[i]&&!current[j].includes(cells[i])){
       start=Math.floor((line-2)/size)*size;show();
       fail(vcT79('Revisar')+' · '+vcT79(headers[i])+' — '+cells[i],line);
      }
    }
    preview(records,mode,session,show);
   }catch(err){error(err.message)}
  }
  el('fc471Xlsx').onclick=()=>finish('xlsx');
  el('fc471Csv').onclick=()=>finish('csv');
  el('fc471Preview').onclick=()=>finish('preview');
 }
 show();
}

// Parse .xlsx files locally using the ZIP directory and browser's native deflate decoder.
// Bound expanded data, reject encrypted entries and never evaluate formulas.
async function zipReader(bytes) {
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 let pos=bytes.length-22;
 while(pos>=Math.max(0,bytes.length-65557)&&v.getUint32(pos,true)!==0x06054b50)pos--;
 if(pos<0||pos<bytes.length-65557||v.getUint32(pos,true)!==0x06054b50)fail('Arquivo Excel inválido.');
 const count=v.getUint16(pos+10,true), dir=v.getUint32(pos+16,true), size=v.getUint32(pos+12,true);
 if(count>1000||dir+size>pos||v.getUint16(pos+4,true)||v.getUint16(pos+6,true))fail('Arquivo Excel incompatível.');
 const entries=new Map();let p=dir,total=0;
 for(let i=0;i<count;i++){
  if(p+46>dir+size||v.getUint32(p,true)!==0x02014b50)fail('Arquivo Excel inválido.');
  const flags=v.getUint16(p+8,true),method=v.getUint16(p+10,true),crc=v.getUint32(p+16,true),compressed=v.getUint32(p+20,true),raw=v.getUint32(p+24,true),nameLen=v.getUint16(p+28,true),extra=v.getUint16(p+30,true),comment=v.getUint16(p+32,true),start=v.getUint32(p+42,true);
  const after=p+46+nameLen+extra+comment;
  if(after>dir+size||flags&1||![0,8].includes(method)||raw>25e6||(total+=raw)>60e6||start+30>dir)fail('Arquivo Excel incompatível ou grande demais.');
  const name=decode.decode(bytes.subarray(p+46,p+46+nameLen));
  if(entries.has(name)||v.getUint32(start,true)!==0x04034b50)fail('Arquivo Excel inválido.');
  const at=start+30+v.getUint16(start+26,true)+v.getUint16(start+28,true);
  if(at+compressed>dir)fail('Arquivo Excel inválido.');
  entries.set(name,{method,crc,raw,at,compressed});p=after;
 }
 return async name=>{
  const e=entries.get(name);if(!e)return null;
  let b=bytes.subarray(e.at,e.at+e.compressed);
  if(e.method===8) {
   if(typeof DecompressionStream!=='function')fail('Seu navegador não suporta este Excel. Use o CSV ou atualize o navegador.');
   const reader=new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
   const parts=[];let size=0;
   try {for(;;){const {done,value}=await reader.read();if(done)break;if((size+=value.length)>e.raw||size>25e6)fail('Arquivo Excel expandido excede o limite.');parts.push(value)}}finally{await reader.cancel().catch(()=>{})}
   b=joinBytes(parts);
  }
  if(b.length!==e.raw||crc32(b)!==e.crc)fail('Arquivo Excel corrompido.');
  return decode.decode(b);
 };
}
function xmlDocument(s) {
 if(!s||/<!DOCTYPE|<!ENTITY/i.test(s))fail('Estrutura Excel inválida.');
 const doc=new DOMParser().parseFromString(s,'application/xml');
 if(doc.getElementsByTagName('parsererror').length)fail('Estrutura Excel inválida.');
 return doc;
}
const tags=(node,name)=>Array.from(node.getElementsByTagNameNS('*',name));
function xlsxText(n){return tags(n,'t').map(t=>t.textContent).join('')}
function excelDate(v,date1904) {
 const n=Number(v), offset=date1904?24107:25569;
 if(!Number.isSafeInteger(n)||n<1||n>2958465)fail('Data Excel inválida.');
 return new Date((n-offset)*86400000).toISOString().slice(0,10);
}
async function xlsxRows(bytes) {
 const get=await zipReader(bytes), book=xmlDocument(await get('xl/workbook.xml')), rels=xmlDocument(await get('xl/_rels/workbook.xml.rels'));
 const sheets=tags(book,'sheet');
 const sh=sheets.find(s=>norm(s.getAttribute('name'))==='importacao')||sheets.find(s=>!['hidden','veryHidden'].includes(s.getAttribute('state')));
 if(!sh)fail('Aba de importação não encontrada.');
 const rid=sh.getAttributeNS(REL,'id')||sh.getAttribute('r:id'), rel=tags(rels,'Relationship').find(r=>r.getAttribute('Id')===rid);
 if(!rel||rel.getAttribute('TargetMode')==='External')fail('Aba de importação inválida.');
 let target=rel.getAttribute('Target');
 target=target.startsWith('/')?target.slice(1):'xl/'+target;
 if(!/^xl\/worksheets\/[\w.-]+\.xml$/.test(target))fail('Aba de importação incompatível.');
 const sheet=xmlDocument(await get(target)), shared=await get('xl/sharedStrings.xml'), strings=shared?tags(xmlDocument(shared),'si').map(xlsxText):[];
 const date1904=['1','true'].includes(tags(book,'workbookPr')[0]?.getAttribute('date1904'));
 const records=[];let headerSeen=false;
 for(const row of tags(sheet,'row')) {
  const line=Number(row.getAttribute('r'))||records.length+2, cells=Array(7).fill('');
  for(const c of tags(row,'c')){
   const ref=c.getAttribute('r'), m=/^([A-Z]+)\d+$/.exec(ref||'');
   if(!m)fail('Célula Excel inválida.',line);
   const i=m[1].length===1?m[1].charCodeAt(0)-65:7, type=c.getAttribute('t')||'n', raw=tags(c,'v')[0]?.textContent??'';
   if(tags(c,'f').length)fail('Não use fórmulas no arquivo de importação.',line);
   if(type==='e')fail('Célula Excel contém um erro.',line);
   let value=type==='inlineStr'?xlsxText(c):type==='s'?strings[Number(raw)]??'':raw;
   if(!value.trim())continue;
   if(i<0||i>6)fail('Use apenas as sete colunas do modelo.',line);
   if(headerSeen&&i===0&&type==='n')value=excelDate(raw,date1904);
   if(headerSeen&&i===0&&type==='d'&&/^\d{4}-\d{2}-\d{2}(?:T00:00:00(?:\.0+)?Z?)?$/.test(value))value=value.slice(0,10);
   if(headerSeen&&i===4&&type==='n'){
    const n=Number(value);if(!Number.isFinite(n)||Math.abs(n*100-Math.round(n*100))>1e-6)fail('Valor com mais de duas casas decimais.',line);
    value=n.toFixed(2);
   }
   cells[i]=value;
  }
  if(!cells.some(Boolean))continue;
  if(!headerSeen){checkHeader(cells);headerSeen=true;continue}
  records.push({line,cells});
 }
 if(!headerSeen)fail('Cabeçalho do modelo não encontrado.');
 return records;
}
let draft=null, requestId=0;
const oldLock=lock37;
lock37=function(){draft=null;requestId++;return oldLock()};
function buttons(mode){
 const target=mode?"'"+mode+"'":"el('fcImportMode44').value";
 return `<button type="button" onclick="VCFinanceImport44.template('editor',${target})">${t('Preencher CSV com listas')}</button>
 <button type="button" onclick="VCFinanceImport44.template('xlsx')">${t('Baixar Excel com listas')}</button>
 <button type="button" class="small" onclick="VCFinanceImport44.template('csv')">${t('CSV vazio sem listas')}</button>`;
}
function tips(){
 return listInfo()+'<p class="muted">'+t('As listas usam os cadastros atuais. Para atualizar um arquivo antigo, abra-o no editor e baixe uma nova cópia em Excel.')+'</p>';
}
function controls(mode) {
 return panel(t('Inserir dados'),`<div class="actions"><button type="button" class="primary" onclick="VCFinanceImport44.manual('${mode}')">${t('Novo lançamento')}</button><button type="button" onclick="VCFinanceImport44.open('${mode}')">${t('Importar arquivo')}</button>${buttons(mode)}</div>`+tips());
}
function open(mode) {
 if(!active())return;
 draft=null;requestId++;
 openModal(t('Importação unificada'),'<div class="formgrid"><div><label for="fcImportMode44">'+t('Destino da importação')+'</label><select id="fcImportMode44">'+Object.entries(modes).map(([k,v])=>'<option value="'+k+'" '+(k===mode?'selected':'')+'>'+t(v)+'</option>').join('')+'</select></div><div><label for="fcImportFile44">'+t('Arquivo CSV ou Excel (.xlsx)')+'</label><input id="fcImportFile44" type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onchange="VCFinanceImport44.read(this.files[0],el(\'fcImportMode44\').value,this)"></div></div><div class="actions">'+buttons()+'</div>'+tips()+'<p>'+t('Preencha as sete colunas na ordem do modelo. Digite receitas e despesas com valor positivo; a conta financeira determina a natureza. Despesas negativas de arquivos antigos são convertidas para valor positivo. Um erro em qualquer linha bloqueia o arquivo inteiro.')+'</p><p class="muted">'+t('O orçamento e o forecast somam as linhas do arquivo por mês, conta e banco, substituindo somente a meta selecionada. O realizado confirma movimentos classificados por data efetiva. Banco obrigatório em todas as importações. Descrição obrigatória no realizado; forma de pagamento e cliente/fornecedor opcionais.')+'</p>');
}
function rowHtml(r,withResult=false) {
 return '<tr><td>'+esc(fmt(r.date))+'</td><td>'+esc(r.category)+'</td><td>'+bankText(r.bank)+'</td><td>'+esc(r.description)+'</td><td class="num '+(r.direction==='in'?'positive':'negative')+'">'+money(r.amount)+'</td><td>'+esc(r.method)+'</td><td>'+esc(r.party)+'</td>'+(withResult?'<td>'+t(r.result)+'</td>':'')+'</tr>';
}
function rowTable(rows,withResult=false) {
 return table([...headers.map(t),...(withResult?[t('Situação')]:[])],rows.map(r=>rowHtml(r,withResult)));
}
async function read(file,mode,input=null) {
 if(!file||!active())return;
 const session=cloud,id=++requestId;draft=null;
 try {
  const records=await fileRecords(file);
  if(cloud!==session||!active()||id!==requestId||input&&!input.isConnected)return;
  preview(records,mode,session);
 }catch(e){
  if(cloud===session&&active()&&id===requestId&&(!input||input.isConnected)) {
   if(input)input.value='';
   openModal(t('Importação bloqueada'),'<p class="notice">'+esc(vcT79(e.message))+'</p><p>'+t('Nenhuma linha foi importada. Corrija o arquivo e tente novamente.')+'</p><div class="bottom"><button type="button" onclick="VCFinanceImport44.open(\''+mode+'\')">'+t('Voltar')+'</button></div>');
  }
 }
}
function preview(records,mode,session,back=()=>open(mode)){
  const result=build(state,records,mode),base=stable37(state);
  draft={result,base,session,mode};
  const newBanks=result.next.catalog.banks.filter(x=>!state.catalog.banks.includes(x));
  const newMethods=result.next.catalog.methods.filter(x=>!state.catalog.methods.includes(x));
  let info=mode==='actual'
   ? '<p>'+result.added+' '+t('novos movimentos')+' · '+result.classified+' '+t('classificados ou vinculados')+' · '+result.reused+' '+t('já registrados')+'.</p><p class="muted">'+t('Movimentos iguais são conferidos pela data, banco, valor e descrição. Arquivos parciais com movimentos idênticos podem exigir conciliação manual.')+'</p>'
   : '<p>'+result.groups.length+' '+t('metas mensais consolidadas')+'. '+t('Somente o destino selecionado será atualizado nas contas, meses e bancos exibidos.')+'</p>'+table(['Mês','Conta','Banco',t(modes[mode])],result.groups.map(g=>'<tr><td>'+esc(g.month)+'</td><td>'+esc(g.category)+'</td><td>'+bankText(g.bank)+'</td><td>'+money(g[mode])+'</td></tr>'));
  if(newBanks.length)info+='<p>'+t('Novos bancos serão cadastrados')+' · '+newBanks.map(esc).join(', ')+'</p>';
  if(newMethods.length)info+='<p>'+t('Novas formas de pagamento serão cadastradas')+' · '+newMethods.map(esc).join(', ')+'</p>';
  for(const [key,label] of [['clients','Novos clientes serão cadastrados'],['vendors','Novos fornecedores serão cadastrados']]){
   const added=result.next.catalog[key].filter(name=>!state.catalog[key].includes(name));
   if(added.length)info+='<p>'+t(label)+' · '+added.map(esc).join(', ')+'</p>';
  }
  const total=result.rows.reduce((n,r)=>n+signed(r),0);
  openModal(t('Conferir importação')+' · '+t(modes[mode]),'<p><strong>'+result.rows.length+' '+t('linhas válidas')+' · '+t('Resultado líquido')+': '+money(total)+'</strong></p>'+info+rowTable(result.rows,mode==='actual')+'<div class="bottom"><button type="button" id="fcBack471">'+t('Voltar')+'</button><button type="button" class="primary" onclick="VCFinanceImport44.apply()">'+t('Confirmar importação')+'</button></div>');
  el('fcBack471').onclick=back;
}
function apply() {
 const d=draft;
 if(!d||!active()||cloud!==d.session||!el('modal').open)return;
 if(syncBusy)return toast('Sincronização em andamento. Tente novamente em instantes.');
 if(stable37(state)!==d.base){draft=null;el('modal').close();return toast('A base mudou. Reabra a importação para conferir os dados atuais.')}
 if(!validData(d.result.next))return toast('Base inválida. Nenhum dado foi alterado.');
 draft=null;state=d.result.next;el('modal').close();
 commit('Importação unificada · '+modes[d.mode]+' · '+d.result.rows.length+' linhas');
}
function detail(i) {
 if(!active())return;
 const p=state.plans[i];if(!p)return;
 const direction=state.catalog.income.includes(p.category)?'in':'out';
 openModal(t('Detalhamento da meta'),' <p>'+esc(p.month)+' · '+esc(p.category)+' · '+bankText(p.bank)+'</p>'+['budget','forecast'].map(mode=>{
  const rows=(p[detailKey(mode)]||[]).map(r=>({...r,category:p.category,bank:p.bank||'',direction}));
  return '<h3>'+t(modes[mode])+'</h3>'+(rows.length?rowTable(rows):'<p class="muted">'+t('Sem detalhes importados para esta meta.')+'</p>');
 }).join(''));
}
const note='FinControl: importação unificada de orçamento, forecast e realizado em CSV ou Excel, com sete colunas, plano de contas em lista suspensa, validação de sinais, conferência e preservação de detalhes.';
vcReleases69.unshift({version:'VitaControl 4.4.0',date:'2026-12-20',description:note});
Object.assign(vcLangDict79,{
 [note]:['FinControl: unified budget, forecast and actuals import in CSV or Excel, with seven columns, chart of accounts dropdown, sign validation, review and retained details.','FinControl: importación unificada de presupuesto, forecast y realizado en CSV o Excel, con siete columnas, lista desplegable de cuentas, validación de signos, revisión y conservación de detalles.'],
 'Importação unificada':['Unified import','Importación unificada'],
 'Importar arquivo':['Import file','Importar archivo'],
 'Novas formas de pagamento serão cadastradas':['New payment methods will be added','Se registrarán nuevos métodos de pago'],
 'Preencher CSV com listas':['Fill in CSV with dropdowns','Rellenar CSV con listas'],
 'Baixar Excel com listas':['Download Excel with dropdowns','Descargar Excel con listas'],
 'CSV vazio sem listas':['Blank CSV without dropdowns','CSV vacío sin listas'],
 'Baixar CSV':['Download CSV','Descargar CSV'],
 'Sem cadastro':['No entries','Sin registros'],
 'Revisar':['Review','Revisar'],
 'Excluir linha':['Delete row','Eliminar fila'],
 'Adicionar linha':['Add row','Agregar fila'],
 'Abrir CSV ou Excel para editar':['Open CSV or Excel for editing','Abrir CSV o Excel para editar'],
 'Lista vazia? Adicione as opções em FinControl → Cadastros.':['Empty list? Add options in FinControl → Catalogs.','¿Lista vacía? Agrega opciones en FinControl → Registros.'],
 'As listas usam os cadastros atuais. Para atualizar um arquivo antigo, abra-o no editor e baixe uma nova cópia em Excel.':['Lists use the latest entries. To update an old file, open it in the editor and download a new Excel copy.','Las listas usan los registros actuales. Para actualizar un archivo anterior, ábrelo en el editor y descarga una nueva copia en Excel.'],
 'Substituir as linhas em edição pelo arquivo selecionado?':['Replace the current rows with the selected file?','¿Sustituir las filas actuales por el archivo seleccionado?'],
 'O Excel mantém as listas. O CSV salva apenas os valores escolhidos.':['Excel keeps dropdowns. CSV only saves selected values.','Excel conserva las listas. CSV solo guarda los valores elegidos.'],
 'Classificação do item':['Item classification','Clasificación del elemento'],
 'Forma de pagamento':['Payment method','Forma de pago'],
 'Cliente/Fornecedor':['Customer/Supplier','Cliente/Proveedor'],
 'Novos clientes serão cadastrados':['New customers will be added','Se registrarán nuevos clientes'],
 'Novos fornecedores serão cadastrados':['New suppliers will be added','Se registrarán nuevos proveedores'],
 'Destino da importação':['Import destination','Destino de importación'],
 'Arquivo CSV ou Excel (.xlsx)':['CSV or Excel (.xlsx) file','Archivo CSV o Excel (.xlsx)'],
 'Use o mesmo arquivo de sete colunas no Orçamento, Forecast ou Realizado. O Excel inclui listas suspensas atualizadas com as contas cadastradas.':['Use the same seven-column file for Budget, Forecast or Actuals. Excel includes dropdowns updated with your registered accounts.','Usa el mismo archivo de siete columnas para Presupuesto, Forecast o Realizado. Excel incluye listas desplegables actualizadas con las cuentas registradas.'],
 'Preencha as sete colunas na ordem do modelo. Digite receitas e despesas com valor positivo; a conta financeira determina a natureza. Despesas negativas de arquivos antigos são convertidas para valor positivo. Um erro em qualquer linha bloqueia o arquivo inteiro.':['Fill the seven columns in template order. Enter positive amounts for income and expenses; the account determines the direction. Negative expenses in older files are converted to positive amounts. An error in any row blocks the whole file.','Completa las siete columnas en el orden de la plantilla. Introduce ingresos y gastos con valores positivos; la cuenta determina la naturaleza. Los gastos negativos de archivos antiguos se convierten en positivos. Un error en cualquier fila bloquea todo el archivo.'],
 'O orçamento e o forecast somam as linhas do arquivo por mês, conta e banco, substituindo somente a meta selecionada. O realizado confirma movimentos classificados por data efetiva. Banco obrigatório em todas as importações. Descrição obrigatória no realizado; forma de pagamento e cliente/fornecedor opcionais.':['Budget and forecast sum file rows by month, account and bank, replacing only the selected target. Actuals confirm classified transactions by effective date. Bank is required for all imports. Description is required for actuals; payment method and customer/supplier are optional.','El presupuesto y el forecast suman las filas por mes, cuenta y banco, sustituyendo solo la meta seleccionada. El realizado confirma movimientos clasificados por fecha efectiva. Banco obligatorio en todas las importaciones. Descripción obligatoria en realizado; forma de pago y cliente/proveedor opcionales.'],
 'linhas válidas':['valid rows','filas válidas'],'novos movimentos':['new transactions','nuevos movimientos'],'classificados ou vinculados':['classified or linked','clasificados o vinculados'],'já registrados':['already recorded','ya registrados'],
 'Movimentos iguais são conferidos pela data, banco, valor e descrição. Arquivos parciais com movimentos idênticos podem exigir conciliação manual.':['Matching movements are checked by date, bank, value and description. Partial files with identical movements may require manual reconciliation.','Los movimientos iguales se verifican por fecha, banco, valor y descripción. Los archivos parciales con movimientos idénticos pueden requerir conciliación manual.'],
 'metas mensais consolidadas':['consolidated monthly targets','metas mensuales consolidadas'],
 'Somente o destino selecionado será atualizado nas contas, meses e bancos exibidos.':['Only the selected destination is updated for the displayed accounts, months and banks.','Solo se actualiza el destino seleccionado para las cuentas, meses y bancos mostrados.'],
 'Novos bancos serão cadastrados':['New banks will be registered','Se registrarán nuevos bancos'],
 'Baixa vinculada':['Payment linked','Liquidación vinculada'],'Já registrado':['Already recorded','Ya registrado'],
 'Conferir importação':['Review import','Revisar importación'],
 'Importação bloqueada':['Import blocked','Importación bloqueada'],
 'Nenhuma linha foi importada. Corrija o arquivo e tente novamente.':['No rows were imported. Correct the file and try again.','No se importó ninguna fila. Corrige el archivo e inténtalo de nuevo.'],
 'Detalhamento da meta':['Target details','Detalle de la meta'],
 'Sem detalhes importados para esta meta.':['No imported details for this target.','No hay detalles importados para esta meta.'],
 'Extrato bruto do banco (OFX ou CSV sem classificação)':['Raw bank statement (OFX or unclassified CSV)','Extracto bruto del banco (OFX o CSV sin clasificación)'],
 'A alteração manual do valor consolidado remove o detalhamento correspondente, quando houver.':['Manually changing the consolidated value removes its imported detail, if present.','Cambiar manualmente el valor consolidado elimina el detalle importado correspondiente, si existe.']
});
const prevBankScreen=bankScreen;
bankScreen=function(){
 const current=prevBankScreen().replace('Importe OFX/CSV, confira as sugestões e classifique. Somente classificados entram no realizado. Use Transferência própria para excluir e vincular movimentações entre suas contas.','Importe o modelo único para registrar movimentos classificados. Use a importação de extrato bruto para conciliar arquivos bancários.');
 return current.replace(/<section class="panel"><h2>Importação de extrato<\/h2>([\s\S]*?)<\/section>/,(_,body)=>panel(t('Extrato bruto do banco (OFX ou CSV sem classificação)'),'<details><summary>'+t('Importar extrato')+'</summary>'+body.replace(/<button onclick="bankTemplate\(\)">Modelo CSV<\/button>/,'')+'</details>'));
};
const prevReadBank=readBank;
readBank=async function(f){
 if(!f||!active())return;
 if(/\.xlsx$/i.test(f.name))return read(f,'actual');
 if(/\.csv$/i.test(f.name)){
  const session=cloud;
  try {
   const txt=await textFile(f);
   if(session!==cloud||!active())return;
   const firstLine=txt.replace(/^\uFEFF/,'').split(/\r?\n/,1)[0];
   const names=firstLine.split(/[;,\t]/).map(norm);
   if(names.some(x=>['classificacaodoitem','classificacao','contafinanceira'].includes(x))||names.length===7&&names.every((v,i)=>textKeys[i].includes(v)))return read(f,'actual');
  }catch(e){return toast(e.message)}
 }
 return prevReadBank(f);
};
// Manual entries use the same seven-column validation. Append instead of replacing
// previously imported plan groups. Never invent dates for a legacy monthly target.
function buildManual(base,input,mode) {
 if(input.length!==1)fail('Informe um lançamento por vez.');
 const result=build(base,input,mode);
 if(mode==='actual')return result;
 const g=result.groups[0], key=planKey(g), previous=base.plans.find(p=>planKey(p)===key);
 const old=previous?.[mode]||0, detail=previous?.[detailKey(mode)];
 if(old>0&&!detail?.length)fail('Esta meta mensal não possui datas individuais. Edite em Metas e fechamento ou importe o detalhamento completo.');
 if(mode==='budget'&&!previous?.budget&&base.rows.some(r=>r.budget>0&&r.budgetDate.slice(0,7)===g.month&&r.category===g.category)&&!base.plans.some(p=>p.month===g.month&&p.category===g.category&&p.budget!==null))fail('Já existe orçamento histórico para essa conta e mês. Importe o detalhamento completo para revisar o orçamento sem duplicar valores.');
 if(old){
  const target=result.next.plans.find(p=>planKey(p)===key);
  target[mode]+=old;target[detailKey(mode)]=[...structuredClone(detail),...target[detailKey(mode)]];
  if(!validData(result.next))fail('A soma resultaria em uma base inválida.');
 }
 return result;
}
function manual(mode='actual') {
 if(!active())return;
 draft=null;requestId++;
 const [cats,,,parties]=choices(state.catalog);
 const start=mode==='actual'?today():(year+'-'+(month==='00'?(year===today().slice(0,4)?today().slice(5,7):'01'):month)+'-01');
 const date=mode==='actual'||start<today()?today():start;
 openModal(t('Novo lançamento'),`<form id="fcManual442"><div class="formgrid">
 <div><label>${t('Tipo de lançamento')}</label><select name="mode">${Object.entries(modes).map(([k,v])=>'<option value="'+k+'" '+(k===mode?'selected':'')+'>'+t(v)+'</option>').join('')}</select></div>
 ${field(t('Data'),'date',date,'date','required min="2026-12-01" max="2030-12-31"')}
 <div><label>${t('Classificação do item')}</label><select name="category" required><option value="">${t('Selecione')}</option>${opt(cats,'')}</select></div>
 ${field(t('Banco'),'bank','','text','required list="fcBanks442"')}${datalist('fcBanks442',state.catalog.banks)}
 ${field(t('Descrição'),'description','','text','required')}
 ${field(t('Valor'),'amount','','text','required inputmode="decimal" placeholder="0,00"')}
 ${field(t('Forma de pagamento'),'method','','text','list="fcMethods442"')}${datalist('fcMethods442',state.catalog.methods)}
 ${field(t('Cliente/Fornecedor'),'party','','text','list="fcParties442"')}${datalist('fcParties442',parties)}
 </div><p class="muted">${t('Digite receitas e despesas com valor positivo. A conta financeira determina a natureza. No previsto ou orçamento, o lançamento será somado à meta detalhada existente.')}</p><div class="bottom"><button class="primary">${t('Salvar lançamento')}</button></div></form>`);
 const session=cloud,form=el('fcManual442');
 form.onsubmit=e=>{
  e.preventDefault();
  if(!active()||cloud!==session)return;
  if(syncBusy)return toast('Sincronização em andamento. Tente novamente em instantes.');
  const v=Object.fromEntries(new FormData(e.target)), input=[{line:1,cells:[v.date,v.category,v.bank,v.description,v.amount,v.method,v.party]}];
  try {
   const result=buildManual(state,input,v.mode);
   if(v.mode==='actual'&&result.reused===1){el('modal').close();return toast('Movimento já registrado. Nenhum lançamento duplicado.')}
   state=result.next;el('modal').close();commit('Lançamento manual · '+modes[v.mode]);
  }catch(err){toast(err.message)}
 };
}
Object.assign(vcLangDict79,{
 'Tipo de lançamento':['Transaction type','Tipo de movimiento'],
 'Digite receitas e despesas com valor positivo. A conta financeira determina a natureza. No previsto ou orçamento, o lançamento será somado à meta detalhada existente.':['Enter positive amounts for income and expenses. The account determines the direction. For forecast or budget, the entry will be added to the existing detailed target.','Introduce ingresos y gastos con valores positivos. La cuenta determina la naturaleza. En previsión o presupuesto, el movimiento se sumará al objetivo detallado existente.'],
 'Salvar lançamento':['Save transaction','Guardar movimiento']
});
return {controls,open,template,read,apply,detail,manual,buildManual};
})();
