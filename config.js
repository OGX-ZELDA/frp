/* js/config.js
   Configurações do sistema: dados do restaurante + gestão de usuários + navegação por seções.
   Integra com outras telas via localStorage.
   Autor: Ruan + ChatGPT
*/
(() => {
  // ====== Utils ======
  const $ = (s, ctx = document) => ctx.querySelector(s);
  const $$ = (s, ctx = document) => Array.from(ctx.querySelectorAll(s));
  const LS_SETTINGS = "app_settings_v1";
  const LS_USERS = "app_users_v1";
  const MODULES = ["Pedidos", "Cardápio", "Finanças", "Caixa Rápido", "Controle de Estoque", "Configurações"];

  // ====== Estado ======
  let settings = {
    nome: "Restaurante",
    cnpj: "",
    endereco: "",
    taxa_servico_pct: 10,       // padrão
    updated_at: null,
  };

  /** Usuário: {id, nome, cargo, acessos: string[], status:'Ativo'|'Inativo'} */
  let usuarios = [];

  // ====== Elementos ======
  const linkSecoes = $$(".lista-secoes .link-secao");
  const secoes = $$(".secao-configuracao");
  const formDados = $("#dados .formulario-config");
  const inputNome = $("#nome-restaurante");
  const inputCnpj = $("#cnpj");
  const inputEndereco = $("#endereco");
  const inputTaxa = $("#taxa-servico");

  const btnLogout = $(".btn-logout");

  // Usuários
  const btnNovoUsuario = $(".btn-novo-usuario");
  const tabelaUsuarios = $(".tabela-usuarios");
  const tbodyUsuarios = $(".tabela-usuarios tbody");

  // ====== Storage ======
  const loadJSON = (k, fb) => {
    try {
      const raw = localStorage.getItem(k);
      if (!raw) return fb;
      return JSON.parse(raw) ?? fb;
    } catch {
      return fb;
    }
  };
  const saveJSON = (k, v) => localStorage.setItem(k, JSON.stringify(v));

  // ====== Navegação entre seções ======
  linkSecoes.forEach((a) => {
    a.addEventListener("click", (e) => {
      e.preventDefault();
      const id = a.getAttribute("href").replace("#", "");
      // ativa link
      linkSecoes.forEach((x) => x.classList.remove("ativo"));
      a.classList.add("ativo");
      // ativa seção
      secoes.forEach((s) => s.classList.remove("ativo"));
      const alvo = document.getElementById(id);
      if (alvo) alvo.classList.add("ativo");
      // rola para a seção
      alvo?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  // ====== Import inicial dos DADOS (se necessário) ======
  const importarSettingsSeNecessario = () => {
    const s = loadJSON(LS_SETTINGS, null);
    if (s && typeof s === "object") {
      settings = s;
    } else {
      // ler os valores iniciais do HTML
      settings = {
        nome: inputNome?.value?.trim() || "Restaurante",
        cnpj: inputCnpj?.value?.trim() || "",
        endereco: inputEndereco?.value?.trim() || "",
        taxa_servico_pct: Number(inputTaxa?.value) || 10,
        updated_at: new Date().toISOString(),
      };
      saveJSON(LS_SETTINGS, settings);
    }
    // refletir na UI
    if (inputNome) inputNome.value = settings.nome || "";
    if (inputCnpj) inputCnpj.value = settings.cnpj || "";
    if (inputEndereco) inputEndereco.value = settings.endereco || "";
    if (inputTaxa) inputTaxa.value = Number(settings.taxa_servico_pct || 0);
    // título e brand (se existir .brand-name)
    const bname = $(".brand-name");
    if (bname && settings.nome) bname.textContent = settings.nome;
    if (document.title && settings.nome) {
      document.title = `Configurações - ${settings.nome}`;
    }
  };

  // ====== Import inicial dos USUÁRIOS (se necessário) ======
  const importarUsuariosSeNecessario = () => {
    const u = loadJSON(LS_USERS, null);
    if (u && Array.isArray(u)) {
      usuarios = u;
    } else {
      // Importar do HTML (linhas estáticas existentes)
      usuarios = [];
      $$(".tabela-usuarios tbody tr").forEach((tr) => {
        const tds = tr.querySelectorAll("td");
        const nome = tds[0]?.textContent.trim() || "Usuário";
        const cargo = tds[1]?.textContent.trim() || "Operador";
        const acessosStr = tds[2]?.textContent.trim() || "Pedidos";
        const acessos = acessosStr.split(",").map((s) => s.trim());
        const status = tds[3]?.textContent.trim() || "Ativo";
        usuarios.push({
          id: makeId(),
          nome,
          cargo,
          acessos,
          status: status === "Inativo" ? "Inativo" : "Ativo",
        });
      });
      saveJSON(LS_USERS, usuarios);
    }
  };

  const makeId = () => `U_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  // ====== Render Usuários ======
  const linhaUsuario = (u) => {
    const tr = document.createElement("tr");
    tr.dataset.id = u.id;
    tr.innerHTML = `
      <td>${u.nome}</td>
      <td>${u.cargo}</td>
      <td>${u.acessos.join(", ")}</td>
      <td>${u.status}</td>
      <td>
        <button class="btn-editar-usuario">Editar</button>
        <button class="btn-toggle-status">${u.status === "Ativo" ? "Inativar" : "Ativar"}</button>
      </td>
    `;
    return tr;
  };

  const renderUsuarios = () => {
    if (!tbodyUsuarios) return;
    tbodyUsuarios.innerHTML = "";
    if (!usuarios.length) {
      const tr = document.createElement("tr");
      tr.innerHTML = '<td colspan="5" style="text-align:center;opacity:.7">Sem usuários.</td>';
      tbodyUsuarios.appendChild(tr);
      return;
    }
    usuarios.forEach((u) => tbodyUsuarios.appendChild(linhaUsuario(u)));
  };

  // ====== Modal leve (Novo/Editar Usuário) ======
  const ensureModal = () => {
    if ($("#modal-user")) return;
    const wrap = document.createElement("div");
    wrap.id = "modal-user";
    wrap.style.cssText =
      "position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.45);z-index:9999";
    wrap.innerHTML = `
      <div style="background:#fff;border-radius:12px;padding:16px;max-width:560px;width:92vw;box-shadow:0 10px 30px rgba(0,0,0,.2)">
        <h3 id="mu-title" style="margin:0 0 8px">Usuário</h3>
        <form id="mu-form" style="display:grid;gap:10px">
          <label>Nome
            <input type="text" id="mu_nome" required />
          </label>
          <label>Cargo
            <input type="text" id="mu_cargo" placeholder="Garçom, Caixa, Admin..." required />
          </label>
          <fieldset style="border:1px solid #eee;padding:10px;border-radius:8px">
            <legend>Acessos</legend>
            <div id="mu_acessos" style="display:grid;grid-template-columns:1fr 1fr;gap:6px"></div>
          </fieldset>
          <label>Status
            <select id="mu_status">
              <option>Ativo</option>
              <option>Inativo</option>
            </select>
          </label>
          <div style="display:flex;gap:8px;justify-content:flex-end">
            <button type="button" id="mu_cancel">Cancelar</button>
            <button type="submit" id="mu_save">Salvar</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(wrap);
    $("#mu_cancel").onclick = () => closeModal();
    wrap.addEventListener("click", (e) => {
      if (e.target === wrap) closeModal();
    });
  };

  const openModal = (preset = null) => {
    ensureModal();
    const wrap = $("#modal-user");
    const title = $("#mu-title");
    const form = $("#mu-form");
    const elNome = $("#mu_nome");
    const elCargo = $("#mu_cargo");
    const elStatus = $("#mu_status");
    const boxAcessos = $("#mu_acessos");

    form.dataset.userId = preset?.id || "";

    title.textContent = preset ? "Editar Usuário" : "Novo Usuário";
    elNome.value = preset?.nome || "";
    elCargo.value = preset?.cargo || "";
    elStatus.value = preset?.status || "Ativo";

    // checkboxes de acessos
    boxAcessos.innerHTML = "";
    MODULES.forEach((m) => {
      const id = `acc_${m.replace(/\s+/g, "_")}`;
      const checked = (preset?.acessos || []).includes(m) ? "checked" : "";
      const div = document.createElement("div");
      div.innerHTML = `
        <label style="display:flex;gap:8px;align-items:center">
          <input type="checkbox" id="${id}" value="${m}" ${checked}/>
          <span>${m}</span>
        </label>
      `;
      boxAcessos.appendChild(div);
    });

    wrap.style.display = "flex";

    form.onsubmit = (e) => {
      e.preventDefault();
      const nome = elNome.value.trim();
      const cargo = elCargo.value.trim();
      const status = elStatus.value;
      const acessos = $$("input[type='checkbox']", boxAcessos)
        .filter((c) => c.checked)
        .map((c) => c.value);

      if (!nome || !cargo) return alert("Preencha nome e cargo.");

      const uid = form.dataset.userId;
      if (uid) {
        // edit
        const idx = usuarios.findIndex((u) => u.id === uid);
        if (idx >= 0) {
          usuarios[idx] = { ...usuarios[idx], nome, cargo, acessos, status };
        }
      } else {
        usuarios.push({ id: makeId(), nome, cargo, acessos, status });
      }
      saveJSON(LS_USERS, usuarios);
      renderUsuarios();
      closeModal();
    };
  };

  const closeModal = () => { $("#modal-user").style.display = "none"; };

  // ====== Eventos ======
  // Salvar dados do restaurante
  formDados?.addEventListener("submit", (e) => {
    e.preventDefault();
    const nome = (inputNome?.value || "").trim();
    const cnpj = (inputCnpj?.value || "").trim();
    const endereco = (inputEndereco?.value || "").trim();
    let taxa = Number(inputTaxa?.value) || 0;
    if (taxa < 0) taxa = 0;
    if (taxa > 100) taxa = 100;

    settings = { ...settings, nome, cnpj, endereco, taxa_servico_pct: taxa, updated_at: new Date().toISOString() };
    saveJSON(LS_SETTINGS, settings);

    // feedback leve
    alert("Configurações salvas!");
    // reflete title/brand
    const bname = $(".brand-name");
    if (bname && settings.nome) bname.textContent = settings.nome;
    if (document.title) document.title = `Configurações - ${settings.nome}`;
  });

  // Usuários: novo
  btnNovoUsuario?.addEventListener("click", () => openModal());

  // Usuários: editar/ativar/inativar (delegação)
  tbodyUsuarios?.addEventListener("click", (e) => {
    const tr = e.target.closest("tr");
    if (!tr) return;
    const id = tr.dataset.id;
    const u = usuarios.find((x) => x.id === id);
    if (!u) return;

    if (e.target.classList.contains("btn-editar-usuario")) {
      openModal(u);
    } else if (e.target.classList.contains("btn-toggle-status")) {
      u.status = u.status === "Ativo" ? "Inativo" : "Ativo";
      saveJSON(LS_USERS, usuarios);
      renderUsuarios();
    }
  });

  // Logout (demo)
  btnLogout?.addEventListener("click", () => {
    // se no futuro tiver "current_user" no LS, limpe-o aqui
    alert("Você saiu do sistema (exemplo).");
  });

  // ====== Boot ======
  importarSettingsSeNecessario();
  importarUsuariosSeNecessario();
  renderUsuarios();

  // ====== Integração sugerida com outras telas ======
  // Outras telas podem ler a taxa padrão assim:
  // const cfg = JSON.parse(localStorage.getItem("app_settings_v1")||"{}");
  // const taxaPadrao = Number(cfg.taxa_servico_pct || 0)/100;
  // ...e aplicar como default na cobrança do pedido/PDV.
})();
