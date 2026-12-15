import { redirect } from 'next/navigation'
import { offerStatus, saveManufacturer, saveProduct } from '@/app/catalogue-actions'
import { supabaseServer } from '@/lib/supabase/server'

export default async function AdminCatalogue({ searchParams }: { searchParams: Promise<{ error?: string; notice?: string; category?: string }> }) {
  const { error, notice, category = '' } = await searchParams
  const supabase = await supabaseServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const { data: roles } = await supabase.from('staff_roles').select('role').eq('profile_id', user.id)
  if (!roles?.some((r: any) => r.role === 'catalogue' || r.role === 'super_admin')) redirect('/account')
  const { data: cats } = await supabase.from('product_categories').select('id, slug, name').not('parent_id', 'is', null).order('name')
  const { data: mfrs } = await supabase.from('manufacturers').select('id, name').order('name')
  const cat = (cats ?? []).find((c: any) => c.slug === category)
  const { data: attrs } = cat ? await supabase.from('category_attributes').select('*').eq('category_id', cat.id).order('sort') : { data: [] }
  const { data: pending } = await supabase.from('product_offers').select('id, price, currency, quantity, condition, products(model, manufacturers(name)), companies(legal_name)').eq('status', 'pending_review')
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4">
      <h1 className="font-head text-2xl font-bold text-dark">Catalogue management</h1>
      {error && <p role="alert" className="font-semibold text-red-700">{error}</p>}
      {notice && <p role="status" className="font-semibold text-primary">{notice}</p>}
      <section className="card">
        <h2 className="font-head text-xl font-bold">Listings waiting for review</h2>
        {!pending?.length && <p>Nothing waiting.</p>}
        {(pending ?? []).map((o: any) => (
          <form key={o.id} action={offerStatus} className="mt-3 border-t border-line pt-3">
            <input type="hidden" name="id" value={o.id} /><input type="hidden" name="to" value="/admin/catalogue" />
            <p><b>{o.products?.manufacturers?.name} {o.products?.model}</b>, {o.condition}, {o.currency} {o.price}, qty {o.quantity}<br />Seller: {o.companies?.legal_name}</p>
            <button name="status" value="active" className="btn">Approve</button><button name="status" value="rejected" className="btn">Reject</button>
          </form>
        ))}
      </section>
      <form action={saveManufacturer} className="card">
        <h2 className="font-head text-xl font-bold">Add a manufacturer</h2>
        <label className="lbl">Name<input name="name" required className="field" /></label>
        <label className="lbl">Country code<input name="country" maxLength={2} className="field uppercase" /></label>
        <button className="btn">Add manufacturer</button>
      </form>
      <form method="get" className="card">
        <h2 className="font-head text-xl font-bold">Add a product</h2>
        <label className="lbl">Step 1: category<select name="category" defaultValue={category} className="field"><option value="">Choose</option>{(cats ?? []).map((c: any) => <option key={c.id} value={c.slug}>{c.name}</option>)}</select></label>
        <button className="btn">Load specification fields</button>
      </form>
      {cat && (
        <form action={saveProduct} className="card">
          <h2 className="font-head text-xl font-bold">Step 2: {cat.name}</h2>
          <input type="hidden" name="category_id" value={cat.id} />
          <label className="lbl">Manufacturer<select name="manufacturer_id" required className="field">{(mfrs ?? []).map((m: any) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
          <label className="lbl">Model<input name="model" required className="field" /></label>
          {(attrs ?? []).map((a: any) => (
            <label key={a.key} className="lbl">{a.label}{a.unit ? ` (${a.unit})` : ''}{a.required ? ' *' : ''}
              {a.data_type === 'enum'
                ? <select name={`spec_${a.key}`} required={a.required} className="field"><option value="">Choose</option>{a.options.map((o: string) => <option key={o}>{o}</option>)}</select>
                : <input name={`spec_${a.key}`} required={a.required} inputMode={a.data_type === 'number' ? 'decimal' : 'text'} className="field" />}
            </label>
          ))}
          <label className="lbl">Description<textarea name="description" rows={3} className="field" /></label>
          <button className="btn">Add product</button>
        </form>
      )}
    </main>
  )
}
