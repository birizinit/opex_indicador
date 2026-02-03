// Initialize API Client
window.apiClient = new APIClient()

// Tab switching logic
const tabBtns = document.querySelectorAll(".tab-btn")
const loginForms = document.querySelectorAll(".login-form")

tabBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const tabName = btn.dataset.tab

    tabBtns.forEach((b) => b.classList.remove("active"))
    btn.classList.add("active")

    loginForms.forEach((form) => {
      form.classList.remove("active")
    })

    const targetForm = document.getElementById(`${tabName}LoginForm`)
    if (targetForm) {
      targetForm.classList.add("active")
    }
  })
})

// Super Admin Login
document.getElementById("superAdminLoginForm").addEventListener("submit", async (e) => {
  e.preventDefault()

  const email = document.getElementById("superadmin-email").value
  const password = document.getElementById("superadmin-password").value

  if (!email || !password) {
    alert("Por favor, preencha todos os campos")
    return
  }

  const submitBtn = e.target.querySelector('.btn-login')
  const originalText = submitBtn.textContent
  
  try {
    submitBtn.textContent = 'Entrando...'
    submitBtn.disabled = true
    
    const data = await window.apiClient.loginSuperAdmin(email, password)
    console.log("[Super Admin] Login successful")
    window.location.href = "/super_admin_panel/dashboard.html"
  } catch (error) {
    console.error("[Super Admin] Login error:", error)
    alert(`Erro ao fazer login como Super Admin: ${error.message}`)
  } finally {
    submitBtn.textContent = originalText
    submitBtn.disabled = false
  }
})

// Client Login
document.getElementById("clientLoginForm").addEventListener("submit", async (e) => {
  e.preventDefault()

  const email = document.getElementById("client-email").value
  const password = document.getElementById("client-password").value

  if (!email || !password) {
    alert("Por favor, preencha todos os campos")
    return
  }

  const submitBtn = e.target.querySelector('.btn-login')
  const originalText = submitBtn.textContent
  
  try {
    submitBtn.textContent = 'Entrando...'
    submitBtn.disabled = true
    
    const data = await window.apiClient.loginClient(email, password)
    console.log("[Client] Login successful")
    window.location.href = "/admin.html"
  } catch (error) {
    console.error("[Client] Login error:", error)
    alert(`Erro ao fazer login como Cliente: ${error.message}`)
  } finally {
    submitBtn.textContent = originalText
    submitBtn.disabled = false
  }
})

// End User Login (Token)
document.getElementById("endUserLoginForm").addEventListener("submit", async (e) => {
  e.preventDefault()

  const token = document.getElementById("token").value

  if (!token) {
    alert("Por favor, insira o token")
    return
  }

  const submitBtn = e.target.querySelector('.btn-login')
  const originalText = submitBtn.textContent
  
  try {
    submitBtn.textContent = 'Validando token...'
    submitBtn.disabled = true
    
    const data = await window.apiClient.loginToken(token)
    console.log("[End User] Token login successful")

    // Apply client theme if available
    if (data.client) {
      applyClientTheme(data.client)
    }

    window.location.href = "/index.html"
  } catch (error) {
    console.error("[End User] Token login error:", error)
    alert(`Token inválido: ${error.message}`)
  } finally {
    submitBtn.textContent = originalText
    submitBtn.disabled = false
  }
})

function applyClientTheme(client) {
  const root = document.documentElement

  if (client.primary_color) root.style.setProperty("--accent", client.primary_color)
  if (client.secondary_color) root.style.setProperty("--accent-hover", client.secondary_color)
  if (client.accent_color) root.style.setProperty("--success", client.accent_color)
  if (client.text_color) root.style.setProperty("--text-primary", client.text_color)
  
  // Persist theme for app
  try {
    localStorage.setItem("client_theme", JSON.stringify(client))
  } catch (e) {
    console.error("Failed to save theme:", e)
  }
}
