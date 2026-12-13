import Image from 'next/image'
import { cn } from '@/lib/utils'

export const FOOD_ICONS = {
  mascot: 'Mandy the tangerine',
  pot: 'Smiling cooking pot',
  bag: 'Smiling grocery bag',
  broccoli: 'Broccoli with glasses and clipboard',
  egg: 'Sunny-side-up egg',
  box: 'Smiling takeaway box',
  cherries: 'Two hugging cherries',
  watermelon: 'Watermelon slice holding a heart',
  onigiri: 'Sleepy rice ball',
} as const

export type FoodIconName = keyof typeof FOOD_ICONS

interface FoodIconProps {
  name: FoodIconName
  size?: number
  motion?: 'none' | 'bob' | 'float' | 'hover'
  decorative?: boolean
  className?: string
  priority?: boolean
}

export function FoodIcon({ name, size = 40, motion = 'hover', decorative = true, className, priority }: FoodIconProps) {
  return (
    <Image
      src={`/food/${name}.png`}
      alt={decorative ? '' : FOOD_ICONS[name]}
      aria-hidden={decorative || undefined}
      width={size}
      height={size}
      priority={priority}
      draggable={false}
      className={cn(
        'pointer-events-none select-none object-contain drop-shadow-[0_4px_6px_rgba(30,60,40,0.18)]',
        motion === 'bob' && 'animate-bob',
        motion === 'float' && 'animate-float',
        motion === 'hover' && 'transition-transform duration-300 group-hover:-translate-y-1 group-hover:rotate-[-6deg] group-hover:scale-110',
        className,
      )}
      style={{ width: size, height: size }}
    />
  )
}
