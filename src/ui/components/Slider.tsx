export interface SliderProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
  disabled?: boolean;
}

export function formatControlValue(value: number, unit?: string): string {
  if (unit === '%') return `${Math.round(value * 100)}%`;
  if (unit === 'px') return `${Math.round(value)} px`;
  if (unit === 'deg') return `${Math.round(value)}°`;
  return `${Math.round(value * 100) / 100}`;
}

export function Slider({ id, label, value, min, max, step = 1, unit, onChange, disabled }: SliderProps) {
  const display = formatControlValue(value, unit);
  return (
    <div className="slider-field">
      <div className="slider-field__head">
        <label htmlFor={id} className="slider-field__label">
          {label}
        </label>
        <output htmlFor={id} className="slider-field__value mono">
          {display}
        </output>
      </div>
      <input
        id={id}
        className="slider"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}
