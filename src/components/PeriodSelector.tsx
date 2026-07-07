import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Lock } from 'lucide-react';

const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
const MONTHS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

function startOfDay(d: Date) { const c = new Date(d); c.setHours(0, 0, 0, 0); return c; }
function endOfDay(d: Date) { const c = new Date(d); c.setHours(23, 59, 59, 999); return c; }
function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function buildMonthGrid(viewYear: number, viewMonth: number) {
  const firstDay = new Date(viewYear, viewMonth, 1);
  const startOffset = firstDay.getDay();
  const gridStart = new Date(viewYear, viewMonth, 1 - startOffset);
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    return d;
  });
}

export interface PeriodOption<T extends string> {
  key: T;
  label: string;
  locked?: boolean;
}

export interface CustomRange {
  start: number;
  end: number;
  label: string;
}

export function PeriodSelector<T extends string>({
  options,
  activeKey,
  onSelect,
  customRange,
  onCustomRange,
  customLocked,
  onLockedClick,
}: {
  options: PeriodOption<T>[];
  activeKey: T | 'custom';
  onSelect: (key: T) => void;
  customRange: CustomRange | null;
  onCustomRange: (range: CustomRange | null) => void;
  customLocked?: boolean;
  onLockedClick?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [viewDate, setViewDate] = useState(() => customRange ? new Date(customRange.start) : new Date());
  const [rangeStart, setRangeStart] = useState<Date | null>(
    customRange ? new Date(customRange.start) : null
  );
  const [rangeEnd, setRangeEnd] = useState<Date | null>(
    customRange ? new Date(customRange.end) : null
  );
  const btnRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [popoverStyle, setPopoverStyle] = useState<React.CSSProperties>({});

  const updatePopoverPos = () => {
    if (!btnRef.current) return;
    const rect = btnRef.current.getBoundingClientRect();
    const popoverWidth = 300;
    const left = Math.min(rect.right - popoverWidth, window.innerWidth - popoverWidth - 8);
    setPopoverStyle({
      position: 'fixed',
      top: rect.bottom + 8,
      left: Math.max(8, left),
      width: popoverWidth,
      zIndex: 9999,
    });
  };

  const openCalendar = () => {
    if (customLocked) { onLockedClick?.(); return; }
    updatePopoverPos();
    setOpen(o => !o);
  };

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (
        popoverRef.current && !popoverRef.current.contains(e.target as Node) &&
        btnRef.current && !btnRef.current.contains(e.target as Node)
      ) setOpen(false);
    };
    const scrollHandler = () => updatePopoverPos();
    document.addEventListener('mousedown', handler);
    window.addEventListener('scroll', scrollHandler, true);
    window.addEventListener('resize', scrollHandler);
    return () => {
      document.removeEventListener('mousedown', handler);
      window.removeEventListener('scroll', scrollHandler, true);
      window.removeEventListener('resize', scrollHandler);
    };
  }, [open]);

  const handleDayClick = (day: Date) => {
    if (!rangeStart || (rangeStart && rangeEnd)) {
      setRangeStart(day); setRangeEnd(null);
    } else if (day < rangeStart) {
      setRangeEnd(rangeStart); setRangeStart(day);
    } else {
      setRangeEnd(day);
    }
  };

  const applyRange = () => {
    if (!rangeStart) return;
    const end = rangeEnd || rangeStart;
    const start = startOfDay(rangeStart).getTime();
    const endMs = endOfDay(end).getTime();
    const fmtDay = (d: Date) => `${d.getDate()}/${d.getMonth() + 1}`;
    const label = sameDay(rangeStart, end)
      ? fmtDay(rangeStart)
      : `${fmtDay(rangeStart)} - ${fmtDay(end)}`;
    onCustomRange({ start, end: endMs, label });
    setOpen(false);
  };

  const cancelRange = () => {
    setRangeStart(customRange ? new Date(customRange.start) : null);
    setRangeEnd(customRange ? new Date(customRange.end) : null);
    setOpen(false);
  };

  const grid = buildMonthGrid(viewDate.getFullYear(), viewDate.getMonth());
  const today = new Date();

  const inRange = (d: Date) => {
    if (!rangeStart) return false;
    const end = rangeEnd || rangeStart;
    const lo = rangeStart < end ? rangeStart : end;
    const hi = rangeStart < end ? end : rangeStart;
    return startOfDay(d) >= startOfDay(lo) && startOfDay(d) <= startOfDay(hi);
  };

  return (
    <div className="flex items-center gap-1 bg-[var(--bg-card)] border border-[var(--border)] rounded-xl p-1 overflow-x-auto max-w-full min-w-0">
      {options.map(o => (
        <button key={o.key} onClick={() => onSelect(o.key)}
          className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap flex-shrink-0 transition-all ${
            activeKey === o.key ? 'bg-[#3b82f6] text-white'
            : o.locked ? 'text-[var(--text-muted)] opacity-60'
            : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
          }`}>
          {o.label} {o.locked && <Lock size={10} />}
        </button>
      ))}

      <button ref={btnRef} onClick={openCalendar}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap flex-shrink-0 transition-all ${
          activeKey === 'custom' ? 'bg-[#3b82f6] text-white'
          : customLocked ? 'text-[var(--text-muted)] opacity-60'
          : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
        }`}>
        <CalendarIcon size={12} />
        {activeKey === 'custom' && customRange ? customRange.label : 'Personalizado'}
        {customLocked && <Lock size={10} />}
      </button>

      {open && (
        <div ref={popoverRef} style={popoverStyle}
          className="bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl shadow-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <button
              onClick={() => setViewDate(d => new Date(d.getFullYear(), d.getMonth() - 1, 1))}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-main)] transition-colors">
              <ChevronLeft size={15} />
            </button>
            <p className="text-sm font-black text-[var(--text-main)] capitalize">
              {MONTHS[viewDate.getMonth()]} {viewDate.getFullYear()}
            </p>
            <button
              onClick={() => setViewDate(d => new Date(d.getFullYear(), d.getMonth() + 1, 1))}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-main)] transition-colors">
              <ChevronRight size={15} />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-1">
            {WEEKDAYS.map(w => (
              <div key={w} className="text-center text-[10px] font-bold text-[var(--text-muted)] uppercase py-1">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {grid.map((d, i) => {
              const isCurrentMonth = d.getMonth() === viewDate.getMonth();
              const isToday = sameDay(d, today);
              const isSelected = (rangeStart && sameDay(d, rangeStart)) || (rangeEnd && sameDay(d, rangeEnd));
              const isInRange = inRange(d) && !isSelected;
              return (
                <button key={i} onClick={() => handleDayClick(d)}
                  className={`w-full aspect-square rounded-lg text-xs font-bold transition-colors flex items-center justify-center
                    ${!isCurrentMonth ? 'opacity-30' : ''}
                    ${isSelected ? 'bg-[#3b82f6] text-white'
                      : isInRange ? 'bg-[#3b82f6]/15 text-[#3b82f6]'
                      : 'text-[var(--text-main)] hover:bg-[var(--bg-main)]'}
                    ${isToday && !isSelected ? 'ring-1 ring-[#3b82f6]/40' : ''}
                  `}>
                  {d.getDate()}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2 mt-4">
            <button onClick={applyRange} disabled={!rangeStart}
              className="w-full py-2.5 bg-[#3b82f6] text-white rounded-xl text-sm font-bold hover:bg-blue-600 transition-colors disabled:opacity-50">
              Aplicar
            </button>
            <button onClick={cancelRange}
              className="w-full py-2.5 border border-[var(--border)] rounded-xl text-sm font-bold text-[var(--text-muted)] hover:bg-[var(--bg-main)] transition-colors">
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
