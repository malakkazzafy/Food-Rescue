import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { FoodIcon, type FoodIconName } from '../food-icon'

const ORBIT: { name: FoodIconName; className: string; size: number; delay: string }[] = [
  { name: 'egg', className: 'left-[2%] top-[14%]', size: 86, delay: '0s' },
  { name: 'cherries', className: 'right-[4%] top-[6%]', size: 82, delay: '-1.2s' },
  { name: 'box', className: 'left-[6%] bottom-[8%]', size: 90, delay: '-2.4s' },
  { name: 'bag', className: 'right-[2%] bottom-[14%]', size: 92, delay: '-3.1s' },
  { name: 'watermelon', className: 'left-[40%] -bottom-[4%]', size: 70, delay: '-0.6s' },
]

export function Hero() {
  return (
    <section className="grid items-center gap-10 pt-2 md:grid-cols-2" aria-labelledby="hero-title">
      <div className="flex animate-rise flex-col gap-6">
        <p className="w-fit rounded-full border-2 border-border bg-card px-3 py-1 text-sm font-bold text-muted-foreground">
          Cairo pilot · 6 restaurants · 4 charities
        </p>
        <h1 id="hero-title" className="text-balance font-display text-5xl font-semibold leading-[1.05] md:text-6xl">
          Good food deserves a <span className="text-primary">second plate.</span>
        </h1>
        <p className="max-w-lg text-pretty text-lg leading-relaxed text-muted-foreground">
          Every morning we predict which meals may go unsold. Every evening we match the real leftovers with nearby charities and
          coordinate the pickup, so less food ends up in the bin.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/restaurant" className="candy-btn bg-primary text-primary-foreground">
            {"I'm a restaurant"}
            <ArrowRight className="size-4" />
          </Link>
          <Link href="/charity" className="candy-btn bg-accent text-accent-foreground">
            {"I'm a charity"}
            <ArrowRight className="size-4" />
          </Link>
          <Link href="/admin" className="candy-btn border-2 border-border bg-card text-foreground">
            Admin view
          </Link>
        </div>
      </div>

      <div className="relative mx-auto aspect-square w-full max-w-md" aria-hidden>
        <div className="absolute inset-[12%] rounded-full border-[10px] border-card bg-leaf-soft shadow-[0_10px_0_0_var(--border)]" />
        <div className="absolute inset-[22%] rounded-full border-2 border-dashed border-primary/30" />
        <div className="absolute inset-0 grid place-items-center">
          <FoodIcon name="mascot" size={210} motion="float" priority />
        </div>
        {ORBIT.map((o) => (
          <div key={o.name} className={`absolute ${o.className} animate-float`} style={{ animationDelay: o.delay }}>
            <FoodIcon name={o.name} size={o.size} motion="none" />
          </div>
        ))}
      </div>
    </section>
  )
}
