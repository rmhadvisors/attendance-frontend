import { createContext, useContext, useEffect, useState } from "react"
import api from "../api/axios"
import { loadCachedUser, saveCachedUser, clearCachedUser, isSessionRejected } from "../api/authStorage"

const AuthContext = createContext(null)

const AUTH_CHECK_TIMEOUT_MS = 10000

export function AuthProvider({ children }) {
  // Start from the cached user (if any) so the app opens instantly and a slow or
  // unreachable server never shows the login page by itself.
  const [user, setUser] = useState(() => loadCachedUser())
  const [loading, setLoading] = useState(() => !loadCachedUser())

  // Keep the cache in step with every change, including setUser() calls from
  // pages (face enrollment, reminder settings). Clearing is done explicitly.
  useEffect(() => {
    if (user) saveCachedUser(user)
  }, [user])

  useEffect(() => {
    let isMounted = true

    const verifyAuthWithRetry = async (retriesLeft = 3, delayMs = 1500) => {
      try {
        const res = await api.get("/auth/me", { timeout: AUTH_CHECK_TIMEOUT_MS })

        if (!isMounted) return

        if (res.data && typeof res.data === "object" && res.data.role) {
          setUser(res.data)
        } else {
          throw new Error("Invalid auth response")
        }
      } catch (err) {
        if (!isMounted) return

        // 1. Server definitively rejected the session (expired/invalid token, or
        //    deactivated account) -> wipe and logout
        if (isSessionRejected(err)) {
          clearCachedUser()
          setUser(null)
          return
        }

        // 2. Server cold-start, timeout, or temporary network blip -> retry
        if (retriesLeft > 0) {
          await new Promise((resolve) => setTimeout(resolve, delayMs))
          return verifyAuthWithRetry(retriesLeft - 1, delayMs * 1.5)
        }

        // 3. Exhausted retries without a rejection (offline / outage): keep the
        //    cached user if there is one; with no cache, user stays null -> login page
      }
    }

    verifyAuthWithRetry().finally(() => {
      if (isMounted) setLoading(false)
    })

    return () => {
      isMounted = false
    }
  }, [])

  const login = (userData) => {
    setUser(userData)
  }

  const logout = async () => {
    try {
      await api.post("/auth/logout")
    } catch {
      // ignore
    }
    clearCachedUser()
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
