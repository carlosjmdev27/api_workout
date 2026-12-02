import { useId, useRef, type JSX, type KeyboardEvent, type ReactNode } from 'react';

export interface TabItem<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

interface TabsProps<T extends string> {
  /** Accessible name of the tab list. */
  label: string;
  tabs: readonly TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Content of the selected tab. */
  children: ReactNode;
}

/**
 * WAI-ARIA tabs (manual list + panel): arrow keys / Home / End move between tabs, only the
 * active tab is in the Tab order. Styled as a segmented control.
 */
export function Tabs<T extends string>({ label, tabs, value, onChange, children }: TabsProps<T>): JSX.Element {
  const id = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = Math.max(0, tabs.findIndex((tab) => tab.value === value));

  const move = (event: KeyboardEvent<HTMLDivElement>): void => {
    const last = tabs.length - 1;
    const next =
      event.key === 'ArrowRight' ? (current === last ? 0 : current + 1)
      : event.key === 'ArrowLeft' ? (current === 0 ? last : current - 1)
      : event.key === 'Home' ? 0
      : event.key === 'End' ? last
      : null;
    const tab = next === null ? undefined : tabs[next];
    if (next === null || !tab) return;
    event.preventDefault();
    onChange(tab.value);
    refs.current[next]?.focus();
  };

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label={label} onKeyDown={move} className="grid auto-cols-fr grid-flow-col rounded-lg border border-border bg-muted/50 p-0.5">
        {tabs.map((tab, index) => {
          const selected = index === current;
          return (
            <button
              key={tab.value}
              ref={(element) => {
                refs.current[index] = element;
              }}
              type="button"
              role="tab"
              id={`${id}-tab-${tab.value}`}
              aria-selected={selected}
              aria-controls={`${id}-panel`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(tab.value)}
              className={`flex h-9 items-center justify-center gap-1.5 rounded-md text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                selected ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" tabIndex={0} id={`${id}-panel`} aria-labelledby={`${id}-tab-${tabs[current]?.value ?? ''}`}>
        {children}
      </div>
    </div>
  );
}
