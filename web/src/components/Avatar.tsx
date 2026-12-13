import type { User } from '../lib/api';

const sizes = { xs: 'h-8 w-8 text-xs', sm: 'h-11 w-11 text-sm', md: 'h-14 w-14 text-base', lg: 'h-24 w-24 text-2xl', xl: 'h-32 w-32 text-4xl' };
const dots = { xs: 'h-2.5 w-2.5', sm: 'h-3 w-3', md: 'h-3.5 w-3.5', lg: 'h-5 w-5', xl: 'h-6 w-6' };

// Quiet, warm tones for people without a photo
const palette = ['bg-[#2c2824]', 'bg-[#25292a]', 'bg-[#2b2528]', 'bg-[#272a24]'];

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}

export function Avatar({
  user,
  size = 'sm',
  showStatus = true,
  className = '',
}: {
  user: Pick<User, 'name' | 'avatarUrl'> & { online?: boolean };
  size?: keyof typeof sizes;
  showStatus?: boolean;
  className?: string;
}) {
  const color = palette[user.name.length % palette.length];
  return (
    <div className={`relative shrink-0 ${className}`}>
      {user.avatarUrl ? (
        <img src={user.avatarUrl} alt="" className={`${sizes[size]} rounded-full object-cover`} />
      ) : (
        <div className={`${sizes[size]} flex items-center justify-center rounded-full ${color} font-display text-ink-300 ring-1 ring-inset ring-white/[0.06]`}>
          {initials(user.name)}
        </div>
      )}
      {showStatus && user.online !== undefined && (
        <span
          title={user.online ? 'Online' : 'Offline'}
          className={`absolute bottom-0 right-0 ${dots[size]} rounded-full border-2 border-ink-950 ${user.online ? 'bg-go' : 'bg-ink-600'}`}
        />
      )}
    </div>
  );
}
