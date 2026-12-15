import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { addBranch, addMember, assignBranch, submitVerification, updateCompany } from '@/app/company-actions'
import { supabaseServer } from '@/lib/supabase/server'

const ROLES = ['admin', 'branch_manager', 'sales_rep', 'inventory_manager', 'finance_officer']

export default async function Company({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; notice?: string }> }) {
  const { id } = await params
  const { error, notice } = await searchParams
  const supabase = await supabaseServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const { data: c } = await supabase.from('companies').select('*').eq('id', id).maybeSingle()
  if (!c) notFound()
  const { data: mine } = await supabase.from('company_members').select('role').eq('company_id', id).eq('profile_id', user.id).maybeSingle()
  const { data: branches } = await supabase.from('seller_branches').select('*').eq('company_id', id).order('created_at')
  const { data: members } = await supabase.from('company_members').select('role, profile_id, profiles(full_name)').eq('company_id', id)
  const canEdit = mine?.role === 'owner' || mine?.role === 'admin'
  const canSubmit = canEdit && (c.verification_state === 'incomplete' || c.verification_state === 'rejected')
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4">
      <Link href="/account" className="text-primary underline">Back to account</Link>
      <Link href={`/account/company/${id}/listings`} className="btn">Machinery listings</Link>
      {error && <p role="alert" className="font-semibold text-red-700">{error}</p>}
      {notice && <p role="status" className="font-semibold text-primary">{notice}</p>}
      <section className="card">
        <h1 className="font-head text-2xl font-bold text-dark">{c.legal_name}</h1>
        <p>Verification: <b>{String(c.verification_state).replace('_', ' ')}</b>. Your role: {mine?.role ?? 'staff'}.</p>
        {canSubmit && <form action={submitVerification}><input type="hidden" name="company_id" value={id} /><button className="btn">Submit for verification</button></form>}
      </section>

      <form action={updateCompany} className="card">
        <h2 className="font-head text-xl font-bold">Business details</h2>
        <input type="hidden" name="company_id" value={id} />
        {([['trading_name', 'Trading name'], ['registration_number', 'Registration number'], ['business_address', 'Business address'], ['phone', 'Business phone'], ['website', 'Website (https://...)'], ['rep_name', 'Authorised representative']] as const).map(([k, l]) => (
          <label key={k} className="lbl">{l}<input name={k} defaultValue={c[k] ?? ''} disabled={!canEdit} className="field" /></label>
        ))}
        <label className="lbl">Years in operation<input name="years" type="number" min={0} defaultValue={c.years_operating ?? ''} disabled={!canEdit} className="field" /></label>
        <label className="lbl">Description<textarea name="description" defaultValue={c.description ?? ''} disabled={!canEdit} className="field" rows={3} /></label>
        {canEdit && <button className="btn">Save details</button>}
      </form>

      <section className="card">
        <h2 className="font-head text-xl font-bold">Branches</h2>
        {(branches ?? []).map((b: any) => (
          <p key={b.id} className="mt-3 border-t border-line pt-3"><b>{b.name}</b><br />{b.address}, {b.city}, {b.country_code}<br />
            <a className="text-primary underline" target="_blank" rel="noopener noreferrer" href={`https://www.openstreetmap.org/?mlat=${b.latitude}&mlon=${b.longitude}#map=17/${b.latitude}/${b.longitude}`}>{b.latitude}, {b.longitude}</a></p>
        ))}
        {!branches?.length && <p>No branches yet.</p>}
      </section>

      {canEdit && (
        <form action={addBranch} className="card">
          <h2 className="font-head text-xl font-bold">Add a branch</h2>
          <input type="hidden" name="company_id" value={id} />
          {([['name', 'Branch name'], ['country', 'Country code (NG)'], ['state', 'State or region'], ['city', 'City'], ['address', 'Street address'], ['phone', 'Branch phone'], ['hours', 'Opening hours'], ['delivery', 'Delivery coverage']] as const).map(([k, l]) => (
            <label key={k} className="lbl">{l}<input name={k} required={['name', 'country', 'city', 'address'].includes(k)} className="field" /></label>
          ))}
          <label className="lbl">Latitude<input name="latitude" inputMode="decimal" required className="field" placeholder="7.377535" /></label>
          <label className="lbl">Longitude<input name="longitude" inputMode="decimal" required className="field" placeholder="3.947028" /></label>
          <p className="mt-2 text-sm">Tip: in Google or OpenStreetMap maps, press and hold on the entrance and copy the two numbers shown. A map pin picker arrives with the map phase.</p>
          <button className="btn">Add branch</button>
        </form>
      )}

      <section className="card">
        <h2 className="font-head text-xl font-bold">Team</h2>
        {(members ?? []).map((m: any) => <p key={m.profile_id}>{m.profiles?.full_name || 'Team member'}: {String(m.role).replace('_', ' ')}</p>)}
      </section>

      {mine?.role === 'owner' && (
        <>
          <form action={addMember} className="card">
            <h2 className="font-head text-xl font-bold">Add a team member</h2>
            <input type="hidden" name="company_id" value={id} />
            <label className="lbl">Their registered email<input name="email" type="email" required className="field" /></label>
            <label className="lbl">Role<select name="role" className="field">{ROLES.map((r) => <option key={r} value={r}>{r.replace('_', ' ')}</option>)}</select></label>
            <button className="btn">Add member</button>
          </form>
          {!!branches?.length && (
            <form action={assignBranch} className="card">
              <h2 className="font-head text-xl font-bold">Assign a person to a branch</h2>
              <input type="hidden" name="company_id" value={id} />
              <label className="lbl">Branch<select name="branch_id" className="field">{branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
              <label className="lbl">Person<select name="profile_id" className="field">{(members ?? []).map((m: any) => <option key={m.profile_id} value={m.profile_id}>{m.profiles?.full_name || 'Team member'}</option>)}</select></label>
              <button className="btn">Assign</button>
            </form>
          )}
        </>
      )}
    </main>
  )
}
