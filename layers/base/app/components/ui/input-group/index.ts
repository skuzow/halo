import type { VariantProps } from 'class-variance-authority';
import { cva } from 'class-variance-authority';

export { default as InputGroup } from './InputGroup.vue';
export { default as InputGroupAddon } from './InputGroupAddon.vue';
export { default as InputGroupInput } from './InputGroupInput.vue';

export const inputGroupVariants = cva(
  'group/input-group relative flex w-full min-w-0 items-center gap-1 bg-secondary shadow-field transition-colors duration-150 ease-[cubic-bezier(.2,0,0,1)] has-[[data-slot=input-group-control]:focus]:outline-2 has-[[data-slot=input-group-control]:focus]:outline-offset-2 has-[[data-slot=input-group-control]:focus]:outline-ring data-[capturing=true]:has-[[data-slot=input-group-control]:focus]:outline-ring-capturing has-[[data-slot=input-group-control][aria-invalid=true]]:shadow-[var(--well-shadow),inset_0_0_0_1.5px_var(--destructive)] data-[drag=true]:bg-primary-soft data-[drag=true]:shadow-[var(--well-shadow),inset_0_0_0_1.5px_var(--primary-ink)] motion-reduce:transition-none',
  {
    variants: {
      size: {
        default: 'h-10 rounded-md pr-1 pl-3',
        lg: 'h-16 rounded-lg pr-2 pl-[18px]'
      }
    },
    defaultVariants: {
      size: 'default'
    }
  }
);

export type InputGroupVariants = VariantProps<typeof inputGroupVariants>;

export const inputGroupAddonVariants = cva(
  'inline-flex cursor-text items-center gap-1.5 font-sans text-sm/5 text-muted-foreground select-none [&>svg:not([class*=size-])]:size-4 group-data-[size=lg]/input-group:[&>svg:not([class*=size-])]:size-[18px]',
  {
    variants: {
      align: {
        'inline-start': 'order-first',
        'inline-end': 'order-last'
      }
    },
    defaultVariants: {
      align: 'inline-start'
    }
  }
);

export type InputGroupAddonVariants = VariantProps<
  typeof inputGroupAddonVariants
>;
