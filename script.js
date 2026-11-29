// === NAVIGATION ===
const navToggle = document.getElementById('navToggle');
const navLinksEl = document.querySelector('.nav-links');
navToggle?.addEventListener('click', () => navLinksEl.classList.toggle('open'));
document.querySelectorAll('.nav-link').forEach(l => l.addEventListener('click', () => navLinksEl.classList.remove('open')));

// === TAB SWITCHING ===
function switchTab(tab) {
    document.querySelectorAll('.tab[data-tab]').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.dataset.view === tab));
    if (tab === 'convert') syncConverterValue();
}
document.querySelectorAll('.tab[data-tab]').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));
document.querySelectorAll('[data-nav-tab]').forEach(l => l.addEventListener('click', () => switchTab(l.dataset.navTab)));

// === SAFE EXPRESSION EVALUATOR ===
function safeCalc(expr) {
    const s = String(expr).replace(/\s/g, '');
    if (!s || !/^(?:[0-9+\-*/.()]|[eE](?=[+-]?\d))+$/.test(s)) throw new Error('invalid');
    const r = new Function('"use strict";return(' + s + ')')();
    if (typeof r !== 'number') throw new Error('not a number');
    return r;
}

function fmtNum(n) {
    if (n === Infinity) return '∞';
    if (n === -Infinity) return '-∞';
    if (!isFinite(n)) throw new Error('NaN');
    return parseFloat(n.toPrecision(12)).toString();
}

// === CALCULATOR STATE ===
let expr = '0', isNew = true, lastVal = null;

const calcDisplayEl = document.getElementById('calcDisplay');
const calcPreviewEl = document.getElementById('calcPreview');
const copyCalcBtn   = document.getElementById('copyCalcBtn');

function renderCalc() {
    calcDisplayEl.textContent = expr.replace(/\*/g, '×').replace(/\//g, '÷');
    try {
        const r = safeCalc(expr);
        calcPreviewEl.textContent = '= ' + fmtNum(r);
        calcPreviewEl.classList.remove('error');
    } catch {
        calcPreviewEl.textContent = '';
        calcPreviewEl.classList.remove('error');
    }
}

function calcDo(val, act) {
    if (act === 'clear') {
        expr = '0'; isNew = true; lastVal = null;

    } else if (act === 'backspace') {
        if (isNew) { expr = '0'; isNew = false; renderCalc(); return; }
        expr = expr.length > 1 ? expr.slice(0, -1) : '0';

    } else if (act === 'equals') {
        try {
            const r = safeCalc(expr);
            const result = fmtNum(r);
            saveCalcHistory(expr, result);
            lastVal = r;
            expr = result;
            isNew = true;
        } catch {
            calcPreviewEl.textContent = 'Erreur';
            calcPreviewEl.classList.add('error');
            return;
        }

    } else if (act === 'sqrt') {
        try {
            const r = safeCalc(expr);
            if (r < 0) { calcPreviewEl.textContent = 'Domaine invalide'; calcPreviewEl.classList.add('error'); return; }
            lastVal = Math.sqrt(r);
            expr = fmtNum(lastVal);
            isNew = true;
        } catch {
            calcPreviewEl.textContent = 'Erreur'; calcPreviewEl.classList.add('error'); return;
        }

    } else if (act === 'square') {
        try {
            const r = safeCalc(expr);
            lastVal = r * r;
            expr = fmtNum(lastVal);
            isNew = true;
        } catch {
            calcPreviewEl.textContent = 'Erreur'; calcPreviewEl.classList.add('error'); return;
        }

    } else if (act === 'percent') {
        try {
            const r = safeCalc(expr);
            lastVal = r / 100;
            expr = fmtNum(lastVal);
            isNew = true;
        } catch { return; }

    } else if (act === 'negate') {
        if (expr === '0') return;
        if (expr.startsWith('-(') && expr.endsWith(')')) expr = expr.slice(2, -1);
        else if (/^-[0-9.]+$/.test(expr)) expr = expr.slice(1);
        else expr = '-(' + expr + ')';
        isNew = false;

    } else if (act === 'pi') {
        const pi = String(Math.PI);
        if (isNew || expr === '0') { expr = pi; isNew = false; }
        else expr += pi;

    } else if (val !== undefined) {
        const isOp = '+-*/'.includes(val);
        if (isNew) {
            if (isOp) {
                const base = lastVal !== null ? fmtNum(lastVal) : expr;
                expr = base + val;
            } else {
                expr = val;
            }
            isNew = false;
        } else {
            expr = (expr === '0' && !isOp && val !== '.') ? val : expr + val;
        }
    }
    renderCalc();
}

document.querySelectorAll('.calc-btn').forEach(b => b.addEventListener('click', () => {
    calcDo(b.dataset.value, b.dataset.action);
    b.classList.add('pressed');
    setTimeout(() => b.classList.remove('pressed'), 120);
}));

// === KEYBOARD SUPPORT ===
const KEY_ACTIONS = {
    'Enter': 'equals', '=': 'equals',
    'Escape': 'clear', 'Backspace': 'backspace',
    'p': 'pi', '%': 'percent'
};
document.addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]')) return;
    if (!document.querySelector('.view[data-view="calc"]')?.classList.contains('active')) return;
    if ('0123456789.+-*/()'.includes(e.key)) {
        calcDo(e.key); e.preventDefault();
    } else if (KEY_ACTIONS[e.key]) {
        calcDo(undefined, KEY_ACTIONS[e.key]); e.preventDefault();
    }
});

// === COPY CALC RESULT ===
copyCalcBtn?.addEventListener('click', () => {
    const text = calcPreviewEl.textContent.startsWith('= ')
        ? calcPreviewEl.textContent.slice(2)
        : expr;
    navigator.clipboard?.writeText(text).then(() => pulse(copyCalcBtn));
});

function pulse(el) {
    el.classList.add('pulsed');
    setTimeout(() => el.classList.remove('pulsed'), 900);
}

// ==========================================
// CONVERTER
// ==========================================

const UNITS = {
    length: {
        m:   { n: 'Mètre',            f: 1 },
        km:  { n: 'Kilomètre',        f: 1e3 },
        cm:  { n: 'Centimètre',       f: 0.01 },
        mm:  { n: 'Millimètre',       f: 0.001 },
        mi:  { n: 'Mile',             f: 1609.344 },
        yd:  { n: 'Yard',             f: 0.9144 },
        ft:  { n: 'Pied',             f: 0.3048 },
        in:  { n: 'Pouce',            f: 0.0254 },
        nmi: { n: 'Mille marin',      f: 1852 }
    },
    area: {
        'm²':  { n: 'Mètre carré',          f: 1 },
        'km²': { n: 'Kilomètre carré',       f: 1e6 },
        ha:    { n: 'Hectare',               f: 1e4 },
        'cm²': { n: 'Centimètre carré',      f: 1e-4 },
        'mm²': { n: 'Millimètre carré',      f: 1e-6 },
        'ft²': { n: 'Pied carré',            f: 0.092903 },
        'in²': { n: 'Pouce carré',           f: 6.4516e-4 },
        'yd²': { n: 'Yard carré',            f: 0.836127 }
    },
    volume: {
        l:      { n: 'Litre',              f: 1 },
        ml:     { n: 'Millilitre',         f: 0.001 },
        cl:     { n: 'Centilitre',         f: 0.01 },
        'm³':   { n: 'Mètre cube',         f: 1000 },
        'cm³':  { n: 'Centimètre cube',    f: 0.001 },
        gal:    { n: 'Gallon US',          f: 3.78541 },
        fl_oz:  { n: 'Once liquide',       f: 0.0295735 },
        cup:    { n: 'Tasse US',           f: 0.236588 }
    },
    mass: {
        kg: { n: 'Kilogramme',  f: 1 },
        g:  { n: 'Gramme',      f: 0.001 },
        mg: { n: 'Milligramme', f: 1e-6 },
        t:  { n: 'Tonne',       f: 1000 },
        lb: { n: 'Livre',       f: 0.453592 },
        oz: { n: 'Once',        f: 0.0283495 },
        st: { n: 'Stone',       f: 6.35029 }
    },
    temperature: {
        C: { n: 'Celsius' },
        F: { n: 'Fahrenheit' },
        K: { n: 'Kelvin' }
    },
    speed: {
        'm/s':  { n: 'Mètre/seconde',      f: 1 },
        'km/h': { n: 'Kilomètre/heure',    f: 1 / 3.6 },
        mph:    { n: 'Mile/heure',         f: 0.44704 },
        kn:     { n: 'Nœud',              f: 0.514444 },
        mach:   { n: 'Mach',              f: 343 }
    },
    time: {
        ms:  { n: 'Milliseconde',  f: 0.001 },
        s:   { n: 'Seconde',       f: 1 },
        min: { n: 'Minute',        f: 60 },
        h:   { n: 'Heure',         f: 3600 },
        d:   { n: 'Jour',          f: 86400 },
        wk:  { n: 'Semaine',       f: 604800 },
        mo:  { n: 'Mois (30j)',    f: 2592000 },
        yr:  { n: 'Année',         f: 31557600 }
    },
    data: {
        B:    { n: 'Octet',       f: 1 },
        KB:   { n: 'Kilooctet',   f: 1024 },
        MB:   { n: 'Mégaoctet',   f: 1048576 },
        GB:   { n: 'Gigaoctet',   f: 1073741824 },
        TB:   { n: 'Téraoctet',   f: 1099511627776 },
        Kbit: { n: 'Kilobit',     f: 125 },
        Mbit: { n: 'Mégabit',     f: 125000 },
        Gbit: { n: 'Gigabit',     f: 125000000 }
    }
};

Object.assign(UNITS, {"angle":{"deg":{"n":"Degré","f":0.017453292519943295},"µrad":{"n":"Microradian","f":0.000001},"µas":{"n":"Microseconde d’arc","f":4.84813681109536e-12},"mrad":{"n":"Milliradian","f":0.001},"mas":{"n":"Milliseconde d’arc","f":4.8481368110953594e-9},"min d’arc":{"n":"Minute d’arc","f":0.0002908882086657216},"rad":{"n":"Radian","f":1},"sec d’arc":{"n":"Seconde d’arc","f":0.00000484813681109536}},"currency":{"EUR":{"n":"Euro"},"USD":{"n":"Dollar américain"},"GBP":{"n":"Livre sterling"},"TRY":{"n":"Livre turque"},"JPY":{"n":"Yen"},"CHF":{"n":"Franc suisse"},"CAD":{"n":"Dollar canadien"},"AUD":{"n":"Dollar australien"},"CNY":{"n":"Yuan"}},"energy":{"J":{"n":"Joule","f":1},"kJ":{"n":"Kilojoule","f":1000},"cal":{"n":"Calorie","f":4.184},"kcal":{"n":"Kilocalorie","f":4184},"Wh":{"n":"Wattheure","f":3600},"kWh":{"n":"Kilowattheure","f":3600000},"eV":{"n":"Électronvolt","f":1.602176634e-19}},"force":{"N":{"n":"Newton","f":1},"kN":{"n":"Kilonewton","f":1000},"dyn":{"n":"Dyne","f":0.00001},"kgf":{"n":"Kilogramme-force","f":9.80665},"lbf":{"n":"Livre-force","f":4.4482216152605}},"fuel":{"L/100 km":{"n":"Litres aux 100 km","f":1},"km/L":{"n":"Kilomètres par litre","reciprocal":100},"mpg US":{"n":"Miles par gallon US","reciprocal":235.2145833333333},"mpg UK":{"n":"Miles par gallon impérial","reciprocal":282.480936331822}},"power":{"W":{"n":"Watt","f":1},"kW":{"n":"Kilowatt","f":1000},"MW":{"n":"Mégawatt","f":1000000},"hp":{"n":"Horsepower mécanique","f":745.6998715822702},"ch":{"n":"Cheval-vapeur","f":735.49875}},"pressure":{"Pa":{"n":"Pascal","f":1},"hPa":{"n":"Hectopascal","f":100},"kPa":{"n":"Kilopascal","f":1000},"bar":{"n":"Bar","f":100000},"atm":{"n":"Atmosphère","f":101325},"psi":{"n":"Livre par pouce carré","f":6894.757293168},"Torr":{"n":"Torr","f":133.32236842105263}}});
Object.assign(UNITS.data, {bit:{n:'Bit',f:0.125},Ko:{n:'Kilooctet',f:1000},Mo:{n:'Mégaoctet',f:1e6},Go:{n:'Gigaoctet',f:1e9},To:{n:'Téraoctet',f:1e12}});
for(const [oldKey,newKey] of [['KB','Kio'],['MB','Mio'],['GB','Gio'],['TB','Tio']]) { UNITS.data[newKey]={...UNITS.data[oldKey],n:({Kio:'Kibioctet',Mio:'Mébioctet',Gio:'Gibioctet',Tio:'Tébioctet'})[newKey]}; delete UNITS.data[oldKey]; }
UNITS.area['ft²'].f=0.3048**2; UNITS.area['yd²'].f=0.9144**2; UNITS.volume.gal.f=3.785411784; UNITS.volume.fl_oz.f=3.785411784/128; UNITS.volume.cup.f=3.785411784/16; UNITS.mass.lb.f=.45359237; UNITS.mass.oz.f=.45359237/16; UNITS.mass.st.f=.45359237*14; UNITS.speed.kn.f=1852/3600; UNITS.speed.mach.n='Mach (air à 20 °C, approx.)';
let fxRates=null, fxDate='', fxPending=null;
function loadFx(){ if(fxPending)return fxPending; fxPending=fetch('https://api.frankfurter.dev/v1/latest?base=EUR').then(r=>{if(!r.ok)throw Error('HTTP');return r.json()}).then(d=>{fxRates={EUR:1,...d.rates};fxDate=d.date;convert(false)}).catch(()=>{if(catEl.value==='currency')resDisp.textContent='Taux indisponibles'}).finally(()=>{fxPending=null});return fxPending;}
function convertPhysical(cat,v,from,to){if(cat==='temperature')return convertTemp(v,from,to);const a=UNITS[cat][from],b=UNITS[cat][to];if(from===to)return v;if(cat==='fuel'){const base=a.reciprocal?a.reciprocal/v:v;return b.reciprocal?b.reciprocal/base:base;}return v*a.f/b.f;}
const catEl     = document.getElementById('category');
const fromEl    = document.getElementById('fromUnit');
const toEl      = document.getElementById('toUnit');
const swapEl    = document.getElementById('swapBtn');
const cvInput   = document.getElementById('converterInput');
const resDisp   = document.getElementById('resultDisplay');
const resUnit   = document.getElementById('resultUnit');
const copyConvBtn = document.getElementById('copyConvBtn');

let convHistory=[];try{const saved=JSON.parse(localStorage.getItem('nx_hist')||'[]');if(Array.isArray(saved))convHistory=saved.filter(x=>typeof x==='string');}catch{}
renderHistory();

function updateUnits() {
    const cat = catEl.value;
    const cu  = UNITS[cat];
    const pf  = fromEl.value;
    const pt  = toEl.value;

    fromEl.innerHTML = toEl.innerHTML = '';
    Object.entries(cu).forEach(([k, d]) => {
        fromEl.add(new Option(`${d.n} (${k})`, k));
        toEl.add(new Option(`${d.n} (${k})`, k));
    });

    if ([...fromEl.options].some(o => o.value === pf)) fromEl.value = pf;
    if ([...toEl.options].some(o => o.value === pt)) toEl.value = pt;
    else if (toEl.options.length > 1) toEl.selectedIndex = 1;

    convert(false);
}

function convertTemp(v, from, to) {
    let c = from === 'C' ? v : from === 'F' ? (v - 32) * 5 / 9 : v - 273.15;
    return to === 'C' ? c : to === 'F' ? c * 9 / 5 + 32 : c + 273.15;
}

function fmtConv(n) {
    if (!isFinite(n)) return n > 0 ? '∞' : '-∞';
    if (n === 0) return '0';
    const abs = Math.abs(n);
    if (abs >= 1e12 || (abs < 1e-7 && abs > 0)) return n.toExponential(4);
    return parseFloat(n.toPrecision(8)).toString();
}

function convert(addHist = true) {
    document.getElementById('fxStatus').textContent='';
    const raw = cvInput.value.trim();
    let v;try{v=raw===''?0:safeCalc(raw);}catch{v=NaN;}
    if (!Number.isFinite(v)) { resDisp.textContent = '—'; resUnit.textContent = ''; return; }

    const cat  = catEl.value;
    const from = fromEl.value;
    const to   = toEl.value;
    let result;

    if(cat==='currency'){
        if(!fxRates){resDisp.textContent='Chargement…';resUnit.textContent='';loadFx();return;}
        if(!fxRates[from]||!fxRates[to]){resDisp.textContent='Taux indisponibles';resUnit.textContent='';return;}
        result=v/fxRates[from]*fxRates[to];
    } else result=convertPhysical(cat,v,from,to);

    const fmt = fmtConv(result);
    resDisp.textContent = fmt;
    resUnit.textContent = to;
    document.getElementById('fxStatus').textContent=cat==='currency'?'Taux BCE : '+fxDate:'';

    if (addHist && raw !== '' && from !== to && Number.isFinite(result)) {
        addConvHistory(`${v} ${from} → ${fmt} ${to}`);
    }
}

function syncConverterValue() {
    if (lastVal !== null && cvInput.value === '') cvInput.value = fmtNum(lastVal);
    convert(false);
}

function addConvHistory(entry) {
    convHistory.unshift(entry);
    convHistory = convHistory.slice(0, 10);
    try{localStorage.setItem('nx_hist', JSON.stringify(convHistory));}catch{}
    renderHistory();
}

function renderHistory() {
    const el = document.getElementById('historyList');
    if (!convHistory.length) {
        el.innerHTML = '<div class="history-empty">Aucun historique</div>';
        return;
    }
    el.replaceChildren();convHistory.forEach((h,i)=>{const item=document.createElement('div');item.className='history-item';item.dataset.i=i;item.textContent=h;el.append(item);});
    el.querySelectorAll('.history-item').forEach(item => {
        item.addEventListener('click', () => {
            const m = convHistory[+item.dataset.i].match(/^(-?[\d.e+\-]+)/);
            if (m) { cvInput.value = m[1]; convert(false); }
        });
    });
}

document.getElementById('clearHistBtn')?.addEventListener('click', () => {
    convHistory = [];
    localStorage.removeItem('nx_hist');
    renderHistory();
});

swapEl.addEventListener('click', () => {
    [fromEl.value, toEl.value] = [toEl.value, fromEl.value];
    convert();
});

catEl.addEventListener('change', updateUnits);
fromEl.addEventListener('change', () => convert());
toEl.addEventListener('change', () => convert());
cvInput.addEventListener('input', () => convert());

copyConvBtn?.addEventListener('click', () => {
    navigator.clipboard?.writeText(resDisp.textContent + ' ' + resUnit.textContent)
        .then(() => pulse(copyConvBtn));
});

// Init
updateUnits();
renderCalc();

/* Calculator history — independent from conversion history */
const calcHistoryKey = 'nx_calc_hist';
let calcHistory = [];
try {
    const saved = JSON.parse(localStorage.getItem(calcHistoryKey) || '[]');
    if (Array.isArray(saved)) calcHistory = saved.filter(x => x && typeof x.expression === 'string' && typeof x.result === 'string').slice(0, 100);
} catch {}
function persistCalcHistory() {
    try { localStorage.setItem(calcHistoryKey, JSON.stringify(calcHistory)); } catch {}
}
function saveCalcHistory(expression, result) {
    if (calcHistory[0]?.expression === expression && calcHistory[0]?.result === result) return;
    calcHistory.unshift({expression, result});
    calcHistory = calcHistory.slice(0, 100);
    persistCalcHistory();
}
const calcHistoryDialog = document.getElementById('calcHistoryDialog');
function renderCalcHistory() {
    const list = document.getElementById('calcHistoryList');
    if (!list) return;
    list.replaceChildren();
    document.getElementById('clearCalcHistory').disabled = !calcHistory.length;
    if (!calcHistory.length) {
        const empty = document.createElement('p');
        empty.className = 'calc-history-empty';
        empty.textContent = 'Aucun calcul enregistré';
        list.append(empty);
        return;
    }
    for (const entry of calcHistory) {
        const row = document.createElement('button');
        row.type = 'button';
        row.className = 'calc-history-entry';
        const expression = document.createElement('span');
        expression.textContent = entry.expression.replace(/\*/g, '×').replace(/\//g, '÷');
        const result = document.createElement('strong');
        result.textContent = '= ' + entry.result;
        row.append(expression, result);
        row.addEventListener('click', () => {
            expr = entry.result;
            lastVal = Number(entry.result.replace('∞','Infinity'));
            isNew = true;
            setMode('basic');
            renderCalc();
            calcHistoryDialog.close();
        });
        list.append(row);
    }
}
document.getElementById('openCalcHistory')?.addEventListener('click', () => {
    renderCalcHistory();
    calcHistoryDialog.showModal();
});
document.getElementById('closeCalcHistory')?.addEventListener('click', () => calcHistoryDialog.close());
document.getElementById('clearCalcHistory')?.addEventListener('click', () => {
    calcHistory = [];
    persistCalcHistory();
    renderCalcHistory();
});
calcHistoryDialog?.addEventListener('click', e => {
    if (e.target === calcHistoryDialog) {
        const r = calcHistoryDialog.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) calcHistoryDialog.close();
    }
});

const modeMenu=document.getElementById('modeMenu'), modeButton=document.getElementById('modeButton');
let currentMode='basic';
function setMode(mode){currentMode=mode;document.body.dataset.mode=mode;switchTab(mode==='convert'?'convert':'calc');document.getElementById('notesPanel').hidden=mode!=='notes';modeMenu.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));modeMenu.hidden=true;modeButton.setAttribute('aria-expanded','false');}
modeButton.addEventListener('click',()=>{modeMenu.hidden=!modeMenu.hidden;modeButton.setAttribute('aria-expanded',String(!modeMenu.hidden));});
modeMenu.addEventListener('click',e=>{const b=e.target.closest('[data-mode]');if(b)setMode(b.dataset.mode);});
document.addEventListener('click',e=>{if(!modeMenu.contains(e.target)&&!modeButton.contains(e.target)){modeMenu.hidden=true;modeButton.setAttribute('aria-expanded','false');}});
const notes=document.getElementById('mathNotes');try{notes.value=localStorage.getItem('nx_notes')||'';}catch{}notes.addEventListener('input',()=>{try{localStorage.setItem('nx_notes',notes.value);}catch{}});
document.getElementById('notesEval').addEventListener('click',()=>{const line=notes.value.split('\n').filter(x=>x.trim()).pop()||'';try{const result=fmtNum(safeCalc(line));notes.value+='\n= '+result+'\n';notes.dispatchEvent(new Event('input'));saveCalcHistory(line,result);}catch{document.getElementById('notesStatus').textContent='Expression invalide';}});
const unitDialog=document.getElementById('unitDialog'),unitSearch=document.getElementById('unitSearch'),unitCategories=document.getElementById('unitCategories'),unitList=document.getElementById('unitList');
let unitSide='from',draftCat='length',draftUnit='';
function drawUnits(){const scroll=unitCategories.scrollLeft;unitCategories.replaceChildren();for(const o of catEl.options){const b=document.createElement('button');b.type='button';b.textContent=o.textContent;b.setAttribute('aria-pressed',String(o.value===draftCat));b.onclick=()=>{draftCat=o.value;draftUnit=Object.keys(UNITS[draftCat])[0];unitSearch.value='';drawUnits();};unitCategories.append(b);}unitCategories.scrollLeft=scroll;const q=unitSearch.value.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');unitList.replaceChildren();for(const [k,d] of Object.entries(UNITS[draftCat])){if(!(d.n+' '+k).toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').includes(q))continue;const b=document.createElement('button');b.type='button';b.className='unit-choice';b.setAttribute('aria-pressed',String(k===draftUnit));const name=document.createElement('span'),symbol=document.createElement('small');name.textContent=d.n;symbol.textContent=k;b.append(name,symbol);b.onclick=()=>{draftUnit=k;drawUnits();};unitList.append(b);}if(!unitList.children.length)unitList.textContent='Aucune unité trouvée';}
function openUnits(side){unitSide=side;draftCat=catEl.value;draftUnit=(side==='from'?fromEl:toEl).value;unitSearch.value='';drawUnits();unitDialog.showModal();unitCategories.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});}
document.getElementById('pickFrom').onclick=()=>openUnits('from');document.getElementById('pickTo').onclick=()=>openUnits('to');unitSearch.oninput=drawUnits;document.getElementById('confirmUnit').onclick=()=>{if(catEl.value!==draftCat){catEl.value=draftCat;updateUnits();}const target=unitSide==='from'?fromEl:toEl;target.value=draftUnit;convert(false);unitDialog.close();};document.getElementById('cancelUnit').onclick=()=>unitDialog.close();
function refreshUnitLabels(){document.getElementById('pickFrom').textContent=fromEl.value+' ⌄';document.getElementById('pickTo').textContent=toEl.value+' ⌄';}
new MutationObserver(refreshUnitLabels).observe(resDisp,{childList:true,characterData:true,subtree:true});for(const el of [catEl,fromEl,toEl,swapEl,document.getElementById('confirmUnit')])el.addEventListener('click',refreshUnitLabels);refreshUnitLabels();
document.getElementById('convertPad').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const k=b.dataset.key;let v=cvInput.value;if(k==='C')v='';else if(k==='⌫')v=v.slice(0,-1);else if(k==='='){try{v=fmtNum(safeCalc(v||'0'));}catch{return;}}else v+=k;cvInput.value=v;convert(k==='=');});
document.addEventListener('keydown',e=>{if(currentMode==='notes'||e.target.matches('input,textarea'))e.stopImmediatePropagation();},true);
setMode('basic');
