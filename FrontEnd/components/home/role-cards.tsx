import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { FoodIcon, type FoodIconName } from '../food-icon'

const ROLES: { href: string; icon: FoodIconName; title: string; body: string; points: string[] }[] = [
  {
    href: '/restaurant',
    icon: 'pot',
    title: 'Restaurant kitchen',
    body: 'See what may go unsold before service and log the real numbers after each shift.',
    points: ['Predicted vs actual surplus', 'Submit shift production & sales', 'Track every donation'],
  },
  {
    href: '/charity',
    icon: 'bag',
    title: 'Charity pantry',
    body: 'Get an early heads-up, then accept the offers that fit your capacity and pickup window.',
    points: ['Morning availability', 'Accept, partly accept or decline', 'Confirm collection'],
  },
  {
    href: '/admin',
    icon: 'broccoli',
    title: 'Admin control room',
    body: 'Watch the whole system: impact, prediction accuracy, matching and workflow health.',
    points: ['Meals saved vs wasted', 'Model MAE & flagged items', 'n8n workflow monitor'],
  },
]

export function RoleCards() {
  return (
    <section className="flex flex-col gap-5" aria-labelledby="roles-title">
      <h2 id="roles-title" className="font-display text-3xl font-semibold">
        Pick your seat at the table
      </h2>
      <div className="grid gap-5 md:grid-cols-3">
        {ROLES.map((r) => (
          <Link key={r.href} href={r.href} className="group sticker flex flex-col gap-4 p-6 transition-transform hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
            <FoodIcon name={r.icon} size={88} />
            <div className="flex flex-col gap-1">
              <h3 className="font-display text-2xl font-semibold">{r.title}</h3>
              <p className="text-pretty leading-relaxed text-muted-foreground">{r.body}</p>
            </div>
            <ul className="flex flex-col gap-1.5">
              {r.points.map((p) => (
                <li key={p} className="flex items-center gap-2 text-sm font-semibold">
                  <span aria-hidden className="size-2 rounded-full bg-accent" />
                  {p}
                </li>
              ))}
            </ul>
            <span className="mt-auto inline-flex items-center gap-1 font-display font-medium text-primary">
              Open dashboard <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}
