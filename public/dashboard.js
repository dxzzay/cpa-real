const toast = document.getElementById("toast");
let toastTimer;
let notificationRegistration=null;
if("serviceWorker" in navigator){navigator.serviceWorker.register("/sw.js").then(reg=>{notificationRegistration=reg;}).catch(()=>{});}
function notify(message) { toast.textContent = message; toast.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove("show"), 2800); }
const title = document.getElementById("welcome-title");
const symbol = document.getElementById("welcome-symbol");
const crumb = document.getElementById("crumb") || { textContent: "" };
const description = document.getElementById("welcome-description");
const aiSymbols = {"CPA I.A":"R","Grok":"𝕏","Claude":"✳","DeepSeek":"◈","ElevenLabs":"11"};

document.querySelectorAll("[data-chat]").forEach(button => button.addEventListener("click", () => {
  if (button.dataset.chat !== "CPA I.A") return;
  document.querySelectorAll("[data-chat]").forEach(item => item.classList.remove("selected"));
  button.classList.add("selected"); crumb.textContent = "CPA I.A"; symbol.textContent = "R";
  title.textContent = "Vamos começar sua operação?";
  description.textContent = "Vincule seu Telegram para iniciar sua operação com a CPA I.A.";
  document.getElementById("demo-note").textContent = "A conexão pessoal do Telegram será configurada na próxima etapa.";
}));
const walletPanel = document.getElementById("wallet-panel");
function showOperation() {
  accountPanel.hidden = true;
  walletPanel.hidden = true;
  adminPanel.hidden = true;
  document.querySelectorAll("[data-page]").forEach(item => item.classList.toggle("selected", item.id === "operation-nav"));
  document.querySelectorAll("[data-chat]").forEach(item => item.classList.toggle("selected", item.dataset.chat === "CPA I.A"));
  document.querySelector(".ai-topbar-wrap").hidden = false;
  document.getElementById("chat-content").hidden = false;
  crumb.textContent = "Operação";
  if (isMobileLayout()) setMobileMenuOpen(false);
}
document.getElementById("operation-nav").addEventListener("click", showOperation);
function showWallet() {
  accountPanel.hidden = true;
  document.querySelectorAll("[data-page]").forEach(item => item.classList.toggle("selected", item.id === "wallet-nav"));
  document.querySelectorAll("[data-chat]").forEach(item => item.classList.remove("selected"));
  document.querySelector(".ai-topbar-wrap").hidden = true;
  document.getElementById("chat-content").hidden = true;
  walletPanel.hidden = false;
  adminPanel.hidden = true;
  crumb.textContent = "Carteira";
  loadWallet();
  loadWithdrawals();
  if (window.matchMedia("(max-width: 760px)").matches) setMobileMenuOpen(false);
}
document.getElementById("wallet-nav").addEventListener("click", showWallet);
document.getElementById("header-wallet").addEventListener("click", showWallet);
const telegramModal=document.getElementById("telegram-modal");
const telegramPhoneForm=document.getElementById("telegram-phone-form");
const telegramCodeForm=document.getElementById("telegram-code-form");
const telegramPasswordForm=document.getElementById("telegram-password-form");
const telegramFeedback=document.getElementById("telegram-feedback");
function openTelegramModal(){telegramPhoneForm.hidden=false;telegramCodeForm.hidden=true;telegramPasswordForm.hidden=true;telegramFeedback.textContent="";openModal(telegramModal);}
function closeTelegramModal(){closeModal(telegramModal);}
async function telegramRequest(url,options={}){const response=await fetch(url,{credentials:"same-origin",...options});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"Não foi possível concluir a solicitação.");return data;}
async function refreshTelegramStatus(){try{const status=await telegramRequest("/api/telegram/status");const button=document.getElementById("telegram-button"),inbox=document.getElementById("telegram-inbox");if(status.connected){button.hidden=true;inbox.hidden=false;document.getElementById("telegram-account-phone").textContent=status.phone||"Telegram conectado";await loadTelegramDialogs();}else{button.hidden=false;inbox.hidden=true;document.getElementById("demo-note").textContent=status.configured?"Conecte sua conta pessoal para visualizar suas conversas.":"A integração precisa ser configurada pelo administrador no Render.";}}catch(e){notify(e.message);}}
async function loadTelegramDialogs(){const list=document.getElementById("telegram-conversations");list.innerHTML='<p class="telegram-empty">Carregando conversas…</p>';try{const data=await telegramRequest("/api/telegram/dialogs");list.replaceChildren();if(!data.conversations.length){list.innerHTML='<p class="telegram-empty">Nenhuma conversa encontrada.</p>';return;}data.conversations.forEach(item=>{const card=document.createElement("article");card.className="telegram-conversation";const avatar=document.createElement("span");avatar.className="telegram-conversation-avatar";avatar.textContent=(item.title||"T").trim().charAt(0).toUpperCase();const body=document.createElement("div");body.className="telegram-conversation-body";const title=document.createElement("strong");title.textContent=item.title;const preview=document.createElement("p");preview.textContent=item.lastMessage||"Sem mensagem recente";body.append(title,preview);card.append(avatar,body);if(item.unreadCount){const unread=document.createElement("span");unread.className="telegram-unread";unread.textContent=String(item.unreadCount);card.append(unread);}list.append(card);});}catch(e){list.innerHTML="";const error=document.createElement("p");error.className="telegram-empty";error.textContent=e.message;list.append(error);}}
document.getElementById("telegram-button").addEventListener("click",openTelegramModal);
document.getElementById("telegram-modal-close").addEventListener("click",closeTelegramModal);
telegramModal.addEventListener("click",event=>{if(event.target===telegramModal)closeTelegramModal();});
telegramPhoneForm.addEventListener("submit",async event=>{event.preventDefault();const button=telegramPhoneForm.querySelector("button");button.disabled=true;telegramFeedback.textContent="Solicitando código ao Telegram…";try{const data=await telegramRequest("/api/telegram/start",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({phone:document.getElementById("telegram-phone").value.trim()})});telegramPhoneForm.hidden=true;telegramCodeForm.hidden=false;telegramFeedback.textContent=data.message||"Código enviado. Confira o aplicativo Telegram.";}catch(e){telegramFeedback.textContent=e.message;}finally{button.disabled=false;}});
telegramCodeForm.addEventListener("submit",async event=>{event.preventDefault();const button=telegramCodeForm.querySelector("button");button.disabled=true;telegramFeedback.textContent="Verificando código…";try{await telegramRequest("/api/telegram/verify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code:document.getElementById("telegram-code").value.trim()})});closeTelegramModal();notify("Telegram conectado com sucesso.");await refreshTelegramStatus();}catch(e){telegramFeedback.textContent=e.message;if(e.message.toLowerCase().includes("duas etapas")||e.message.toLowerCase().includes("2fa")){telegramCodeForm.hidden=true;telegramPasswordForm.hidden=false;}}finally{button.disabled=false;}});
telegramPasswordForm.addEventListener("submit",async event=>{event.preventDefault();const button=telegramPasswordForm.querySelector("button");button.disabled=true;telegramFeedback.textContent="Validando verificação em duas etapas…";try{await telegramRequest("/api/telegram/password",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password:document.getElementById("telegram-password").value})});document.getElementById("telegram-password").value="";closeTelegramModal();notify("Telegram conectado com sucesso.");await refreshTelegramStatus();}catch(e){telegramFeedback.textContent=e.message;}finally{button.disabled=false;}});
document.getElementById("telegram-refresh").addEventListener("click",loadTelegramDialogs);
document.getElementById("telegram-disconnect").addEventListener("click",async()=>{if(!confirm("Deseja desvincular sua conta pessoal do Telegram?"))return;try{await telegramRequest("/api/telegram",{method:"DELETE"});notify("Telegram desvinculado.");await refreshTelegramStatus();}catch(e){notify(e.message);}});
refreshTelegramStatus();

const operationModal = document.getElementById("operation-modal");
const insufficientModal = document.getElementById("insufficient-modal");
let walletBalance = 0;
let pendingOperation = null;
function openModal(modal) { modal.classList.add("open"); modal.setAttribute("aria-hidden", "false"); document.body.classList.add("modal-open"); }
function closeModal(modal) { modal.classList.remove("open"); modal.setAttribute("aria-hidden", "true"); if (!document.querySelector(".modal-backdrop.open")) document.body.classList.remove("modal-open"); }
function closeAllModals() { document.querySelectorAll(".modal-backdrop.open").forEach(closeModal); }
document.getElementById("run-operation").addEventListener("click", () => openModal(operationModal));
document.querySelectorAll("[data-close-modal]").forEach(button => button.addEventListener("click", closeAllModals));
document.querySelectorAll(".modal-backdrop").forEach(backdrop => backdrop.addEventListener("click", event => { if (event.target === backdrop) closeModal(backdrop); }));
document.addEventListener("keydown", event => { if (event.key === "Escape") closeAllModals(); });

const modeOptions = [...document.querySelectorAll(".mode-option")];
const igamingForm = document.getElementById("igaming-form");
const cpaForm = document.getElementById("cpa-form");
modeOptions.forEach(option => option.addEventListener("click", () => {
  modeOptions.forEach(item => item.classList.toggle("selected", item === option));
  const isCPA = option.querySelector("input").value === "CPA";
  igamingForm.hidden = isCPA; cpaForm.hidden = !isCPA;
  updateEstimate();
}));

document.getElementById("meta-connect").addEventListener("click", () => notify("A integração oficial do Meta Ads será configurada em uma próxima etapa."));
const multipliers = {1:4.6,2:8.78,4:16.90,8:37.8};
const money = value => Number(value || 0).toLocaleString("pt-BR", {style:"currency",currency:"BRL"});
function updateEstimate() {
  const amount = Number(document.getElementById("initial-value").value || 0);
  const duration = Number(document.getElementById("duration").value || 1);
  const multiplier = multipliers[duration];
  document.getElementById("estimated-value").textContent = money(amount * multiplier);
  document.getElementById("estimate-multiple").textContent = multiplier.toLocaleString("pt-BR", {minimumFractionDigits:2,maximumFractionDigits:2}) + "x";
}
document.getElementById("initial-value").addEventListener("input", updateEstimate);
document.getElementById("duration").addEventListener("change", updateEstimate);

async function submitOperation(payload, submitButton) {
  submitButton.disabled = true;
  try {
    const response = await fetch("/api/operations", {method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    const result = await response.json().catch(() => ({}));
    if (response.status === 402 && result.error === "insufficient_balance") {
      pendingOperation = payload;
      closeModal(operationModal); openModal(insufficientModal); return;
    }
    if (!response.ok) { notify(result.message || "Não foi possível registrar a solicitação."); return; }
    notify("Solicitação registrada com sucesso. Protocolo #" + result.requestId + ".");
    closeAllModals(); igamingForm.reset(); cpaForm.reset(); updateEstimate();
  } catch { notify("Falha de comunicação com o servidor. Tente novamente."); }
  finally { submitButton.disabled = false; }
}
igamingForm.addEventListener("submit", event => {
  event.preventDefault();
  const data = new FormData(igamingForm);
  const payload = {mode:"IGAMING BLACK",amount:Number(data.get("amount")),facebookLink:String(data.get("facebookLink") || "").trim(),platformLink:String(data.get("platformLink") || "").trim()};
  if (!payload.facebookLink || !payload.platformLink || !Number.isFinite(payload.amount) || payload.amount <= 0) { notify("Preencha os links e informe um valor válido."); return; }
  submitOperation(payload, igamingForm.querySelector("button[type=submit]"));
});
cpaForm.addEventListener("submit", event => {
  event.preventDefault();
  const amount = Number(document.getElementById("initial-value").value);
  const duration = Number(document.getElementById("duration").value);
  if (!Number.isFinite(amount) || amount <= 0 || !multipliers[duration]) { notify("Informe um valor inicial válido e selecione o tempo."); return; }
  submitOperation({mode:"CPA",amount,duration,multiplier:multipliers[duration],estimatedValue:amount*multipliers[duration]}, cpaForm.querySelector("button[type=submit]"));
});
const depositModal = document.getElementById("deposit-modal");
document.getElementById("deposit-button").addEventListener("click", () => { closeModal(insufficientModal); openModal(depositModal); });

const sidebar = document.getElementById("sidebar");
const collapseButton = document.getElementById("collapse");
const mobileMenuButton = document.getElementById("mobile-menu");
function isMobileLayout() { return window.matchMedia("(max-width: 760px)").matches; }
function setSidebarCollapsed(collapsed) { sidebar.classList.toggle("collapsed", collapsed); collapseButton.setAttribute("aria-expanded", String(!collapsed)); collapseButton.setAttribute("aria-label", collapsed ? "Expandir barra lateral" : "Recolher barra lateral"); collapseButton.title = collapsed ? "Expandir barra lateral" : "Recolher barra lateral"; }
function setMobileMenuOpen(open) { if (open) sidebar.classList.remove("collapsed"); sidebar.classList.toggle("mobile-open", open); mobileMenuButton.setAttribute("aria-expanded", String(open)); mobileMenuButton.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu"); mobileMenuButton.title = open ? "Fechar menu" : "Abrir menu"; }
collapseButton.addEventListener("click", () => { if (isMobileLayout()) { sidebar.classList.remove("collapsed"); setMobileMenuOpen(false); } else { setSidebarCollapsed(!sidebar.classList.contains("collapsed")); } });
mobileMenuButton.addEventListener("click", () => setMobileMenuOpen(!sidebar.classList.contains("mobile-open")));
window.addEventListener("resize", () => { if (!isMobileLayout()) sidebar.classList.remove("mobile-open"); });
document.querySelectorAll("[data-page]").forEach(button => button.addEventListener("click", () => { if (window.matchMedia("(max-width: 760px)").matches) setMobileMenuOpen(false); }));
document.getElementById("logout").addEventListener("click", async () => { try { await fetch("/api/logout", {method:"POST",credentials:"same-origin"}); } finally { window.location.href="/login.html"; } });

let currentUserRole = "user";
let currentAccount = null;
function applyAvatar(data) { const avatar=document.getElementById("user-avatar"),preview=document.getElementById("account-avatar-preview"),fallback=document.getElementById("account-avatar-fallback"); if(data){avatar.textContent="";avatar.style.backgroundImage="url("+data+")";avatar.classList.add("has-photo");preview.src=data;preview.hidden=false;fallback.hidden=true;}else{avatar.style.backgroundImage="";avatar.classList.remove("has-photo");avatar.textContent=(currentAccount?.displayName||currentAccount?.username||"R").slice(0,1).toUpperCase();preview.removeAttribute("src");preview.hidden=true;fallback.hidden=false;fallback.textContent=(currentAccount?.displayName||currentAccount?.username||"R").slice(0,1).toUpperCase();} }
function accountTypeLabel(account){if(account.role==="admin")return "CEO";return account.accountType==="demo"?"DEMO":account.accountType==="influencer"?"INFLUENCER":"MEMBRO";}
function applyAccountTypeUI(){
  const role=document.getElementById("user-role");
  const label=accountTypeLabel(currentAccount||{});
  role.textContent=label;
  role.className="";
  role.classList.add(label==="CEO"?"user-role-ceo":label==="DEMO"?"user-role-demo":label==="INFLUENCER"?"user-role-influencer":"user-role-member");
  const simulated=currentUserRole==="admin"||["demo","influencer"].includes(currentAccount?.accountType);
  const pixField=document.querySelector(".pix-key-field");
  const pixInput=document.querySelector('#withdraw-form input[name="pixKey"]');
  const pixType=document.querySelector('.wallet-field select[name="pixKeyType"]');
  if(pixField)pixField.hidden=simulated;
  if(pixType)pixType.closest(".wallet-field").hidden=simulated;
  if(pixInput)pixInput.required=!simulated;
  if(pixType)pixType.required=!simulated;
  const amount=document.querySelector('#withdraw-form input[name="amount"]');
  if(amount){
    amount.readOnly=simulated;
    amount.required=true;
    amount.value=simulated&&walletBalance>0?walletBalance.toFixed(2):"";
  }
  const submit=document.querySelector('#withdraw-form button[type="submit"]');
  if(submit)submit.disabled=simulated&&walletBalance<=0;
  document.querySelector(".wallet-balance-card small").textContent=currentAccount?.accountType==="demo"?"Saldo da conta demo":"Saldo da sua carteira";
  document.querySelector(".wallet-balance-card span").textContent=currentAccount?.accountType==="demo"?"SALDO DA CONTA DEMO":"SALDO DISPONÍVEL";
  document.getElementById("wallet-disclaimer").textContent=simulated?"Operação promocional simulada. O saldo será atualizado apenas nesta carteira; nenhum Pix será enviado.":"Solicitações de saque ficam pendentes para análise. O Pix só é enviado após processamento real.";
}
async function loadCurrentAccount(){const response=await fetch("/api/me",{credentials:"same-origin"});if(!response.ok){window.location.replace("/login.html");return;}currentAccount=await response.json();currentUserRole=currentAccount.role;document.getElementById("user-name").textContent=currentAccount.displayName||currentAccount.username;document.getElementById("account-display-name").value=currentAccount.displayName||currentAccount.username;document.getElementById("account-username").value=currentAccount.username;applyAvatar(currentAccount.avatarData);document.getElementById("admin-nav").hidden=currentAccount.role!=="admin";applyAccountTypeUI();}
loadCurrentAccount().catch(()=>window.location.replace("/login.html"));
const accountPanel=document.getElementById("account-panel");
function showAccount(){document.querySelectorAll("[data-page]").forEach(item=>item.classList.remove("selected"));document.querySelectorAll("[data-chat]").forEach(item=>item.classList.remove("selected"));document.querySelector(".ai-topbar-wrap").hidden=true;document.getElementById("chat-content").hidden=true;walletPanel.hidden=true;adminPanel.hidden=true;accountPanel.hidden=false;crumb.textContent="Minha conta";loadCurrentAccount().catch(e=>notify(e.message));if(isMobileLayout())setMobileMenuOpen(false);}
document.getElementById("account-nav").addEventListener("click",showAccount);
let avatarReadPromise=Promise.resolve();
document.getElementById("account-avatar-file").addEventListener("change",event=>{
  const file=event.target.files?.[0]; if(!file)return;
  if(!file.type.startsWith("image/") || file.size>12*1024*1024){notify("Escolha uma imagem de até 12 MB.");event.target.value="";return;}
  avatarReadPromise=new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onerror=()=>reject(new Error("Não foi possível abrir essa imagem."));
    reader.onload=()=>{
      const img=new Image();
      img.onerror=()=>reject(new Error("Formato de imagem não suportado. Escolha JPG ou PNG."));
      img.onload=()=>{
        try{
          const scale=Math.min(1,1200/Math.max(img.naturalWidth,img.naturalHeight));
          const canvas=document.createElement("canvas");
          canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
          canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
          const ctx=canvas.getContext("2d");
          if(!ctx)throw new Error("Não foi possível processar a foto.");
          ctx.drawImage(img,0,0,canvas.width,canvas.height);
          const compressed=canvas.toDataURL("image/jpeg",0.78);
          if(compressed.length>2800000)throw new Error("A foto ficou muito grande. Escolha outra imagem.");
          currentAccount.avatarData=compressed;
          applyAvatar(compressed);
          resolve();
        }catch(error){reject(error);}
      };
      img.src=String(reader.result);
    };
    reader.readAsDataURL(file);
  }).catch(error=>{notify(error.message||"Falha ao processar a foto.");throw error;});
});
document.getElementById("account-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const form=event.currentTarget,button=form.querySelector("button[type=submit]"),feedback=document.getElementById("account-feedback"),displayName=document.getElementById("account-display-name").value.trim();
  if(displayName.length<2||displayName.length>32){feedback.textContent="O nome deve ter de 2 a 32 caracteres.";return;}
  button.disabled=true;feedback.textContent="Salvando alterações…";
  try{
    await avatarReadPromise;
    const payload={displayName};
    if(Object.prototype.hasOwnProperty.call(currentAccount,"avatarData"))payload.avatarData=currentAccount.avatarData||null;
    const response=await fetch("/api/me",{method:"PATCH",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data.error||"Não foi possível salvar o perfil.");
    currentAccount={...currentAccount,...data};
    document.getElementById("user-name").textContent=currentAccount.displayName||currentAccount.username;
    document.getElementById("account-display-name").value=currentAccount.displayName||currentAccount.username;
    applyAvatar(currentAccount.avatarData);
    feedback.textContent="Perfil atualizado com sucesso.";
    notify("Perfil atualizado com sucesso.");
  }catch(error){feedback.textContent=error.message||"Não foi possível salvar o perfil.";}
  finally{button.disabled=false;}
});
const adminPanel=document.getElementById("admin-panel");
function showAdmin(){if(currentUserRole!=="admin"){notify("Acesso restrito à conta admin.");return;}accountPanel.hidden=true;document.querySelectorAll("[data-page]").forEach(item=>item.classList.toggle("selected",item.id==="admin-nav"));document.querySelectorAll("[data-chat]").forEach(item=>item.classList.remove("selected"));document.querySelector(".ai-topbar-wrap").hidden=true;document.getElementById("chat-content").hidden=true;walletPanel.hidden=true;adminPanel.hidden=false;crumb.textContent="Contas";loadAdminUsers();if(window.matchMedia("(max-width: 760px)").matches)setMobileMenuOpen(false);}
document.getElementById("admin-nav").addEventListener("click",showAdmin);
async function loadAdminUsers(){const list=document.getElementById("admin-users-list");list.innerHTML='<p class="admin-empty">Carregando contas…</p>';try{const r=await fetch("/api/admin/users",{credentials:"same-origin"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Não foi possível carregar contas.");list.replaceChildren();if(!d.users.length){list.innerHTML='<p class="admin-empty">Nenhuma conta cadastrada.</p>';return;}d.users.forEach(user=>{const row=document.createElement("article");row.className="admin-user-row";const info=document.createElement("div");info.className="admin-user-info";const name=document.createElement("strong");name.textContent=user.username;const type=document.createElement("span");type.className="account-type-badge "+(user.role==="admin"?"type-ceo":"type-"+user.accountType);type.textContent=user.role==="admin"?"CEO":user.accountType==="demo"?"DEMO":user.accountType==="influencer"?"INFLUENCER":"MEMBRO";const meta=document.createElement("small");meta.textContent=(user.accountType==="demo"?"Saldo da conta demo: ":"Saldo atual: ")+money(user.balance);info.append(name,type,meta);row.append(info);if(user.role!=="admin"||user.username===currentAccount?.username){const form=document.createElement("form");form.className="admin-balance-form";const input=document.createElement("input");input.type="number";input.min="0";input.step="0.01";input.value=Number(user.balance).toFixed(2);input.setAttribute("aria-label",user.role==="admin"?"Saldo de teste do CEO":"Novo saldo");const button=document.createElement("button");button.type="submit";button.textContent=user.role==="admin"?"Definir saldo de teste":"Atualizar saldo";form.append(input,button);form.addEventListener("submit",async e=>{e.preventDefault();button.disabled=true;try{const response=await fetch(`/api/admin/users/${user.id}/balance`,{method:"PATCH",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({balance:Number(input.value)})});const result=await response.json();if(!response.ok)throw new Error(result.error||"Falha ao atualizar saldo.");notify(user.role==="admin"?"Saldo de teste do CEO atualizado.":"Saldo atualizado.");await loadAdminUsers();if(user.role==="admin")await loadWallet();}catch(err){notify(err.message);}finally{button.disabled=false;}});row.append(form);}list.append(row);});}catch(e){list.innerHTML="";const error=document.createElement("p");error.className="admin-empty";error.textContent=e.message;list.append(error);}}
document.getElementById("admin-refresh").addEventListener("click",loadAdminUsers);
document.getElementById("admin-create-form").addEventListener("submit",async event=>{event.preventDefault();const form=event.currentTarget,button=form.querySelector("button[type=submit]"),feedback=document.getElementById("admin-feedback"),data=new FormData(form);button.disabled=true;feedback.textContent="Criando conta…";try{const r=await fetch("/api/admin/users",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({username:String(data.get("username")).trim(),password:String(data.get("password")),initialBalance:Number(data.get("initialBalance")),accountType:String(data.get("accountType")||"member")})});const result=await r.json();if(!r.ok)throw new Error(result.error||"Não foi possível criar a conta.");feedback.textContent=`Conta ${result.user.username} criada com sucesso.`;form.reset();form.elements.initialBalance.value="0";form.elements.accountType.value="member";loadAdminUsers();}catch(e){feedback.textContent=e.message;}finally{button.disabled=false;}});
async function loadWallet(){
  try { const response=await fetch("/api/wallet",{credentials:"same-origin"}); const data=await response.json(); if(!response.ok)throw new Error(data.error||"Não foi possível carregar a carteira."); walletBalance=Number(data.balance||0); document.getElementById("account-balance").textContent=money(walletBalance); document.getElementById("wallet-balance-large").textContent=money(walletBalance); if(currentAccount)applyAccountTypeUI(); }
  catch(error){notify(error.message);}
}
let withdrawalPollTimer=null;
const withdrawalKnownStatuses=new Map();
async function showSystemNotification(title,body,tag,options={}){
  if(!("Notification" in window)||Notification.permission!=="granted")return false;
  try{
    const reg=notificationRegistration||await navigator.serviceWorker.ready;
    const notificationOptions={body,tag,icon:"/cpa-pay-logo.png",badge:"/cpa-pay-logo.png"};
    if(options.icon)notificationOptions.icon=options.icon;

    // No iOS, o sistema acrescenta "From Nome do App" automaticamente.
    // Por isso, o título deve descrever o evento, nunca repetir "REAL CPA".
    const requestedTitle=typeof title==="string"?title.trim():"";
    const notificationTitle=!requestedTitle||/^real\s*cpa$/i.test(requestedTitle)
      ?"Nova atualização"
      :requestedTitle;

    await reg.showNotification(notificationTitle,notificationOptions);
    return true;
  }catch(error){return false;}
}
async function loadWithdrawals(){
  const list=document.getElementById("withdrawal-list");
  try {
    const response=await fetch("/api/wallet/withdrawals",{credentials:"same-origin"});
    const data=await response.json();
    if(!response.ok)throw new Error(data.error||"Não foi possível carregar os saques.");
    list.replaceChildren();
    if(!data.requests.length){list.innerHTML='<p class="wallet-empty">Você ainda não fez nenhuma solicitação de saque.</p>';return;}
    let hasProcessing=false;
    data.requests.forEach(item=>{
      const previous=withdrawalKnownStatuses.get(item.id);
      if(item.simulated&&previous==="pending"&&item.status==="approved"){
        notify("REAL CPA · Saque promocional aprovado · "+money(item.amount));
        showSystemNotification("Pix Recebido","Real CPA Pagamentos LTDA te enviou um Pix de "+money(item.amount)+" creditado em sua conta final ***05689-0","real-cpa-withdraw-approved-"+item.id,{icon:"/2FB27EB7-EFE6-431E-90D7-E38E89EB8F2B.png",badge:"/2FB27EB7-EFE6-431E-90D7-E38E89EB8F2B.png"});
      }
      withdrawalKnownStatuses.set(item.id,item.status);
      if(item.simulated&&item.status==="pending")hasProcessing=true;
      const row=document.createElement("article");row.className="withdrawal-row";
      const info=document.createElement("div");info.className="withdrawal-info";
      const amount=document.createElement("strong");amount.textContent=money(item.amount);
      const details=document.createElement("small");details.textContent=item.simulated?"Operação promocional · nenhum Pix enviado":`Pix ${item.pixKeyType}: ${item.pixKey}`;
      info.append(amount,details);
      const status=document.createElement("span");status.className="withdrawal-status";
      status.textContent=item.simulated&&item.status==="pending"?"Processando":item.simulated&&item.status==="approved"?"Aprovado · simulado":item.status==="pending"?"Em análise":item.status==="paid"?"Pago":item.status==="approved"?"Aprovado":"Recusado";
      row.append(info,status);list.append(row);
    });
    if(withdrawalPollTimer){clearTimeout(withdrawalPollTimer);withdrawalPollTimer=null;}
    if(hasProcessing)withdrawalPollTimer=setTimeout(loadWithdrawals,1500);
  } catch(error){list.innerHTML="";const p=document.createElement("p");p.className="wallet-empty";p.textContent=error.message;list.append(p);}
}
document.getElementById("withdraw-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const form=event.currentTarget,button=form.querySelector('button[type="submit"]'),feedback=document.getElementById("withdraw-feedback");
  const data=new FormData(form),simulated=currentUserRole==="admin"||["demo","influencer"].includes(currentAccount?.accountType);
  const requested=simulated?walletBalance:Number(data.get("amount"));
  if(simulated&&!window.confirm("Confirmar o saque promocional simulado? O saldo desta carteira será zerado. Nenhum Pix real será enviado."))return;
  if(!simulated&&!window.confirm("Enviar esta solicitação de saque para análise? Nenhum Pix será enviado automaticamente."))return;
  button.disabled=true;
  feedback.textContent=simulated?"Registrando operação promocional…":"Enviando solicitação…";
  try{
    const response=await fetch("/api/wallet/withdrawals",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({amount:requested,pixKeyType:String(data.get("pixKeyType")||""),pixKey:String(data.get("pixKey")||"").trim()})});
    const result=await response.json();
    if(!response.ok)throw new Error(result.error==="insufficient_balance"?"Saldo insuficiente para concluir esta operação.":result.error||"Não foi possível solicitar o saque.");
    if(result.simulated){
      const value=money(result.amount);
      feedback.textContent="Saque promocional em processamento por alguns segundos. Nenhum Pix real será enviado.";
      notify("REAL CPA · Saque promocional solicitado · "+value);
      await showSystemNotification("Saque promocional solicitado","Saque solicitado · "+value,"real-cpa-withdraw-requested-"+result.requestId);
    }else{
      feedback.textContent="Solicitação recebida e enviada para análise. Nenhum Pix foi enviado automaticamente.";
      notify("Solicitação de saque registrada.");
      await showSystemNotification("Solicitação de saque recebida","Sua solicitação de saque foi registrada para análise.","real-cpa-withdraw-requested-"+result.requestId);
    }
    form.reset();
    await loadWallet();
    await loadWithdrawals();
  }catch(error){feedback.textContent=error.message;notify(error.message);}
  finally{button.disabled=false;}
});
document.getElementById("enable-notifications").addEventListener("click",async()=>{
  const feedback=document.getElementById("withdraw-feedback");
  if(!("Notification" in window)){feedback.textContent="Este navegador não oferece notificações para este site.";return;}
  const isIOS=/iPhone|iPad|iPod/i.test(navigator.userAgent);
  const installed=window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
  if(isIOS&&!installed){feedback.textContent="No iPhone, adicione o REAL CPA à Tela de Início e abra pelo ícone antes de ativar as notificações.";return;}
  try{
    const permission=Notification.permission==="granted"? "granted":await Notification.requestPermission();
    if(permission!=="granted"){feedback.textContent="Permissão de notificações não concedida. Você ainda verá o aviso dentro do REAL CPA.";return;}
    const reg=notificationRegistration||await navigator.serviceWorker.ready;
    // O título descreve a confirmação; o iOS já identifica o app na linha "From".
    await reg.showNotification("Notificações ativadas",{body:"Notificações ativadas com sucesso.",icon:"/cpa-pay-logo.png",badge:"/cpa-pay-logo.png",tag:"real-cpa-notifications-ready"});
    feedback.textContent="Notificações ativadas neste dispositivo.";
  }catch(error){feedback.textContent="Não foi possível ativar as notificações neste navegador.";}
});
document.getElementById("refresh-withdrawals").addEventListener("click",loadWithdrawals);
loadWallet();

// Dashboard de IAs: vínculo real por credencial; operações abaixo são apenas simulações visuais de 5 minutos.
const aiDefinitions={
  Grok:{provider:"grok",logo:"𝕏",official:"https://grok.com/",unlinked:"Grok não está vinculado.",description:"Vincule sua conta do Grok para habilitar a área de operação."},
  Claude:{provider:"claude",logo:"✳",official:"https://claude.ai/login",unlinked:"Claude Code não está vinculado.",description:"Vincule sua conta Claude para habilitar a busca de plataformas (simulada nesta etapa)."},
  DeepSeek:{provider:"deepseek",logo:"◈",official:"https://chat.deepseek.com/sign_in",unlinked:"DeepSeek não está vinculado.",description:"Vincule sua conta DeepSeek para habilitar a análise demonstrativa."},
  ElevenLabs:{provider:"elevenlabs",logo:"11",official:"https://elevenlabs.io/app/sign-in",unlinked:"ElevenLabs não está vinculada.",description:"Vincule sua conta ElevenLabs para abrir o gerador de vozes."}
};
const aiModal=document.getElementById("ai-tutorial"),aiContent=document.getElementById("ai-content");
const runModal=document.getElementById("ai-run-modal");let selectedAI=null,integrations={},integrationSources={},runInterval=null,runSeconds=300;
const providerNames={grok:"Grok",claude:"Claude",deepseek:"DeepSeek",elevenlabs:"ElevenLabs"};
function setModal(modal,open){modal.classList.toggle("open",open);modal.setAttribute("aria-hidden",String(!open));document.body.classList.toggle("modal-open",!!document.querySelector(".ai-tutorial.open,.modal-backdrop.open"));}
function closeAI(){setModal(aiModal,false);}
function closeRun(){if(runInterval){clearInterval(runInterval);runInterval=null;}setModal(runModal,false);}
async function refreshIntegrations(){try{const r=await fetch("/api/ai-integrations",{credentials:"same-origin"});if(r.ok){const d=await r.json();integrations=Object.fromEntries((d.integrations||[]).map(x=>[x.provider,x.status]));integrationSources=Object.fromEntries((d.integrations||[]).map(x=>[x.provider,x.source]));}}catch{}}
function linked(provider){return integrations[provider]==="connected";}
function openAI(name){selectedAI=aiDefinitions[name];if(!selectedAI)return;const p=selectedAI.provider;document.getElementById("ai-logo").textContent=selectedAI.logo;
 if(linked(p)){
   const label="Conectado";
   const configs={grok:{scope:"all"},claude:{},deepseek:{},elevenlabs:{voice:"male",accent:"no",laugh:"no"}};
   aiContent.innerHTML=`<h2>${name} vinculado</h2><p class="ai-security-note">${label}. O painel reconheceu a vinculação. As operações disponíveis continuam sendo demonstrações locais e não chamam serviços externos.</p><button class="ai-link-button" id="ai-start-demo" type="button">Testar operação demonstrativa</button>`;
   document.getElementById("ai-start-demo").addEventListener("click",()=>startRun(p,configs[p]));
   setModal(aiModal,true);return;
 }
 const tutorials={Grok:{title:"Grok",body:"O Grok ajuda a organizar a comunicação com os gerentes. Nesta etapa, você poderá escolher todos os gerentes ou limitar a quantidade antes de iniciar a simulação da operação."},Claude:{title:"Claude Code",body:"O Claude Code será utilizado para procurar novas plataformas para sua operação. Nesta etapa, a janela e o timer são demonstrativos; nenhuma busca real será executada."},DeepSeek:{title:"DeepSeek",body:"O DeepSeek será utilizado para analisar falhas em plataformas e códigos cujo uso tenha sido autorizado. Nesta etapa, a análise é apenas demonstrativa."},ElevenLabs:{title:"ElevenLabs",body:"O ElevenLabs será utilizado para preparar vozes masculinas ou femininas, com as opções de sotaque e entonação de risada. Nesta etapa, nenhum áudio será gerado."}};
 aiContent.innerHTML=`<h2>${tutorials[name].title}</h2><p>${tutorials[name].body}</p><button class="ai-link-button" id="ai-tutorial-continue" type="button">Continuar</button>`;
 document.getElementById("ai-tutorial-continue").addEventListener("click",()=>openAIConnection(name));
 setModal(aiModal,true);
}
function openAIConnection(name){
 selectedAI=aiDefinitions[name];if(!selectedAI)return;
 document.getElementById("ai-logo").textContent=selectedAI.logo;
 const provider=selectedAI.provider;
 aiContent.innerHTML=`<h2>Vincular ${name}</h2><p>Faça o vínculo da sua conta para continuar.</p><a class="ai-link-button" href="/integrations/mock/${provider}">Vincular ${name}</a>`;
 setModal(aiModal,true);
}

async function saveAI(){const key=document.getElementById("ai-api-key").value.trim(),feedback=document.getElementById("ai-feedback"),button=document.getElementById("ai-save");if(key.length<12){feedback.textContent="Informe uma chave de API válida.";return;}button.disabled=true;feedback.textContent="Validando credencial…";try{const r=await fetch(`/api/ai-integrations/${selectedAI.provider}`,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({apiKey:key})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Não foi possível vincular.");integrations[selectedAI.provider]="connected";document.getElementById("ai-api-key").value="";openAI(Object.keys(aiDefinitions).find(k=>aiDefinitions[k]===selectedAI));}catch(e){feedback.textContent=e.message;}finally{button.disabled=false;}}
function runCopy(provider){return {grok:{status:["Grok está entrando no seu Telegram.","Grok está enviando mensagens…"],result:"O Grok fez o serviço. Clique em rodar operação e comece e deixe a gente trabalhar por você."},claude:{status:["Claude Code está procurando por novas plataformas…"],result:"Foram encontradas mais 20 plataformas para a gente trabalhar por você. Comece a rodar sua operação."},deepseek:{status:["DeepSeek está analisando plataformas autorizadas…"],result:"O DeepSeek não encontrou nenhuma falha. Procure mais plataformas com Claude Code e volte aqui mais tarde."},elevenlabs:{status:["ElevenLabs está preparando as vozes…"],result:"O ElevenLabs gerou todas as vozes. Volte no Grok para ele enviar os áudios."}}[provider];}
async function startRun(provider,config){try{const r=await fetch("/api/ai-operations",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({provider,config})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Não foi possível iniciar.");}catch(e){notify(e.message);return;}closeAI();const copy=runCopy(provider);document.getElementById("run-title").textContent="Operação iniciada";document.getElementById("run-result").hidden=true;document.getElementById("run-finish").hidden=true;document.getElementById("run-status").textContent=copy.status[0];document.getElementById("run-progress-bar").style.width="0%";runSeconds=300;setModal(runModal,true);renderTimer();let elapsed=0;runInterval=setInterval(()=>{elapsed++;runSeconds=Math.max(0,300-elapsed);document.getElementById("run-progress-bar").style.width=(elapsed/300*100)+"%";if(provider==="grok"&&elapsed===8)document.getElementById("run-status").textContent=copy.status[1];renderTimer();if(elapsed>=300){clearInterval(runInterval);runInterval=null;document.getElementById("run-status").textContent=copy.result;document.getElementById("run-result").hidden=false;document.getElementById("run-finish").textContent=provider==="deepseek"||provider==="elevenlabs"?"Fechar":"Rodar operação";document.getElementById("run-finish").hidden=false;}},1000);}
function renderTimer(){const m=String(Math.floor(runSeconds/60)).padStart(2,"0"),s=String(runSeconds%60).padStart(2,"0");document.getElementById("run-timer").textContent=m+":"+s;}
document.querySelectorAll(".ai-tab").forEach(tab=>{const name=tab.dataset.chat;if(aiDefinitions[name])tab.addEventListener("click",async()=>{document.querySelectorAll(".ai-tab").forEach(x=>x.classList.toggle("selected",x===tab));walletPanel.hidden=true;adminPanel.hidden=true;accountPanel.hidden=true;document.querySelector(".ai-topbar-wrap").hidden=false;document.getElementById("chat-content").hidden=false;document.querySelectorAll("[data-page]").forEach(x=>x.classList.remove("selected"));crumb.textContent=name;await refreshIntegrations();openAI(name);});});
document.getElementById("ai-close").addEventListener("click",closeAI);aiModal.addEventListener("click",e=>{if(e.target===aiModal)closeAI();});document.getElementById("run-close").addEventListener("click",closeRun);runModal.addEventListener("click",e=>{if(e.target===runModal)closeRun();});document.getElementById("run-finish").addEventListener("click",closeRun);document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeAI();closeRun();}});
refreshIntegrations().then(()=>{
 const params=new URLSearchParams(window.location.search),provider=params.get("mock_connected");
 if(provider && ["grok","claude","deepseek","elevenlabs"].includes(provider)){
   const label=providerNames[provider]||provider;
   notify(label+" vinculado com sucesso.");
   window.history.replaceState({},document.title,"/painel.html");
 }
});
