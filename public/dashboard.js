const toast = document.getElementById("toast");
let toastTimer;
function notify(message) { toast.textContent = message; toast.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove("show"), 2600); }
const title = document.getElementById("welcome-title");
const symbol = document.getElementById("welcome-symbol");
const crumb = document.getElementById("crumb");
const description = document.getElementById("welcome-description");
const aiSymbols = {"CPA I.A":"R","Grok":"𝕏","Claude":"✳","DeepSeek":"◈","Gemini":"✦","ElevenLabs":"11"};
document.querySelectorAll("[data-chat]").forEach(button => button.addEventListener("click", () => {
  if (button.dataset.chat !== "CPA I.A") { notify("Esta inteligência será habilitada em uma próxima etapa."); return; }
  document.querySelectorAll("[data-chat]").forEach(item => item.classList.remove("selected"));
  button.classList.add("selected"); crumb.textContent = "CPA I.A"; symbol.textContent = "R";
  title.textContent = "Vamos começar sua operação?";
  description.textContent = "Vincule seu Telegram para iniciar sua operação com a CPA I.A.";
  document.getElementById("demo-note").textContent = "Conexão do Telegram ainda não configurada.";
}));
document.querySelectorAll("[data-page]").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll("[data-page]").forEach(item => item.classList.remove("selected")); button.classList.add("selected");
  crumb.textContent = button.dataset.page; notify("Módulo " + button.dataset.page + " preparado para a próxima etapa.");
  document.querySelectorAll("[data-chat]").forEach(item => item.classList.remove("selected"));
}));
document.getElementById("telegram-button").addEventListener("click", () => notify("O vínculo real será ativado quando configurarmos o bot do Telegram."));
document.getElementById("run-operation").addEventListener("click", () => notify("A execução da operação será integrada posteriormente."));
const sidebar = document.getElementById("sidebar");
const collapseButton = document.getElementById("collapse");
const mobileMenuButton = document.getElementById("mobile-menu");
function setSidebarCollapsed(collapsed) {
  sidebar.classList.toggle("collapsed", collapsed);
  collapseButton.setAttribute("aria-expanded", String(!collapsed));
  collapseButton.setAttribute("aria-label", collapsed ? "Expandir barra lateral" : "Recolher barra lateral");
  collapseButton.title = collapsed ? "Expandir barra lateral" : "Recolher barra lateral";
}
function setMobileMenuOpen(open) {
  sidebar.classList.toggle("mobile-open", open);
  mobileMenuButton.setAttribute("aria-expanded", String(open));
  mobileMenuButton.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
  mobileMenuButton.title = open ? "Fechar menu" : "Abrir menu";
}
collapseButton.addEventListener("click", () => {
  setSidebarCollapsed(!sidebar.classList.contains("collapsed"));
});
mobileMenuButton.addEventListener("click", () => {
  setMobileMenuOpen(!sidebar.classList.contains("mobile-open"));
});
document.querySelectorAll("[data-page]").forEach(button => button.addEventListener("click", () => {
  if (window.matchMedia("(max-width: 760px)").matches) setMobileMenuOpen(false);
}));
document.getElementById("logout").addEventListener("click", async () => { try { await fetch("/api/logout", {method:"POST",credentials:"same-origin"}); } finally { window.location.href="/login.html"; } });
fetch("/api/me", {credentials:"same-origin"}).then(response => { if (!response.ok) window.location.replace("/login.html"); else return response.json(); }).then(user => { if (user) document.getElementById("user-name").textContent = user.username; }).catch(() => window.location.replace("/login.html"));
