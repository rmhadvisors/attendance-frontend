import axios from "axios"
import { clearCachedUser, isSessionRejected } from "./authStorage"

const api = axios.create({
  // Use relative path in production so Vercel proxies it (solves iOS Safari Mixed Content & CORS blocking)
  baseURL: import.meta.env.DEV ? (import.meta.env.VITE_API_BASE_URL || "") : "/api",
  withCredentials: true, // send cookies
  timeout: 45000
})

// On a rejected session (401, or 403 for a deactivated account), redirect to login.
// Network errors/timeouts never log the user out.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || ""
    // /auth/me is handled by AuthContext; /auth/login 401 is a wrong credential
    // and must stay on the page so the error message remains visible.
    const isAuthCheck = url.includes("/auth/me") || url.includes("/auth/login")
    if (isSessionRejected(error) && !isAuthCheck) {
      clearCachedUser()
      window.location.href = "/"
    }
    return Promise.reject(error)
  }
)

export function getApiErrorMessage(error, fallbackMessage) {
  if (!error) return fallbackMessage

  // Handle standard JS errors (such as those thrown by getGPS() or camera)
  if (error instanceof Error && !error.config && !error.response) {
    return error.message
  }

  if (error.code === "ECONNABORTED") {
    return "The request took too long. Please check your connection and try again."
  }

  if (!error.response) {
    return import.meta.env.DEV
      ? "Backend is not running. Start the FastAPI server on port 8000."
      : "Could not reach the server. Please check your connection and try again."
  }
  return error.response.data?.detail || fallbackMessage
}

export default api
