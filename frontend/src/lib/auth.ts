// Authentication utilities

interface Session {
  accessToken: string
  refreshToken: string
  user: {
    id: string
    email: string
    role: string
    tenantId?: string
  }
  expiresAt: number
}

export async function getSession(): Promise<Session | null> {
  if (typeof window === 'undefined') return null
  
  try {
    const sessionData = localStorage.getItem('session')
    if (!sessionData) return null
    
    const session = JSON.parse(sessionData)
    
    // Check if session is expired
    if (Date.now() > session.expiresAt) {
      await clearSession()
      return null
    }
    
    return session
  } catch (error) {
    console.error('Error getting session:', error)
    return null
  }
}

export async function setSession(session: Session): Promise<void> {
  if (typeof window === 'undefined') return
  
  try {
    localStorage.setItem('session', JSON.stringify(session))
  } catch (error) {
    console.error('Error setting session:', error)
  }
}

export async function clearSession(): Promise<void> {
  if (typeof window === 'undefined') return
  
  try {
    localStorage.removeItem('session')
    localStorage.removeItem('tenantId')
  } catch (error) {
    console.error('Error clearing session:', error)
  }
}

export async function refreshToken(): Promise<void> {
  const session = await getSession()
  if (!session?.refreshToken) {
    throw new Error('No refresh token available')
  }
  
  try {
    const response = await fetch('/api/auth/refresh', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        refreshToken: session.refreshToken,
      }),
    })
    
    if (!response.ok) {
      throw new Error('Failed to refresh token')
    }
    
    const newSession = await response.json()
    await setSession(newSession)
  } catch (error) {
    console.error('Error refreshing token:', error)
    await clearSession()
    throw error
  }
}

export async function isAuthenticated(): Promise<boolean> {
  const session = await getSession()
  return !!session
}

export async function hasRole(role: string): Promise<boolean> {
  const session = await getSession()
  return session?.user?.role === role
}

export async function hasPermission(permission: string): Promise<boolean> {
  const session = await getSession()
  // In a real app, you'd check user permissions against the permission
  return !!session
}
