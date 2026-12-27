import { useState } from 'react';
import { Delete } from 'lucide-react';

function evaluateExpression(expr) {
  const sanitized = expr.replace(/\s+/g, '');
  if (!/^[0-9+\-*/.]+$/.test(sanitized)) {
    throw new Error('Invalid characters');
  }

  const tokens = sanitized.match(/(\d+(?:\.\d+)?|\.\d+|[+\-*/])/g);
  if (!tokens || tokens.join('') !== sanitized) {
    throw new Error('Invalid syntax');
  }

  // Handle leading unary minus or plus
  const normalized = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const t = tokens[i];
    if ((t === '-' || t === '+') && (i === 0 || ['+', '-', '*', '/'].includes(tokens[i - 1]))) {
      const next = tokens[i + 1];
      if (!next || ['+', '-', '*', '/'].includes(next)) {
        throw new Error('Invalid unary operator');
      }
      normalized.push(`${t}${next}`);
      i += 1;
    } else {
      normalized.push(t);
    }
  }

  // First pass: * and /
  const stack = [Number(normalized[0])];
  if (Number.isNaN(stack[0])) throw new Error('Invalid number');

  for (let i = 1; i < normalized.length; i += 2) {
    const op = normalized[i];
    const rhs = Number(normalized[i + 1]);
    if (Number.isNaN(rhs)) throw new Error('Invalid operand');

    if (op === '*') {
      stack[stack.length - 1] *= rhs;
    } else if (op === '/') {
      if (rhs === 0) throw new Error('Division by zero');
      stack[stack.length - 1] /= rhs;
    } else if (op === '+') {
      stack.push(rhs);
    } else if (op === '-') {
      stack.push(-rhs);
    } else {
      throw new Error('Unknown operator');
    }
  }

  const result = stack.reduce((acc, n) => acc + n, 0);
  if (!Number.isFinite(result)) throw new Error('Overflow');
  return Number(result.toFixed(10)).toString();
}

export default function CalcWidget({ dark = true }) {
  const [val, setVal] = useState('0');
  const [expression, setExpression] = useState('');

  const handlePress = (key) => {
    if (key === 'C') {
      setVal('0');
      setExpression('');
      return;
    }
    if (key === 'BACK') {
      setVal((prev) => {
        if (prev === 'Ошибка' || prev.length <= 1) return '0';
        return prev.slice(0, -1);
      });
      return;
    }
    if (key === '=') {
      try {
        const result = evaluateExpression(val);
        setExpression(`${val} =`);
        setVal(result);
      } catch {
        setExpression('');
        setVal('Ошибка');
      }
      return;
    }

    setVal((prev) => {
      if (prev === 'Ошибка') return ['+', '-', '*', '/'].includes(key) ? '0' : key;
      if (prev === '0' && !['+', '-', '*', '/', '.'].includes(key)) return key;
      const lastChar = prev.slice(-1);
      if (['+', '-', '*', '/'].includes(lastChar) && ['+', '-', '*', '/'].includes(key)) {
        return prev.slice(0, -1) + key;
      }
      return prev + key;
    });
  };

  const numCls = dark
    ? 'bg-white/10 text-white hover:bg-white/20'
    : 'bg-slate-200/90 text-slate-900 hover:bg-slate-300';

  const rows = [
    [
      { label: '7', cls: numCls },
      { label: '8', cls: numCls },
      { label: '9', cls: numCls },
      { label: '/', cls: 'bg-blue-600 text-white hover:bg-blue-500' },
    ],
    [
      { label: '4', cls: numCls },
      { label: '5', cls: numCls },
      { label: '6', cls: numCls },
      { label: '*', cls: 'bg-blue-600 text-white hover:bg-blue-500' },
    ],
    [
      { label: '1', cls: numCls },
      { label: '2', cls: numCls },
      { label: '3', cls: numCls },
      { label: '-', cls: 'bg-blue-600 text-white hover:bg-blue-500' },
    ],
    [
      { label: 'C', cls: 'bg-rose-600 text-white hover:bg-rose-500' },
      { label: '0', cls: numCls },
      { label: '.', cls: numCls },
      { label: '+', cls: 'bg-blue-600 text-white hover:bg-blue-500' },
    ],
  ];

  return (
    <div className="flex flex-col h-full gap-3">
      <div>
        <h2 className={`text-lg font-semibold ${dark ? 'text-white' : 'text-slate-900'}`}>
          Калькулятор
        </h2>
        <p className={`text-xs ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
          Быстрые арифметические расчёты
        </p>
      </div>

      <div
        className={`rounded-2xl border px-4 py-3 text-right overflow-x-auto ${
          dark ? 'border-white/10 bg-black/50' : 'border-slate-300 bg-slate-900'
        }`}
      >
        <div className="min-h-4 text-[11px] font-mono text-slate-400 truncate">
          {expression || '\u00A0'}
        </div>
        <div className="font-mono text-3xl font-semibold text-white">{val}</div>
      </div>

      <div className="space-y-2 mt-auto">
        {rows.map((row, idx) => (
          <div key={idx} className="grid grid-cols-4 gap-2">
            {row.map((btn) => (
              <button
                key={btn.label}
                type="button"
                onClick={() => handlePress(btn.label)}
                className={`rounded-xl py-2.5 text-base font-semibold transition active:scale-95 ${btn.cls}`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        ))}
        <div className="grid grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => handlePress('BACK')}
            aria-label="Удалить символ"
            className={`col-span-1 flex items-center justify-center rounded-xl py-2.5 transition active:scale-95 ${numCls}`}
          >
            <Delete className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => handlePress('=')}
            className="col-span-3 rounded-xl bg-emerald-600 py-2.5 text-base font-semibold text-white transition hover:bg-emerald-500 active:scale-95"
          >
            =
          </button>
        </div>
      </div>
    </div>
  );
}
