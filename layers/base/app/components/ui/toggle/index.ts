import type { VariantProps } from 'class-variance-authority';
import { cva } from 'class-variance-authority';

export { default as Toggle } from './Toggle.vue';

export const toggleVariants = cva(
  'inline-flex h-[34px] min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-sm bg-transparent px-3 font-sans text-[13px]/4 font-medium whitespace-nowrap text-muted-foreground transition-colors duration-150 ease-[cubic-bezier(.2,0,0,1)] outline-none hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:text-faint motion-reduce:transition-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4',
  {
    variants: {
      variant: {
        default:
          'data-[state=on]:bg-linear-to-b data-[state=on]:from-primary-hi data-[state=on]:to-primary-lo data-[state=on]:text-primary-foreground data-[state=on]:shadow-primary',
        outline:
          'data-[state=on]:bg-knob data-[state=on]:text-foreground data-[state=on]:shadow-raised data-[state=on]:sheen'
      },
      size: {
        default: '',
        sm: 'h-7 rounded-[10px] px-2 [&_svg:not([class*=size-])]:size-3.5'
      }
    },
    defaultVariants: {
      variant: 'default',
      size: 'default'
    }
  }
);

export type ToggleVariants = VariantProps<typeof toggleVariants>;
