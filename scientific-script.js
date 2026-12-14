/* ============================================
   SCIENTIFIC CALCULATOR — ENGINE (ES6)
   ============================================ */

'use strict';

// ─── State ───────────────────────────────────
const state = {
  expression: '',       // raw expression string
  displayExpr: '',      // formatted display expression
  result: '0',
  history: [],
  justEvaluated: false, // track if we just pressed '='
  memory: 0,
  angleMode: 'RAD'      // 'RAD' or 'DEG'
};

// ─── DOM References ──────────────────────────
const dom = {
  expression: document.getElementById('expression'),
  result: document.getElementById('result'),
  historyPanel: document.getElementById('historyPanel'),
  historyList: document.getElementById('historyList'),
  historyToggle: document.getElementById('historyToggle'),
  clearHistory: document.getElementById('clearHistory'),
  themeToggle: document.getElementById('themeToggle'),
  buttons: document.querySelectorAll('.btn'),
  memoryIndicator: document.getElementById('memoryIndicator'),
  btnAngleMode: document.getElementById('btn-angle-mode'),
  // Mobile Tabs
  btnModeBasic: document.getElementById('btn-mode-basic'),
  btnModeSci: document.getElementById('btn-mode-sci'),
  scientificPad: document.getElementById('scientificPad'),
  tabMath: document.getElementById('tab-math'),
  tabConst: document.getElementById('tab-const'),
  keysMath: document.querySelectorAll('.key-math'),
  keysConst: document.querySelectorAll('.key-const')
};

// ─── Constants ───────────────────────────────
const OPERATORS = ['+', '-', '*', '/', '%', '**'];
const MAX_HISTORY = 50;

// ============================================
//  DISPLAY HELPERS
// ============================================

/** Formats the raw expression for display */
function formatExpression(expr) {
  return expr
    .replace(/\*\*/g, '^')
    .replace(/\*/g, ' × ')
    .replace(/\//g, ' ÷ ')
    .replace(/\+/g, ' + ')
    .replace(/(?<=\d|\))-(\d|\()/g, ' − $1') 
    .replace(/Math\.PI/g, 'π')
    .replace(/Math\.E/g, 'e')
    .replace(/Math\.sqrt/g, '√')
    .replace(/Math\.cbrt/g, '³√')
    .replace(/Math\.log10/g, 'log')
    .replace(/Math\.log2/g, 'log₂')
    .replace(/Math\.log/g, 'ln')
    .replace(/Math\.abs/g, 'abs')
    .replace(/Math\.random\(\)/g, 'rand')
    .replace(/factorial/g, 'fact')
    .replace(/trigSin/g, 'sin')
    .replace(/trigCos/g, 'cos')
    .replace(/trigTan/g, 'tan')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Update the display with current state */
function updateDisplay() {
  dom.expression.textContent = state.displayExpr;
  dom.result.textContent = state.result;

  // Auto-shrink for long results
  if (state.result.length > 12) {
    dom.result.classList.add('shrink');
  } else {
    dom.result.classList.remove('shrink');
  }

  // Remove error class if not an error
  if (state.result !== 'Error' && state.result !== 'Infinity' && state.result !== '÷ by 0') {
    dom.result.classList.remove('error');
  }

  // Memory indicator
  if (state.memory !== 0) {
    dom.memoryIndicator.style.display = 'block';
  } else {
    dom.memoryIndicator.style.display = 'none';
  }
}

// ============================================
//  CORE CALCULATOR LOGIC
// ============================================

function clearAll() {
  state.expression = '';
  state.displayExpr = '';
  state.result = '0';
  state.justEvaluated = false;
  updateDisplay();
}

function deleteLast() {
  if (state.justEvaluated) {
    clearAll();
    return;
  }
  
  // Basic naive delete
  if (state.expression.length > 0) {
    // If ending in a Math function, we might want to delete the whole word, but for now simple char delete
    state.expression = state.expression.slice(0, -1);
  }
  
  state.displayExpr = formatExpression(state.expression);
  tryLiveEvaluate();
  updateDisplay();
}

function inputNumber(num) {
  if (state.justEvaluated) {
    state.expression = num;
    state.justEvaluated = false;
  } else {
    state.expression += num;
  }
  state.displayExpr = formatExpression(state.expression);
  tryLiveEvaluate();
  updateDisplay();
}

function inputDecimal() {
  if (state.justEvaluated) {
    state.expression = '0.';
    state.justEvaluated = false;
  } else {
    const segments = state.expression.split(/[+\-*/()]/);
    const lastSegment = segments[segments.length - 1];
    if (lastSegment.includes('.')) return;

    const lastChar = state.expression.slice(-1);
    if (!state.expression || OPERATORS.includes(lastChar) || lastChar === '(') {
      state.expression += '0.';
    } else {
      state.expression += '.';
    }
  }
  state.displayExpr = formatExpression(state.expression);
  updateDisplay();
}

function inputOperator(op) {
  if (state.justEvaluated) {
    state.expression = state.result.replace(/,/g, '') + op;
    state.justEvaluated = false;
  } else {
    const lastChar = state.expression.slice(-1);
    if (op === '-' && (state.expression === '' || lastChar === '(')) {
      state.expression += '-';
    } else if (OPERATORS.includes(lastChar)) {
      // replace operator
      if (state.expression.length > 1 || op !== '*') {
         state.expression = state.expression.slice(0, -1) + op;
      }
    } else if (state.expression === '') {
      return;
    } else {
      state.expression += op;
    }
  }
  state.displayExpr = formatExpression(state.expression);
  updateDisplay();
}

function inputParen(p) {
  if (state.justEvaluated) {
    state.expression = p === '(' ? '(' : state.result.replace(/,/g, '') + ')';
    state.justEvaluated = false;
  } else {
    state.expression += p;
  }
  state.displayExpr = formatExpression(state.expression);
  tryLiveEvaluate();
  updateDisplay();
}

function negateNumber() {
  if (state.justEvaluated) {
    const val = parseFloat(state.result.replace(/,/g, ''));
    if (isNaN(val)) return;
    state.expression = String(-val);
    state.result = formatNumber(-val);
    state.justEvaluated = false;
  } else {
    const match = state.expression.match(/([\d.]+)$/);
    if (match) {
      const idx = match.index;
      const prefix = state.expression.slice(0, idx);
      const num = match[1];

      if (prefix.endsWith('(-')) {
        state.expression = prefix.slice(0, -2) + num;
      } else if (prefix.endsWith('-') && (prefix.length === 1 || OPERATORS.includes(prefix.slice(-2, -1)))) {
        state.expression = prefix.slice(0, -1) + num;
      } else {
        state.expression = prefix + '(-' + num;
      }
    }
  }
  state.displayExpr = formatExpression(state.expression);
  tryLiveEvaluate();
  updateDisplay();
}

function inputPercent() {
  if (state.justEvaluated) {
    const val = parseFloat(state.result.replace(/,/g, ''));
    if (isNaN(val)) return;
    const pctVal = val / 100;
    state.expression = String(pctVal);
    state.result = formatNumber(pctVal);
    state.displayExpr = formatExpression(String(val) + '%');
    state.justEvaluated = true;
    updateDisplay();
    return;
  }
  const match = state.expression.match(/([\d.]+)$/);
  if (match) {
    const num = parseFloat(match[1]);
    const pctVal = num / 100;
    state.expression = state.expression.slice(0, match.index) + pctVal;
  }
  state.displayExpr = formatExpression(state.expression);
  tryLiveEvaluate();
  updateDisplay();
}

// ============================================
//  SCIENTIFIC FUNCTIONS
// ============================================

function insertMath(fnStr) {
  if (state.justEvaluated) {
    state.expression = fnStr;
    state.justEvaluated = false;
  } else {
    state.expression += fnStr;
  }
  state.displayExpr = formatExpression(state.expression);
  updateDisplay();
}

function appendToCurrent(str) {
  if (state.justEvaluated) {
    state.expression = state.result.replace(/,/g, '') + str;
    state.justEvaluated = false;
  } else {
    if (state.expression === '') {
      state.expression = '0' + str;
    } else {
      state.expression += str;
    }
  }
  state.displayExpr = formatExpression(state.expression);
  tryLiveEvaluate();
  updateDisplay();
}

// factorial helper
function factorial(n) {
  if (n < 0 || !Number.isInteger(n)) return NaN;
  if (n === 0 || n === 1) return 1;
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

// ============================================
//  MEMORY
// ============================================

function memoryAction(action) {
  const currentVal = parseFloat(state.result.replace(/,/g, ''));
  switch(action) {
    case 'memClear':
      state.memory = 0;
      break;
    case 'memRecall':
      inputNumber(String(state.memory));
      break;
    case 'memStore':
      if (!isNaN(currentVal)) state.memory = currentVal;
      break;
    case 'memAdd':
      if (!isNaN(currentVal)) state.memory += currentVal;
      break;
    case 'memSub':
      if (!isNaN(currentVal)) state.memory -= currentVal;
      break;
  }
  updateDisplay();
}

// ============================================
//  EVALUATION
// ============================================

function formatNumber(num) {
  if (!isFinite(num)) return 'Infinity';
  if (isNaN(num)) return 'Error';
  // Round to 10 decimal places to avoid floating point artifacts
  num = parseFloat(num.toPrecision(12));
  const parts = String(num).split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return parts.join('.');
}

function trigSin(val) { return state.angleMode === 'DEG' ? Math.sin(val * Math.PI / 180) : Math.sin(val); }
function trigCos(val) { return state.angleMode === 'DEG' ? Math.cos(val * Math.PI / 180) : Math.cos(val); }
function trigTan(val) { return state.angleMode === 'DEG' ? Math.tan(val * Math.PI / 180) : Math.tan(val); }

function evaluate(expr) {
  if (!expr) return null;

  let evalExpr = expr;
  
  // Auto-close open parenthesis
  const openParens = (evalExpr.match(/\(/g) || []).length;
  const closeParens = (evalExpr.match(/\)/g) || []).length;
  evalExpr += ')'.repeat(Math.max(0, openParens - closeParens));

  try {
    // Make Math functions available in scope
    const result = new Function('factorial', 'trigSin', 'trigCos', 'trigTan', 'return ' + evalExpr)(factorial, trigSin, trigCos, trigTan);

    if (typeof result !== 'number') return null;
    if (!isFinite(result)) {
      if (evalExpr.includes('/0') && !evalExpr.includes('/0.')) {
        return '÷ by 0';
      }
      return 'Infinity';
    }
    return result;
  } catch {
    return null;
  }
}

function tryLiveEvaluate() {
  const result = evaluate(state.expression);
  if (result !== null && result !== '÷ by 0' && result !== 'Infinity') {
    state.result = formatNumber(result);
  }
}

function calculateResult() {
  if (!state.expression) return;
  const result = evaluate(state.expression);

  if (result === null || isNaN(result)) {
    state.result = 'Error';
    dom.result.classList.add('error');
    updateDisplay();
    return;
  }

  if (result === '÷ by 0') {
    state.displayExpr = formatExpression(state.expression);
    state.result = '÷ by 0';
    dom.result.classList.add('error');
    state.justEvaluated = true;
    updateDisplay();
    addToHistory(state.displayExpr, '÷ by 0');
    return;
  }

  const formattedResult = (result === 'Infinity') ? 'Infinity' : formatNumber(result);
  const displayExpr = formatExpression(state.expression);

  addToHistory(displayExpr, formattedResult);

  state.displayExpr = displayExpr + ' =';
  state.result = formattedResult;
  state.expression = (result === 'Infinity') ? '' : String(parseFloat(result.toPrecision(12)));
  state.justEvaluated = true;

  updateDisplay();
}

// ============================================
//  HISTORY
// ============================================

function addToHistory(expression, result) {
  if (!expression || result === 'Error') return;
  state.history.unshift({ expression, result });
  if (state.history.length > MAX_HISTORY) state.history.pop();
  renderHistory();
  saveHistoryToStorage();
}

function renderHistory() {
  if (state.history.length === 0) {
    dom.historyList.innerHTML = '<li class="history-empty">No calculations yet</li>';
    return;
  }
  dom.historyList.innerHTML = state.history
    .map((item, index) => `
      <li class="history-item" data-index="${index}" tabindex="0" role="button">
        <div class="history-expression">${escapeHtml(item.expression)}</div>
        <div class="history-result">= ${escapeHtml(item.result)}</div>
      </li>
    `)
    .join('');

  dom.historyList.querySelectorAll('.history-item').forEach(item => {
    item.addEventListener('click', () => {
      const idx = parseInt(item.dataset.index);
      const entry = state.history[idx];
      if (entry) {
        state.expression = entry.result.replace(/,/g, '');
        state.displayExpr = '';
        state.result = entry.result;
        state.justEvaluated = true;
        updateDisplay();
      }
    });
  });
}

function clearHistoryData() {
  state.history = [];
  renderHistory();
  saveHistoryToStorage();
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function saveHistoryToStorage() {
  try { localStorage.setItem('calc-history-sci', JSON.stringify(state.history)); } catch {}
}

function loadHistoryFromStorage() {
  try {
    const data = localStorage.getItem('calc-history-sci');
    if (data) {
      state.history = JSON.parse(data);
      renderHistory();
    }
  } catch {}
}

// ============================================
//  THEME TOGGLE
// ============================================

function toggleTheme() {
  const html = document.documentElement;
  const current = html.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  html.setAttribute('data-theme', next);
  try { localStorage.setItem('calc-theme', next); } catch {}
}

function loadTheme() {
  try {
    const saved = localStorage.getItem('calc-theme');
    if (saved) document.documentElement.setAttribute('data-theme', saved);
  } catch {}
}

// ============================================
//  HISTORY PANEL TOGGLE
// ============================================

function toggleHistory() {
  dom.historyPanel.classList.toggle('active');
}

// ============================================
//  MOBILE TABS
// ============================================

if (dom.btnModeBasic) {
  dom.btnModeBasic.addEventListener('click', () => {
    dom.scientificPad.style.display = 'none';
    dom.btnModeBasic.classList.add('active');
    dom.btnModeSci.classList.remove('active');
  });
}
if (dom.btnModeSci) {
  dom.btnModeSci.addEventListener('click', () => {
    dom.scientificPad.style.display = 'flex';
    dom.btnModeSci.classList.add('active');
    dom.btnModeBasic.classList.remove('active');
  });
}

if (dom.tabMath) {
  dom.tabMath.addEventListener('click', () => {
    dom.tabMath.classList.add('active');
    dom.tabConst.classList.remove('active');
    dom.keysMath.forEach(k => k.style.display = 'block');
    dom.keysConst.forEach(k => k.style.display = 'none');
  });
}
if (dom.tabConst) {
  dom.tabConst.addEventListener('click', () => {
    dom.tabConst.classList.add('active');
    dom.tabMath.classList.remove('active');
    dom.keysMath.forEach(k => k.style.display = 'none');
    dom.keysConst.forEach(k => k.style.display = 'block');
  });
}

// ============================================
//  BUTTON CLICK HANDLER
// ============================================

function toggleAngleMode() {
  state.angleMode = state.angleMode === 'RAD' ? 'DEG' : 'RAD';
  if (dom.btnAngleMode) {
    dom.btnAngleMode.textContent = state.angleMode;
  }
}

function handleButton(action, value) {
  switch (action) {
    case 'number':      inputNumber(value); break;
    case 'operator':    inputOperator(value); break;
    case 'decimal':     inputDecimal(); break;
    case 'clear':       clearAll(); break;
    case 'delete':      deleteLast(); break;
    case 'equals':      calculateResult(); break;
    case 'negate':      negateNumber(); break;
    case 'percent':     inputPercent(); break;
    case 'paren':       inputParen(value); break;
    
    // Memory
    case 'memClear':
    case 'memRecall':
    case 'memStore':
    case 'memAdd':
    case 'memSub':      memoryAction(action); break;

    // Constants
    case 'pi':          insertMath('Math.PI'); break;
    case 'e':           insertMath('Math.E'); break;
    case 'rand':        insertMath('Math.random()'); break;
    
    // Functions
    case 'sqrt':        insertMath('Math.sqrt('); break;
    case 'cbrt':        insertMath('Math.cbrt('); break;
    case 'ln':          insertMath('Math.log('); break;
    case 'log':         insertMath('Math.log10('); break;
    case 'abs':         insertMath('Math.abs('); break;
    case 'fact':        insertMath('factorial('); break;
    case 'log2':        insertMath('Math.log2('); break;
    case 'sin':         insertMath('trigSin('); break;
    case 'cos':         insertMath('trigCos('); break;
    case 'tan':         insertMath('trigTan('); break;
    case 'angleMode':   toggleAngleMode(); break;

    // Appenders
    case 'square':      appendToCurrent('**2'); break;
    case 'cube':        appendToCurrent('**3'); break;
    case 'reciprocal':  appendToCurrent('**-1'); break;
    case 'power':       inputOperator('**'); break;
    case 'yroot':       inputOperator('**(1/'); break; // user needs to close paren
    case 'exp':         insertMath('Math.E**'); break;
    case 'pow10':       insertMath('10**'); break;
    case 'pow2':        insertMath('2**'); break;
  }
}

// ============================================
//  EVENT LISTENERS
// ============================================

dom.buttons.forEach(btn => {
  btn.addEventListener('click', () => {
    const action = btn.dataset.action;
    const value = btn.dataset.value || '';
    handleButton(action, value);
    btn.classList.add('pressed');
    setTimeout(() => btn.classList.remove('pressed'), 150);
  });
});

document.addEventListener('keydown', (e) => {
  const key = e.key;
  if (['Enter', 'Backspace', 'Escape', 'Delete'].includes(key) || /^[\d+\-*/.%()=]$/.test(key)) {
    e.preventDefault();
  }
  if (/^[0-9]$/.test(key)) { inputNumber(key); }
  else if (key === '.') { inputDecimal(); }
  else if (key === '+') { inputOperator('+'); }
  else if (key === '-') { inputOperator('-'); }
  else if (key === '*') { inputOperator('*'); }
  else if (key === '/') { inputOperator('/'); }
  else if (key === '(') { inputParen('('); }
  else if (key === ')') { inputParen(')'); }
  else if (key === 'Enter' || key === '=') { calculateResult(); }
  else if (key === 'Backspace' || key === 'Delete') { deleteLast(); }
  else if (key === 'Escape') { clearAll(); }
  else if (key === '%') { inputPercent(); }
});

if(dom.themeToggle) dom.themeToggle.addEventListener('click', toggleTheme);
if(dom.historyToggle) dom.historyToggle.addEventListener('click', toggleHistory);
if(dom.clearHistory) dom.clearHistory.addEventListener('click', clearHistoryData);

document.addEventListener('click', (e) => {
  if (dom.historyPanel && dom.historyPanel.classList.contains('active') &&
      !dom.historyPanel.contains(e.target) &&
      !dom.historyToggle.contains(e.target)) {
    dom.historyPanel.classList.remove('active');
  }
});

// ============================================
//  INITIALIZATION
// ============================================

function init() {
  loadTheme();
  loadHistoryFromStorage();
  
  // Set initial scientific tab state
  if (dom.keysConst) {
    dom.keysConst.forEach(k => k.style.display = 'none');
  }
  
  updateDisplay();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
