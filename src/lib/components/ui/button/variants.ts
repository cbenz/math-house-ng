type ButtonVariant =
	| 'default'
	| 'secondary'
	| 'outline'
	| 'destructive-soft'
	| 'body-panel'
	| 'body-panel-active';

type ButtonSize = 'default' | 'sm' | 'icon' | 'icon-lg';

type ButtonVariantsArgs = {
	variant?: ButtonVariant;
	size?: ButtonSize;
	className?: string;
};

const base =
	'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:outline-none';

const variantClasses: Record<ButtonVariant, string> = {
	default: 'bg-sky-600 text-white hover:bg-sky-700',
	secondary: 'bg-slate-100 text-slate-700 hover:bg-slate-200',
	outline: 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
	'destructive-soft': 'border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100',
	'body-panel':
		'border-2 border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50',
	'body-panel-active': 'border-2 border-emerald-600 bg-emerald-100 text-emerald-900'
};

const sizeClasses: Record<ButtonSize, string> = {
	default: 'h-9 px-4 py-2',
	sm: 'h-8 px-3 text-xs',
	icon: 'h-9 w-9 p-0',
	'icon-lg': 'h-12 w-12 p-0 rounded-xl'
};

export function buttonVariants({
	variant = 'default',
	size = 'default',
	className = ''
}: ButtonVariantsArgs = {}): string {
	return [base, variantClasses[variant], sizeClasses[size], className].filter(Boolean).join(' ');
}

export type { ButtonVariant, ButtonSize };
