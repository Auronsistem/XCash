import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://ldpuldkxqddgltymnyzo.supabase.co';
const SUPABASE_KEY = 'sb_publishable_b00djy5Gg358ITYlJpUvuA_kwr_-dTJ';
const db = createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = (id) => document.getElementById(id);
const state = { user:null, view:'comparator', currency:'ALL', transactions:[], budgets:[], goals:[], cards:[], priceSearches:[], priceResults:[], priceQuery:'', priceLoading:false, priceError:'', signup:false };
const currencyNames = {PEN:'Soles',USD:'Dólares',EUR:'Euros',MXN:'Pesos MXN',COP:'Pesos COP',CLP:'Pesos CLP',ARS:'Pesos ARS',BRL:'Reales',GBP:'Libras'};
const fmt = (amount,currency) => new Intl.NumberFormat('es-PE',{style:'currency',currency,maximumFractionDigits:2}).format(Number(amount||0));
const dateLabel = (d) => new Date(d+'T12:00:00').toLocaleDateString('es-PE',{day:'2-digit',month:'short',year:'numeric'});
const safe = (s='') => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(message){$('toast').textContent=message;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),2400)}
function filtered(list){return state.currency==='ALL'?list:list.filter(x=>x.currency===state.currency)}
function authMessage(text,isError=false){$('auth-message').textContent=text;$('auth-message').style.color=isError?'#ff9ba1':'var(--green)'}
function hideStartupSplash(){const splash=$('banano-loader');if(splash&&!splash.dataset.closing){splash.dataset.closing='1';splash.classList.add('banano-loader-hidden');setTimeout(()=>splash.remove(),700);}}
// Seguro de salida: el splash nunca debe bloquear la aplicación si la red tarda.
const startupFailsafe=setTimeout(hideStartupSplash,8000);
function showAuth(){ hideStartupSplash();$('auth-screen').classList.remove('hidden');$('app').classList.add('hidden'); }

let xcashPresenceTimer = null;
let xcashPresenceSessionId = null;
function getXcashPresenceSessionId() {
  try {
    let id = sessionStorage.getItem("xcash-presence-session");
    if (!id) { id = crypto.randomUUID(); sessionStorage.setItem("xcash-presence-session", id); }
    return id;
  } catch (_) { return crypto.randomUUID(); }
}
async function sendXcashPresence() {
  if (!state.user) return;
  const { data: { session } } = await db.auth.getSession();
  if (!session?.access_token) return;
  const displayName = state.user.user_metadata?.display_name || state.user.user_metadata?.username || "Usuario";
  const { error } = await db.from("app_presence").upsert({
    app_id: "xcash",
    session_id: xcashPresenceSessionId,
    user_id: state.user.id,
    display_name: String(displayName).slice(0, 80),
    last_seen: new Date().toISOString()
  }, { onConflict: "app_id,session_id" });
  if (error) console.warn("XCASH: no se pudo actualizar la presencia:", error.message);
}
function startXcashPresence() {
  if (!state.user) return;
  xcashPresenceSessionId = getXcashPresenceSessionId();
  if (xcashPresenceTimer) clearInterval(xcashPresenceTimer);
  void sendXcashPresence();
  xcashPresenceTimer = setInterval(() => void sendXcashPresence(), 30000);
}
async function stopXcashPresence() {
  if (xcashPresenceTimer) clearInterval(xcashPresenceTimer);
  xcashPresenceTimer = null;
  const userId = state.user?.id;
  if (userId && xcashPresenceSessionId) {
    const { error } = await db.from("app_presence").delete()
      .eq("app_id", "xcash").eq("session_id", xcashPresenceSessionId).eq("user_id", userId);
    if (error) console.warn("XCASH: no se pudo cerrar la presencia:", error.message);
  }
  xcashPresenceSessionId = null;
  try { sessionStorage.removeItem("xcash-presence-session"); } catch (_) {}
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && state.user) void sendXcashPresence();
});

function showApp(){ hideStartupSplash();$('auth-screen').classList.add('hidden');$('app').classList.remove('hidden');$('user-email').textContent=state.user.user_metadata?.username||state.user.user_metadata?.display_name||'Mi cuenta';document.querySelectorAll('.nav-item').forEach(x=>x.classList.toggle('active',x.dataset.view===state.view));render();startXcashPresence(); }
let signupStep = 1;
function showSignupStep(step){
  signupStep=step;
  document.querySelectorAll('.signup-step').forEach(el=>el.classList.toggle('hidden',Number(el.dataset.step)!==step));
  $('auth-login-fields').classList.add('hidden');
  $('auth-submit').classList.add('hidden');
  $('auth-toggle').textContent='Ya tengo cuenta · Iniciar sesión';
}
function showLoginForm(){
  state.signup=false;
  document.querySelectorAll('.signup-step').forEach(el=>el.classList.add('hidden'));
  $('auth-login-fields').classList.remove('hidden');
  $('auth-submit').classList.remove('hidden');
  $('auth-submit').textContent='Iniciar sesión';
  $('auth-toggle').textContent='¿No tienes cuenta? Crear una';
  authMessage('');
}
$('auth-toggle').addEventListener('click',()=>{
  state.signup=!state.signup;
  if(state.signup){showSignupStep(1);authMessage('');}
  else showLoginForm();
});
$('signup-next').addEventListener('click',()=>{
  const first=$('signup-first-name').value.trim();
  if(!first){authMessage('Escribe tus nombres.',true);return;}
  if(first.length>50||$('signup-surname').value.trim().length>50){authMessage('Los nombres y apellidos admiten hasta 50 caracteres.',true);return;}
  showSignupStep(2);authMessage('');
});
$('signup-back').addEventListener('click',()=>{showSignupStep(1);authMessage('');});
$('signup-next-birth').addEventListener('click',()=>{
  const birth=$('signup-birth').value;
  if(!birth){authMessage('Selecciona tu fecha de nacimiento.',true);return;}
  const d=new Date(birth+'T00:00:00');
  const cutoff=new Date();cutoff.setHours(0,0,0,0);cutoff.setFullYear(cutoff.getFullYear()-16);
  if(Number.isNaN(d.getTime())||d>cutoff){authMessage('XCash está disponible para personas de 16 años o más.',true);return;}
  showSignupStep(3);authMessage('');
});
$('signup-back-birth').addEventListener('click',()=>{showSignupStep(2);authMessage('');});
$('auth-form').addEventListener('submit',async e=>{
  e.preventDefault();
  if(state.signup)return;
  const username=$('auth-username').value.trim(),password=$('auth-password').value;
  $('auth-submit').disabled=true;authMessage('Iniciando sesión…');
  try{
    const {data,error}=await db.functions.invoke('xcash-auth',{body:{action:'login',username,password}});
    if(error)throw error;
    if(data?.error)throw new Error(data.error);
    const {data:sessionData,error:sessionError}=await db.auth.setSession({access_token:data.session.access_token,refresh_token:data.session.refresh_token});
    if(sessionError)throw sessionError;
    const {data:updated}=await db.auth.updateUser({data:{username}});state.user=updated?.user||sessionData.user;await loadData();showApp();
  }catch(err){authMessage(err.message||'No se pudo iniciar sesión.',true);}
  finally{$('auth-submit').disabled=false;}
});
$('signup-create').addEventListener('click',async()=>{
  const username=$('signup-username').value.trim(),password=$('signup-password').value;
  if(!/^[a-zA-Z0-9_.]{3,20}$/.test(username)){authMessage('El usuario debe tener entre 3 y 20 caracteres: letras, números, punto o guion bajo.',true);return;}
  if(password.length<8){authMessage('La contraseña debe tener al menos 8 caracteres.',true);return;}
  $('signup-create').disabled=true;authMessage('Creando tu cuenta…');
  try{
    const {data,error}=await db.functions.invoke('xcash-auth',{body:{
      action:'register',first_name:$('signup-first-name').value.trim(),
      surname:$('signup-surname').value.trim(),birth_date:$('signup-birth').value,
      username,password
    }});
    if(error)throw error;
    if(data?.error)throw new Error(data.error);
    const {data:sessionData,error:sessionError}=await db.auth.setSession({access_token:data.session.access_token,refresh_token:data.session.refresh_token});
    if(sessionError)throw sessionError;
    const {data:updated}=await db.auth.updateUser({data:{username}});state.user=updated?.user||sessionData.user;await loadData();showApp();
  }catch(err){authMessage(err.message||'No se pudo crear la cuenta.',true);}
  finally{$('signup-create').disabled=false;}
});
$('logout').addEventListener('click',async()=>{await stopXcashPresence();await db.auth.signOut();state.user=null;state.signup=false;showLoginForm();showAuth();});
$('currency-filter').addEventListener('change',e=>{state.currency=e.target.value;render();});
document.querySelectorAll('.nav-item').forEach(b=>b.addEventListener('click',()=>{state.view=b.dataset.view;document.querySelectorAll('.nav-item').forEach(x=>x.classList.toggle('active',x===b));render();}));
async function loadData(){if(!state.user)return;const [t,b,g,h,k]=await Promise.all([db.from('transactions').select('*').order('occurred_at',{ascending:false}).limit(100),db.from('budgets').select('*').order('created_at',{ascending:false}),db.from('savings_goals').select('*').order('created_at',{ascending:false}),db.from('xcash_price_searches').select('*').order('created_at',{ascending:false}).limit(40),db.from('xcash_cards').select('*').order('created_at',{ascending:false})]);if(t.error||b.error||g.error||h.error||k.error)throw (t.error||b.error||g.error||h.error||k.error);state.transactions=t.data||[];state.budgets=b.data||[];state.goals=g.data||[];state.priceSearches=h.data||[];state.cards=k.data||[];}
function totals(list){const map={};for(const x of list){map[x.currency]??={income:0,expense:0};map[x.currency][x.kind]+=Number(x.amount)}return map}
function moneyCards(map){const entries=Object.entries(map);return entries.length?'<div class="grid currency-cards">'+entries.map(([c,v])=>'<div class="currency-card"><small>'+safe(c)+' · '+safe(currencyNames[c]||c)+'</small><strong>'+fmt(v.income-v.expense,c)+'</strong><small>Balance neto</small></div>').join('')+'</div>':'<div class="empty">Añade tu primer movimiento para ver tu balance.</div>'}
function recentRows(list){return list.length?'<div class="rows">'+list.slice(0,6).map(x=>'<div class="row-item"><div><div class="row-title">'+safe(x.description||x.category)+'</div><div class="row-sub">'+safe(x.category)+' · '+dateLabel(x.occurred_at)+'</div></div><div class="amount '+x.kind+'">'+(x.kind==='income'?'+':'−')+fmt(x.amount,x.currency)+'</div></div>').join('')+'</div>':'<div class="empty">Todavía no hay movimientos.</div>'}
function overview(){const list=filtered(state.transactions),sum=totals(list),all=Object.values(sum).reduce((a,v)=>({income:a.income+v.income,expense:a.expense+v.expense}),{income:0,expense:0});const cardBalances=totals(state.cards.map(c=>({currency:c.currency,kind:'income',amount:c.current_balance})));const cardList=state.currency==='ALL'?state.cards:state.cards.filter(c=>c.currency===state.currency);const monthNow=new Date();const monthCardExpenses=state.transactions.filter(t=>t.kind==='expense'&&t.card_id&&new Date(t.occurred_at+'T12:00:00').getMonth()===monthNow.getMonth()&&new Date(t.occurred_at+'T12:00:00').getFullYear()===monthNow.getFullYear()&&(state.currency==='ALL'||t.currency===state.currency));const spentCard=monthCardExpenses.reduce((n,t)=>n+Number(t.amount),0);const currency=state.currency==='ALL'?'PEN':state.currency;const shown=state.currency==='ALL'?'Vista total (montos agrupados por moneda)':'Moneda seleccionada: '+currency;return '<div class="grid stats-grid"><div class="stat-card"><small>Ingresos registrados</small><strong class="income">'+(state.currency==='ALL'?fmt(all.income,'PEN')+'*':fmt(all.income,currency))+'</strong><div class="sub">'+shown+'</div></div><div class="stat-card"><small>Gastos registrados</small><strong class="expense">'+(state.currency==='ALL'?fmt(all.expense,'PEN')+'*':fmt(all.expense,currency))+'</strong><div class="sub">Suma de movimientos</div></div><div class="stat-card"><small>Movimientos</small><strong>'+list.length+'</strong><div class="sub">Últimos 100 registros</div></div></div><div class="section-head"><h2>Saldo de tarjetas</h2><span class="tiny muted">'+cardList.length+' tarjetas</span></div>'+moneyCards(cardBalances)+'<div class="grid stats-grid" style="margin-top:14px"><div class="stat-card"><small>Gastado con tarjeta este mes</small><strong class="expense">'+(state.currency==='ALL'?'Ver por moneda abajo':fmt(spentCard,currency))+'</strong><div class="sub">'+monthCardExpenses.length+' compras vinculadas</div></div></div><div class="section-head"><h2>Balance por moneda</h2></div>'+moneyCards(sum)+'<div class="grid content-grid" style="margin-top:18px"><section class="panel"><h3>Movimientos recientes</h3>'+recentRows(list)+'</section><section class="panel"><h3>Metas de ahorro</h3>'+goalPreview()+'</section></div><p class="tiny muted">Los saldos de tarjetas son los registrados en XCash y se actualizan con tus movimientos vinculados. No son consultas bancarias en tiempo real.</p><p class="tiny muted">* En “Todas las monedas”, cada moneda se muestra por separado; no se convierten divisas.</p>'}
function transactionForm(){return '<section class="form-card"><h3>Registrar movimiento o compra</h3><form id="transaction-form" class="form-grid"><div class="field"><label>Tipo</label><select name="kind"><option value="expense">Gasto / compra</option><option value="income">Ingreso</option></select></div><div class="field"><label>Importe</label><input name="amount" type="number" min="0.01" step="0.01" placeholder="0.00" required /></div><div class="field"><label>Moneda</label><select name="currency">'+currencyOptions()+'</select></div><div class="field"><label>Categoría</label><select name="category"><option>Comida</option><option>Transporte</option><option>Compras</option><option>Servicios</option><option>Estudios</option><option>Salud</option><option>Entretenimiento</option><option>Salario</option><option>Negocio</option><option>Otros</option></select></div><div class="field"><label>Fecha</label><input name="occurred_at" type="date" value="'+new Date().toISOString().slice(0,10)+'" required /></div><div class="field"><label>Descripción</label><input name="description" maxlength="120" placeholder="Ej. Almuerzo, pago, venta…" /></div><div class="field"><label>Tarjeta (opcional)</label><select name="card_id"><option value="">Sin tarjeta</option>'+state.cards.map(c=>'<option value="'+c.id+'">'+safe(c.name)+' · '+fmt(c.current_balance,c.currency)+'</option>').join('')+'</select></div><div class="field full form-actions"><button class="primary">Guardar movimiento</button></div></form></section>'}
function currencyOptions(){return Object.entries(currencyNames).map(([c,n])=>'<option value="'+c+'" '+(c==='PEN'?'selected':'')+'>'+c+' · '+n+'</option>').join('')}
function transactionsView(){return transactionForm()+'<div class="section-head"><h2>Historial</h2></div><section class="panel">'+recentRows(filtered(state.transactions))+'</section>'}
function budgetForm(){return '<section class="form-card"><h3>Crear presupuesto</h3><form id="budget-form" class="form-grid"><div class="field"><label>Nombre</label><input name="name" maxlength="60" placeholder="Ej. Gastos de comida" required /></div><div class="field"><label>Categoría</label><select name="category"><option>General</option><option>Comida</option><option>Transporte</option><option>Compras</option><option>Servicios</option><option>Entretenimiento</option><option>Otros</option></select></div><div class="field"><label>Límite</label><input name="limit_amount" type="number" min="0.01" step="0.01" required /></div><div class="field"><label>Moneda</label><select name="currency">'+currencyOptions()+'</select></div><div class="field"><label>Periodo</label><select name="period"><option value="monthly">Mensual</option><option value="weekly">Semanal</option><option value="yearly">Anual</option></select></div><div class="field full form-actions"><button class="primary">Guardar presupuesto</button></div></form></section>'}
function budgetsView(){const cards=filtered(state.budgets);return budgetForm()+'<div class="section-head"><h2>Tus presupuestos</h2></div><div class="grid list-grid">'+(cards.length?cards.map(b=>{const spent=state.transactions.filter(t=>t.kind==='expense'&&t.currency===b.currency&&t.category===b.category).reduce((s,t)=>s+Number(t.amount),0);const pct=Math.min(100,spent/Number(b.limit_amount)*100);return '<article class="list-card"><div class="goal-top"><strong>'+safe(b.name)+'</strong><button class="delete-btn" data-delete="budget" data-id="'+b.id+'">Eliminar</button></div><p class="goal-meta">'+safe(b.category)+' · '+(b.period==='monthly'?'Mensual':b.period==='weekly'?'Semanal':'Anual')+'</p><div class="progress"><span style="width:'+pct+'%"></span></div><div class="goal-top"><span class="goal-meta">'+fmt(spent,b.currency)+' gastados</span><strong>'+fmt(b.limit_amount,b.currency)+'</strong></div></article>'}).join(''):'<div class="empty">Todavía no tienes presupuestos.</div>')+'</div>'}
function goalForm(){return '<section class="form-card"><h3>Nueva meta de ahorro</h3><form id="goal-form" class="form-grid"><div class="field"><label>Nombre de la meta</label><input name="name" maxlength="60" placeholder="Ej. Mi laptop" required /></div><div class="field"><label>Objetivo</label><input name="target_amount" type="number" min="0.01" step="0.01" required /></div><div class="field"><label>Ya ahorré</label><input name="saved_amount" type="number" min="0" step="0.01" value="0" /></div><div class="field"><label>Moneda</label><select name="currency">'+currencyOptions()+'</select></div><div class="field"><label>Fecha objetivo (opcional)</label><input name="target_date" type="date" /></div><div class="field full form-actions"><button class="primary">Crear meta</button></div></form></section>'}
function goalPreview(){return state.goals.length?'<div class="rows">'+state.goals.slice(0,3).map(g=>'<div class="row-item"><div><div class="row-title">'+safe(g.name)+'</div><div class="row-sub">'+fmt(g.saved_amount,g.currency)+' de '+fmt(g.target_amount,g.currency)+'</div></div><strong class="amount">'+Math.min(100,Math.round(g.saved_amount/g.target_amount*100))+'%</strong></div>').join('')+'</div>':'<div class="empty">Crea una meta para empezar a ahorrar.</div>'}
function cardForm(){return '<section class="form-card"><h3>Conexión bancaria segura</h3><p class="muted tiny">La conexión automática con BBVA o BCP aún no está habilitada en XCash. Para activarla se necesita un proveedor de conexión bancaria autorizado y la aprobación del banco. XCash no te pedirá el número completo de tarjeta, CVV, contraseña ni códigos bancarios.</p><div class="form-actions"><button type="button" class="primary" id="bank-connect-info">Consultar estado de conexión</button></div><p class="tiny muted" id="bank-connect-status" aria-live="polite">Estado: pendiente de autorización bancaria. Los saldos reales todavía no se consultan.</p></section><section class="form-card"><h3>Seguimiento manual de tarjeta</h3><p class="muted tiny">Puedes registrar una referencia con el banco y los últimos 4 dígitos. El saldo se calcula con los movimientos que registres en XCash; no es un saldo bancario en tiempo real. Nunca introduzcas el número completo, CVV, claves ni códigos.</p><form id="card-form" class="form-grid"><div class="field"><label>Banco</label><select name="bank"><option value="BBVA">BBVA</option><option value="BCP">BCP</option><option value="Otro">Otro banco</option></select></div><div class="field"><label>Nombre de la tarjeta</label><input name="name" maxlength="40" placeholder="Ej. Débito" required></div><div class="field"><label>Últimos 4 dígitos</label><input name="last4" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" placeholder="4821" required></div><div class="field"><label>Saldo inicial conocido (S/)</label><input name="initial_balance" type="number" min="0" step="0.01" value="0" required></div><div class="field"><label>Moneda</label><select name="currency">'+currencyOptions()+'</select></div><div class="field full form-actions"><button class="primary">Añadir tarjeta</button></div></form></section>'}
function cardsView(){const cards=state.cards;const now=new Date();const month=now.getMonth(),year=now.getFullYear();const expenses=state.transactions.filter(t=>t.kind==='expense'&&t.card_id&&new Date(t.occurred_at+'T12:00:00').getMonth()===month&&new Date(t.occurred_at+'T12:00:00').getFullYear()===year);const spentBy={};expenses.forEach(t=>{spentBy[t.currency]=(spentBy[t.currency]||0)+Number(t.amount)});const summary=Object.entries(spentBy).map(([c,v])=>'<div class="stat-card"><small>Gastado este mes · '+c+'</small><strong class="expense">'+fmt(v,c)+'</strong><div class="sub">'+expenses.filter(t=>t.currency===c).length+' compras registradas</div></div>').join('');return cardForm()+'<div class="section-head"><h2>Mis tarjetas</h2><span class="tiny muted">'+cards.length+' registradas</span></div><div class="grid list-grid">'+(cards.length?cards.map(c=>'<article class="list-card card-account"><div class="goal-top"><strong>'+safe(c.name)+'</strong><span class="tiny muted">'+(c.last4?'•••• '+safe(c.last4):'Seguimiento manual')+'</span></div><div class="card-balance">'+fmt(c.current_balance,c.currency)+'</div><p class="goal-meta">Saldo registrado · '+safe(c.currency)+'</p><p class="tiny muted">Saldo inicial: '+fmt(c.initial_balance,c.currency)+' · Compras vinculadas descuentan automáticamente.</p></article>').join(''):'<div class="empty">Todavía no has agregado tarjetas.</div>')+'</div><div class="section-head"><h2>Gastos y compras de este mes</h2></div><div class="grid stats-grid">'+(summary||'<div class="empty">Aún no hay compras vinculadas a una tarjeta este mes.</div>')+'</div><div class="section-head"><h2>Compras con tarjeta</h2></div><section class="panel">'+recentRows(state.transactions.filter(t=>t.kind==='expense'&&t.card_id))+'</section><p class="tiny muted">El saldo mostrado es un cálculo de XCash a partir del saldo inicial y los movimientos que registres. No representa el saldo bancario en tiempo real.</p>'}
function goalsView(){return goalForm()+'<div class="section-head"><h2>Tus metas</h2></div><div class="grid list-grid">'+(filtered(state.goals).length?filtered(state.goals).map(g=>{const pct=Math.min(100,Number(g.saved_amount)/Number(g.target_amount)*100);return '<article class="list-card"><div class="goal-top"><strong>'+safe(g.name)+'</strong><button class="delete-btn" data-delete="goal" data-id="'+g.id+'">Eliminar</button></div><p class="goal-meta">'+(g.target_date?'Objetivo: '+dateLabel(g.target_date):'Sin fecha límite')+'</p><div class="progress"><span style="width:'+pct+'%"></span></div><div class="goal-top"><span class="goal-meta">'+fmt(g.saved_amount,g.currency)+' ahorrados</span><strong>'+Math.round(pct)+'%</strong></div><p class="goal-meta">Meta: '+fmt(g.target_amount,g.currency)+'</p><form class="contribute-form" data-id="'+g.id+'" style="display:flex;gap:8px;margin-top:12px"><input name="add" type="number" min="0.01" step="0.01" placeholder="Aportar" required style="min-width:0;width:100%;background:#0b1422;color:white;border:1px solid var(--line);border-radius:9px;padding:9px"><button class="primary" style="padding:9px 12px">Sumar</button></form></article>'}).join(''):'<div class="empty">Todavía no tienes metas de ahorro.</div>')+'</div>'}

const storeSearches = [
  ['Falabella','https://www.falabella.com.pe/falabella-pe/search?Ntt='],
  ['Ripley','https://simple.ripley.com.pe/search/'],
  ['Oechsle','https://www.oechsle.pe/catalogsearch/result/?q='],
  ['Plaza Vea','https://www.plazavea.com.pe/search/?_query='],
  ['Promart','https://www.promart.pe/search/?text='],
  ['Sodimac','https://www.sodimac.com.pe/sodimac-pe/search?Ntt='],
  ['Hiraoka','https://hiraoka.com.pe/catalogsearch/result/?q='],
  ['Coolbox','https://www.coolbox.pe/search?query='],
  ['Amazon','https://www.amazon.com/s?k='],
  ['AliExpress','https://www.aliexpress.com/w/wholesale-'],
  ['Temu','https://www.temu.com/search_result.html?search_key='],
  ['eBay','https://www.ebay.com/sch/i.html?_nkw='],
  ['Google Shopping','https://www.google.com/search?tbm=shop&q='],
  ['Bing Shopping','https://www.bing.com/shop?q=']
];
function renderPriceOffers(){
  const offers=state.priceResults.slice(0,3);
  if(!offers.length)return '<div class="empty">Busca un producto para comparar precios disponibles.</div>';
  return '<div class="price-results">'+offers.map((p,i)=>{
    const currency=p.currency_id||'PEN';
    const price=Number(p.price||0);
    const original=Number(p.original_price||0);
    const hasDiscount=original>price&&price>0;
    const saving=hasDiscount?original-price:0;
    const percent=hasDiscount?Math.round(saving/original*100):0;
    const seller=p.seller?.nickname||p.store_name||'Mercado Libre Perú';
    return '<article class="price-card offer-card">'+(p.thumbnail?'<img src="'+safe(p.thumbnail.replace(/^http:/,'https:'))+'" alt="'+safe(p.title)+'" loading="lazy">':'<div class="price-image-placeholder">X$</div>')+'<div class="price-info"><span class="offer-rank">OFERTA '+(i+1)+'</span><strong>'+safe(p.title)+'</strong><div class="price-store">Tienda / vendedor: '+safe(seller)+'</div><div class="price-value">'+fmt(price,currency)+'</div>'+(hasDiscount?'<div class="original-price">Precio original: <s>'+fmt(original,currency)+'</s></div><div class="saving-line">Ahorras '+fmt(saving,currency)+' · '+percent+'% menos</div>':'<div class="price-meta">Precio original no publicado; ahorro no disponible.</div>')+'<div class="price-meta">'+(p.shipping?.free_shipping?'Envío gratis · ':'')+(p.available_quantity!=null?'Stock informado: '+p.available_quantity:'Disponibilidad por confirmar')+'</div><a class="offer-button" href="'+safe(p.permalink||'#')+'" target="_blank" rel="noopener noreferrer">Ver oferta ↗</a></div></article>';
  }).join('')+'</div>';
}

function renderStoreSearchCards(){
  const q=state.priceQuery.trim();
  return '<div class="store-grid">'+storeSearches.map(([name,url])=>{
    const href=url+encodeURIComponent(q);
    return '<a class="store-link" href="'+href+'" target="_blank" rel="noopener noreferrer"><span><strong>'+safe(name)+'</strong><small class="store-caption">'+(q?'Buscar «'+safe(q)+'»':'Abrir buscador')+'</small></span><span>↗</span></a>';
  }).join('')+'</div>';
}
function comparatorView(){
  const history=state.priceSearches.length?'<div class="price-history">'+state.priceSearches.map(x=>'<button class="history-chip" data-repeat-search="'+safe(x.query)+'">'+safe(x.query)+' <small>'+new Date(x.created_at).toLocaleDateString('es-PE')+'</small></button>').join('')+'</div>':'<p class="muted tiny">Tus búsquedas aparecerán aquí.</p>';
  const results=state.priceLoading?'<div class="empty">Consultando fuentes disponibles…</div>':state.priceError?'<div class="empty">'+safe(state.priceError)+(state.priceQuery?'<p><a href="https://listado.mercadolibre.com.pe/'+encodeURIComponent(state.priceQuery).replace(/%20/g,'-')+'" target="_blank" rel="noopener noreferrer">Abrir búsqueda en Mercado Libre ↗</a></p>':'')+'</div>':state.priceResults.length?renderPriceOffers():'<div class="empty">Aún no hay ofertas automáticas. Escribe un producto para iniciar la búsqueda.</div>';
  return '<section class="form-card comparator-hero"><p class="eyebrow">BUSCADOR MULTITIENDA · XCASH</p><h2>XCash Search</h2><p class="muted">Una sola búsqueda para encontrar el producto en distintas tiendas y comparar las ofertas disponibles.</p><form id="price-search-form" class="price-search-form"><input name="query" minlength="2" maxlength="120" value="'+safe(state.priceQuery)+'" placeholder="¿Qué producto quieres encontrar?" required><button class="primary" '+(state.priceLoading?'disabled':'')+'>Buscar en tiendas</button></form><div class="tiny muted">XCash reúne los accesos de búsqueda y muestra precios automáticos solo cuando una fuente autorizada los proporciona. No inventamos precios ni descuentos.</div></section><div class="section-head"><h2>Tiendas para esta búsqueda</h2><span class="tiny muted">'+storeSearches.length+' buscadores</span></div>'+renderStoreSearchCards()+'<div class="section-head"><h2>Ofertas automáticas disponibles</h2><span class="tiny muted">Precios verificados por la fuente</span></div>'+results+'<div class="section-head"><h2>Historial de búsquedas</h2></div><section class="panel">'+history+'</section>';
}

async function runPriceSearch(query){
  const q=String(query||'').trim();
  if(q.length<2){state.priceError='Escribe al menos 2 caracteres para buscar.';render();return;}
  state.priceQuery=q;state.priceLoading=true;state.priceError='';state.priceResults=[];render();
  const searchButton=$('price-search-form')?.querySelector('button');
  if(searchButton){searchButton.disabled=true;searchButton.textContent='Buscando…';}
  // El historial se guarda en segundo plano: un problema al guardar no debe bloquear la búsqueda.
  db.from('xcash_price_searches').insert({user_id:state.user.id,query:q})
    .then(async saved=>{
      if(saved.error)throw saved.error;
      const h=await db.from('xcash_price_searches').select('*').order('created_at',{ascending:false}).limit(40);
      if(h.error)throw h.error;
      state.priceSearches=h.data||[];
      if(state.view==='comparator'&&!state.priceLoading)render();
    })
    .catch(err=>console.warn('No se pudo guardar el historial:',err));
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),15000);
  try{
    const response=await fetch('/api/ml-search?q='+encodeURIComponent(q),{
      headers:{'Accept':'application/json'},signal:controller.signal,cache:'no-store'
    });
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data.error||'La tienda respondió con un error ('+response.status+').');
    state.priceResults=(Array.isArray(data.results)?data.results:[]).filter(p=>Number(p.price)>0).sort((a,b)=>Number(a.price)-Number(b.price));
    if(data.warning)state.priceError=data.warning;
    else if(!state.priceResults.length)state.priceError='La búsqueda terminó, pero la fuente no devolvió ofertas automáticas. Puedes abrir cualquiera de las tiendas de arriba para consultar el producto.';
  }catch(e){
    state.priceError=e.name==='AbortError'
      ?'La búsqueda tardó demasiado y se canceló. Comprueba tu conexión e inténtalo otra vez.'
      :(e.message||'No se pudo completar la búsqueda. Comprueba tu conexión e inténtalo de nuevo.');
  }finally{
    clearTimeout(timeout);
    state.priceLoading=false;
    render();
  }
}

function render(){const root=$('view-root');const titles={overview:'Resumen',transactions:'Movimientos',budgets:'Presupuestos',goals:'Metas de ahorro',cards:'Tarjetas',comparator:'XCash Search'};$('page-title').textContent=titles[state.view];root.innerHTML=({overview,transactions:transactionsView,budgets:budgetsView,goals:goalsView,cards:cardsView,comparator:comparatorView})[state.view]();wireForms();}
function wireForms(){
const bankInfo=$('bank-connect-info');if(bankInfo)bankInfo.addEventListener('click',()=>{const status=$('bank-connect-status');if(status)status.textContent='Conexión pendiente: falta la aprobación de BBVA/BCP y la integración con un proveedor autorizado. No escribas aquí datos bancarios.';});
const cf=$('card-form');if(cf)cf.addEventListener('submit',async e=>{e.preventDefault();const p=Object.fromEntries(new FormData(cf));const bank=p.bank;p.name=bank+' · '+p.name.trim();delete p.bank;p.user_id=state.user.id;p.initial_balance=Number(p.initial_balance);p.current_balance=p.initial_balance;p.last4=String(p.last4||'').replace(/\\D/g,'').slice(-4);if(p.last4.length!==4){toast('Escribe solo los últimos 4 dígitos.');return}const {error}=await db.from('xcash_cards').insert(p);if(error){toast(error.message);return}await loadData();render();toast('Tarjeta añadida. Ya puedes vincularle movimientos.');});
const ps=$('price-search-form');if(ps)ps.addEventListener('submit',e=>{e.preventDefault();runPriceSearch(new FormData(ps).get('query'));});
document.querySelectorAll('[data-repeat-search]').forEach(b=>b.addEventListener('click',()=>runPriceSearch(b.dataset.repeatSearch)));
const tf=$('transaction-form');if(tf)tf.addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(tf);const payload=Object.fromEntries(f);payload.amount=Number(payload.amount);payload.user_id=state.user.id;payload.card_id=payload.card_id||null;const {error}=await db.from('transactions').insert(payload);if(error){toast(error.message);return}await loadData();render();toast('Movimiento guardado');});
const bf=$('budget-form');if(bf)bf.addEventListener('submit',async e=>{e.preventDefault();const p=Object.fromEntries(new FormData(bf));p.limit_amount=Number(p.limit_amount);p.user_id=state.user.id;const {error}=await db.from('budgets').insert(p);if(error){toast(error.message);return}await loadData();render();toast('Presupuesto creado');});
const gf=$('goal-form');if(gf)gf.addEventListener('submit',async e=>{e.preventDefault();const p=Object.fromEntries(new FormData(gf));p.target_amount=Number(p.target_amount);p.saved_amount=Number(p.saved_amount||0);p.target_date=p.target_date||null;p.user_id=state.user.id;const {error}=await db.from('savings_goals').insert(p);if(error){toast(error.message);return}await loadData();render();toast('Meta creada');});
document.querySelectorAll('[data-delete]').forEach(b=>b.addEventListener('click',async()=>{const table=b.dataset.delete==='goal'?'savings_goals':'budgets';const {error}=await db.from(table).delete().eq('id',b.dataset.id);if(error){toast(error.message);return}await loadData();render();toast('Eliminado');}));
document.querySelectorAll('.contribute-form').forEach(form=>form.addEventListener('submit',async e=>{e.preventDefault();const g=state.goals.find(x=>x.id===form.dataset.id);const add=Number(new FormData(form).get('add'));if(!g||add<=0)return;const {error}=await db.from('savings_goals').update({saved_amount:Number(g.saved_amount)+add}).eq('id',g.id);if(error){toast(error.message);return}await loadData();render();toast('Aporte registrado');}));}
db.auth.onAuthStateChange(async(_event,session)=>{if(session?.user&&!state.user){state.user=session.user;try{await loadData();showApp()}catch(e){toast(e.message)}}else if(!session){void stopXcashPresence();state.user=null;state.signup=false;showLoginForm();showAuth()}});
const {data:{session}}=await db.auth.getSession();if(session?.user){state.user=session.user;try{await loadData();showApp()}catch(e){showAuth();authMessage(e.message,true)}}else showAuth();
clearTimeout(startupFailsafe);
if('serviceWorker' in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));}