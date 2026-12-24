import { ChevronDown, LoaderCircle, TriangleAlert, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import { errorMessage } from '@/services/api';
import { cx } from '@/utils/labels';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
const VARIANT: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent hover:bg-accent-hover',
  secondary: 'border border-line-strong bg-card text-fg hover:bg-raised hover:border-[color-mix(in_srgb,var(--fg)_30%,transparent)]',
  ghost: 'text-mute hover:text-fg hover:bg-[color-mix(in_srgb,var(--fg)_7%,transparent)]',
  danger: 'border border-line-strong text-bad hover:bg-bad-soft',
};
const SIZE = { sm: 'h-8 gap-1.5 px-3 text-[0.8125rem]', md: 'h-10 gap-2 px-4 text-sm', lg: 'h-12 gap-2 px-6 text-base' };
export const buttonClass = (variant: Variant = 'primary', size: keyof typeof SIZE = 'md') =>
  cx('inline-flex shrink-0 items-center justify-center rounded-[7px] font-medium whitespace-nowrap transition-colors duration-150 select-none disabled:pointer-events-none disabled:opacity-50', VARIANT[variant], SIZE[size]);

type ButtonProps = ComponentProps<'button'> & { variant?: Variant; size?: keyof typeof SIZE; loading?: boolean };
export function Button({ variant, size, loading, disabled, children, className, type = 'button', ...rest }: ButtonProps) {
  return (
    <button type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={cx(buttonClass(variant, size), className)} {...rest}>
      {loading && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
export function LinkButton({ variant, size, className, ...rest }: LinkProps & { variant?: Variant; size?: keyof typeof SIZE }) {
  return <Link className={cx(buttonClass(variant, size), className)} {...rest} />;
}

export function Field({ label, hint, error, optional, children }: { label: string; hint?: ReactNode; error?: string; optional?: boolean; children: (p: { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string }) => ReactNode }) {
  const id = useId();
  const noteId = `${id}-note`;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 flex justify-between text-sm font-medium">
        {label}
        {optional && <span className="font-normal text-mute">Optional</span>}
      </label>
      {children({ id, ...(error && { 'aria-invalid': true as const }), ...((error || hint) && { 'aria-describedby': noteId }) })}
      {(error || hint) && (
        <p id={noteId} className={cx('mt-1.5 text-[0.8125rem]', error ? 'text-bad' : 'text-mute')}>
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
export const Input = ({ className, ...p }: ComponentProps<'input'>) => <input className={cx('field h-10', className)} {...p} />;
export const Textarea = ({ className, ...p }: ComponentProps<'textarea'>) => <textarea className={cx('field resize-y leading-relaxed', className)} {...p} />;
export function Select({ options, placeholder, className, ...p }: ComponentProps<'select'> & { options: { value: string; label: string }[]; placeholder?: string }) {
  return (
    <div className={cx('relative', className)}>
      <select className="field h-10 appearance-none truncate pr-9" {...p}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute top-3 right-3 size-4 text-mute" aria-hidden />
    </div>
  );
}

/** A row of exclusive choices, built on radio inputs so arrow keys work. */
export function Choices<T extends string | number>({ legend, options, value, onChange, columns }: { legend: string; options: { value: T; label: string; note?: string }[]; value: T; onChange: (v: T) => void; columns?: string }) {
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">{legend}</legend>
      <div className={cx('grid gap-2', columns ?? 'grid-cols-3')}>
        {options.map((o) => (
          <label
            key={o.value}
            className="flex cursor-pointer flex-col justify-center rounded-[7px] border border-line-strong bg-card px-3 py-2 text-sm transition-colors hover:bg-raised has-checked:border-accent has-checked:bg-accent-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
          >
            <input type="radio" name={name} className="sr-only" checked={o.value === value} onChange={() => onChange(o.value)} />
            <span className="font-medium">{o.label}</span>
            {o.note && <span className="mt-0.5 text-[0.8125rem] leading-snug text-mute">{o.note}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="m-auto w-[calc(100vw-2rem)] max-w-md rounded-xl border border-line-strong bg-raised p-0 text-fg shadow-pop open:animate-[pop-in_.18s_ease-out]"
    >
      {open && (
        <div className="p-6">
          <div className="mb-3 flex items-start justify-between gap-4">
            <h2 id={titleId} className="text-lg">
              {title}
            </h2>
            <button onClick={onClose} aria-label="Close" className="-mt-1 -mr-2 rounded p-1.5 text-mute hover:text-fg">
              <X className="size-4" />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
export function ConfirmDialog({ open, onClose, onConfirm, title, body, action, loading, tone = 'danger' }: { open: boolean; onClose: () => void; onConfirm: () => void; title: string; body: ReactNode; action: string; loading?: boolean; tone?: 'danger' | 'primary' }) {
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <p className="text-sm text-mute">{body}</p>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button variant={tone} loading={loading} onClick={onConfirm}>
          {action}
        </Button>
      </div>
    </Dialog>
  );
}

export function Menu({ label, trigger, children, className, triggerClass }: { label: string; trigger: ReactNode; children: (close: () => void) => ReactNode; className?: string; triggerClass?: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const items = () => [...(root.current?.querySelectorAll<HTMLElement>('[role^=menuitem]') ?? [])];
  useEffect(() => {
    if (!open) return;
    items()[0]?.focus();
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  return (
    <div
      ref={root}
      className="relative"
      onKeyDown={(e) => {
        if (!open) return;
        if (e.key === 'Escape' || e.key === 'Tab') {
          setOpen(false);
          button.current?.focus();
        }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          const list = items();
          const at = list.indexOf(document.activeElement as HTMLElement);
          list[(at + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]?.focus();
        }
      }}
    >
      <button ref={button} type="button" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} className={triggerClass}>
        {trigger}
      </button>
      {open && (
        <div role="menu" className={cx('absolute z-40 min-w-48 rounded-lg border border-line-strong bg-raised p-1 shadow-pop animate-[pop-in_.14s_ease-out]', className)}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}
export const menuItemClass = 'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm hover:bg-accent-soft focus-visible:bg-accent-soft focus-visible:outline-none';

export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={cx('animate-[shimmer_1.6s_ease-in-out_infinite] rounded-md bg-notch', className)} />;

export function EmptyState({ title, body, action, children }: { title: string; body: ReactNode; action?: ReactNode; children?: ReactNode }) {
  return (
    <div className="grid items-center gap-8 rounded-xl border border-dashed border-line-strong px-6 py-10 sm:px-10 md:grid-cols-[1fr_auto]">
      <div className="max-w-md">
        <h2 className="text-lg">{title}</h2>
        <p className="mt-2 text-mute">{body}</p>
        {action && <div className="mt-6 flex flex-wrap gap-3">{action}</div>}
      </div>
      {children}
    </div>
  );
}
export function LoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-4 rounded-xl border border-line-strong bg-card px-5 py-4">
      <TriangleAlert className="size-5 text-warn" aria-hidden />
      <p className="flex-1 text-sm">{errorMessage(error)}</p>
      <Button variant="secondary" size="sm" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
export function Tag({ children, tone = 'plain' }: { children: ReactNode; tone?: 'plain' | 'good' | 'warn' | 'accent' }) {
  const color = { plain: 'bg-[color-mix(in_srgb,var(--fg)_7%,transparent)] text-fg', good: 'bg-good-soft text-good', warn: 'bg-warn-soft text-warn', accent: 'bg-accent-soft text-accent-text' }[tone];
  return <span className={cx('inline-flex items-center rounded-[5px] px-2 py-0.5 text-[0.8125rem] whitespace-nowrap', color)}>{children}</span>;
}
export function PageHeader({ title, body, actions }: { title: string; body?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="text-[1.75rem] leading-tight tracking-[-0.025em]">{title}</h1>
        {body && <div className="mt-1.5 max-w-2xl text-mute">{body}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}
export function Panel({ title, note, children, className }: { title?: string; note?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('min-w-0 rounded-xl border border-line bg-card p-5 sm:p-6', className)}>
      {title && (
        <div className="mb-5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-base">{title}</h2>
          {note && <div className="text-[0.8125rem] text-mute">{note}</div>}
        </div>
      )}
      {children}
    </section>
  );
}
