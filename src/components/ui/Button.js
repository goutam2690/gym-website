import clsx from 'clsx';
import { LoaderCircle } from 'lucide-react';
import Link from 'next/link';

const VARIANTS = {
  solid: 'bg-ember text-ink hover:bg-ember-hot',
  outline: 'border border-chalk/35 text-chalk hover:border-chalk hover:bg-chalk hover:text-ink',
  dark: 'bg-iron text-chalk hover:bg-line',
  danger: 'bg-bad text-ink hover:brightness-110',
};
const SIZES = { sm: 'min-h-9 px-3.5 text-sm', md: 'min-h-11 px-5 text-[0.95rem]', lg: 'min-h-14 px-8 text-base' };

const classes = (variant, size, className) =>
  clsx(
    'inline-flex items-center justify-center gap-2 font-semibold transition duration-200 ease-lift active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50',
    VARIANTS[variant], SIZES[size], className
  );

export function Button({ variant = 'solid', size = 'md', loading = false, className, children, disabled, type = 'button', ...props }) {
  return (
    <button type={type} disabled={disabled || loading} className={classes(variant, size, className)} {...props}>
      {loading && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function ButtonLink({ variant = 'solid', size = 'md', className, ...props }) {
  return <Link className={classes(variant, size, className)} {...props} />;
}
