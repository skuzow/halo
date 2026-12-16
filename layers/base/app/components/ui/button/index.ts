import type { VariantProps } from 'class-variance-authority';
import { cva } from 'class-variance-authority';

export { default as Button } from './Button.vue';

export const buttonVariants = cva(
  'relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-md font-sans text-sm/5 font-medium whitespace-nowrap no-underline transition-[background-color,color,filter,transform] duration-150 ease-[cubic-bezier(.2,0,0,1)] outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:not-disabled:scale-[.97] disabled:pointer-events-none disabled:bg-secondary disabled:bg-none disabled:text-faint disabled:shadow-none aria-disabled:pointer-events-none aria-disabled:bg-secondary aria-disabled:bg-none aria-disabled:text-faint aria-disabled:shadow-none motion-reduce:transition-none motion-reduce:active:scale-100 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4',
  {
    variants: {
      variant: {
        default:
          'bg-linear-to-b from-primary-hi to-primary-lo text-primary-foreground shadow-primary hover:brightness-105',
        contrast:
          'bg-linear-to-b from-contrast-hi to-contrast-lo text-contrast-foreground shadow-primary hover:brightness-110',
        secondary:
          'bg-secondary text-secondary-foreground shadow-raised sheen hover:bg-secondary-hover',
        destructive:
          'bg-secondary text-destructive shadow-raised sheen hover:bg-secondary-hover',
        outline:
          'bg-transparent text-foreground shadow-[inset_0_0_0_1px_var(--input)] hover:bg-accent',
        ghost:
          'bg-transparent text-muted-foreground hover:bg-accent hover:text-foreground',
        link: 'h-auto! bg-none p-0! text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground'
      },
      size: {
        default: 'h-10 px-[18px]',
        sm: 'h-8 gap-1.5 rounded-sm px-3 text-[13px] [&_svg:not([class*=size-])]:size-3.5',
        lg: 'h-12 px-[22px] text-[15px] [&_svg:not([class*=size-])]:size-[18px]',
        icon: 'size-10 p-0',
        'icon-sm': 'size-8 rounded-sm p-0 [&_svg:not([class*=size-])]:size-3.5',
        'icon-lg': 'size-12 p-0 [&_svg:not([class*=size-])]:size-[18px]'
      }
    },
    defaultVariants: {
      variant: 'secondary',
      size: 'default'
    }
  }
);

export type ButtonVariants = VariantProps<typeof buttonVariants>;
