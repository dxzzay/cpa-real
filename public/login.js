const form = document.getElementById("login-form");
const errorBox = document.getElementById("login-error");
const submitButton = document.getElementById("submit-button");
const passwordInput = document.getElementById("password");
document.getElementById("year").textContent = new Date().getFullYear();

// Reaproveita uma sessão válida, evitando pedir as credenciais novamente.
fetch("/api/me", { credentials: "same-origin" })
  .then(response => {
    if (response.ok) window.location.replace("/painel.html");
  })
  .catch(() => {});

document.getElementById("toggle-password").addEventListener("click", (event) => {
  const visible = passwordInput.type === "password";
  passwordInput.type = visible ? "text" : "password";
  event.currentTarget.textContent = visible ? "Ocultar" : "Mostrar";
  event.currentTarget.setAttribute("aria-label", visible ? "Ocultar senha" : "Mostrar senha");
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  errorBox.textContent = "";
  submitButton.disabled = true;
  submitButton.querySelector("span").textContent = "VALIDANDO...";
  try {
    const response = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({
        username: document.getElementById("username").value,
        password: passwordInput.value,
        remember: document.getElementById("remember-me").checked
      })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Não foi possível entrar.");
    window.location.assign(result.redirect);
  } catch (error) {
    errorBox.textContent = error.message || "Falha de conexão. Tente novamente.";
  } finally {
    submitButton.disabled = false;
    submitButton.querySelector("span").textContent = "ENTRAR";
  }
});
