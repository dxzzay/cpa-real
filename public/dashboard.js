const toast = document.getElementById("toast");
let toastTimer;
function notify(message) { toast.textContent = message; toast.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove("show"), 2800); }
const title = document.getElementById("welcome-title");
const symbol = document.getElementById("welcome-symbol");
const crumb = document.getElementById("crumb");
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
function showWallet() {
  document.querySelectorAll("[data-page]").forEach(item => item.classList.toggle("selected", item.id === "wallet-nav"));
  document.querySelectorAll("[data-chat]").forEach(item => item.classList.remove("selected"));
  document.querySelector(".ai-topbar-wrap").hidden = true;
  document.getElementById("chat-content").hidden = true;
  walletPanel.hidden = false;
  crumb.textContent = "Carteira";
  loadWallet();
  loadWithdrawals();
  if (window.matchMedia("(max-width: 760px)").matches) setMobileMenuOpen(false);
}
document.getElementById("wallet-nav").addEventListener("click", showWallet);
document.getElementById("header-wallet").addEventListener("click", showWallet);
document.getElementById("telegram-button").addEventListener("click", () => notify("A conexão da conta pessoal do Telegram será implementada na próxima etapa."));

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
document.getElementById("deposit-button").addEventListener("click", () => { closeModal(insufficientModal); notify("A área de depósitos será implementada na etapa da carteira."); });

const sidebar = document.getElementById("sidebar");
const collapseButton = document.getElementById("collapse");
const mobileMenuButton = document.getElementById("mobile-menu");
function setSidebarCollapsed(collapsed) { sidebar.classList.toggle("collapsed", collapsed); collapseButton.setAttribute("aria-expanded", String(!collapsed)); collapseButton.setAttribute("aria-label", collapsed ? "Expandir barra lateral" : "Recolher barra lateral"); collapseButton.title = collapsed ? "Expandir barra lateral" : "Recolher barra lateral"; }
function setMobileMenuOpen(open) { sidebar.classList.toggle("mobile-open", open); mobileMenuButton.setAttribute("aria-expanded", String(open)); mobileMenuButton.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu"); mobileMenuButton.title = open ? "Fechar menu" : "Abrir menu"; }
collapseButton.addEventListener("click", () => setSidebarCollapsed(!sidebar.classList.contains("collapsed")));
mobileMenuButton.addEventListener("click", () => setMobileMenuOpen(!sidebar.classList.contains("mobile-open")));
document.querySelectorAll("[data-page]").forEach(button => button.addEventListener("click", () => { if (window.matchMedia("(max-width: 760px)").matches) setMobileMenuOpen(false); }));
document.getElementById("logout").addEventListener("click", async () => { try { await fetch("/api/logout", {method:"POST",credentials:"same-origin"}); } finally { window.location.href="/login.html"; } });

fetch("/api/me", {credentials:"same-origin"}).then(response => { if (!response.ok) window.location.replace("/login.html"); else return response.json(); }).then(user => { if (user) { document.getElementById("user-name").textContent = user.username; document.getElementById("user-role").textContent = user.role === "admin" ? "Administrador" : "Conta"; document.getElementById("user-avatar").textContent = (user.username || "R").slice(0,1).toUpperCase(); } }).catch(() => window.location.replace("/login.html"));
async function loadWallet(){
  try { const response=await fetch("/api/wallet",{credentials:"same-origin"}); const data=await response.json(); if(!response.ok)throw new Error(data.error||"Não foi possível carregar a carteira."); walletBalance=Number(data.balance||0); document.getElementById("account-balance").textContent=money(walletBalance); document.getElementById("wallet-balance-large").textContent=money(walletBalance); }
  catch(error){notify(error.message);}
}
async function loadWithdrawals(){
  const list=document.getElementById("withdrawal-list"); list.innerHTML='<p class="wallet-empty">Carregando solicitações…</p>';
  try { const response=await fetch("/api/wallet/withdrawals",{credentials:"same-origin"}); const data=await response.json(); if(!response.ok)throw new Error(data.error||"Não foi possível carregar os saques."); list.replaceChildren();
    if(!data.requests.length){list.innerHTML='<p class="wallet-empty">Você ainda não fez nenhuma solicitação de saque.</p>';return;}
    data.requests.forEach(item=>{const row=document.createElement("article");row.className="withdrawal-row";const info=document.createElement("div");info.className="withdrawal-info";const amount=document.createElement("strong");amount.textContent=money(item.amount);const details=document.createElement("small");details.textContent=`Pix ${item.pixKeyType}: ${item.pixKey}`;info.append(amount,details);const status=document.createElement("span");status.className="withdrawal-status";status.textContent=item.status==="pending"?"Em análise":item.status==="paid"?"Pago":item.status==="approved"?"Aprovado":"Recusado";row.append(info,status);list.append(row);});
  } catch(error){list.innerHTML="";const p=document.createElement("p");p.className="wallet-empty";p.textContent=error.message;list.append(p);}
}
document.getElementById("withdraw-form").addEventListener("submit",async event=>{
  event.preventDefault();const form=event.currentTarget;const button=form.querySelector('button[type="submit"]');const feedback=document.getElementById("withdraw-feedback");const data=new FormData(form);button.disabled=true;feedback.textContent="Enviando solicitação…";
  try{const response=await fetch("/api/wallet/withdrawals",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({amount:Number(data.get("amount")),pixKeyType:String(data.get("pixKeyType")),pixKey:String(data.get("pixKey")||"").trim()})});const result=await response.json();if(!response.ok)throw new Error(result.error==="insufficient_balance"?"O valor solicitado ultrapassa seu saldo disponível.":result.error||"Não foi possível solicitar o saque.");feedback.textContent="Solicitação recebida. Aguarde a análise.";form.reset();await loadWallet();await loadWithdrawals();notify("Solicitação de saque registrada.");}
  catch(error){feedback.textContent=error.message;}finally{button.disabled=false;}
});
document.getElementById("refresh-withdrawals").addEventListener("click",loadWithdrawals);
loadWallet();

// Dashboard de IAs: vínculo real por credencial; operações abaixo são apenas simulações visuais de 5 minutos.
const aiDefinitions={
  Grok:{provider:"grok",logo:"𝕏",official:"https://console.x.ai/",unlinked:"Grok não está vinculado.",description:"Vincule sua conta do Grok para habilitar a área de operação."},
  Claude:{provider:"claude",logo:"✳",official:"https://console.anthropic.com/",unlinked:"Claude Code não está vinculado.",description:"Vincule sua conta Claude para habilitar a busca de plataformas (simulada nesta etapa)."},
  DeepSeek:{provider:"deepseek",logo:"◈",official:"https://platform.deepseek.com/",unlinked:"DeepSeek não está vinculado.",description:"Vincule sua conta DeepSeek para habilitar a análise demonstrativa."},
  ElevenLabs:{provider:"elevenlabs",logo:"11",official:"https://elevenlabs.io/app/",unlinked:"ElevenLabs não está vinculada.",description:"Vincule sua conta ElevenLabs para abrir o gerador de vozes."}
};
const aiModal=document.getElementById("ai-tutorial"),aiContent=document.getElementById("ai-content");
const runModal=document.getElementById("ai-run-modal");let selectedAI=null,integrations={},runInterval=null,runSeconds=300;
const providerNames={grok:"Grok",claude:"Claude",deepseek:"DeepSeek",elevenlabs:"ElevenLabs"};
function setModal(modal,open){modal.classList.toggle("open",open);modal.setAttribute("aria-hidden",String(!open));document.body.classList.toggle("modal-open",!!document.querySelector(".ai-tutorial.open,.modal-backdrop.open"));}
function closeAI(){setModal(aiModal,false);}
function closeRun(){if(runInterval){clearInterval(runInterval);runInterval=null;}setModal(runModal,false);}
async function refreshIntegrations(){try{const r=await fetch("/api/ai-integrations",{credentials:"same-origin"});if(r.ok){const d=await r.json();integrations=Object.fromEntries((d.integrations||[]).map(x=>[x.provider,x.status]));}}catch{}}
function linked(provider){return integrations[provider]==="connected";}
function openAI(name){selectedAI=aiDefinitions[name];if(!selectedAI)return;const p=selectedAI.provider;document.getElementById("ai-logo").textContent=selectedAI.logo;
 const tutorials={Grok:{title:"Grok",body:"O Grok ajuda a organizar a comunicação com os gerentes. Nesta etapa, você poderá escolher todos os gerentes ou limitar a quantidade antes de iniciar a simulação da operação."},Claude:{title:"Claude Code",body:"O Claude Code será utilizado para procurar novas plataformas para sua operação. Nesta etapa, a janela e o timer são demonstrativos; nenhuma busca real será executada."},DeepSeek:{title:"DeepSeek",body:"O DeepSeek será utilizado para analisar falhas em plataformas e códigos cujo uso tenha sido autorizado. Nesta etapa, a análise é apenas demonstrativa."},ElevenLabs:{title:"ElevenLabs",body:"O ElevenLabs será utilizado para preparar vozes masculinas ou femininas, com as opções de sotaque e entonação de risada. Nesta etapa, nenhum áudio será gerado."}};
 aiContent.innerHTML=`<h2>${tutorials[name].title}</h2><p>${tutorials[name].body}</p><button class="ai-link-button" id="ai-tutorial-continue" type="button">Continuar</button>`;
 document.getElementById("ai-tutorial-continue").addEventListener("click",()=>openAIConnection(name));
 setModal(aiModal,true);
}
function openAIConnection(name){selectedAI=aiDefinitions[name];if(!selectedAI)return;const p=selectedAI.provider;document.getElementById("ai-logo").textContent=selectedAI.logo;
 if(!linked(p)){aiContent.innerHTML=`<h2>${selectedAI.unlinked}</h2><p>${selectedAI.description}</p><a class="ai-link-button" href="${selectedAI.official}" target="_blank" rel="noopener">Abrir site oficial para vincular</a><p class="ai-security-note">Depois, retorne e vincule sua chave de API. A credencial será validada pelo servidor e armazenada criptografada.</p><div class="ai-key-area"><label for="ai-api-key">CHAVE DE API</label><input id="ai-api-key" type="password" autocomplete="off" placeholder="Cole sua chave de API"><button id="ai-save" type="button">Validar e vincular</button><p id="ai-feedback" role="status"></p></div>`;
   document.getElementById("ai-save").addEventListener("click",saveAI);
 }else if(name==="Grok"){
  aiContent.innerHTML=`<h2>Grok · selecionar gerentes</h2><p>Escolha em quantos gerentes a demonstração será aplicada.</p><label class="ai-field"><span>ALCANCE DA OPERAÇÃO</span><select id="grok-scope"><option value="all">Utilizar em todos os gerentes</option><option value="limited">Utilizar em quantidade limitada</option></select></label><div class="ai-field" id="grok-count-wrap" hidden><label for="grok-count">NÚMERO DE GERENTES</label><select id="grok-count">${Array.from({length:83},(_,i)=>`<option value="${i+1}">${i+1}</option>`).join("")}</select></div><button class="ai-link-button" id="ai-run" type="button">Rodar operação</button><p class="ai-security-note">Demonstração de interface: não acessa Telegram nem envia mensagens.</p>`;
  const scope=document.getElementById("grok-scope");scope.addEventListener("change",()=>document.getElementById("grok-count-wrap").hidden=scope.value!=="limited");document.getElementById("ai-run").addEventListener("click",()=>startRun("grok",{scope:scope.value,managerCount:scope.value==="limited"?Number(document.getElementById("grok-count").value):83}));
 }else if(name==="Claude"){
  aiContent.innerHTML=`<h2>Claude Code</h2><p>Conta vinculada. Pronto para iniciar a busca demonstrativa por novas plataformas.</p><button class="ai-link-button" id="ai-run" type="button">Rodar operação</button><p class="ai-security-note">Demonstração: nenhuma plataforma real será pesquisada.</p>`;document.getElementById("ai-run").addEventListener("click",()=>startRun("claude",{}));
 }else if(name==="DeepSeek"){
  aiContent.innerHTML=`<h2>DeepSeek</h2><p>Conta vinculada. Inicie a análise demonstrativa de falhas autorizadas.</p><button class="ai-link-button" id="ai-run" type="button">Rodar operação</button><p class="ai-security-note">Demonstração: nenhum código ou plataforma será analisado.</p>`;document.getElementById("ai-run").addEventListener("click",()=>startRun("deepseek",{}));
 }else{
  aiContent.innerHTML=`<h2>Gerador de vozes</h2><p>Configure as características da voz para a demonstração.</p><label class="ai-field"><span>TIPO DE VOZ</span><select id="voice"><option value="male">Masculina</option><option value="female">Feminina</option></select></label><label class="ai-field"><span>VAI TER SOTAQUE?</span><select id="accent"><option value="no">Não</option><option value="yes">Sim</option></select></label><label class="ai-field"><span>VAI TER ENTONAÇÃO DE RISADA?</span><select id="laugh"><option value="no">Não</option><option value="yes">Sim</option></select></label><button class="ai-link-button" id="ai-run" type="button">Rodar</button><p class="ai-security-note">Demonstração: nenhum áudio será gerado nesta etapa.</p>`;
  document.getElementById("ai-run").addEventListener("click",()=>startRun("elevenlabs",{voice:document.getElementById("voice").value,accent:document.getElementById("accent").value,laugh:document.getElementById("laugh").value}));
 }
}
async function saveAI(){const key=document.getElementById("ai-api-key").value.trim(),feedback=document.getElementById("ai-feedback"),button=document.getElementById("ai-save");if(key.length<12){feedback.textContent="Informe uma chave de API válida.";return;}button.disabled=true;feedback.textContent="Validando credencial…";try{const r=await fetch(`/api/ai-integrations/${selectedAI.provider}`,{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({apiKey:key})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Não foi possível vincular.");integrations[selectedAI.provider]="connected";document.getElementById("ai-api-key").value="";openAI(Object.keys(aiDefinitions).find(k=>aiDefinitions[k]===selectedAI));}catch(e){feedback.textContent=e.message;}finally{button.disabled=false;}}
function runCopy(provider){return {grok:{status:["Grok está entrando no seu Telegram.","Grok está enviando mensagens…"],result:"O Grok fez o serviço. Clique em rodar operação e comece e deixe a gente trabalhar por você."},claude:{status:["Claude Code está procurando por novas plataformas…"],result:"Foram encontradas mais 20 plataformas para a gente trabalhar por você. Comece a rodar sua operação."},deepseek:{status:["DeepSeek está analisando plataformas autorizadas…"],result:"O DeepSeek não encontrou nenhuma falha. Procure mais plataformas com Claude Code e volte aqui mais tarde."},elevenlabs:{status:["ElevenLabs está preparando as vozes…"],result:"O ElevenLabs gerou todas as vozes. Volte no Grok para ele enviar os áudios."}}[provider];}
async function startRun(provider,config){try{const r=await fetch("/api/ai-operations",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({provider,config})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Não foi possível iniciar.");}catch(e){notify(e.message);return;}closeAI();const copy=runCopy(provider);document.getElementById("run-title").textContent="Operação iniciada";document.getElementById("run-result").hidden=true;document.getElementById("run-finish").hidden=true;document.getElementById("run-status").textContent=copy.status[0];document.getElementById("run-progress-bar").style.width="0%";runSeconds=300;setModal(runModal,true);renderTimer();let elapsed=0;runInterval=setInterval(()=>{elapsed++;runSeconds=Math.max(0,300-elapsed);document.getElementById("run-progress-bar").style.width=(elapsed/300*100)+"%";if(provider==="grok"&&elapsed===8)document.getElementById("run-status").textContent=copy.status[1];renderTimer();if(elapsed>=300){clearInterval(runInterval);runInterval=null;document.getElementById("run-status").textContent=copy.result;document.getElementById("run-result").hidden=false;document.getElementById("run-finish").textContent=provider==="deepseek"||provider==="elevenlabs"?"Fechar":"Rodar operação";document.getElementById("run-finish").hidden=false;}},1000);}
function renderTimer(){const m=String(Math.floor(runSeconds/60)).padStart(2,"0"),s=String(runSeconds%60).padStart(2,"0");document.getElementById("run-timer").textContent=m+":"+s;}
document.querySelectorAll(".ai-tab").forEach(tab=>{const name=tab.dataset.chat;if(aiDefinitions[name])tab.addEventListener("click",async()=>{document.querySelectorAll(".ai-tab").forEach(x=>x.classList.toggle("selected",x===tab));crumb.textContent=name;await refreshIntegrations();openAI(name);});});
document.getElementById("ai-close").addEventListener("click",closeAI);aiModal.addEventListener("click",e=>{if(e.target===aiModal)closeAI();});document.getElementById("run-close").addEventListener("click",closeRun);runModal.addEventListener("click",e=>{if(e.target===runModal)closeRun();});document.getElementById("run-finish").addEventListener("click",closeRun);document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeAI();closeRun();}});
refreshIntegrations();

