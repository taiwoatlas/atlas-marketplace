'use server'
import { redirect } from 'next/navigation'
import { supabaseServer } from '@/lib/supabase/server'

const t = (f: FormData, k: string): string => String(f.get(k) ?? '').trim()
const go = (path: string, key: 'error' | 'notice', msg: string): never => redirect(`${path}?${key}=${encodeURIComponent(msg)}`)

export async function saveManufacturer(f: FormData) {
  const supabase = await supabaseServer()
  const cc = t(f, 'country').toUpperCase()
  const { error } = await supabase.from('manufacturers').insert({ name: t(f, 'name'), country_code: /^[A-Z]{2}$/.test(cc) ? cc : null })
  if (error) go('/admin/catalogue', 'error', error.code === '23505' ? 'That manufacturer already exists' : error.message)
  go('/admin/catalogue', 'notice', 'Manufacturer added')
}

export async function saveProduct(f: FormData) {
  const supabase = await supabaseServer()
  const categoryId = t(f, 'category_id')
  const { data: attrs } = await supabase.from('category_attributes').select('*').eq('category_id', categoryId)
  const specs: Record<string, string | number> = {}
  for (const a of (attrs ?? []) as any[]) {
    const raw = t(f, `spec_${a.key}`)
    if (!raw) { if (a.required) go('/admin/catalogue', 'error', `${a.label} is required`); continue }
    if (a.data_type === 'number') {
      const n = Number(raw)
      if (!Number.isFinite(n) || n <= 0) go('/admin/catalogue', 'error', `${a.label} must be a positive number`)
      specs[a.key] = n
    } else if (a.data_type === 'enum') {
      if (!(a.options ?? []).includes(raw)) go('/admin/catalogue', 'error', `${a.label} has an invalid value`)
      specs[a.key] = raw
    } else specs[a.key] = raw.slice(0, 300)
  }
  const { error } = await supabase.from('products').insert({ category_id: categoryId, manufacturer_id: t(f, 'manufacturer_id'), model: t(f, 'model'), description: t(f, 'description') || null, specs })
  if (error) go('/admin/catalogue', 'error', error.code === '23505' ? 'That model already exists for this manufacturer' : error.message)
  go('/admin/catalogue', 'notice', 'Product added')
}

export async function saveOffer(f: FormData) {
  const id = t(f, 'company_id'), path = `/account/company/${id}/listings`
  const supabase = await supabaseServer()
  const num = (k: string): number | null => (t(f, k) ? Number(t(f, k)) : null)
  const { error } = await supabase.from('product_offers').insert({
    product_id: t(f, 'product_id'), company_id: id, branch_id: t(f, 'branch_id'), condition: t(f, 'condition'),
    price: Number(t(f, 'price')), currency: t(f, 'currency').toUpperCase(), quantity: Number(t(f, 'quantity')),
    year_made: num('year'), hours_used: num('hours'), warranty: t(f, 'warranty') || null, notes: t(f, 'notes') || null,
  })
  if (error) go(path, 'error', error.message)
  go(path, 'notice', 'Listing saved as a draft')
}

export async function offerStatus(f: FormData) {
  const to = t(f, 'to'), dest = to.startsWith('/') && !to.startsWith('//') ? to : '/account'
  const supabase = await supabaseServer()
  const { error } = await supabase.from('product_offers').update({ status: t(f, 'status') }).eq('id', t(f, 'id'))
  if (error) go(dest, 'error', error.message)
  go(dest, 'notice', 'Listing updated')
}
