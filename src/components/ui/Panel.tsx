import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

interface PanelProps {
  title?: ReactNode;
  eyebrow?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  variant?: 'default' | 'system';
}

export function Panel({ title, eyebrow, action, children, className, bodyClassName, variant = 'default' }: PanelProps) {
  return (
    <section className={cn('panel', variant === 'system' && 'system-frame', 'flex flex-col', className)}>
      {(title || action || eyebrow) && (
        <header className="flex items-start justify-between gap-4 px-5 pt-4">
          <div className="min-w-0">
            {eyebrow && <div className="eyebrow mb-1">{eyebrow}</div>}
            {title && <h2 className="truncate text-[15px] font-semibold tracking-tight text-ink">{title}</h2>}
          </div>
          {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
        </header>
      )}
      <div className={cn('flex-1 px-5 pb-5', title || eyebrow ? 'pt-3' : 'pt-5', bodyClassName)}>{children}</div>
    </section>
  );
}
