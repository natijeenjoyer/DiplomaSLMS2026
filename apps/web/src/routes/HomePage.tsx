import { BookOpen, Library, Search, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

const STATS = [
  { icon: BookOpen, label: 'Books in Catalog', value: '12,000+' },
  { icon: Library, label: 'Categories', value: '42' },
  { icon: Users, label: 'Active Members', value: '3,500+' },
];

const FEATURES = [
  {
    icon: Search,
    title: 'Smart Search',
    desc: 'Find any book in seconds with full-text search across titles, authors, and ISBNs.',
  },
  {
    icon: BookOpen,
    title: 'Reserve Online',
    desc: "Place a hold on any book and get notified when it's ready for pickup.",
  },
  {
    icon: Library,
    title: 'Track Your Loans',
    desc: 'View due dates, renew loans, and manage your reading history from anywhere.',
  },
];

export function HomePage() {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[hsl(221,83%,12%)] via-[hsl(221,83%,20%)] to-[hsl(221,83%,28%)]">
        {/* Subtle grid overlay */}
        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,0.8) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.8) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-24 sm:py-32">
          <div className="max-w-3xl">
            <p className="text-blue-300 text-sm font-semibold uppercase tracking-widest mb-4">
              University Library Portal
            </p>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-white leading-tight tracking-tight">
              Your University Library,{' '}
              <span className="text-blue-300">Reimagined</span>
            </h1>
            <p className="mt-6 text-lg text-blue-100/75 max-w-xl leading-relaxed">
              Search, reserve, and manage your library loans in one place. Available in Kazakh,
              Russian, and English.
            </p>

            {/* Search bar */}
            <div className="mt-10 flex gap-3 max-w-xl">
              <div className="relative flex-1">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-blue-300/70 pointer-events-none"
                />
                <Input
                  className="pl-10 h-12 rounded-xl bg-white/10 border-white/20 text-white placeholder:text-blue-200/50 focus-visible:ring-white/40 focus-visible:ring-offset-0"
                  placeholder="Search by title, author, or ISBN…"
                />
              </div>
              <Button
                size="lg"
                className="rounded-xl shrink-0 bg-white text-[hsl(221,83%,35%)] hover:bg-white/90 font-semibold shadow-md"
              >
                Search
              </Button>
            </div>

            {/* CTAs */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button
                variant="outline"
                className="border-white/25 text-white hover:bg-white/10 hover:text-white"
                asChild
              >
                <Link to="/catalog">Browse Catalog</Link>
              </Button>
              <Button variant="link" className="text-blue-200 hover:text-white px-0" asChild>
                <Link to="/register">Create account →</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Stats strip */}
      <section className="border-b border-border bg-surface">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
            {STATS.map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex items-center gap-4">
                <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                  <Icon size={22} className="text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-fg">{value}</p>
                  <p className="text-sm text-muted-fg">{label}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center mb-12">
          <h2 className="text-3xl font-bold text-fg">Everything you need</h2>
          <p className="mt-3 text-muted-fg">
            A modern library experience, built for students and faculty.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <Card key={title} className="p-6 hover:shadow-md transition-shadow">
              <CardContent className="p-0">
                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                  <Icon size={20} className="text-primary" />
                </div>
                <h3 className="font-semibold text-fg mb-2">{title}</h3>
                <p className="text-sm text-muted-fg leading-relaxed">{desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* CTA banner */}
      <section className="bg-primary/5 border-y border-border">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 text-center">
          <h2 className="text-2xl font-bold text-fg mb-3">Ready to get started?</h2>
          <p className="text-muted-fg mb-6">
            Create a free account and start accessing your university library today.
          </p>
          <Button size="lg" asChild>
            <Link to="/register">Create your account</Link>
          </Button>
        </div>
      </section>
    </>
  );
}
