import { Img } from '@/components/ui/Img';

export function Wordmark({ name, logoUrl }) {
  if (logoUrl) return <Img src={logoUrl} alt={name} width={160} height={40} className="h-9 w-auto object-contain" />;
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 26 18" className="h-4.5 w-6.5 fill-ember" aria-hidden>
        <path d="M0 7h26v4H0zM4 0h4v18H4zM18 0h4v18h-4z" />
      </svg>
      <span className="display text-xl tracking-[-0.03em]">{name}</span>
    </span>
  );
}
