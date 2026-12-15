import Link from 'next/link'
import { notFound } from 'next/navigation'
import { equivalent, money } from '@/lib/units'
import { supabaseServer } from '@/lib/supabase/server'

const days = (d: string): number => Math.floor((Date.now() - Date.parse(d)) / 864e5)

export default async function Product({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await supabaseServer()
  const { data: p } = await supabase.from('products').select('*, manufacturers(name, country_code), product_categories(name)').eq('id', id).maybeSingle()
  if (!p) notFound()
  const { data: attrs } = await supabase.from('category_attributes').select('*').eq('category_id', p.category_id).order('sort')
  const { data: offers } = await supabase.from('public_offers').select('*').eq('product_id', id).order('price')
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <Link href="/catalogue" className="text-primary underline">Back to catalogue</Link>
      <section className="card">
        <p className="text-sm">{p.product_categories?.name}</p>
        <h1 className="font-head text-3xl font-bold text-dark">{p.manufacturers?.name} {p.model}</h1>
        {p.description && <p className="mt-2">{p.description}</p>}
      </section>
      <section className="card">
        <h2 className="font-head text-xl font-bold">Specifications</h2>
        <dl>{(attrs ?? []).filter((a: any) => p.specs?.[a.key] != null).map((a: any) => {
          const v = p.specs[a.key], eq = a.data_type === 'number' ? equivalent(Number(v), a.unit) : null
          return <div key={a.key} className="flex justify-between border-t border-line py-2"><dt>{a.label}</dt><dd className="font-semibold">{String(v)}{a.unit ? ` ${a.unit}` : ''}{eq ? ` (${eq})` : ''}</dd></div>
        })}</dl>
      </section>
      <section className="card">
        <h2 className="font-head text-xl font-bold">Available offers</h2>
        <p className="text-sm">Sellers are verified by ATLAS. Seller details are handled by ATLAS and are not shown.</p>
        {!offers?.length && <p className="mt-2">No confirmed stock right now.</p>}
        {(offers ?? []).map((o: any) => (
          <div key={o.id} className="mt-3 border-t border-line pt-3">
            <p className="text-xl font-bold text-primary">{money(Number(o.price), o.currency)}</p>
            <p>{String(o.condition).replace('_', ' ')}{o.year_made ? `, ${o.year_made}` : ''}{o.hours_used != null ? `, ${o.hours_used} hours` : ''}. {o.available} available.</p>
            {o.warranty && <p>Warranty: {o.warranty}</p>}
            <p className="text-sm">Stock confirmed {days(o.stock_verified_at) === 0 ? 'today' : `${days(o.stock_verified_at)} days ago`}</p>
          </div>
        ))}
      </section>
    </main>
  )
}
