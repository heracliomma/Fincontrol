/* VitaControl 4.3.0 • HabitControl
   The map is a projection of the existing check-ins and workout links.
   Never generate future occurrences or write summaries into account data. */
const VCHabit43 = (() => {
  'use strict';
  const DAY = 86400000;
  const serial = d => Date.parse(d + 'T00:00:00Z') / DAY;
  const iso = n => new Date(n * DAY).toISOString().slice(0,10);
  const yearOf = n => new Date(n * DAY).getUTCFullYear();
  const dayOfWeek = n => new Date(n * DAY).getUTCDay();
  const pad = n => String(n).padStart(2,'0');
  // Use a UTC calendar for date arithmetic (including leap days and DST).
  function first(year, month = 0) {
    const d = new Date(0);
    d.setUTCFullYear(year, month, 1);
    return d.getTime() / DAY;
  }
  function monthBounds(day, delta = 0) {
    const d = new Date(day * DAY), y = d.getUTCFullYear(), m = d.getUTCMonth() + delta;
    return [first(y,m), first(y,m+1)-1];
  }
  function upperBound(a,n) {
    let lo = 0, hi = a.length;
    while (lo < hi) {
      const mid = Math.floor((lo+hi)/2);
      if (a[mid] <= n) lo = mid+1;
      else hi = mid;
    }
    return lo;
  }
  const between = (dates,a,b) => upperBound(dates,b) - upperBound(dates,a-1);

  function schedule(h, marks, now) {
    const start = serial(h.start);
    // All three frequencies repeat every week. Reuse the checklist's rules.
    const prefix = [0];
    for (let i=0; i<7; i++) {
      prefix.push(prefix[i] + Number(xHabitDue60(h,iso(start+i))));
    }
    const planned = day => {
      const length = Math.max(0,day-start+1);
      return Math.floor(length/7)*prefix[7] + prefix[length%7];
    };
    const due = day => planned(day) > planned(day-1);
    const met = [], extra = [];
    for (const date of [...marks].sort((a,b)=>a-b)) (due(date) ? met : extra).push(date);
    function counts(a,b) {
      b = Math.min(b,now);
      if (b<a) return {done:0, total:0, extra:0};
      return {done:between(met,a,b), total:planned(b)-planned(a-1), extra:between(extra,a,b)};
    }
    function streak(day) {
      // Compare occurrence numbers, skipping weekends and other off-days.
      // Today remains open until the day ends.
      let i = upperBound(met,day)-1, rank = planned(day), run = 0;
      if (day===now && due(day) && met[i]!==day) rank--;
      while (i>=0 && planned(met[i--])===rank--) run++;
      return run;
    }
    return {h, start, due, counts, streak, earliest:Math.min(start,extra[0]??start)};
  }
  function history(habits,checks,sessions,now) {
    const ids = new Map(habits.map(h=>[h.id,new Set()]));
    function mark(id,date) {
      if (!ids.has(id)) return;
      const n = serial(date);
      if (n<=now) ids.get(id).add(n);
    }
    for (const c of checks) mark(c.habit,c.date);
    for (const s of sessions) if (s.habit96) mark(s.habit96,s.date);
    const rows = habits.map(h=>schedule(h,ids.get(h.id),now));
    function counts(a,b) {
      const sum = {done:0,total:0,extra:0};
      for (const row of rows) {
        const n = row.counts(a,b);
        sum.done += n.done;
        sum.total += n.total;
        sum.extra += n.extra;
      }
      return sum;
    }
    return {rows, counts, earliest:rows.reduce((min,r)=>Math.min(min,r.earliest),now)};
  }

  const modes = {week:'Semanal',month:'Mensal',year:'Anual',total:'Total'};
  let mode = 'month', filterId = '', yearsPage = 0;
  const yearsPerPage = 10;
  const oldLock = lock37;
  lock37 = function() {
    mode='month'; filterId=''; yearsPage=0;
    return oldLock();
  };
  const t = key => esc(vcT79(key));
  const num = n => n.toLocaleString(vcLang79());
  const ratio = r => num(r.done)+' / '+num(r.total);
  const percent = r => !r.total ? '—' : r.done===r.total ? '100%' :
    r.done && r.done*100<r.total ? '<1%' : Math.min(99,Math.round(100*r.done/r.total))+'%';
  const dateText = day => esc(fmt(iso(day)));
  const local = (day,options) => new Date(day*DAY).toLocaleDateString(vcLang79(),{...options,timeZone:'UTC'});
  const cap = s => s.charAt(0).toLocaleUpperCase(vcLang79())+s.slice(1);
  const monthText = (n,size='long') => cap(local(n,{month:size}).replace(/\.$/,''));
  const firstWeekday = () => vcAccountPrefs72().week==='sun' ? 0 : 1;
  const offset = n => (dayOfWeek(n)-firstWeekday()+7)%7;
  function bounds(day, now, earliest) {
    const y = yearOf(day);
    switch (mode) {
      case 'week': return [day-offset(day),day-offset(day)+6];
      case 'year': return [first(y), first(y+1)-1];
      case 'total': return [earliest,now];
      default: return monthBounds(day);
    }
  }
  function dateLabel(start,end) {
    if (mode==='month') return esc(cap(local(start,{month:'long',year:'numeric'})));
    if (mode==='year') return String(yearOf(start));
    return dateText(start)+' – '+dateText(end);
  }
  function color(r) {
    if (!r.total) return 'off';
    if (!r.done) return 'miss';
    if (r.done===r.total) return 'full';
    return r.done*2>=r.total ? 'high' : 'low';
  }
  function description(r) {
    return r.total ? ratio(r)+' · '+esc(percent(r)) : t('Sem programação');
  }
  function dayCell(n, ctx, compact=false) {
    const future = n>ctx.now, day = new Date(n*DAY).getUTCDate();
    const r = ctx.data.counts(n,n);
    const planned = future ? ctx.data.rows.filter(row=>row.due(n)).length : r.total;
    const label = dateText(n)+' · '+(future && planned ? t('Programado')+' · '+num(planned) : description(r));
    const detail = future ? (planned ? '• '+num(planned) : '') : r.total ? (r.done===r.total?'✓':r.done+'/'+r.total) : '';
    const status = future ? (planned?'scheduled':'off') : n===ctx.now && r.total && !r.done ? 'pending' : color(r);
    const info = !compact && detail ? `<span class="hc-mark">${detail}</span>` : '';
    const selected = n===ctx.day?' aria-pressed="true"':' aria-pressed="false" tabindex="-1"';
    const current = n===ctx.now?' aria-current="date"':'';
    const attrs = future ? 'disabled' : 'data-hc-day="'+iso(n)+'"'+selected+current;
    return `<button type="button" class="hc-cell ${status}" ${attrs} aria-label="${label}" title="${label}"><span>${day}</span>${info}</button>`;
  }
  function calendar(a,b,ctx,compact=false) {
    let html = '<div class="hc-grid">';
    for (let i=0; i<7; i++) {
      const name = cap(local(first(2023)+firstWeekday()+i,{weekday:'short'}).replace(/\.$/,''));
      html += `<span class="hc-weekday">${esc(compact?name.slice(0,1):name)}</span>`;
    }
    html += '<span aria-hidden="true"></span>'.repeat(offset(a));
    for (let n=a; n<=b; n++) html += dayCell(n,ctx,compact);
    return html+'</div>';
  }

  function annual(ctx) {
    const y = yearOf(ctx.day);
    let html = '<div class="hc-year">';
    for (let m=0; m<12; m++) {
      const start = first(y,m), end = first(y,m+1)-1;
      const rate = ctx.data.counts(start,end);
      html += `<div class="hc-mini">
        <button class="hc-month-link" type="button" ${start>ctx.now?'disabled':'data-hc-month="'+iso(start)+'"'}>
          <span>${esc(monthText(start))}</span><span>${esc(percent(rate))}</span>
        </button>${calendar(start,end,ctx,true)}
      </div>`;
    }
    return html+'</div>';
  }
  function allYears(ctx) {
    // Only paginate the visible rows. The overall counters always use every year.
    const oldest = yearOf(ctx.start), newest = yearOf(ctx.now);
    const last = Math.floor((newest-oldest)/yearsPerPage);
    yearsPage = Math.min(Math.max(0,yearsPage),last);
    const high = newest-yearsPage*yearsPerPage, low = Math.max(oldest,high-yearsPerPage+1);
    let html = '<div class="hc-total">';
    if (last) html += `<div class="hc-page">
      <button type="button" data-hc-page="1" ${yearsPage>=last?'disabled':''}>‹ ${t('Anos anteriores')}</button>
      <strong>${low} – ${high}</strong>
      <button type="button" data-hc-page="-1" ${yearsPage===0?'disabled':''}>${t('Anos seguintes')} ›</button>
    </div>`;
    for (let y=high; y>=low; y--) {
      html += `<div class="hc-year-row"><button type="button" class="hc-year-link" data-hc-year="${y}">${y}</button><div class="hc-months">`;
      for (let m=0; m<12; m++) {
        const a = first(y,m), b = first(y,m+1)-1, r = ctx.data.counts(a,b);
        const label = esc(cap(local(a,{month:'long',year:'numeric'})))+' · '+(a>ctx.now?t('Data futura'):description(r));
        html += `<button type="button" class="hc-cell ${color(r)}"
          ${a>ctx.now?'disabled':'data-hc-month="'+iso(a)+'"'} title="${label}" aria-label="${label}">
          <span>${esc(monthText(a,'short'))}</span><span class="hc-mark">${r.total?esc(percent(r)):''}</span>
        </button>`;
      }
      html += '</div></div>';
    }
    return html+'</div>';
  }
  function legend(r) {
    const keys = [['scheduled','Programado'],['pending','Pendente'],['miss','0%'],['low','1–49%'],['high','50–99%'],['full','100%']];
    return `<div class="hc-legend">${keys.map(([c,key])=>`<span><i class="hc-cell ${c}"></i>${t(key)}</span>`).join('')}
    </div>`;
  }
  function toolbar(habits,ctx) {
    const opts = habits.map(h=>`<option value="${esc(h.id)}" ${filterId===h.id?'selected':''}>${esc(h.name)}</option>`).join('');
    const tabs = Object.entries(modes).map(([k,title])=>`<button type="button" data-hc-mode="${k}" aria-pressed="${k===mode}">${t(title)}</button>`).join('');
    return `<div class="hc-top">
      <h2>${t('Mapa de consistência')}</h2>
      <select id="hc-filter" aria-label="${t('Filtrar por hábito')}"><option value="">${t('Todos os hábitos')}</option>${opts}</select>
      <div class="hc-tabs" role="group" aria-label="${t('Período')}">${tabs}</div>
    </div>
    <div class="hc-heading">
      <div class="hc-period">${mode==='total'?`<strong>${dateLabel(ctx.start,ctx.end)}</strong>`:`
        <button type="button" data-hc-move="-1" aria-label="${t('Período anterior')}" ${ctx.start<=first(1)?'disabled':''}>‹</button>
        <strong aria-live="polite">${dateLabel(ctx.start,ctx.end)}</strong>
        <button type="button" data-hc-move="1" aria-label="${t('Próximo período')}" ${ctx.end>=ctx.now?'disabled':''}>›</button>
        <button type="button" class="hc-today" data-hc-day="${iso(ctx.now)}">${t('Hoje')}</button>`}
      </div>
      <div class="hc-score"><strong>${esc(percent(ctx.stats))}</strong><span>${ratio(ctx.stats)} ${t('conclusões previstas')}</span></div>
    </div>`;
  }
  function habitAction(h,date) {
    const linked = vcFitHabitSessions96(h.id,date), done = xHabitDone60(h.id,date);
    const action = linked.length ? 'Cumprido via FitControl' : done ? 'Desmarcar' : 'Marcar como feito';
    return `<div class="hc-action-row">
      <div class="hc-action-name"><strong>${esc(h.name)}</strong><small class="${done?'hc-complete':'muted'}">${done?'✓ '+t('Concluído'):t('Pendente')}${linked.length?' · '+t('Cumprido via FitControl'):''}</small></div>
      <button type="button" class="hc-action ${done?'hc-done':'hc-do'}" data-hc-toggle="${esc(h.id)}" data-hc-check-date="${date}" ${linked.length?'disabled':''} aria-label="${t(action)} · ${esc(h.name)}">${done?'✓ ':''}${t(action)}</button>
    </div>`;
  }
  function checklist(ctx) {
    // Keep the daily checklist complete when the map is filtered to one habit.
    const due = ctx.allData.rows.filter(row=>row.due(ctx.day));
    const daily = ctx.allData.counts(ctx.day,ctx.day);
    return `<section class="panel hc-list" id="hc-list">
      <div class="hc-line"><h2>${t('Hábitos do dia')}</h2><strong>${ratio(daily)}</strong></div>
      <div class="hc-line hc-date">
        <input id="hc-date" aria-label="${t('Dia selecionado')}" type="date" value="${iso(ctx.day)}" min="0001-01-01" max="${iso(ctx.now)}">
        <button type="button" data-hc-day="${iso(ctx.now)}">${t('Hoje')}</button>
      </div>
      <div class="hc-track"><i style="width:${daily.total?100*daily.done/daily.total:0}%"></i></div>
      ${due.map(row=>habitAction(row.h,iso(ctx.day))).join('')||`<p class="muted">${t('Nenhum hábito programado para este dia.')}</p>`}
      ${daily.extra?`<p class="muted">${t('Fora da programação')} +${num(daily.extra)}</p>`:''}
      <button class="hc-new" type="button" data-hc-new>＋ ${t('Novo hábito')}</button>
    </section>`;
  }
  function breakdown(ctx) {
    const lines = ctx.data.rows.map(row=>{
      const stats = row.counts(ctx.start,ctx.end);
      return `<div class="hc-row">
        <div><strong>${esc(row.h.name)}</strong><small>${t(row.h.frequency)}${row.h.status==='Pausado'?' · '+t('Pausado'):''}</small></div>
        <div><strong>${esc(percent(stats))}</strong><small>${ratio(stats)}${stats.extra?' · '+t('Fora da programação')+' +'+num(stats.extra):''}</small></div>
        <div><small>${t('7 dias')}</small>${esc(percent(row.counts(ctx.day-6,ctx.day)))}</div>
        <div><small>${t('28 dias')}</small>${esc(percent(row.counts(ctx.day-27,ctx.day)))}</div>
        <div><small>${t('Sequência')}</small><strong>${num(row.streak(ctx.day))}</strong></div>
      </div>`;
    }).join('');
    return `<section class="panel hc-breakdown"><div class="hc-line"><h2>${t('Por hábito')}</h2><span class="muted">${t('Dia selecionado')} · ${dateText(ctx.day)}</span></div>
      ${lines}
      <details><summary>${t('Como o mapa é calculado?')}</summary>
        <p>${t('A porcentagem compara conclusões e ocorrências previstas até hoje, com a frequência e a situação atuais. O sinal + indica registros fora da programação, excluídos da taxa.')}</p>
        <p>${t('Cada hábito conta uma vez por dia, mesmo com vários treinos vinculados. Os indicadores de 7 e 28 dias e a sequência usam o dia selecionado.')}</p>
        <p>${t('A sequência conta ocorrências previstas seguidas, sem limite de tempo. Dias livres e o dia de hoje ainda em aberto não interrompem a contagem.')}</p>
      </details></section>`;
  }

  function dashboard() {
    const now = serial(today()), habits = xRows59('habits');
    if (!habits.some(h=>h.id===filterId)) filterId='';
    if (!dateOK(xHabitDate59) || serial(xHabitDate59)>now) xHabitDate59=iso(now);
    const day = serial(xHabitDate59);
    const rows = filterId ? habits.filter(h=>h.id===filterId) : habits;
    const allData = history(habits,xRows59('habitChecks'),fit53().sessions,now);
    const data = filterId ? history(rows,xRows59('habitChecks'),fit53().sessions,now) : allData;
    const [start,end] = bounds(day,now,data.earliest);
    const ctx = {data,allData,now,day,start,end,stats:data.counts(start,end)};
    let map;
    if (!rows.length) map = `<p class="hc-empty">${t('Crie seu primeiro hábito para começar o mapa.')}</p>`;
    else if (mode==='year') map = annual(ctx);
    else if (mode==='total') map = allYears(ctx);
    else map = calendar(start,end,ctx);
    const hint = mode==='total'?'Selecione um mês para ver os dias.':'Selecione um dia para abrir o checklist.';
    return `<div id="hc43" class="hc-${mode}">
      <div class="hc-columns">
        <section class="panel hc-map">
          ${toolbar(habits,ctx)}
          ${map}
          ${rows.length?legend(ctx.stats)+`<p class="hc-hint muted">${t(hint)}</p>`:''}
        </section>
        ${checklist(ctx)}
      </div>
      ${rows.length?breakdown(ctx):''}
    </div>`;
  }
  function selectDay(day) {
    xHabitDate59=iso(Math.max(first(1),Math.min(serial(today()),day)));
    yearsPage=0;
  }
  function shift(delta) {
    const n = serial(xHabitDate59);
    if (mode==='week') return selectDay(n+delta*7);
    const [start,end] = monthBounds(n,delta*(mode==='year'?12:1));
    selectDay(Math.min(end,start+new Date(n*DAY).getUTCDate()-1));
  }
  function refresh(selector,scroll=false) {
    render();
    const target = document.querySelector('#hc43 '+selector);
    if (target && !target.disabled) target.focus({preventScroll:true});
    if (scroll) document.querySelector('#hc43 .hc-map')?.scrollIntoView({block:'start'});
  }
  const open = () => unlocked37 && cloud && page==='habit59';
  document.addEventListener('change',event=>{
    if (!open() || !event.target.closest?.('#hc43')) return;
    const {id,value} = event.target;
    if (id==='hc-filter') {
      filterId=value; yearsPage=0;
      refresh('#hc-filter');
    } else if (id==='hc-date' && dateOK(value)) {
      selectDay(serial(value));
      render();
    }
  });
  document.addEventListener('click',event=>{
    const button = event.target.closest?.('#hc43 button');
    if (!button || button.disabled || !open()) return;
    const {hcMode,hcMove,hcPage,hcYear,hcMonth,hcDay,hcNew,hcToggle,hcCheckDate} = button.dataset;
    if (hcToggle!==undefined) {
      if (!dateOK(hcCheckDate) || hcCheckDate!==xHabitDate59 || hcCheckDate>today()) return;
      xHabitToggle60(hcToggle,hcCheckDate);
      return;
    }
    if (hcNew!==undefined) return xEdit59('habits');
    if (Object.hasOwn(modes,hcMode)) {
      mode=hcMode; yearsPage=0;
      return refresh('[data-hc-mode="'+mode+'"]');
    }
    if (hcMove) {
      shift(Number(hcMove));
      return refresh('[data-hc-move="'+hcMove+'"]');
    }
    if (hcPage) {
      yearsPage+=Number(hcPage);
      return refresh('[data-hc-page="'+hcPage+'"]');
    }
    if (hcYear || hcMonth) {
      mode = hcYear?'year':'month';
      selectDay(hcYear ? first(+hcYear+1)-1 : monthBounds(serial(hcMonth))[1]);
      return refresh('[data-hc-mode="'+mode+'"]',true);
    }
    if (dateOK(hcDay)) {
      const fromYear = mode==='year' && button.classList.contains('hc-cell');
      const toList = button.classList.contains('hc-cell') && matchMedia('(max-width: 900px)').matches;
      if (fromYear) mode='month';
      selectDay(serial(hcDay));
      refresh('.hc-cell[aria-pressed="true"]',fromYear&&!toList);
      if (toList) el('hc-list')?.scrollIntoView({block:'nearest'});
    }
  });
  // Allow keyboard navigation within the calendar without hundreds of Tab stops.
  document.addEventListener('keydown',event=>{
    const cell = event.target.closest?.('#hc43 .hc-cell[data-hc-day]');
    const moves = {ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7};
    if (!open() || !cell || !Object.hasOwn(moves,event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const next = serial(cell.dataset.hcDay)+moves[event.key];
    if (next>serial(today())||next<first(1)) return;
    selectDay(next);
    refresh('.hc-cell[aria-pressed="true"]');
    document.querySelector('#hc43 .hc-cell[aria-pressed="true"]')?.scrollIntoView({block:'nearest'});
  });
  const note = 'HabitControl com mapa semanal, mensal, anual e total. Filtro por hábito, checklist por data e sequências sem limite de tempo. Marcações manuais e treinos vinculados contam uma única vez por hábito no dia.';
  vcReleases69.unshift({version:'VitaControl 4.3.0',date:'2026-12-20',description:note});
  const note431 = 'HabitControl: botão para marcar ou desmarcar cada hábito, checklist diário completo e destaque no calendário somente para ocorrências programadas.';
  vcReleases69.unshift({version:'VitaControl 4.3.1',date:'2026-12-20',description:note431});
  Object.assign(vcLangDict79,{
    [note431]:['HabitControl: buttons to mark or undo each habit, a complete daily checklist and calendar highlights only for scheduled occurrences.','HabitControl: botones para marcar o desmarcar cada hábito, lista diaria completa y calendario con únicamente los días programados destacados.'],
    'Hábitos do dia':['Daily habits','Hábitos del día'],
    'Marcar como feito':['Mark as done','Marcar como hecho'],
    'Desmarcar':['Undo completion','Desmarcar'],
    'Programado':['Scheduled','Programado'],
    'Pendente':['Pending','Pendiente'],
    [note]:['HabitControl now has weekly, monthly, yearly and all-time maps. Filter by habit, use the daily checklist and track streaks without a time limit. Check-ins and linked workouts count once per habit each day.','HabitControl incorpora mapas semanales, mensuales, anuales y totales. Filtra por hábito, consulta la lista por fecha y sigue tus rachas sin límite de tiempo. Los registros y entrenamientos vinculados cuentan una vez por hábito al día.'],
    'Mapa de consistência':['Consistency map','Mapa de constancia'],
    'Sem data de término. O hábito se repete até você pausá-lo.':['No end date. The habit repeats until you pause it.','Sin fecha de fin. El hábito se repite hasta que lo pauses.'],
    'Anual':['Yearly','Anual'],'Total':['Total','Total'],
    'Período':['Period','Período'],'Dia selecionado':['Selected day','Día seleccionado'],
    'Anos anteriores':['Earlier years','Años anteriores'],'Anos seguintes':['Later years','Años siguientes'],
    'Checklist':['Checklist','Lista de control'],'Filtrar por hábito':['Filter by habit','Filtrar por hábito'],
    'Todos os hábitos':['All habits','Todos los hábitos'],'Por hábito':['By habit','Por hábito'],
    'Novo hábito':['New habit','Nuevo hábito'],'conclusões previstas':['scheduled completions','cumplimientos previstos'],
    '7 dias':['7 days','7 días'],'28 dias':['28 days','28 días'],'Sequência':['Streak','Racha'],
    'Data futura':['Future date','Fecha futura'],'Sem programação':['Not scheduled','Sin programar'],
    'Fora da programação':['Outside the schedule','Fuera de la programación'],
    'Crie seu primeiro hábito para começar o mapa.':['Create your first habit to start the map.','Crea tu primer hábito para iniciar el mapa.'],
    'Nenhum hábito programado para este dia.':['No habits scheduled for this day.','No hay hábitos programados para este día.'],
    'Selecione um mês para ver os dias.':['Select a month to see its days.','Selecciona un mes para ver los días.'],
    'Selecione um dia para abrir o checklist.':['Select a day to open the checklist.','Selecciona un día para abrir la lista de control.'],
    'Como o mapa é calculado?':['How is the map calculated?','¿Cómo se calcula el mapa?'],
    'A porcentagem compara conclusões e ocorrências previstas até hoje, com a frequência e a situação atuais. O sinal + indica registros fora da programação, excluídos da taxa.':['The percentage compares completions with scheduled occurrences through today using current frequencies and statuses. A + marks entries outside the schedule, excluded from this rate.','El porcentaje compara el cumplimiento con lo previsto hasta hoy según la frecuencia y el estado actuales. El signo + indica registros fuera de la programación, excluidos de la tasa.'],
    'Cada hábito conta uma vez por dia, mesmo com vários treinos vinculados. Os indicadores de 7 e 28 dias e a sequência usam o dia selecionado.':['Each habit counts once per day, even with several linked workouts. The 7-day and 28-day rates and the streak use the selected day.','Cada hábito cuenta una vez al día, incluso con varios entrenamientos vinculados. Los indicadores de 7 y 28 días y la racha usan el día seleccionado.'],
    'A sequência conta ocorrências previstas seguidas, sem limite de tempo. Dias livres e o dia de hoje ainda em aberto não interrompem a contagem.':['Streaks count consecutive scheduled completions without a time limit. Days off and a pending check-in today do not break a streak.','La racha cuenta los cumplimientos programados consecutivos sin límite de tiempo. Los días libres y el día de hoy aún pendiente no interrumpen la racha.']
  });
  return {dashboard};
})();
