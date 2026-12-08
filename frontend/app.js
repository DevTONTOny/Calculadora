/* YY Gambling & Associates - BetBurger Manager - app.js */
const API = '';
let apuestas = [], casas = [], pendingDeleteId = null, pendingResultadoId = null;
const $ = id => document.getElementById(id);
function fmt(n)      { const v=parseFloat(n)||0; return (v>=0?'+':'')+'$'+Math.abs(v).toFixed(2); }
function fmtPlain(n) { return '$'+(parseFloat(n)||0).toFixed(2); }
function fmtDate(d)  { if(!d) return '-'; const [y,m,day]=d.split('-'); return `${day}/${m}/${y}`; }
function weekdayES(d){ const dias=['Domingo','Lunes','Martes','Miercoles','Jueves','Viernes','Sabado']; return dias[new Date(d+'T12:00:00').getDay()]; }
function isoWeekRange(s){ const d=new Date(s+'T12:00:00'),e=new Date(d); e.setDate(d.getDate()+6); const f=x=>`${String(x.getDate()).padStart(2,'0')}/${String(x.getMonth()+1).padStart(2,'0')}`; return `${f(d)} - ${f(e)}/${e.getFullYear()}`; }
function calcPct(ms,msh){ if(!ms||!msh||ms<=1||msh<=1) return 0; return (1-1/ms-1/msh)*100; }
function calcGanancias(){ const ms=parseFloat($('f-momio-soft').value)||0, msh=parseFloat($('f-momio-sharp').value)||0, aS=parseFloat($('f-monto-soft').value)||0, aSh=parseFloat($('f-monto-sharp').value)||0; return {gs:aS*(ms-1)-aSh, gsh:aSh*(msh-1)-aS, inv:aS+aSh, pct:calcPct(ms,msh)}; }
function toast(msg,type='info'){ const c=$('toast-container'),el=document.createElement('div'); el.className=`toast toast-${type}`; el.textContent=msg; c.appendChild(el); setTimeout(()=>el.remove(),3200); }
function openModal(id)  { $(id).classList.add('open'); }
function closeModal(id) { $(id).classList.remove('open'); }
document.querySelectorAll('[data-close]').forEach(btn=>btn.addEventListener('click',()=>closeModal(btn.dataset.close)));
document.querySelectorAll('.modal-overlay').forEach(ov=>ov.addEventListener('click',e=>{if(e.target===ov)closeModal(ov.id);}));

// Navegacion SPA
document.querySelectorAll('.nav-btn').forEach(btn=>{
  btn.addEventListener('click',()=>{
    document.querySelectorAll('.nav-btn').forEach(b=>b.classList.remove('active'));
    document.querySelectorAll('.section').forEach(s=>s.classList.remove('active'));
    btn.classList.add('active'); $(btn.dataset.section).classList.add('active');
    const sec=btn.dataset.section;
    if(sec==='historial') renderHistorial();
    if(sec==='resumenes') { renderSemanal(); renderMensual(); renderAnual(); }
    if(sec==='casas')     renderCasas();
    if(sec==='dashboard') renderDashboard();
  });
});
document.querySelectorAll('.tab-btn').forEach(btn=>{
  btn.addEventListener('click',()=>{
    document.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(t=>t.classList.remove('active'));
    btn.classList.add('active'); $('tab-'+btn.dataset.tab).classList.add('active');
    if(btn.dataset.tab==='semanal') renderSemanal();
    if(btn.dataset.tab==='mensual') renderMensual();
    if(btn.dataset.tab==='anual')   renderAnual();
  });
});

// API helpers
async function apiFetch(url,opts={}){ const res=await fetch(API+url,{headers:{'Content-Type':'application/json'},...opts}); if(res.status===204) return null; const data=await res.json(); if(!res.ok) throw new Error(data.detail||'Error'); return data; }
async function loadApuestas(){ apuestas = await apiFetch('/api/apuestas'); }
async function loadCasas()   { casas    = await apiFetch('/api/casas'); }
function populateCasaSelects(sv='',shv=''){
  const opts = casas.map(c=>`<option value="${c.nombre}">${c.nombre}</option>`).join('');
  $('f-soft').innerHTML  = opts;
  $('f-sharp').innerHTML = opts;
  if(sv)  $('f-soft').value  = sv;
  if(shv) $('f-sharp').value = shv;
}
function badgeServicio(s){ return s==='surebetsmx'?'<span class="badge-servicio badge-sb">SureBetsMX</span>':'<span class="badge-servicio badge-bb">BetBurger</span>'; }
function badgeEstado(resultado){
  if(resultado==='gano_soft')  return '<span class="badge badge-won">Soft</span>';
  if(resultado==='gano_sharp') return '<span class="badge badge-won-s">Sharp</span>';
  return '<span class="badge badge-pending">Pendiente</span>';
}

// Formulario - calculo automatico
function updatePreview(){ const {gs,gsh,inv,pct}=calcGanancias(); $('prev-soft').textContent='$'+gs.toFixed(2); $('prev-sharp').textContent='$'+gsh.toFixed(2); $('prev-inversion').textContent='$'+inv.toFixed(2); $('f-porcentaje').value=pct.toFixed(3); }
function setAutoCalc(enabled){ ['f-gan-soft','f-gan-sharp'].forEach(id=>{$(id).readOnly=enabled;}); if(enabled){const{gs,gsh}=calcGanancias();$('f-gan-soft').value=gs.toFixed(2);$('f-gan-sharp').value=gsh.toFixed(2);} }
['f-momio-soft','f-momio-sharp','f-monto-soft','f-monto-sharp'].forEach(id=>{
  $(id).addEventListener('input',()=>{ updatePreview(); if($('toggle-recalc').checked){const{gs,gsh}=calcGanancias();$('f-gan-soft').value=gs.toFixed(2);$('f-gan-sharp').value=gsh.toFixed(2);} });
});
$('toggle-recalc').addEventListener('change',function(){ setAutoCalc(this.checked); $('toggle-recalc-label').textContent=this.checked?'Recalcular automaticamente':'Editar manualmente'; updatePreview(); });

// Abrir modal nueva apuesta
function abrirNueva(){
  $('modal-apuesta-title').textContent='Nueva Apuesta';
  $('form-apuesta').reset(); $('f-id').value='';
  $('recalc-toggle').style.display='none';
  $('f-gan-soft').readOnly=false; $('f-gan-sharp').readOnly=false;
  $('f-fecha-real').value=new Date().toISOString().slice(0,10);
  populateCasaSelects();
  updatePreview(); openModal('modal-apuesta');
}

// Abrir modal editar
function abrirEditar(a){
  $('modal-apuesta-title').textContent='Editar Apuesta';
  $('f-id').value=a.id; $('f-nombre').value=a.nombre_apuesta;
  $('f-servicio').value=a.servicio||'betburger';
  $('f-momio-soft').value=a.momio_soft; $('f-momio-sharp').value=a.momio_sharp;
  $('f-monto-soft').value=a.monto_soft; $('f-monto-sharp').value=a.monto_sharp;
  $('f-porcentaje').value=parseFloat(a.porcentaje_ganancia).toFixed(3);
  $('f-gan-soft').value=parseFloat(a.ganancia_soft).toFixed(2);
  $('f-gan-sharp').value=parseFloat(a.ganancia_sharp).toFixed(2);
  $('f-fecha-real').value=a.fecha_realizacion;
  $('recalc-toggle').style.display='flex';
  $('toggle-recalc').checked=true; setAutoCalc(true); updatePreview();
  populateCasaSelects(a.casa_soft, a.casa_sharp);
  openModal('modal-apuesta');
}

// Abrir modal resultado
function abrirResultado(a){
  pendingResultadoId=a.id;
  $('resultado-apuesta-info').textContent=a.nombre_apuesta;
  $('resultado-soft-amt').textContent=fmtPlain(a.ganancia_soft);
  $('resultado-sharp-amt').textContent=fmtPlain(a.ganancia_sharp);
  $('resultado-soft-casa').textContent=a.casa_soft;
  $('resultado-sharp-casa').textContent=a.casa_sharp;
  openModal('modal-resultado');
}

// Guardar apuesta
async function saveApuesta(e){
  e.preventDefault();
  const id=$('f-id').value;
  const {pct}=calcGanancias();
  const payload={
    nombre_apuesta: $('f-nombre').value.trim(),
    servicio:       $('f-servicio').value,
    casa_soft:      $('f-soft').value,
    casa_sharp:     $('f-sharp').value,
    momio_soft:     parseFloat($('f-momio-soft').value),
    momio_sharp:    parseFloat($('f-momio-sharp').value),
    monto_soft:     parseFloat($('f-monto-soft').value),
    monto_sharp:    parseFloat($('f-monto-sharp').value),
    porcentaje_ganancia: parseFloat($('f-porcentaje').value)||pct,
    ganancia_soft:  parseFloat($('f-gan-soft').value)||0,
    ganancia_sharp: parseFloat($('f-gan-sharp').value)||0,
    fecha_realizacion: $('f-fecha-real').value,
  };
  try {
    if(id){ await apiFetch(`/api/apuestas/${id}`,{method:'PUT',body:JSON.stringify(payload)}); toast('Apuesta actualizada','success'); }
    else  { await apiFetch('/api/apuestas',{method:'POST',body:JSON.stringify(payload)}); toast('Apuesta registrada','success'); }
    closeModal('modal-apuesta');
    await loadApuestas(); await loadCasas(); renderAll();
  } catch(err){ toast('Error: '+err.message,'error'); }
}

async function registrarResultado(resultado){
  if(!pendingResultadoId) return;
  try {
    await apiFetch(`/api/apuestas/${pendingResultadoId}/resultado`,{method:'PATCH',body:JSON.stringify({resultado})});
    toast(resultado==='pendiente'?'Marcado pendiente':'Resultado registrado','success');
    closeModal('modal-resultado');
    await loadApuestas(); await loadCasas(); renderAll();
  } catch(err){ toast('Error: '+err.message,'error'); }
}

async function eliminarApuesta(){
  if(!pendingDeleteId) return;
  try {
    await apiFetch(`/api/apuestas/${pendingDeleteId}`,{method:'DELETE'});
    toast('Apuesta eliminada','info'); closeModal('modal-confirmar');
    await loadApuestas(); await loadCasas(); renderAll();
  } catch(err){ toast('Error: '+err.message,'error'); }
}

// Renderizar fila de apuesta
function renderRow(a){
  const isSoft=a.resultado==='gano_soft', isSharp=a.resultado==='gano_sharp';
  const rowCls=isSoft?'row-won':isSharp?'row-won-s':a.resultado==='pendiente'?'row-pending':'';
  return `<tr class="${rowCls}">
    <td>${a.nombre_apuesta}</td>
    <td>${badgeServicio(a.servicio)}</td>
    <td>${a.casa_soft}</td><td>${a.casa_sharp}</td>
    <td>${parseFloat(a.momio_soft).toFixed(3)}</td><td>${parseFloat(a.momio_sharp).toFixed(3)}</td>
    <td>${fmtPlain(a.monto_soft)}</td><td>${fmtPlain(a.monto_sharp)}</td>
    <td>${parseFloat(a.porcentaje_ganancia).toFixed(2)}%</td>
    <td>${badgeEstado(a.resultado)}</td>
    <td class="actions">
      ${a.resultado==='pendiente'?`<button class="btn btn-xs btn-gold" onclick="abrirResultado(apuestas.find(x=>x.id===${a.id}))">Resultado</button>`:''}
      <button class="btn btn-xs btn-ghost" onclick="abrirEditar(apuestas.find(x=>x.id===${a.id}))">Editar</button>
      <button class="btn btn-xs btn-danger" onclick="pendingDeleteId=${a.id};openModal('modal-confirmar')">Borrar</button>
    </td>
  </tr>`;
}

// Dashboard
async function renderDashboard(){
  try {
    const d=await apiFetch('/api/resumen/dashboard');
    const cls=v=>v>0?'kpi-pos':v<0?'kpi-neg':'';
    $('kpi-hoy').textContent=fmtPlain(d.ganancia_hoy); $('kpi-hoy').className='kpi-value '+cls(d.ganancia_hoy);
    $('kpi-semana').textContent=fmtPlain(d.ganancia_semana); $('kpi-semana').className='kpi-value '+cls(d.ganancia_semana);
    $('kpi-mes').textContent=fmtPlain(d.ganancia_mes); $('kpi-mes').className='kpi-value '+cls(d.ganancia_mes);
    $('kpi-anio').textContent=fmtPlain(d.ganancia_anio); $('kpi-anio').className='kpi-value '+cls(d.ganancia_anio);
    $('kpi-total-hoy').textContent=d.total_hoy;
    $('kpi-pendientes-hoy').textContent=d.pendientes_hoy+' pendientes';
    const hoy=new Date(d.fecha_hoy+'T12:00:00');
    const dias=['Domingo','Lunes','Martes','Miercoles','Jueves','Viernes','Sabado'];
    $('kpi-fecha').textContent=dias[hoy.getDay()]+' '+fmtDate(d.fecha_hoy);
    const ini=new Date(hoy); ini.setDate(hoy.getDate()-hoy.getDay()+1);
    const fin=new Date(ini); fin.setDate(ini.getDate()+6);
    const f=x=>`${String(x.getDate()).padStart(2,'0')}/${String(x.getMonth()+1).padStart(2,'0')}`;
    $('kpi-semana-rango').textContent=`${f(ini)}-${f(fin)}`;
    $('kpi-mes-label').textContent=hoy.toLocaleString('es-MX',{month:'long',year:'numeric'});
    $('kpi-anio-label').textContent=hoy.getFullYear();
    const ultimas=apuestas.slice(0,10);
    $('tbody-dashboard').innerHTML=ultimas.map(renderRow).join('');
  } catch(e){ console.error('dashboard',e); }
}

// Historial
function renderHistorial(){
  const grupos={};
  apuestas.forEach(a=>{
    if(!grupos[a.fecha_realizacion]) grupos[a.fecha_realizacion]=[];
    grupos[a.fecha_realizacion].push(a);
  });
  if(!Object.keys(grupos).length){ $('historial-container').innerHTML='<div class="empty-state"><p>No hay apuestas registradas.</p></div>'; return; }
  let html='';
  Object.entries(grupos).sort((a,b)=>b[0].localeCompare(a[0])).forEach(([fecha,list])=>{
    const ganancia=list.reduce((acc,a)=>{ if(a.resultado==='gano_soft') return acc+parseFloat(a.ganancia_soft); if(a.resultado==='gano_sharp') return acc+parseFloat(a.ganancia_sharp); return acc; },0);
    const cls=ganancia>0?'pos':ganancia<0?'neg':'zero';
    const pending=list.filter(a=>a.resultado==='pendiente').length;
    html+=`<div class="day-header"><div class="day-header-left"><span class="day-date">${fmtDate(fecha)}</span><span class="day-weekday">${weekdayES(fecha)}</span>${pending>0?`<span class="badge badge-pending">${pending} pendiente${pending>1?'s':''}</span>`:''}</div><span class="day-ganancia ${cls}">Ganancia: ${fmtPlain(ganancia)}</span></div>
    <div class="table-wrap"><table><thead><tr><th>Apuesta</th><th>Servicio</th><th>Soft</th><th>Sharp</th><th>Momio S</th><th>Momio Sh</th><th>Monto S</th><th>Monto Sh</th><th>%</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>${list.map(renderRow).join('')}</tbody></table></div>`;
  });
  $('historial-container').innerHTML=html;
}

// Resumen Semanal
async function renderSemanal(){
  try {
    const semanas=await apiFetch('/api/resumen/semanal');
    if(!semanas.length){ $('semanal-container').innerHTML='<div class="empty-state"><p>Sin datos.</p></div>'; return; }
    $('semanal-container').innerHTML=semanas.map(s=>{const g=s.ganancia_semana,cls=g>0?'positive':g<0?'negative':''; return `<div class="week-card"><div class="week-range">${isoWeekRange(s.semana_inicio)}</div><div class="week-stats"><div class="week-stat"><div class="lbl">Total</div><div class="val">${s.total}</div></div><div class="week-stat"><div class="lbl">Resueltas</div><div class="val">${s.resueltas}</div></div><div class="week-stat"><div class="lbl">Pendientes</div><div class="val">${s.total-s.resueltas}</div></div></div><div class="week-ganancia ${cls}">${fmtPlain(g)}</div></div>`;}).join('');
  } catch(e){ console.error('semanal',e); }
}

// Resumen Mensual
async function renderMensual(){
  try {
    const meses=await apiFetch('/api/resumen/mensual');
    if(!meses.length){ $('mensual-container').innerHTML='<div class="empty-state"><p>Sin datos.</p></div>'; return; }
    $('mensual-container').innerHTML=meses.map(m=>{const g=m.ganancia_mes,cls=g>0?'positive':g<0?'negative':''; return `<div class="week-card"><div class="week-range">${m.mes_label}</div><div class="week-stats"><div class="week-stat"><div class="lbl">Total</div><div class="val">${m.total}</div></div><div class="week-stat"><div class="lbl">Resueltas</div><div class="val">${m.resueltas}</div></div></div><div class="week-ganancia ${cls}">${fmtPlain(g)}</div></div>`;}).join('');
  } catch(e){ console.error('mensual',e); }
}

// Resumen Anual
async function renderAnual(){
  try {
    const anios=await apiFetch('/api/resumen/anual');
    if(!anios.length){ $('anual-container').innerHTML='<div class="empty-state"><p>Sin datos.</p></div>'; return; }
    $('anual-container').innerHTML=anios.map(a=>{const g=a.ganancia_anio,cls=g>0?'positive':g<0?'negative':''; return `<div class="week-card"><div class="week-range" style="font-size:1.1rem">${a.anio}</div><div class="week-stats"><div class="week-stat"><div class="lbl">Total</div><div class="val">${a.total}</div></div><div class="week-stat"><div class="lbl">Resueltas</div><div class="val">${a.resueltas}</div></div></div><div class="week-ganancia ${cls}">${fmtPlain(g)}</div></div>`;}).join('');
  } catch(e){ console.error('anual',e); }
}

// Casas de apuestas
function renderCasas(){
  if(!casas.length){
    $('casas-container').innerHTML='<div class="empty-state"><p>No hay casas registradas. Agrega una con el boton de arriba.</p></div>'; return;
  }
  const total=casas.reduce((s,c)=>s+parseFloat(c.saldo),0);
  let html=`<div style="margin-bottom:1rem;text-align:right;color:var(--cream-dim);font-family:Cinzel,serif;font-size:.8rem;">Saldo Total: <span style="color:var(--gold-light);font-family:Playfair Display,serif;font-size:1.1rem;">${fmtPlain(total)}</span></div>`;
  html+='<div class="casas-grid">';
  casas.forEach(c=>{
    const saldo=parseFloat(c.saldo);
    const cls=saldo>0?'':'saldo-cero';
    html+=`<div class="casa-card">
      <div class="casa-nombre">${c.nombre}</div>
      <div class="casa-saldo-lbl">Saldo disponible</div>
      <div class="casa-saldo ${cls}">${fmtPlain(saldo)}</div>
      <div class="casa-actions">
        <button class="btn btn-xs btn-gold" onclick="abrirEditarCasa(${c.id},'${c.nombre.replace(/'/g,"\\'")}',${saldo})">Editar</button>
        <button class="btn btn-xs btn-danger" onclick="eliminarCasa(${c.id})">Eliminar</button>
      </div>
    </div>`;
  });
  html+='</div>';
  $('casas-container').innerHTML=html;
}

function abrirNuevaCasa(){
  $('modal-casa-title').textContent='Nueva Casa';
  $('form-casa').reset(); $('fc-id').value='';
  $('fc-saldo').value='0';
  openModal('modal-casa');
}

function abrirEditarCasa(id,nombre,saldo){
  $('modal-casa-title').textContent='Editar Casa';
  $('fc-id').value=id; $('fc-nombre').value=nombre; $('fc-saldo').value=saldo;
  openModal('modal-casa');
}

async function saveCasa(e){
  e.preventDefault();
  const id=$('fc-id').value;
  const payload={nombre:$('fc-nombre').value.trim(), saldo:parseFloat($('fc-saldo').value)||0};
  try {
    if(id){ await apiFetch(`/api/casas/${id}`,{method:'PUT',body:JSON.stringify(payload)}); toast('Casa actualizada','success'); }
    else  { await apiFetch('/api/casas',{method:'POST',body:JSON.stringify(payload)}); toast('Casa registrada','success'); }
    closeModal('modal-casa');
    await loadCasas(); renderCasas();
  } catch(err){ toast('Error: '+err.message,'error'); }
}

async function eliminarCasa(id){
  if(!confirm('Eliminar esta casa de apuestas?')) return;
  try {
    await apiFetch(`/api/casas/${id}`,{method:'DELETE'});
    toast('Casa eliminada','info');
    await loadCasas(); renderCasas();
  } catch(err){ toast('Error: '+err.message,'error'); }
}

function renderAll(){
  renderDashboard();
  const sec=document.querySelector('.section.active');
  if(sec && sec.id==='historial') renderHistorial();
  if(sec && sec.id==='resumenes'){ renderSemanal(); renderMensual(); renderAnual(); }
  if(sec && sec.id==='casas')    renderCasas();
}

// Eventos globales
$('fab-new').addEventListener('click', abrirNueva);
$('btn-nueva-casa').addEventListener('click', abrirNuevaCasa);
$('btn-guardar-apuesta').addEventListener('click', saveApuesta);
$('btn-gano-soft').addEventListener('click',  ()=>registrarResultado('gano_soft'));
$('btn-gano-sharp').addEventListener('click', ()=>registrarResultado('gano_sharp'));
$('btn-reset-resultado').addEventListener('click', ()=>registrarResultado('pendiente'));
$('btn-confirmar-eliminar').addEventListener('click', eliminarApuesta);
$('form-casa').addEventListener('submit', saveCasa);

// Init
(async()=>{
  try {
    await Promise.all([loadApuestas(), loadCasas()]);
    renderAll();
  } catch(e){ console.error('Init error:',e); }
})();
