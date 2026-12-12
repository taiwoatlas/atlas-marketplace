import { NextResponse } from 'next/server'
import { supabaseServer } from '@/lib/supabase/server'

export async function GET(req: Request) {
  const code = new URL(req.url).searchParams.get('code')
  if (code) {
    const supabase = await supabaseServer()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) return NextResponse.redirect(`${process.env.NEXT_PUBLIC_SITE_URL}/account`)
  }
  return NextResponse.redirect(`${process.env.NEXT_PUBLIC_SITE_URL}/login?error=${encodeURIComponent('That link is invalid or has expired')}`)
}
