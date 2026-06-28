import { Link } from 'react-router-dom'
import {
  Mic,
  FileSpreadsheet,
  Shield,
  BarChart3,
  Sparkles,
  CheckCircle2,
} from 'lucide-react'
import { BrandLogo } from '../components/BrandLogo'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'

const features = [
  {
    title: 'Voice-first inspections',
    desc: 'Operators dictate measurements; ControlNest maps speech to the correct Excel cells in real time.',
    icon: Mic,
  },
  {
    title: 'Excel-native templates',
    desc: 'Upload plant templates, preserve structure, and automate styling for empty, filled, and invalid states.',
    icon: FileSpreadsheet,
  },
  {
    title: 'AI-powered parsing',
    desc: 'Flexible phrasing like “PT1 sample one equals 12.5” is normalized into structured quality data.',
    icon: Sparkles,
  },
  {
    title: 'Enterprise RBAC',
    desc: 'Super admins, company leaders, supervisors, and operators each get the right level of visibility.',
    icon: Shield,
  },
  {
    title: 'Live operational analytics',
    desc: 'Monitor throughput, deviations, and inspection trends with dashboards tuned for manufacturing.',
    icon: BarChart3,
  },
]

const plans = [
  {
    name: 'Pilot',
    price: 'R 9 500',
    cadence: '/ plant / mo',
    highlights: ['Up to 25 operators', 'Voice reporting', 'Standard support'],
  },
  {
    name: 'Scale',
    price: 'R 24 500',
    cadence: '/ plant / mo',
    highlights: ['Unlimited templates', 'Advanced analytics', 'AI usage pool'],
    featured: true,
  },
  {
    name: 'Enterprise',
    price: 'Let’s talk',
    cadence: 'custom SLA',
    highlights: ['Dedicated success', 'Private VPC options', 'Custom AI playbooks'],
  },
]

const testimonials = [
  {
    quote:
      'ControlNest cut our line-side data entry by more than half. Voice capture just works on the noisy floor.',
    author: 'Elena Rossi',
    title: 'VP Quality, Nordic Alloy',
  },
  {
    quote:
      'Finally, a QMS layer that respects our Excel templates instead of forcing another rigid form builder.',
    author: 'Marcus Chen',
    title: 'Plant Manager, Pacific Components',
  },
]

export function LandingPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6">
      <section className="grid gap-12 py-16 lg:grid-cols-2 lg:items-center lg:py-24">
        <div>
          <div className="mb-6 flex items-center gap-3">
            <BrandLogo className="h-12 w-12 rounded-2xl shadow-sm ring-1 ring-slate-200/90 sm:h-14 sm:w-14 dark:ring-slate-600" />
            <span className="text-xl font-bold tracking-tight text-cn-navy sm:text-2xl dark:text-white">
              ControlNest
            </span>
          </div>
          <p className="inline-flex items-center gap-2 rounded-full border border-cn-blue/20 bg-cn-blue/5 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-cn-blue dark:border-cn-accent/30 dark:bg-cn-accent/10 dark:text-cn-accent">
            <Sparkles className="h-3.5 w-3.5" />
            AI + Voice for the shop floor
          </p>
          <h1 className="mt-6 text-4xl font-bold leading-tight tracking-tight text-cn-navy sm:text-5xl dark:text-white">
            Industrial quality inspections, spoken into precision.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-slate-600 dark:text-slate-400">
            ControlNest connects Web Speech, AI reasoning, and Excel automation so your teams
            capture measurements faster—with audit-ready digital reports and live supervisory
            visibility.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/register">
              <Button className="!px-6 !py-3 text-base">Start a trial</Button>
            </Link>
            <Link to="/login">
              <Button variant="secondary" className="!px-6 !py-3 text-base">
                Sign in
              </Button>
            </Link>
          </div>
          <div className="mt-10 flex flex-wrap gap-6 text-sm text-slate-600 dark:text-slate-400">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Multi-tenant isolation
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Database-secure backbone
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Realtime dashboards
            </div>
          </div>
        </div>
        <Card className="relative overflow-hidden border-cn-blue/10 bg-gradient-to-br from-white to-slate-50 dark:from-slate-900 dark:to-slate-950">
          <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-cn-accent/20 blur-3xl" />
          <div className="relative space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-cn-blue dark:text-cn-accent">
              Live command
            </p>
            <p className="text-2xl font-bold text-cn-navy dark:text-white">Shift 2 · Line B</p>
            <div className="rounded-xl border border-slate-200 bg-white/80 p-4 text-sm dark:border-slate-700 dark:bg-slate-900/80">
              <p className="text-slate-500">Voice transcript</p>
              <p className="mt-2 font-medium text-cn-navy dark:text-slate-100">
                “PT1 sample 1 equals 12.5 — within tolerance.”
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-emerald-50 p-3 dark:bg-emerald-950/40">
                <p className="text-xs text-emerald-700 dark:text-emerald-300">Mapped cell</p>
                <p className="font-mono text-base font-semibold">AL15</p>
              </div>
              <div className="rounded-xl bg-amber-50 p-3 dark:bg-amber-950/40">
                <p className="text-xs text-amber-800 dark:text-amber-200">Pending cells</p>
                <p className="text-base font-semibold">6</p>
              </div>
            </div>
          </div>
        </Card>
      </section>

      <section id="features" className="scroll-mt-24 py-16">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold text-cn-navy dark:text-white">
            Built for regulated manufacturing
          </h2>
          <p className="mt-3 text-slate-600 dark:text-slate-400">
            Everything you need to modernize inspections without ripping out the spreadsheets your
            auditors already trust.
          </p>
        </div>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <Card key={f.title} className="hover:-translate-y-0.5 transition-transform">
              <f.icon className="h-8 w-8 text-cn-blue dark:text-cn-accent" />
              <h3 className="mt-4 text-lg font-semibold text-cn-navy dark:text-white">{f.title}</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{f.desc}</p>
            </Card>
          ))}
        </div>
      </section>

      <section id="pricing" className="scroll-mt-24 py-16">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold text-cn-navy dark:text-white">Transparent pricing</h2>
          <p className="mt-3 text-slate-600 dark:text-slate-400">
            Start with a pilot line, prove ROI on voice capture, then scale across plants. Figures
            are in South African rand (R), excluding VAT unless stated.
          </p>
        </div>
        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {plans.map((p) => (
            <Card
              key={p.name}
              className={`flex flex-col ${p.featured ? 'border-cn-blue shadow-lg ring-2 ring-cn-blue/20 dark:border-cn-accent dark:ring-cn-accent/20' : ''}`}
            >
              <p className="text-sm font-semibold uppercase tracking-wide text-cn-blue dark:text-cn-accent">
                {p.name}
              </p>
              <p className="mt-4 text-4xl font-bold text-cn-navy dark:text-white">
                {p.price}{' '}
                <span className="text-base font-normal text-slate-500">{p.cadence}</span>
              </p>
              <ul className="mt-6 flex-1 space-y-2 text-sm text-slate-600 dark:text-slate-400">
                {p.highlights.map((h) => (
                  <li key={h} className="flex gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                    {h}
                  </li>
                ))}
              </ul>
              <Link to="/register" className="mt-8 block">
                <Button className="w-full" variant={p.featured ? 'primary' : 'secondary'}>
                  {p.name === 'Enterprise' ? 'Talk to sales' : 'Choose plan'}
                </Button>
              </Link>
            </Card>
          ))}
        </div>
      </section>

      <section id="testimonials" className="scroll-mt-24 py-16">
        <h2 className="text-center text-3xl font-bold text-cn-navy dark:text-white">
          Trusted on the shop floor
        </h2>
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {testimonials.map((t) => (
            <Card key={t.author}>
              <p className="text-lg font-medium text-cn-navy dark:text-white">“{t.quote}”</p>
              <p className="mt-4 text-sm font-semibold text-cn-blue dark:text-cn-accent">
                {t.author}
              </p>
              <p className="text-sm text-slate-500">{t.title}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="py-20">
        <Card className="flex flex-col items-center gap-6 bg-gradient-to-r from-cn-navy to-cn-blue p-10 text-center text-white dark:from-slate-900 dark:to-cn-navy">
          <BrandLogo className="h-14 w-14 rounded-2xl ring-2 ring-white/50" />
          <h2 className="text-3xl font-bold">Ready to modernize quality reporting?</h2>
          <p className="max-w-xl text-white/85">
            Launch ControlNest for a single line or your entire enterprise—your data stays isolated
            per tenant with enterprise-grade security on your Database.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link to="/register">
              <Button className="!bg-white !text-cn-navy hover:!bg-slate-100">
                Create company account
              </Button>
            </Link>
            <Link to="/login">
              <Button
                variant="secondary"
                className="!border-white/40 !bg-transparent !text-white hover:!bg-white/10"
              >
                Book a live demo
              </Button>
            </Link>
          </div>
        </Card>
      </section>
    </div>
  )
}
