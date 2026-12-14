/* ============================================
   BASIC CALCULATOR — ENGINE (ES6)
   ============================================ */

'use strict';

// ─── State ───────────────────────────────────
const state = {
  expression: '',       // raw expression string
  displayExpr: '',      // formatted display expression
  result: '0',
  history: [],
  justEvaluated: false, // track if we just pressed '='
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
};

// ─── Constants ───────────────────────────────
const OPERATORS = ['+', '-', '*', '/'];
const MAX_HISTORY = 50;
const MULTI_TOKENS = []; // No multi-character tokens in basic calculator

// ============================================
//  DISPLAY HELPERS
// ============================================

/** Formats the raw expression for display */
function formatExpression(expr) {
  return expr
    .replace(/\*/g, ' × ')
    .replace(/\//g, ' ÷ ')
    .replace(/\+/g, ' + ')
    .replace(/(?<=\d)-/g, ' − ')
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
}

// ============================================
//  CORE CALCULATOR LOGIC
// ============================================

/** Reset everything */
function clearAll() {
  state.expression = '';
  state.displayExpr = '';
  state.result = '0';
  state.justEvaluated = false;
  updateDisplay();
}

/** Delete last character */
function deleteLast() {
  if (state.justEvaluated) {
    clearAll();
    return;
  }

  state.expression = state.expression.slice(0, -1);
  state.displayExpr = formatExpression(state.expression);
  tryLiveEvaluate();
  updateDisplay();
}

/** Append a number character */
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

/** Append a decimal point */
function inputDecimal() {
  if (state.justEvaluated) {
    state.expression = '0.';
    state.justEvaluated = false;
  } else {
    // Get the last number segment and check if it already has a dot
    const segments = state.expression.split(/[+\-*/]/);
    const lastSegment = segments[segments.length - 1];
    if (lastSegment.includes('.')) return;

    // If expression is empty or last char is operator, prepend 0
    const lastChar = state.expression.slice(-1);
    if (!state.expression || OPERATORS.includes(lastChar)) {
      state.expression += '0.';
    } else {
      state.expression += '.';
    }
  }

  state.displayExpr = formatExpression(state.expression);
  updateDisplay();
}

/** Append an operator */
function inputOperator(op) {
  if (state.justEvaluated) {
    state.expression = state.result.replace(/,/g, '') + op;
    state.justEvaluated = false;
  } else {
    const lastChar = state.expression.slice(-1);

    if (OPERATORS.includes(lastChar)) {
      state.expression = state.expression.slice(0, -1) + op;
    } else if (state.expression === '' && op === '-') {
      state.expression = '-';
    } else if (state.expression === '') {
      return;
    } else {
      state.expression += op;
    }
  }

  state.displayExpr = formatExpression(state.expression);
  updateDisplay();
}

/** Negate the current number */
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

/** Percentage */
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
//  EVALUATION
// ============================================

/** Format a number with commas and reasonable decimal places */
function formatNumber(num) {
  if (!isFinite(num)) return 'Infinity';
  if (isNaN(num)) return 'Error';

  // Round to 10 decimal places to avoid floating point artifacts
  num = parseFloat(num.toPrecision(12));

  const parts = String(num).split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return parts.join('.');
}

/** Safely evaluate the expression */
function evaluate(expr) {
  if (!expr) return null;

  // Auto-close open parenthesis if any (none in this basic calc but good for safety)
  const openParens = (expr.match(/\(/g) || []).length;
  const closeParens = (expr.match(/\)/g) || []).length;
  expr += ')'.repeat(Math.max(0, openParens - closeParens));

  try {
    const result = new Function('return ' + expr)();

    if (typeof result !== 'number') return null;
    if (!isFinite(result)) {
      if (expr.includes('/0') && !expr.includes('/0.')) {
        return '÷ by 0';
      }
      return 'Infinity';
    }

    return result;
  } catch {
    return null;
  }
}

/** Try live evaluation for preview (non-destructive) */
function tryLiveEvaluate() {
  const result = evaluate(state.expression);
  if (result !== null && result !== '÷ by 0' && result !== 'Infinity') {
    state.result = formatNumber(result);
  }
}

/** Full evaluation on '=' press */
function calculateResult() {
  if (!state.expression) return;

  const result = evaluate(state.expression);

  if (result === null) {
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

  // Add to history
  addToHistory(displayExpr, formattedResult);

  // Update state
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

  if (state.history.length > MAX_HISTORY) {
    state.history.pop();
  }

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
      <li class="history-item" data-index="${index}" tabindex="0" role="button" aria-label="Use result ${item.result} from ${item.expression}">
        <div class="history-expression">${escapeHtml(item.expression)}</div>
        <div class="history-result">= ${escapeHtml(item.result)}</div>
      </li>
    `)
    .join('');

  // Add click handlers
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

    item.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        item.click();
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

// ─── Local Storage ───────────────────────────
function saveHistoryToStorage() {
  try {
    localStorage.setItem('calc-history', JSON.stringify(state.history));
  } catch { /* quota exceeded or unavailable */ }
}

function loadHistoryFromStorage() {
  try {
    const data = localStorage.getItem('calc-history');
    if (data) {
      state.history = JSON.parse(data);
      renderHistory();
    }
  } catch { /* parse error */ }
}

// ============================================
//  THEME TOGGLE
// ============================================

function toggleTheme() {
  const html = document.documentElement;
  const current = html.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  html.setAttribute('data-theme', next);

  try {
    localStorage.setItem('calc-theme', next);
  } catch { /* unavailable */ }
}

function loadTheme() {
  try {
    const saved = localStorage.getItem('calc-theme');
    if (saved) {
      document.documentElement.setAttribute('data-theme', saved);
    }
  } catch { /* unavailable */ }
}

// ============================================
//  HISTORY PANEL TOGGLE
// ============================================

function toggleHistory() {
  dom.historyPanel.classList.toggle('active');
}

// ============================================
//  BUTTON CLICK HANDLER
// ============================================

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
  }
}

// ============================================
//  EVENT LISTENERS
// ============================================

// ─── Button Clicks ───────────────────────────
dom.buttons.forEach(btn => {
  btn.addEventListener('click', () => {
    const action = btn.dataset.action;
    const value = btn.dataset.value || '';
    handleButton(action, value);

    // Visual feedback
    btn.classList.add('pressed');
    setTimeout(() => btn.classList.remove('pressed'), 150);
  });
});

// ─── Keyboard Support ────────────────────────
document.addEventListener('keydown', (e) => {
  const key = e.key;

  // Prevent default for calculator keys
  if (['Enter', 'Backspace', 'Escape', 'Delete'].includes(key) ||
      /^[\d+\-*/.%()=]$/.test(key)) {
    e.preventDefault();
  }

  // Map keys to actions
  if (/^[0-9]$/.test(key)) {
    highlightButton(`btn-${key}`);
    inputNumber(key);
  } else if (key === '.') {
    highlightButton('btn-decimal');
    inputDecimal();
  } else if (key === '+') {
    highlightButton('btn-add');
    inputOperator('+');
  } else if (key === '-') {
    highlightButton('btn-subtract');
    inputOperator('-');
  } else if (key === '*') {
    highlightButton('btn-multiply');
    inputOperator('*');
  } else if (key === '/') {
    highlightButton('btn-divide');
    inputOperator('/');
  } else if (key === 'Enter' || key === '=') {
    highlightButton('btn-equals');
    calculateResult();
  } else if (key === 'Backspace' || key === 'Delete') {
    highlightButton('btn-delete');
    deleteLast();
  } else if (key === 'Escape') {
    highlightButton('btn-clear');
    clearAll();
  } else if (key === '%') {
    highlightButton('btn-percent');
    inputPercent();
  }
});

/** Flash a button to show keyboard press */
function highlightButton(id) {
  const btn = document.getElementById(id);
  if (btn) {
    btn.classList.add('pressed');
    setTimeout(() => btn.classList.remove('pressed'), 150);
  }
}

// ─── Header Controls ─────────────────────────
dom.themeToggle.addEventListener('click', toggleTheme);
dom.historyToggle.addEventListener('click', toggleHistory);
dom.clearHistory.addEventListener('click', clearHistoryData);

// Close history panel when clicking outside
document.addEventListener('click', (e) => {
  if (dom.historyPanel.classList.contains('active') &&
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
  updateDisplay();
}

// Run on DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
