import { useState } from 'react';
import { ArrowLeftRight, Check, Copy } from 'lucide-react';

function formatNumber(n) {
  if (!Number.isFinite(n)) return '';
  return Number(n.toFixed(4)).toString();
}

export default function ConverterWidget({ dark = true }) {
  const [mode, setMode] = useState('css'); // css (px/rem) | distance (km/m)
  const [baseFont, setBaseFont] = useState('16');
  const [px, setPx] = useState('16');
  const [rem, setRem] = useState('1');
  const [km, setKm] = useState('1');
  const [meters, setMeters] = useState('1000');
  const [copiedKey, setCopiedKey] = useState(null);

  const handlePxChange = (value) => {
    setPx(value);
    const num = parseFloat(value);
    const base = parseFloat(baseFont) || 16;
    setRem(value === '' || Number.isNaN(num) ? '' : formatNumber(num / base));
  };

  const handleRemChange = (value) => {
    setRem(value);
    const num = parseFloat(value);
    const base = parseFloat(baseFont) || 16;
    setPx(value === '' || Number.isNaN(num) ? '' : formatNumber(num * base));
  };

  const handleBaseChange = (value) => {
    setBaseFont(value);
    const base = parseFloat(value);
    const pxNum = parseFloat(px);
    if (!Number.isNaN(base) && base > 0 && !Number.isNaN(pxNum)) {
      setRem(formatNumber(pxNum / base));
    }
  };

  const handleKmChange = (value) => {
    setKm(value);
    const num = parseFloat(value);
    setMeters(value === '' || Number.isNaN(num) ? '' : formatNumber(num * 1000));
  };

  const handleMetersChange = (value) => {
    setMeters(value);
    const num = parseFloat(value);
    setKm(value === '' || Number.isNaN(num) ? '' : formatNumber(num / 1000));
  };

  const copyValue = async (key, text) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
    } catch {
      // Clipboard API might be unavailable
    }
  };

  const titleClass = dark ? 'text-white' : 'text-slate-900';
  const subClass = dark ? 'text-slate-400' : 'text-slate-500';
  const inputClass = dark
    ? 'border-white/10 bg-black/35 text-white placeholder-slate-500 focus:border-sky-400'
    : 'border-slate-300 bg-white text-slate-900 placeholder-slate-400 focus:border-sky-600';

  const renderField = (key, label, value, onChange, unit) => (
    <label className="block flex-1">
      <span className={`text-xs font-medium ${subClass}`}>{label}</span>
      <div className="mt-1 relative flex items-center">
        <input
          type="number"
          step="any"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`w-full rounded-xl border px-3 py-2.5 pr-10 font-mono text-base outline-none transition ${inputClass}`}
        />
        <button
          type="button"
          onClick={() => copyValue(key, `${value}${unit}`)}
          title={`Копировать ${value}${unit}`}
          className={`absolute right-2 p-1 rounded-lg transition ${
            dark ? 'text-slate-400 hover:bg-white/10 hover:text-white' : 'text-slate-500 hover:bg-slate-200 hover:text-slate-900'
          }`}
        >
          {copiedKey === key ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
      </div>
    </label>
  );

  return (
    <div className="flex flex-col h-full gap-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className={`text-lg font-semibold ${titleClass}`}>Конвертер</h2>
          <p className={`text-xs ${subClass}`}>Перевод единиц px/rem и км/м</p>
        </div>

        <div
          className={`inline-flex rounded-xl border p-0.5 ${
            dark ? 'border-white/10 bg-black/30' : 'border-slate-300 bg-slate-200/70'
          }`}
        >
          {[
            { id: 'css', label: 'px / rem' },
            { id: 'distance', label: 'км / м' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                mode === tab.id
                  ? dark
                    ? 'bg-white/15 text-white'
                    : 'bg-white text-slate-900 shadow-sm'
                  : dark
                    ? 'text-slate-400 hover:text-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {mode === 'css' ? (
        <div className="flex flex-col gap-3 flex-1 justify-center">
          <div className="flex items-end gap-2">
            {renderField('px', 'Пиксели (px)', px, handlePxChange, 'px')}
            <div className={`pb-3 ${subClass}`}>
              <ArrowLeftRight className="w-4 h-4" />
            </div>
            {renderField('rem', 'Относительные (rem)', rem, handleRemChange, 'rem')}
          </div>

          <div
            className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-xs ${
              dark ? 'border-white/10 bg-white/5 text-slate-300' : 'border-slate-300 bg-slate-100 text-slate-700'
            }`}
          >
            <span>Базовый размер шрифта (root)</span>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min="1"
                value={baseFont}
                onChange={(e) => handleBaseChange(e.target.value)}
                className={`w-16 rounded-lg border px-2 py-1 text-right font-mono text-xs outline-none ${inputClass}`}
              />
              <span className={subClass}>px</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 flex-1 justify-center">
          <div className="flex items-end gap-2">
            {renderField('km', 'Километры (км)', km, handleKmChange, ' км')}
            <div className={`pb-3 ${subClass}`}>
              <ArrowLeftRight className="w-4 h-4" />
            </div>
            {renderField('m', 'Метры (м)', meters, handleMetersChange, ' м')}
          </div>
          <p className={`text-xs ${subClass}`}>1 км = 1 000 м</p>
        </div>
      )}
    </div>
  );
}
