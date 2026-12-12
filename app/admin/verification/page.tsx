import { redirect } from 'next/navigation'
import { setVerification } from '@/app/company-actions'
import { supabaseServer } from '@/lib/supabase/server'

export default async function Verification({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams
  const supabase = await supabaseServer()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const { data: roles } = await supabase.from('staff_roles').select('role').eq('profile_id', user.id)
  if (!roles?.some((r: any) => r.role === 'verification' || r.role === 'super_admin')) redirect('/account')
  const { data: list } = await supabase.from('companies').select('*, seller_branches(id)').in('verification_state', ['submitted', 'under_review']).order('created_at')
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4">
      <h1 className="font-head text-2xl font-bold text-dark">Seller verification queue</h1>
      {error && <p role="alert" className="font-semibold text-red-700">{error}</p>}
      {!list?.length && <p>Nothing waiting for review.</p>}
      {(list ?? []).map((c: any) => (
        <section key={c.id} className="card">
          <h2 className="font-head text-xl font-bold">{c.legal_name}</h2>
          <p>{c.country_code}. Registration: {c.registration_number}. {c.business_address}. {c.phone}. {c.website}<br />Branches: {c.seller_branches?.length ?? 0}. Status: {String(c.verification_state).replace('_', ' ')}</p>
          <form action={setVerification} className="flex flex-wrap gap-2">
            <input type="hidden" name="company_id" value={c.id} />
            {([['under_review', 'Start review'], ['verified', 'Verify'], ['rejected', 'Reject'], ['suspended', 'Suspend']] as const).map(([s, l]) => (
              <button key={s} name="state" value={s} className="btn">{l}</button>
            ))}
          </form>
        </section>
      ))}
    </main>
  )
}
