import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createCompany, logout } from '@/app/actions'
import { supabaseServer } from '@/lib/supabase/server'

export default async function Account({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams
  const supabase = await supabaseServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const { data: profile } = await supabase.from('profiles').select('full_name, account_type').eq('id', user.id).single()
  const { data: memberships } = await supabase.from('company_members').select('role, companies(id, legal_name, trading_name, country_code, verification_state)').eq('profile_id', user.id)
  const isSeller = profile?.account_type === 'seller'
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4">
      <section className="card">
        <h1 className="font-head text-2xl font-bold text-dark">{profile?.full_name || 'Your account'}</h1>
        <p>{user.email}, {isSeller ? 'seller' : 'buyer'} account</p>
        <form action={logout}><button className="btn">Sign out</button></form>
      </section>
      {error && <p role="alert" className="font-semibold text-red-700">{error}</p>}
      {(memberships ?? []).map((m: any) => (
        <section key={m.companies.id} className="card border-l-4 border-l-gold">
          <h2 className="font-head text-xl font-bold">{m.companies.legal_name}</h2>
          <p>Your role: {m.role.replace('_', ' ')}. Country: {m.companies.country_code}. Verification: {m.companies.verification_state.replace('_', ' ')}.</p>
          <Link href={`/account/company/${m.companies.id}`} className="btn">Manage business</Link>
        </section>
      ))}
      {isSeller && !memberships?.length && (
        <form action={createCompany} className="card">
          <h2 className="font-head text-xl font-bold text-dark">Register your business</h2>
          <label className="lbl">Legal business name<input name="legal" required className="field" /></label>
          <label className="lbl">Trading name (optional)<input name="trading" className="field" /></label>
          <label className="lbl">Country code (for example NG)<input name="country" required maxLength={2} className="field uppercase" /></label>
          <button className="btn">Create business</button>
        </form>
      )}
    </main>
  )
}
