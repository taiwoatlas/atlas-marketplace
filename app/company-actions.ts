'use server'
import { redirect } from 'next/navigation'
import { supabaseServer } from '@/lib/supabase/server'

const t = (f: FormData, k: string): string => String(f.get(k) ?? '').trim()
const back = (id: string, key: 'error' | 'notice', msg: string): never =>
  redirect(`/account/company/${id}?${key}=${encodeURIComponent(msg)}`)

export async function updateCompany(f: FormData) {
  const id = t(f, 'company_id'), years = t(f, 'years'), site = t(f, 'website')
  if (site && !/^https?:\/\//.test(site)) back(id, 'error', 'The website must start with http:// or https://')
  if (years && !(Number(years) >= 0 && Number(years) <= 200)) back(id, 'error', 'Years in operation must be between 0 and 200')
  const supabase = await supabaseServer()
  const { error } = await supabase.from('companies').update({
    trading_name: t(f, 'trading_name') || null, registration_number: t(f, 'registration_number') || null,
    business_address: t(f, 'business_address') || null, phone: t(f, 'phone') || null, website: site || null,
    description: t(f, 'description') || null, rep_name: t(f, 'rep_name') || null, years_operating: years ? Number(years) : null,
  }).eq('id', id)
  if (error) back(id, 'error', error.message)
  back(id, 'notice', 'Business details saved')
}

export async function submitVerification(f: FormData) {
  const id = t(f, 'company_id')
  const supabase = await supabaseServer()
  const { error } = await supabase.from('companies').update({ verification_state: 'submitted' }).eq('id', id)
  if (error) back(id, 'error', error.message)
  back(id, 'notice', 'Submitted for review')
}

export async function addBranch(f: FormData) {
  const id = t(f, 'company_id'), lat = Number(t(f, 'latitude')), lng = Number(t(f, 'longitude')), cc = t(f, 'country').toUpperCase()
  if (!/^[A-Z]{2}$/.test(cc)) back(id, 'error', 'Use a two-letter country code, such as NG')
  if (!t(f, 'latitude') || !t(f, 'longitude') || !(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) back(id, 'error', 'Enter valid coordinates. Latitude is -90 to 90 and longitude is -180 to 180.')
  const supabase = await supabaseServer()
  const { error } = await supabase.from('seller_branches').insert({
    company_id: id, name: t(f, 'name'), country_code: cc, state: t(f, 'state') || null, city: t(f, 'city'), address: t(f, 'address'),
    latitude: lat, longitude: lng, phone: t(f, 'phone') || null, opening_hours: t(f, 'hours') || null, delivery_coverage: t(f, 'delivery') || null,
  })
  if (error) back(id, 'error', error.message)
  back(id, 'notice', 'Branch added')
}

export async function addMember(f: FormData) {
  const id = t(f, 'company_id')
  const supabase = await supabaseServer()
  const { error } = await supabase.rpc('add_member_by_email', { p_company: id, p_email: t(f, 'email'), p_role: t(f, 'role') })
  if (error) back(id, 'error', error.message)
  back(id, 'notice', 'Team member saved')
}

export async function assignBranch(f: FormData) {
  const id = t(f, 'company_id')
  const supabase = await supabaseServer()
  const { error } = await supabase.from('branch_staff').insert({ branch_id: t(f, 'branch_id'), profile_id: t(f, 'profile_id') })
  if (error) back(id, 'error', error.code === '23505' ? 'Already assigned to that branch' : error.message)
  back(id, 'notice', 'Branch assigned')
}

export async function setVerification(f: FormData) {
  const supabase = await supabaseServer()
  const { error } = await supabase.from('companies').update({ verification_state: t(f, 'state') }).eq('id', t(f, 'company_id'))
  redirect('/admin/verification' + (error ? `?error=${encodeURIComponent(error.message)}` : ''))
}
