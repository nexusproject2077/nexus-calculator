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
    if (!s || !/^[0-9+\-*/.()]+$/.test(s)) throw new Error('invalid');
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

const catEl     = document.getElementById('category');
const fromEl    = document.getElementById('fromUnit');
const toEl      = document.getElementById('toUnit');
const swapEl    = document.getElementById('swapBtn');
const cvInput   = document.getElementById('converterInput');
const resDisp   = document.getElementById('resultDisplay');
const resUnit   = document.getElementById('resultUnit');
const copyConvBtn = document.getElementById('copyConvBtn');

let convHistory = JSON.parse(localStorage.getItem('nx_hist') || '[]');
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
    const raw = cvInput.value.trim();
    const v   = raw === '' ? 0 : parseFloat(raw);
    if (isNaN(v)) { resDisp.textContent = '—'; resUnit.textContent = ''; return; }

    const cat  = catEl.value;
    const from = fromEl.value;
    const to   = toEl.value;
    let result;

    if (cat === 'temperature') {
        result = convertTemp(v, from, to);
    } else {
        result = (v * UNITS[cat][from].f) / UNITS[cat][to].f;
    }

    const fmt = fmtConv(result);
    resDisp.textContent = fmt;
    resUnit.textContent = to;

    if (addHist && raw !== '' && from !== to) {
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
    localStorage.setItem('nx_hist', JSON.stringify(convHistory));
    renderHistory();
}

function renderHistory() {
    const el = document.getElementById('historyList');
    if (!convHistory.length) {
        el.innerHTML = '<div class="history-empty">Aucun historique</div>';
        return;
    }
    el.innerHTML = convHistory.map((h, i) =>
        `<div class="history-item" data-i="${i}">${h}</div>`
    ).join('');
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
            switchTab('calc');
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
