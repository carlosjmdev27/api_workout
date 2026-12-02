import { useId, type JSX } from 'react';

interface SegmentedControlProps<T extends string> {
  legend: string;
  /** Visually hidden legend (the context already names the choice). */
  hideLegend?: boolean;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/**
 * Segmented control built on native radio buttons (arrow keys, form semantics and
 * screen readers work out of the box).
 */
export function SegmentedControl<T extends string>({ legend, hideLegend = false, options, value, onChange }: SegmentedControlProps<T>): JSX.Element {
  const name = useId();
  return (
    <fieldset>
      <legend className={hideLegend ? 'sr-only' : 'mb-1.5 text-sm font-medium text-foreground'}>{legend}</legend>
      <div className="inline-grid auto-cols-fr grid-flow-col rounded-lg border border-border bg-muted/50 p-0.5">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex h-8 cursor-pointer items-center justify-center rounded-md px-3 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground has-[:checked]:bg-card has-[:checked]:text-foreground has-[:checked]:shadow-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring"
          >
            <input type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} className="sr-only" />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
