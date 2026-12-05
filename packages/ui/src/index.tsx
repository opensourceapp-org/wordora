import * as Dialog from '@radix-ui/react-dialog'
import * as Dropdown from '@radix-ui/react-dropdown-menu'
import { Slot } from '@radix-ui/react-slot'
import { cx } from '@wordora/shared'
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'

export function Button({
  variant = 'secondary',
  className,
  asChild,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; asChild?: boolean }) {
  const Comp = asChild ? Slot : 'button'
  return (
    <Comp
      className={cx(
        'inline-flex h-8 items-center justify-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium transition disabled:opacity-40',
        variant === 'primary' && 'bg-accent text-white hover:brightness-95',
        variant === 'secondary' && 'bg-black/5 text-ink hover:bg-black/8 dark:bg-white/8 dark:hover:bg-white/12',
        variant === 'ghost' && 'text-ink hover:bg-black/5 dark:hover:bg-white/8',
        variant === 'danger' && 'text-danger hover:bg-danger/10',
        className,
      )}
      {...props}
    />
  )
}

export function IconButton({ label, className, active, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex h-7 w-7 items-center justify-center rounded-md text-ink/80 hover:bg-black/6 dark:hover:bg-white/10',
        active && 'bg-accent-soft text-accent',
        className,
      )}
      {...props}
    />
  )
}

export function DialogRoot(props: Dialog.DialogProps) {
  return <Dialog.Root {...props} />
}

export function DialogContent({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-40 bg-[#1c1c1a]/30" />
      <Dialog.Content className="fixed left-1/2 top-[12vh] z-50 w-[min(440px,calc(100vw-2rem))] -translate-x-1/2 rounded-xl bg-sidebar p-5 shadow-[0_24px_80px_rgba(28,28,26,0.18)]">
        <Dialog.Title className="text-[15px] font-semibold text-ink">{title}</Dialog.Title>
        {description ? <Dialog.Description className="mt-1 text-[13px] leading-5 text-muted">{description}</Dialog.Description> : null}
        <div className="mt-4">{children}</div>
      </Dialog.Content>
    </Dialog.Portal>
  )
}

export function DialogClose(props: { children: ReactNode }) {
  return <Dialog.Close asChild>{props.children}</Dialog.Close>
}

export const Menu = Dropdown.Root
export const MenuTrigger = Dropdown.Trigger
export const MenuContent = ({ children }: { children: ReactNode }) => (
  <Dropdown.Portal>
    <Dropdown.Content className="z-50 min-w-44 rounded-lg bg-sidebar p-1 shadow-[0_12px_40px_rgba(28,28,26,0.16)]" sideOffset={6}>
      {children}
    </Dropdown.Content>
  </Dropdown.Portal>
)
export const MenuItem = ({ children, onSelect }: { children: ReactNode; onSelect?: () => void }) => (
  <Dropdown.Item className="cursor-pointer rounded-md px-2 py-1.5 text-[13px] text-ink outline-none data-[highlighted]:bg-black/5" onSelect={onSelect}>
    {children}
  </Dropdown.Item>
)

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="mb-3 block text-[12px] font-medium text-muted">
      {label}
      <div className="mt-1">{children}</div>
    </label>
  )
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx('h-8 w-full rounded-md border border-line bg-paper px-2 text-[13px] text-ink outline-none focus:border-accent', props.className)} />
}
