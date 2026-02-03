// API Client for White Label Trading System
// Handles all communication with Flask backend

// Auto-detect API base URL (works in both dev and production)
const API_BASE_URL = (() => {
  // Usa sempre a mesma origem do app para evitar CORS (localhost vs 127.0.0.1)
  return `${window.location.origin}/api`
})()

class APIClient {
  constructor() {
    this.accessToken = localStorage.getItem("access_token")
    this.refreshToken = localStorage.getItem("refresh_token")
    this.userRole = localStorage.getItem("user_role") || localStorage.getItem("user_type")
    this._isLoggingOut = false
  }

  getLoginRedirectUrl() {
    const path = window.location.pathname || ""
    if (path.startsWith("/super-admin") || path.startsWith("/super_admin_panel")) return "/super-admin/login"
    if (path.startsWith("/admin") || path.endsWith("/admin.html")) return "/admin/login"
    return "/user/login"
  }

  isAuthEndpoint(endpoint) {
    return typeof endpoint === "string" && endpoint.startsWith("/auth/")
  }

  shouldSkipAuthRefresh(endpoint) {
    // Never try to refresh tokens for auth endpoints (login/refresh/logout/token validate).
    // Those 401s are usually "invalid credentials" or "missing token", not "access expired".
    if (!this.isAuthEndpoint(endpoint)) return false

    const noRefresh = new Set([
      "/auth/client/login",
      "/auth/super-admin-login",
      "/auth/token/validate",
      "/auth/logout",
      "/auth/refresh",
    ])
    if (noRefresh.has(endpoint)) return true

    // Safety for any setup endpoints
    if (endpoint.startsWith("/auth/setup/")) return true

    return false
  }

  // Helper method to make authenticated requests
  async request(endpoint, options = {}) {
    const url = `${API_BASE_URL}${endpoint}`
    const skipAuthRefresh = Boolean(options.skipAuthRefresh) || this.shouldSkipAuthRefresh(endpoint)
    const headers = {
      "Content-Type": "application/json",
      ...options.headers,
    }

    // Add authorization header if token exists
    if (this.accessToken) {
      headers["Authorization"] = `Bearer ${this.accessToken}`
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers,
      })

      // Handle token expiration
      if (response.status === 401) {
        // If this is an auth endpoint (login/logout/refresh/token validate),
        // do not attempt refresh/logout — just surface the backend error.
        if (skipAuthRefresh) {
          return await this.handleResponse(response)
        }

        // Only attempt refresh when we actually have tokens.
        if (this.accessToken && this.refreshToken) {
          const refreshed = await this.refreshAccessToken()
          if (refreshed) {
            // Retry the request with new token
            headers["Authorization"] = `Bearer ${this.accessToken}`
            const retryResponse = await fetch(url, { ...options, headers })
            return await this.handleResponse(retryResponse)
          }
        }

        // No refresh possible (or failed): clear local auth and redirect.
        // Do NOT call remote logout here to avoid recursive 401 loops.
        await this.logout({ remote: false })
        throw new Error("Sessão expirada. Faça login novamente.")
      }

      return await this.handleResponse(response)
    } catch (error) {
      console.error("[v0] API request failed:", error)
      throw error
    }
  }

  async handleResponse(response) {
    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.error || "Request failed")
    }

    return data
  }

  // ===== AUTHENTICATION =====

  async loginSuperAdmin(email, password) {
    const data = await this.request("/auth/super-admin-login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    })

    this.saveAuthData(data)
    localStorage.setItem('super_admin_token', data.access_token)
    return data
  }

  async loginClient(email, password) {
    console.log("[v0] loginClient called with email:", email)
    const data = await this.request("/auth/client/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    })
    
    console.log("[v0] loginClient response:", data)
    this.saveAuthData(data)
    return data
  }

  async loginToken(token) {
    console.log("[v0] loginToken called with token:", token)
    const data = await this.request("/auth/token/validate", {
      method: "POST",
      body: JSON.stringify({ token }),
    })
    
    console.log("[v0] loginToken response:", data)
    this.saveAuthData(data)
    return data
  }

  async verifyToken() {
    return await this.request("/auth/verify", { method: "GET" })
  }

  async logout({ remote } = { remote: true }) {
    if (this._isLoggingOut) return
    this._isLoggingOut = true

    try {
      // Try to notify backend only if we have an access token.
      if (remote && this.accessToken) {
        try {
          await fetch(`${API_BASE_URL}/auth/logout`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${this.accessToken}`,
            },
          })
        } catch (error) {
          console.error("[v0] Logout error:", error)
        }
      }
    } finally {
      this.clearAuthData()
      window.location.href = this.getLoginRedirectUrl()
      this._isLoggingOut = false
    }
  }

  async refreshAccessToken() {
    if (!this.refreshToken) return false

    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.refreshToken}`,
        },
      })

      if (response.ok) {
        const data = await response.json()
        this.accessToken = data.access_token
        localStorage.setItem("access_token", data.access_token)
        return true
      }
      return false
    } catch (error) {
      console.error("[v0] Token refresh failed:", error)
      return false
    }
  }

  saveAuthData(data) {
    console.log("[v0] saveAuthData called with:", data)
    
    this.accessToken = data.access_token
    this.refreshToken = data.refresh_token
    this.userRole = data.role

    localStorage.setItem("access_token", data.access_token)
    localStorage.setItem("refresh_token", data.refresh_token)
    localStorage.setItem("user_role", data.role)
    localStorage.setItem("user_data", JSON.stringify(data.user || data.token))

    // Save client data separately (includes iframe_url)
    // DO NOT overwrite client_theme (used for styling)
    if (data.client) {
      console.log("[v0] Saving client_data:", data.client)
      localStorage.setItem("client_data", JSON.stringify(data.client))
    }
    
    // For client admin login, save user data as client_data (includes iframe_url)
    if (data.user && data.role === 'client') {
      console.log("[v0] Saving user as client_data for client login:", data.user)
      localStorage.setItem("client_data", JSON.stringify(data.user))
    }
    
    // For token users, also save client data if available
    if (data.user && data.user.iframe_url && data.role === 'token_user') {
      console.log("[v0] Saving user as client_data for token user:", data.user)
      localStorage.setItem("client_data", JSON.stringify(data.user))
    }

    // Save customization theme (for styling, DO NOT overwrite)
    if (data.customization) {
      localStorage.setItem("client_customization", JSON.stringify(data.customization))
    }
    
    console.log("[v0] Final localStorage state:")
    console.log("  client_data:", localStorage.getItem("client_data"))
    console.log("  user_data:", localStorage.getItem("user_data"))
    
    // Save theme for styling (colors, branding)
    if (data.theme) {
      localStorage.setItem("client_theme", JSON.stringify(data.theme))
    }
  }

  clearAuthData() {
    this.accessToken = null
    this.refreshToken = null
    this.userRole = null

    // Clear ALL authentication and tenant-specific data
    localStorage.removeItem("access_token")
    localStorage.removeItem("refresh_token")
    localStorage.removeItem("user_role")
    localStorage.removeItem("user_data")
    localStorage.removeItem("client_data")  // CRITICAL: Remove client_data to prevent cross-tenant leak
    localStorage.removeItem("client_theme")
    localStorage.removeItem("client_customization")
    localStorage.removeItem("theme")  // Legacy theme
    
    // Also clear legacy keys used by app.js
    localStorage.removeItem("isLoggedIn")
    localStorage.removeItem("userType")
    localStorage.removeItem("userEmail")
    localStorage.removeItem("userToken")
    localStorage.removeItem("tokenName")
  }

  // ===== CLIENT ADMIN ENDPOINTS =====

  async getClientProfile() {
    return await this.request("/client/profile", { method: "GET" })
  }

  async updateClientProfile(data) {
    return await this.request("/client/profile", {
      method: "PUT",
      body: JSON.stringify(data),
    })
  }

  async updateClientTheme(colors) {
    return await this.request("/client/theme", {
      method: "PUT",
      body: JSON.stringify(colors),
    })
  }

  async getClientCustomization() {
    return await this.request("/client/customization", { method: "GET" })
  }

  async updateClientCustomization(settings) {
    return await this.request("/client/customization", {
      method: "PUT",
      body: JSON.stringify(settings),
    })
  }

  async getClientTokens() {
    return await this.request("/client/tokens", { method: "GET" })
  }

  async createClientToken(tokenData) {
    return await this.request("/client/tokens", {
      method: "POST",
      body: JSON.stringify(tokenData),
    })
  }

  async deleteClientToken(tokenId) {
    return await this.request(`/client/tokens/${tokenId}`, { method: "DELETE" })
  }

  async toggleClientToken(tokenId) {
    return await this.request(`/client/tokens/${tokenId}/toggle`, { method: "PUT" })
  }

  async getClientAssets() {
    return await this.request("/client/assets", { method: "GET" })
  }

  async createClientAsset(assetData) {
    return await this.request("/client/assets", {
      method: "POST",
      body: JSON.stringify(assetData),
    })
  }

  async updateClientAsset(assetId, assetData) {
    return await this.request(`/client/assets/${assetId}`, {
      method: "PUT",
      body: JSON.stringify(assetData),
    })
  }

  async deleteClientAsset(assetId) {
    return await this.request(`/client/assets/${assetId}`, {
      method: "DELETE",
    })
  }

  async getConfluenceSettings() {
    return await this.request("/client/confluence", { method: "GET" })
  }

  async updateConfluenceSettings(settings) {
    return await this.request("/client/confluence", {
      method: "PUT",
      body: JSON.stringify(settings),
    })
  }

  // ===== SUPER ADMIN ENDPOINTS =====

  async getSuperAdminDashboard() {
    return await this.request("/super-admin/dashboard/stats", { method: "GET" })
  }

  async getAllClients(params = {}) {
    const queryString = new URLSearchParams(params).toString()
    return await this.request(`/super-admin/clients?${queryString}`, { method: "GET" })
  }

  async getClientDetails(clientId) {
    return await this.request(`/super-admin/clients/${clientId}`, { method: "GET" })
  }

  async createClient(clientData) {
    return await this.request("/super-admin/clients", {
      method: "POST",
      body: JSON.stringify(clientData),
    })
  }

  async updateClient(clientId, clientData) {
    return await this.request(`/super-admin/clients/${clientId}`, {
      method: "PUT",
      body: JSON.stringify(clientData),
    })
  }

  async deleteClient(clientId) {
    return await this.request(`/super-admin/clients/${clientId}`, { method: "DELETE" })
  }

  async toggleClientStatus(clientId) {
    return await this.request(`/super-admin/clients/${clientId}/toggle`, { method: "PUT" })
  }

  async getSystemAnalytics(days = 30) {
    return await this.request(`/super-admin/dashboard/analytics?days=${days}`, { method: "GET" })
  }

  async getRecentActivity(limit = 50) {
    return await this.request(`/super-admin/dashboard/recent-activity?limit=${limit}`, { method: "GET" })
  }

  async getSystemSettings() {
    return await this.request("/super-admin/settings", { method: "GET" })
  }

  async updateSystemSetting(key, value, description) {
    return await this.request(`/super-admin/settings/${key}`, {
      method: "PUT",
      body: JSON.stringify({ setting_value: value, description }),
    })
  }

  // ===== END USER / TRADING SIGNALS ENDPOINTS =====

  async analyzeSymbol(symbol, interval = '1h') {
    return await this.request(`/signals/analyze/${symbol}?interval=${interval}`, {
      method: "GET"
    })
  }

  async analyzeAsset(asset, interval = '1h') {
    return await this.analyzeSymbol(asset, interval)
  }

  async getSignalHistory(limit = 50) {
    return await this.request(`/signals/history?limit=${limit}`, {
      method: "GET"
    })
  }

  async getSignalStats() {
    return await this.request("/signals/stats", { method: "GET" })
  }

  async getAvailableAssets() {
    return await this.request("/signals/assets", { method: "GET" })
  }

  async getUserCustomization() {
    return await this.request("/signals/customization", { method: "GET" })
  }

  // ===== UPLOAD ENDPOINTS =====

  async uploadLogo(formData) {
    // Upload logo (multipart/form-data)
    const url = `${API_BASE_URL}/client/customization/logo`
    const headers = {}
    
    if (this.accessToken) {
      headers["Authorization"] = `Bearer ${this.accessToken}`
    }
    
    try {
      const response = await fetch(url, {
        method: "POST",
        headers,
        body: formData // Don't set Content-Type, browser will set it automatically with boundary
      })
      
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Upload failed")
      }
      
      return await response.json()
    } catch (error) {
      console.error("Upload logo error:", error)
      throw error
    }
  }

  async uploadFavicon(formData) {
    // Upload favicon (multipart/form-data)
    const url = `${API_BASE_URL}/client/customization/favicon`
    const headers = {}
    
    if (this.accessToken) {
      headers["Authorization"] = `Bearer ${this.accessToken}`
    }
    
    try {
      const response = await fetch(url, {
        method: "POST",
        headers,
        body: formData
      })
      
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Upload failed")
      }
      
      return await response.json()
    } catch (error) {
      console.error("Upload favicon error:", error)
      throw error
    }
  }
}

// Create global instance
window.apiClient = new APIClient()
