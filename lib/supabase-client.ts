import { createClient } from '@supabase/supabase-js'

let _supabase: ReturnType<typeof createClient> | null = null

export function getSupabase() {
  if (!_supabase) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (!supabaseUrl || !supabaseAnonKey) {
      throw new Error('Missing Supabase environment variables')
    }
    _supabase = createClient(supabaseUrl, supabaseAnonKey)
  }
  return _supabase
}

// Keep backward compat
export const supabase = typeof window !== 'undefined'
  ? createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )
  : (null as any)

export type Order = {
  id: string
  customer_name: string
  customer_phone: string
  pickup_address: string
  delivery_address: string
  pickup_time: string
  delivery_time_window_start: string
  delivery_time_window_end: string
  package_weight: number
  package_volume: number
  status: 'pending' | 'assigned' | 'in_transit' | 'delivered' | 'cancelled'
  assigned_vehicle_id: string | null
  created_at: string
  updated_at: string
}

export type Vehicle = {
  id: string
  vehicle_id: string
  vehicle_type: string
  capacity_weight: number
  capacity_volume: number
  current_weight: number
  current_volume: number
  status: 'active' | 'inactive' | 'maintenance'
  driver_name: string | null
  driver_phone: string | null
  location_latitude: number | null
  location_longitude: number | null
  created_at: string
  updated_at: string
}
