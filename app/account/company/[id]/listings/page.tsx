import Link from 'next/link'
import { notFound } from 'next/navigation'
import { offerStatus, saveOffer } from '@/app/catalogue-actions'
import { money } from '@/lib/units'
import { supabaseServer } from '@/lib/supabase/server'

const CONDITIONS = ['new', 'used', 'refurbished', 'reconditioned', 'ex_demo', 'rental']

export default async function Listings({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; notice?: string }> }) {
  const { id } = await params
  const { error, notice } = await searchParams
  const supabase = await supabaseServer()
  const { data: c } = await supabase.from('companies').select('id, legal_name, verification_state').eq('id', id).maybeSingle()
  if (!c) notFound()
  const { data: branches } = await supabase.from('seller_branches').select('id, name').eq('company_id', id)
  const { data: products } = await supabase.from('products').select('id, model, manufacturers(name)').eq('status', 'active').order('model')
  const { data: offers } = await supabase.from('product_offers').select('*, products(model, manufacturers(name)), seller_branches(name)').eq('company_id', id).order('created_at', { ascending: false })
  const path = `/account/company/${id}/listings`
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4">
      <Link href={`/account/company/${id}`} className="text-primary underline">Back to business</Link>
      <h1 className="font-head text-2xl font-bold text-dark">{c.legal_name}: listings</h1>
      {error && <p role="alert" className="font-semibold text-red-700">{error}</p>}
      {notice && <p role="status" className="font-semibold text-primary">{notice}</p>}
      {c.verification_state !== 'verified' && <p className="card">Your business must be verified before listings can be submitted for review. You can still save drafts.</p>}
      {(offers ?? []).map((o: any) => (
        <form key={o.id} action={offerStatus} className="card border-l-4 border-l-gold">
          <input type="hidden" name="id" value={o.id} /><input type="hidden" name="to" value={path} />
          <p><b>{o.products?.manufacturers?.name} {o.products?.model}</b>, {String(o.condition).replace('_', ' ')}<br />{money(Number(o.price), o.currency)}, quantity {o.quantity}, {o.seller_branches?.name}<br />Status: <b>{String(o.status).replace('_', ' ')}</b></p>
          {['draft', 'rejected', 'paused'].includes(o.status) && <button name="status" value="pending_review" className="btn">Submit for review</button>}
          {o.status === 'active' && <button name="status" value="paused" className="btn">Pause</button>}
        </form>
      ))}
      {!products?.length ? <p className="card">The catalogue has no products yet. Catalogue staff must add them first.</p> : !branches?.length ? <p className="card">Add a branch first.</p> : (
        <form action={saveOffer} className="card">
          <h2 className="font-head text-xl font-bold">New listing</h2>
          <input type="hidden" name="company_id" value={id} />
          <label className="lbl">Machine<select name="product_id" required className="field">{products.map((p: any) => <option key={p.id} value={p.id}>{p.manufacturers?.name} {p.model}</option>)}</select></label>
          <label className="lbl">Branch holding the stock<select name="branch_id" required className="field">{branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
          <label className="lbl">Condition<select name="condition" className="field">{CONDITIONS.map((x) => <option key={x} value={x}>{x.replace('_', ' ')}</option>)}</select></label>
          <label className="lbl">Price<input name="price" type="number" step="0.01" min="0.01" required className="field" /></label>
          <label className="lbl">Currency code<input name="currency" defaultValue="NGN" maxLength={3} required className="field uppercase" /></label>
          <label className="lbl">Quantity in stock<input name="quantity" type="number" min="0" required className="field" /></label>
          <label className="lbl">Year made (used)<input name="year" type="number" className="field" /></label>
          <label className="lbl">Operating hours (used)<input name="hours" type="number" min="0" className="field" /></label>
          <label className="lbl">Warranty<input name="warranty" className="field" /></label>
          <label className="lbl">Notes (no phone numbers or contact details)<textarea name="notes" rows={3} className="field" /></label>
          <button className="btn">Save draft</button>
        </form>
      )}
    </main>
  )
}
