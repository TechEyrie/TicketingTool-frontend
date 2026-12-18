import { avatarTint, initials } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Two letters, a calm tint, and no image request when there is no picture. */
export function Avatar({
  name,
  src,
  size = 'md',
  className,
}: {
  name: string;
  src?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const dimensions = {
    xs: 'size-5 text-[9px]',
    sm: 'size-6 text-[10px]',
    md: 'size-8 text-[11px]',
    lg: 'size-10 text-[13px]',
  }[size];

  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name}
        className={cn('shrink-0 rounded-full border border-border object-cover', dimensions, className)}
      />
    );
  }

  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full font-medium',
        avatarTint(name),
        dimensions,
        className,
      )}
      title={name}
      aria-hidden
    >
      {initials(name) || '?'}
    </span>
  );
}

export function AvatarStack({
  people,
  max = 4,
}: {
  people: Array<{ id: string; name: string; avatarUrl?: string | null }>;
  max?: number;
}) {
  const shown = people.slice(0, max);
  const rest = people.length - shown.length;

  return (
    <div className="flex items-center">
      {shown.map((person) => (
        <Avatar
          key={person.id}
          name={person.name}
          src={person.avatarUrl}
          size="sm"
          className="-ml-1.5 ring-2 ring-surface first:ml-0"
        />
      ))}
      {rest > 0 ? (
        <span className="-ml-1.5 flex size-6 items-center justify-center rounded-full bg-surface-muted text-[10px] text-muted-foreground ring-2 ring-surface">
          +{rest}
        </span>
      ) : null}
    </div>
  );
}
