import type { ReactNode } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { InformationCircleIcon, Loading03Icon } from '@hugeicons/core-free-icons';

export function EmptyMessage({ icon, loading, children }: { icon?: boolean; loading?: boolean; children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 py-12 text-center text-xs text-muted-foreground">
      {loading && <HugeiconsIcon icon={Loading03Icon} className="size-6 animate-spin text-primary" />}
      {icon && <HugeiconsIcon icon={InformationCircleIcon} className="size-6" />}
      <span>{children}</span>
    </div>
  );
}
