import React from 'react';
import { BkuKomiteApp } from '@/components/bku-komite-app';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const supabaseUrl = process.env.VITE_SUPABASE_URL || '';
  const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || '';

  return <BkuKomiteApp serverUrl={supabaseUrl} serverAnonKey={supabaseAnonKey} />;
}
