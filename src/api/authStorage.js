// Locally cached copy of the logged-in user (profile data only, never the token,
// which stays in the HttpOnly cookie). Lets the app open without waiting on
// /auth/me, and keeps the user signed in through network blips.
const USER_KEY = "auth_user"
const LEGACY_KEYS = ["name", "role", "employee_id"]

export function loadCachedUser() {
  try {
    const raw = localStorage.getItem(USER_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    return parsed && typeof parsed === "object" && parsed.role ? parsed : null
  } catch {
    return null
  }
}

export function saveCachedUser(user) {
  if (!user) return
  localStorage.setItem(USER_KEY, JSON.stringify(user))
  // Still written individually: several layouts/pages read these directly.
  localStorage.setItem("name", user.name || "")
  localStorage.setItem("role", user.role || "")
  localStorage.setItem("employee_id", user.employee_id || "")
}

export function clearCachedUser() {
  localStorage.removeItem(USER_KEY)
  LEGACY_KEYS.forEach((k) => localStorage.removeItem(k))
}

// True only when the server definitively rejected the session: missing/expired
// token (401) or a deactivated account (403 with that exact detail). Other 403s
// (e.g. "outside the check-in zone") are normal business errors, not logouts.
export function isSessionRejected(error) {
  const status = error?.response?.status
  if (status === 401) return true
  return status === 403 && error?.response?.data?.detail === "User account is inactive"
}
