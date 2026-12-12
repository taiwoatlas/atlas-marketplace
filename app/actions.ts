'use server'
import { redirect } from 'next/navigation'
import { supabaseServer } from '@/lib/supabase/server'

const text = (f: FormData, k: string) => String(f.get(k) ?? '').trim()
const fail = (path: string, msg: string): never => redirect(`${path}?error=${encodeURIComponent(msg)}`)

export async function register(f: FormData) {
  const email = text(f, 'email'), password = String(f.get('password') ?? ''), name = text(f, 'name')
  const type = text(f, 'type') === 'seller' ? 'seller' : 'buyer'
  if (!/^\S+@\S+\.\S+$/.test(email)) fail('/register', 'Enter a valid email address')
  if (name.length < 2) fail('/register', 'Enter your full name')
  if (password.length < 10) fail('/register', 'Use a password of at least 10 characters')
  const supabase = await supabaseServer()
  const { error } = await supabase.auth.signUp({
    email, password,
    options: { data: { full_name: name, account_type: type }, emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL}/auth/callback` },
  })
  if (error) fail('/register', error.message)
  redirect('/login?notice=' + encodeURIComponent('Check your email to confirm your account, then sign in.'))
}

export async function login(f: FormData) {
  const supabase = await supabaseServer()
  const { error } = await supabase.auth.signInWithPassword({ email: text(f, 'email'), password: String(f.get('password') ?? '') })
  if (error) fail('/login', 'Wrong email or password, or the email is not confirmed yet')
  redirect('/account')
}

export async function logout() {
  const supabase = await supabaseServer()
  await supabase.auth.signOut()
  redirect('/')
}

export async function createCompany(f: FormData) {
  const country = text(f, 'country').toUpperCase()
  if (text(f, 'legal').length < 2) fail('/account', 'Enter the legal business name')
  if (!/^[A-Z]{2}$/.test(country)) fail('/account', 'Use a two-letter country code, such as NG')
  const supabase = await supabaseServer()
  const { error } = await supabase.rpc('create_company', { p_legal: text(f, 'legal'), p_trading: text(f, 'trading'), p_country: country })
  if (error) fail('/account', error.message)
  redirect('/account')
}
