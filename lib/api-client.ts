/**
 * API Service Layer
 * Handles all communication with the backend
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api'

export interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: string
  message?: string
}

// ============================
// ORDERS API
// ============================

export interface OrderInput {
  customer_name: string
  customer_phone?: string
  delivery_address: string
  delivery_latitude: number
  delivery_longitude: number
  delivery_date: string // YYYY-MM-DD
  weight_kg: number
  volume_m3: number
  delivery_time_window_start: string // HH:mm:ss
  delivery_time_window_end: string // HH:mm:ss
}

export interface Order extends OrderInput {
  id: string
  status: 'pending' | 'assigned' | 'delivered' | 'cancelled'
  created_at: string
  updated_at: string
  delivered_at?: string
}

export const ordersApi = {
  async createOrder(order: OrderInput): Promise<Order> {
    const response = await fetch(`${API_URL}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(order),
    })
    if (!response.ok) throw new Error(`Failed to create order: ${response.statusText}`)
    return response.json()
  },

  async listOrders(status?: string, skip?: number, limit?: number): Promise<Order[]> {
    const params = new URLSearchParams()
    if (status) params.append('status', status)
    if (skip !== undefined) params.append('skip', skip.toString())
    if (limit !== undefined) params.append('limit', limit.toString())

    const response = await fetch(`${API_URL}/orders?${params}`)
    if (!response.ok) throw new Error(`Failed to fetch orders: ${response.statusText}`)
    const data = await response.json()
    return data.items || data
  },

  async getOrder(orderId: string): Promise<Order> {
    const response = await fetch(`${API_URL}/orders/${orderId}`)
    if (!response.ok) throw new Error(`Failed to fetch order: ${response.statusText}`)
    return response.json()
  },

  async updateOrderStatus(orderId: string, status: string) {
    const response = await fetch(`${API_URL}/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    if (!response.ok) throw new Error(`Failed to update order status: ${response.statusText}`)
    return response.json()
  },

  async deleteOrder(orderId: string) {
    const response = await fetch(`${API_URL}/orders/${orderId}`, {
      method: 'DELETE',
    })
    if (!response.ok) throw new Error(`Failed to delete order: ${response.statusText}`)
  },
}

// ============================
// VEHICLES API
// ============================

export interface VehicleInput {
  name: string
  max_weight_kg: number
  max_volume_m3: number
  cost_per_km: number
  has_traffic_permit?: boolean
  is_active?: boolean
}

export interface Vehicle extends VehicleInput {
  id: string
  created_at: string
  updated_at: string
}

export const vehiclesApi = {
  async createVehicle(vehicle: VehicleInput): Promise<Vehicle> {
    const response = await fetch(`${API_URL}/vehicles`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(vehicle),
    })
    if (!response.ok) throw new Error(`Failed to create vehicle: ${response.statusText}`)
    return response.json()
  },

  async listVehicles(isActive?: boolean) {
    const params = new URLSearchParams()
    if (isActive !== undefined) params.append('is_active', isActive.toString())
    
    const response = await fetch(`${API_URL}/vehicles?${params}`)
    if (!response.ok) throw new Error(`Failed to fetch vehicles: ${response.statusText}`)
    const data = await response.json()
    return data.items || data
  },

  async getVehicle(vehicleId: string): Promise<Vehicle> {
    const response = await fetch(`${API_URL}/vehicles/${vehicleId}`)
    if (!response.ok) throw new Error(`Failed to fetch vehicle: ${response.statusText}`)
    return response.json()
  },

  async updateVehicle(vehicleId: string, updates: Partial<VehicleInput>) {
    const response = await fetch(`${API_URL}/vehicles/${vehicleId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    })
    if (!response.ok) throw new Error(`Failed to update vehicle: ${response.statusText}`)
    return response.json()
  },

  async toggleVehicleStatus(vehicleId: string): Promise<Vehicle> {
    const response = await fetch(`${API_URL}/vehicles/${vehicleId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    })
    if (!response.ok) throw new Error(`Failed to toggle vehicle status: ${response.statusText}`)
    return response.json()
  },

  async deleteVehicle(vehicleId: string) {
    const response = await fetch(`${API_URL}/vehicles/${vehicleId}`, {
      method: 'DELETE',
    })
    if (!response.ok) throw new Error(`Failed to delete vehicle: ${response.statusText}`)
  },
}

// ============================
// OPTIMIZATION API
// ============================

export interface OptimizeRoute {
  vehicle_id: string
  orders: Order[]
  total_distance_km: number
  total_weight_kg: number
  total_volume_m3: number
  estimated_cost: number
}

export interface OptimizeResult {
  optimization_run_id: string
  success: boolean
  routes: OptimizeRoute[]
  unassigned_order_ids: string[]
  total_distance_km: number
  total_estimated_cost: number
  execution_time_ms: number
  message?: string
  warnings?: string[]
}

export const optimizationApi = {
  async optimize(deliveryDate: string, orderIds?: string[], vehicleIds?: string[]): Promise<OptimizeResult> {
    const params = new URLSearchParams()
    params.append('delivery_date', deliveryDate)
    if (orderIds && orderIds.length > 0) {
      orderIds.forEach(id => params.append('order_ids', id))
    }
    if (vehicleIds && vehicleIds.length > 0) {
      vehicleIds.forEach(id => params.append('vehicle_ids', id))
    }

    const response = await fetch(`${API_URL}/optimize?${params}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    })
    if (!response.ok) {
      // Surface the backend's `detail` message (e.g. 409 duplicate-run rule) to the UI
      let detail = response.statusText
      try {
        const body = await response.json()
        if (body?.detail) detail = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail)
      } catch {}
      throw new Error(detail)
    }
    return response.json()
  },
}

// ============================
// SAVED ROUTES API
// ============================

export interface RouteStopOrder {
  id: string
  customer_name: string
  customer_phone?: string
  delivery_address: string
  delivery_latitude: number
  delivery_longitude: number
  delivery_time_window_start: string
  delivery_time_window_end: string
  status: string
}

export interface RouteStop {
  sequence_number: number
  distance_to_next_km?: number
  order: RouteStopOrder
}

export interface RouteDetail {
  id: string
  vehicle: { id: string; name: string; has_traffic_permit: boolean }
  status: string
  optimization_run_id?: string
  total_distance_km?: number
  total_weight_kg: number
  total_volume_m3: number
  estimated_cost?: number
  created_at: string
  stops: RouteStop[]
}

export interface RoutesForDate {
  delivery_date: string
  optimization_run_id?: string
  routes: RouteDetail[]
  unassigned_orders: RouteStopOrder[]
  total_distance_km: number
  total_estimated_cost: number
}

export const routesApi = {
  async listByDate(deliveryDate: string): Promise<RoutesForDate> {
    const response = await fetch(`${API_URL}/routes/?delivery_date=${deliveryDate}`)
    if (!response.ok) throw new Error(`Failed to fetch routes: ${response.statusText}`)
    return response.json()
  },

  async getRoute(routeId: string): Promise<RouteDetail> {
    const response = await fetch(`${API_URL}/routes/${routeId}`)
    if (!response.ok) throw new Error(`Failed to fetch route: ${response.statusText}`)
    return response.json()
  },
}

// ============================
// DASHBOARD API
// ============================

export interface DashboardOrderStats {
  pending: number
  assigned: number
  delivered: number
  cancelled: number
  total: number
}

export interface DashboardVehicleStats {
  active: number
  inactive: number
  total: number
}

export interface DashboardActivity {
  id: string
  type: 'order' | 'vehicle'
  message: string
  timestamp: string
  icon_type: string
}

export interface DashboardSummary {
  order_stats: DashboardOrderStats
  vehicle_stats: DashboardVehicleStats
  recent_activities: DashboardActivity[]
  total_routes_today: number
  total_distance_today: number
}

export const dashboardApi = {
  async getSummary(): Promise<DashboardSummary> {
    const response = await fetch(`${API_URL}/dashboard/summary`)
    if (!response.ok) throw new Error(`Failed to fetch dashboard summary: ${response.statusText}`)
    return response.json()
  },
}
