async function loadSession() {
  const response = await fetch("/api/me", { credentials: "same-origin" });
  if (!response.ok) return window.location.replace("/login.html");
  const user = await response.json();
  document.getElementById("welcome").textContent = `Sessão iniciada como ${user.username}.`;
}
document.getElementById("logout").addEventListener("click", async () => {
  await fetch("/api/logout", { method: "POST", credentials: "same-origin" });
  window.location.replace("/login.html");
});
loadSession();
