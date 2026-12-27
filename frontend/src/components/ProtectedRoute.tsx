import { Navigate, Outlet } from 'react-router-dom'

import { hasToken } from '../services/auth'

export function ProtectedRoute() {
  return hasToken() ? <Outlet /> : <Navigate to="/login" replace />
}
