import Link from 'next/link'
import { equivalent, money } from '@/lib/units'
import { supabaseServer } from '@/lib/supabase/server'

export default async function Catalogue({ searchParams }: { searchParams: Promise<{ q?: string; category?: string; fuel?: string; minhp?: string }> }) {
  const { q = '', category = '', fuel = '', minhp = '' } = await searchParams
  const supabase = await supabaseServer()
  const { data: cats } = await supabase.from('product_categories').select('id, slug, name, parent_id').not('parent_id', 'is', null).order('sort')
  let query = supabase.from('products').select('id, model, specs, manufacturers(name), product_categories(name, slug)').eq('status', 'active')
  const cat = (cats ?? []).find((c: any) => c.slug === category)
  if (cat) query = query.eq('category_id', cat.id)
  if (q) query = query.ilike('model', `%${q.replace(/[%_]/g, '')}%`)
  if (fuel) query = query.eq('specs->>fuel_type', fuel)
  const { data } = await query.limit(60)
  const min = Number(minhp) || 0
  const products = (data ?? []).filter((p: any) => !min || Number(p.specs?.horsepower ?? p.specs?.rated_output ?? 0) >= min)
  const { data: offers } = await supabase.from('public_offers').select('product_id, price, currency').in('product_id', products.map((p: any) => p.id))
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <h1 className="font-head text-3xl font-bold text-dark">Machinery catalogue</h1>
      <form className="card grid gap-2 sm:grid-cols-2">
        <label className="lbl">Search model<input name="q" defaultValue={q} className="field" /></label>
        <label className="lbl">Category<select name="category" defaultValue={category} className="field"><option value="">All categories</option>{(cats ?? []).map((c: any) => <option key={c.id} value={c.slug}>{c.name}</option>)}</select></label>
        <label className="lbl">Fuel<select name="fuel" defaultValue={fuel} className="field"><option value="">Any</option><option>diesel</option><option>petrol</option><option>kerosene</option><option>electric</option><option>gas</option></select></label>
        <label className="lbl">Minimum power (hp or kW)<input name="minhp" type="number" defaultValue={minhp} className="field" /></label>
        <button className="btn">Search</button>
      </form>
      {!products.length && <p>No machines match. Try fewer filters.</p>}
      {products.map((p: any) => {
        const mine = (offers ?? []).filter((o: any) => o.product_id === p.id)
        const low = mine.length ? mine.reduce((a: any, b: any) => (Number(b.price) < Number(a.price) ? b : a)) : null
        const hp = p.specs?.horsepower
        return (
          <Link key={p.id} href={`/catalogue/${p.id}`} className="card block border-l-4 border-l-gold">
            <h2 className="font-head text-xl font-bold">{p.manufacturers?.name} {p.model}</h2>
            <p className="text-sm">{p.product_categories?.name}</p>
            <p>{hp ? `${hp} hp (${equivalent(Number(hp), 'hp')}), ` : ''}{p.specs?.fuel_type ?? ''}</p>
            <p className="font-semibold text-primary">{low ? `${mine.length} offer${mine.length > 1 ? 's' : ''} from ${money(Number(low.price), low.currency)}` : 'No offers available yet'}</p>
          </Link>
        )
      })}
    </main>
  )
}
