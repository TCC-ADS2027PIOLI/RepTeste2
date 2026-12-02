(() => {
  const API = "https://art7-api.art7tccsenai.workers.dev";
  const $ = id => document.getElementById(id);
  let token = sessionStorage.getItem("art7AdminToken") || "";
  let conteudos = [], avaliacoes = [], usuarios = [];
  const modalConteudo = $("modalConteudo"), modalUsuario = $("modalUsuario");

  async function api(path, options = {}) {
    const headers = new Headers(options.headers || {});
    headers.set("Accept", "application/json");
    if (options.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    if (token) headers.set("Authorization", `Bearer ${token}`);
    let response;
    try { response = await fetch(`${API}${path}`, { ...options, headers }); }
    catch { throw new Error("Não foi possível conectar à API ART7."); }
    const raw = await response.text();
    let data = {};
    try { data = raw ? JSON.parse(raw) : {}; } catch { throw new Error("Resposta inválida da API."); }
    if (!response.ok || data.sucesso === false) {
      if (response.status === 401) { token = ""; sessionStorage.removeItem("art7AdminToken"); mostrarLogin(data.mensagem || "Sessão administrativa expirada."); }
      throw new Error(data.mensagem || `Erro HTTP ${response.status}`);
    }
    return data;
  }

  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const dataLegivel = value => { if (!value) return "—"; const d = new Date(value); return Number.isNaN(d.getTime()) ? esc(value) : d.toLocaleString("pt-BR"); };
  const statusAtivo = value => Number(value) === 1 || value === true;
  function aviso(message, type = "info") { const el = $("aviso"); el.textContent = message; el.className = `aviso ${type}`; el.hidden = !message; }
  function mostrarLogin(message = "") { $("telaLogin").hidden = false; $("painel").hidden = true; $("erroLogin").textContent = message; }
  function mostrarPainel() { $("telaLogin").hidden = true; $("painel").hidden = false; }

  $("formLogin").addEventListener("submit", async event => {
    event.preventDefault();
    const button = $("btnEntrar"); button.disabled = true; button.textContent = "Verificando...";
    try {
      const data = await api("/auth", { method: "POST", body: JSON.stringify({ senha: $("senhaAdmin").value }) });
      token = data.token; sessionStorage.setItem("art7AdminToken", token); $("senhaAdmin").value = "";
      mostrarPainel(); await inicializarPainel();
    } catch (error) { $("erroLogin").textContent = error.message; }
    finally { button.disabled = false; button.textContent = "Entrar no painel"; }
  });

  const secoes = { dashboard: ["Visão geral", "Indicadores do ART7"], catalogo: ["Catálogo", "Gerencie os conteúdos"], avaliacoes: ["Avaliações", "Notas enviadas pelos usuários"], usuarios: ["Usuários", "Contas e atividade dos usuários"] };
  function navegar(secao) {
    Object.keys(secoes).forEach(key => { const el = $(`secao-${key}`); el.hidden = key !== secao; });
    document.querySelectorAll("[data-secao]").forEach(button => button.classList.toggle("ativo", button.dataset.secao === secao));
    if (secao === "dashboard") carregarDashboard();
    if (secao === "catalogo" && !conteudos.length) carregarConteudos();
    if (secao === "avaliacoes") carregarAvaliacoes();
    if (secao === "usuarios") carregarUsuarios();
    aviso("");
  }
  document.querySelectorAll("[data-secao]").forEach(button => button.addEventListener("click", () => navegar(button.dataset.secao)));

  async function carregarDashboard() {
    $("rankingAssistidos").textContent = "Carregando..."; $("rankingAvaliados").textContent = "Carregando...";
    try {
      const data = await api("/admin/estatisticas"), r = data.resumo || {};
      $("statConteudos").textContent = `${r.conteudos_ativos ?? 0} / ${r.total_conteudos ?? 0}`;
      $("statUsuarios").textContent = r.total_usuarios ?? 0;
      $("statAssistidos").textContent = r.total_assistidos ?? 0;
      $("statAvaliacoes").textContent = r.total_avaliacoes ?? 0;
      $("statMedia").textContent = r.media_geral == null ? "—" : `⭐ ${Number(r.media_geral).toFixed(1)}`;
      $("statComentarios").textContent = r.total_comentarios ?? 0;
      const renderRank = (items, type) => items.length ? items.map((item, index) => `<div class="ranking-admin-item"><span class="rank-num">${index + 1}</span><div><strong>${esc(item.titulo)}</strong><small>${esc(item.tipo)}</small></div><b>${type === "watch" ? `👁 ${item.usuarios_unicos} usuário(s) · ${item.total_assistidos} registro(s)` : `⭐ ${Number(item.media_avaliacoes).toFixed(1)} · ${item.total_avaliacoes} voto(s)`}</b></div>`).join("") : '<p class="estado-vazio">Ainda não há dados suficientes.</p>';
      $("rankingAssistidos").innerHTML = renderRank(data.mais_assistidos || [], "watch");
      $("rankingAvaliados").innerHTML = renderRank(data.melhores_avaliados || [], "rating");
    } catch (error) { aviso(error.message, "erro"); $("rankingAssistidos").textContent = error.message; $("rankingAvaliados").textContent = error.message; }
  }

  async function carregarConteudos() {
    $("listaConteudos").innerHTML = '<tr><td colspan="4">Carregando...</td></tr>';
    try {
      const data = await api("/admin/jogos"); conteudos = data.jogos || [];
      $("totalConteudos").textContent = conteudos.length;
      $("totalAtivos").textContent = conteudos.filter(item => statusAtivo(item.ativo)).length;
      $("totalInativos").textContent = conteudos.filter(item => !statusAtivo(item.ativo)).length;
      renderizarConteudos();
    } catch (error) { aviso(error.message, "erro"); }
  }
  function renderizarConteudos() {
    const termo = $("buscaAdmin").value.trim().toLowerCase();
    const filtrados = conteudos.filter(item => String(item.titulo).toLowerCase().includes(termo));
    $("listaConteudos").innerHTML = filtrados.length ? filtrados.map(item => `<tr><td><div class="conteudo-celula"><img src="${esc(item.imagem)}" alt=""><div><strong>${esc(item.titulo)}</strong><small>#${item.id} · ${(item.generos || []).map(g => esc(g.nome || g)).join(", ")}</small></div></div></td><td>${esc(item.tipo)}</td><td><span class="status ${statusAtivo(item.ativo) ? "" : "inativo"}">${statusAtivo(item.ativo) ? "Ativo" : "Inativo"}</span></td><td><div class="acoes"><button class="btn secundario" data-editar="${item.id}">Editar</button><button class="btn discreto" data-status="${item.id}" data-ativo="${statusAtivo(item.ativo) ? 0 : 1}">${statusAtivo(item.ativo) ? "Inativar" : "Reativar"}</button><button class="btn discreto" data-excluir="${item.id}">Excluir</button></div></td></tr>`).join("") : '<tr><td colspan="4">Nenhum conteúdo encontrado.</td></tr>';
  }
  function adicionarLinhaOpcao(opcao = {}) {
    const linha = document.createElement("div"); linha.className = "opcao-linha";
    linha.innerHTML = `<label>Nome<input class="op-nome" maxlength="80" value="${esc(opcao.nome || "")}" placeholder="Temporada 1"></label><label>Ordem<input class="op-ordem" type="number" min="1" value="${Number(opcao.ordem || $("listaOpcoes").children.length + 1)}"></label><label>Link dublado<input class="op-dublado" type="url" value="${esc(opcao.link_dublado || "")}" placeholder="https://..."></label><label>Link legendado<input class="op-legendado" type="url" value="${esc(opcao.link_legendado || "")}" placeholder="https://..."></label><button type="button" class="remover-opcao">×</button>`;
    linha.querySelector(".remover-opcao").addEventListener("click", () => linha.remove()); $("listaOpcoes").appendChild(linha);
  }
  function coletarOpcoes() { return [...$("listaOpcoes").querySelectorAll(".opcao-linha")].map(row => ({ nome: row.querySelector(".op-nome").value.trim(), ordem: Number(row.querySelector(".op-ordem").value), link_dublado: row.querySelector(".op-dublado").value.trim() || null, link_legendado: row.querySelector(".op-legendado").value.trim() || null })).filter(item => item.nome); }
  function limparFormulario() { $("formConteudo").reset(); $("conteudoId").value = ""; $("listaOpcoes").innerHTML = ""; $("tituloModal").textContent = "Novo conteúdo"; adicionarLinhaOpcao({ nome: "Temporada 1", ordem: 1 }); }
  function abrirEdicao(id) {
    const item = conteudos.find(x => Number(x.id) === Number(id)); if (!item) return;
    limparFormulario(); $("tituloModal").textContent = "Editar conteúdo"; $("conteudoId").value = item.id;
    $("titulo").value = item.titulo || ""; $("tipo").value = item.tipo || "Série"; $("classificacao").value = item.classificacao || ""; $("temporadas").value = item.temporadas || ""; $("imagem").value = item.imagem || ""; $("descricao").value = item.descricao || "";
    $("generos").value = (item.generos || []).map(g => g.nome || g).join(", "); $("link").value = item.link || ""; $("destaque").checked = Number(item.destaque) === 1;
    $("listaOpcoes").innerHTML = ""; (item.opcoes || []).forEach(adicionarLinhaOpcao); if (!(item.opcoes || []).length) adicionarLinhaOpcao({ nome: item.tipo === "Filme" ? "Filme" : "Temporada 1", ordem: 1, link_dublado: item.link || "" });
    modalConteudo.showModal();
  }
  $("btnNovo").addEventListener("click", () => { limparFormulario(); modalConteudo.showModal(); });
  $("btnAdicionarOpcao").addEventListener("click", () => adicionarLinhaOpcao());
  $("btnFechar").addEventListener("click", () => modalConteudo.close()); $("btnCancelar").addEventListener("click", () => modalConteudo.close());
  $("formConteudo").addEventListener("submit", async event => {
    event.preventDefault(); const id = $("conteudoId").value;
    const payload = { titulo: $("titulo").value.trim(), tipo: $("tipo").value, classificacao: $("classificacao").value.trim(), temporadas: $("temporadas").value.trim(), imagem: $("imagem").value.trim(), descricao: $("descricao").value.trim(), generos: $("generos").value.split(",").map(x => x.trim()).filter(Boolean), link: $("link").value.trim(), destaque: $("destaque").checked, opcoes: coletarOpcoes() };
    const button = $("btnSalvar"); button.disabled = true; button.textContent = "Salvando...";
    try { await api(id ? `/admin/jogos/${id}` : "/admin/jogos", { method: id ? "PUT" : "POST", body: JSON.stringify(payload) }); modalConteudo.close(); await carregarConteudos(); aviso("Conteúdo salvo com sucesso."); }
    catch (error) { aviso(error.message, "erro"); }
    finally { button.disabled = false; button.textContent = "Salvar conteúdo"; }
  });
  $("listaConteudos").addEventListener("click", async event => {
    const edit = event.target.closest("[data-editar]"), status = event.target.closest("[data-status]"), del = event.target.closest("[data-excluir]");
    if (edit) return abrirEdicao(edit.dataset.editar);
    if (status) { try { await api(`/admin/jogos/${status.dataset.status}/status`, { method: "PATCH", body: JSON.stringify({ ativo: Number(status.dataset.ativo) }) }); await carregarConteudos(); } catch (error) { aviso(error.message, "erro"); } }
    if (del) { const item = conteudos.find(x => Number(x.id) === Number(del.dataset.excluir)); if (!item || !confirm(`Excluir definitivamente “${item.titulo}”? Os dados relacionados também serão apagados.`)) return; try { await api(`/admin/jogos/${item.id}`, { method: "DELETE" }); await carregarConteudos(); aviso("Conteúdo excluído definitivamente."); } catch (error) { aviso(error.message, "erro"); } }
  });
  $("buscaAdmin").addEventListener("input", renderizarConteudos);

  async function carregarAvaliacoes() {
    $("listaAvaliacoes").innerHTML = '<tr><td colspan="4">Carregando avaliações...</td></tr>';
    try { const nota = $("filtroNota").value; const data = await api(`/admin/avaliacoes${nota ? `?nota=${nota}` : ""}`); avaliacoes = data.avaliacoes || []; renderizarAvaliacoes(); }
    catch (error) { $("listaAvaliacoes").innerHTML = `<tr><td colspan="4">${esc(error.message)}</td></tr>`; }
  }
  function renderizarAvaliacoes() {
    const termo = $("buscaAvaliacao").value.trim().toLowerCase();
    const lista = avaliacoes.filter(item => [item.nome,item.usuario,item.email,item.titulo].some(v => String(v || "").toLowerCase().includes(termo)));
    $("listaAvaliacoes").innerHTML = lista.length ? lista.map(item => `<tr><td><strong>${esc(item.nome)}</strong><small class="subtexto">@${esc(item.usuario)} · ${esc(item.email)}</small></td><td>${esc(item.titulo)}<small class="subtexto">${esc(item.tipo)}</small></td><td><span class="nota-admin">${"★".repeat(Number(item.nota))}${"☆".repeat(5-Number(item.nota))}</span><small class="subtexto">${item.nota}/5</small></td><td>${dataLegivel(item.atualizado_em || item.criado_em)}</td></tr>`).join("") : '<tr><td colspan="4">Nenhuma avaliação encontrada.</td></tr>';
  }
  $("btnAtualizarAvaliacoes").addEventListener("click", carregarAvaliacoes); $("filtroNota").addEventListener("change", carregarAvaliacoes); $("buscaAvaliacao").addEventListener("input", renderizarAvaliacoes);

  async function carregarUsuarios() {
    $("listaUsuarios").innerHTML = '<tr><td colspan="5">Carregando usuários...</td></tr>';
    try { const data = await api("/admin/usuarios"); usuarios = data.usuarios || []; renderizarUsuarios(); }
    catch (error) { $("listaUsuarios").innerHTML = `<tr><td colspan="5">${esc(error.message)}</td></tr>`; }
  }
  function renderizarUsuarios() {
    const termo = $("buscaUsuario").value.trim().toLowerCase(), filtro = $("filtroStatusUsuario").value;
    const lista = usuarios.filter(user => [user.nome,user.usuario,user.email].some(v => String(v || "").toLowerCase().includes(termo)) && (filtro === "" || Number(user.ativo) === Number(filtro)));
    $("listaUsuarios").innerHTML = lista.length ? lista.map(user => `<tr><td><strong>${esc(user.nome)}</strong><small class="subtexto">@${esc(user.usuario)} · #${user.id}</small></td><td>${esc(user.email)}</td><td>${dataLegivel(user.criado_em)}</td><td><span class="status ${statusAtivo(user.ativo) ? "" : "inativo"}">${statusAtivo(user.ativo) ? "Ativo" : "Bloqueado"}</span></td><td><div class="acoes"><button class="btn secundario" data-detalhe-usuario="${user.id}">Detalhes</button><button class="btn discreto" data-status-usuario="${user.id}" data-ativo="${statusAtivo(user.ativo) ? 0 : 1}">${statusAtivo(user.ativo) ? "Bloquear" : "Desbloquear"}</button></div></td></tr>`).join("") : '<tr><td colspan="5">Nenhum usuário encontrado.</td></tr>';
  }
  async function abrirDetalhesUsuario(id) {
    $("tituloUsuario").textContent = `Usuário #${id}`; $("detalheUsuario").innerHTML = '<p>Carregando informações...</p>'; modalUsuario.showModal();
    try {
      const data = await api(`/admin/usuarios/${id}`), u = data.usuario || {};
      const historico = data.historico || [], notas = data.avaliacoes || [], comentarios = data.comentarios || [], generos = data.preferencias?.generos || [];
      $("tituloUsuario").textContent = u.nome || `Usuário #${id}`;
      const lista = (items, empty, render) => items.length ? items.map(render).join("") : `<p class="estado-vazio">${empty}</p>`;
      $("detalheUsuario").innerHTML = `
        <div class="perfil-admin"><div><strong>${esc(u.nome)}</strong><span>@${esc(u.usuario)} · ${esc(u.email)}</span></div><span class="status ${statusAtivo(u.ativo) ? "" : "inativo"}">${statusAtivo(u.ativo) ? "Ativo" : "Bloqueado"}</span></div>
        <div class="dados-usuario-grid"><div><small>Cadastro</small><strong>${dataLegivel(u.criado_em)}</strong></div><div><small>Última atualização</small><strong>${dataLegivel(u.atualizado_em)}</strong></div><div><small>Tipo de conta</small><strong>${esc(u.tipo_conta || "Padrão")}</strong></div><div><small>Avatar</small><strong>${esc(u.avatar || "Não definido")}</strong></div></div>
        <div class="usuario-bio">${esc(u.biografia || "Sem biografia cadastrada.")}</div>
        <h3>Gêneros de interesse</h3><p>${generos.length ? generos.map(g => `<span class="tag-admin">${esc(g)}</span>`).join(" ") : "Nenhuma preferência informada."}</p>
        <h3>Histórico de assistidos (${historico.length})</h3><div class="lista-detalhe">${lista(historico,"Nenhum conteúdo no histórico.",item => `<div><strong>${esc(item.titulo)}</strong><small>${dataLegivel(item.assistido_em)} · ${item.concluido ? "Concluído" : "Em andamento"}</small></div>`)}</div>
        <h3>Avaliações (${notas.length})</h3><div class="lista-detalhe">${lista(notas,"Nenhuma avaliação enviada.",item => `<div><strong>${esc(item.titulo)}</strong><small><span class="nota-admin">${"★".repeat(Number(item.nota))}${"☆".repeat(5-Number(item.nota))}</span> · ${item.nota}/5 · ${dataLegivel(item.atualizado_em || item.criado_em)}</small></div>`)}</div>
        <h3>Comentários (${comentarios.length})</h3><div class="lista-detalhe">${lista(comentarios,"Nenhum comentário publicado.",item => `<div><strong>${esc(item.titulo)}</strong><p>${esc(item.texto)}</p><small>${dataLegivel(item.criado_em)}</small></div>`)}</div>`;
    } catch (error) { $("detalheUsuario").innerHTML = `<p class="erro">${esc(error.message)}</p>`; }
  }
  $("listaUsuarios").addEventListener("click", async event => {
    const detail = event.target.closest("[data-detalhe-usuario]"), status = event.target.closest("[data-status-usuario]");
    if (detail) return abrirDetalhesUsuario(detail.dataset.detalheUsuario);
    if (status) { const id = status.dataset.statusUsuario, ativo = Number(status.dataset.ativo); const user = usuarios.find(u => Number(u.id) === Number(id)); if (!confirm(`${ativo ? "Desbloquear" : "Bloquear"} a conta de ${user?.nome || "este usuário"}?`)) return; try { await api(`/admin/usuarios/${id}/status`, { method: "PATCH", body: JSON.stringify({ ativo }) }); await carregarUsuarios(); } catch (error) { aviso(error.message, "erro"); } }
  });
  $("buscaUsuario").addEventListener("input", renderizarUsuarios); $("filtroStatusUsuario").addEventListener("change", renderizarUsuarios); $("btnAtualizarUsuarios").addEventListener("click", carregarUsuarios);
  $("btnFecharUsuario").addEventListener("click", () => modalUsuario.close());

  $("btnAtualizarDashboard").addEventListener("click", carregarDashboard);
  $("btnSair").addEventListener("click", () => { token = ""; sessionStorage.removeItem("art7AdminToken"); mostrarLogin(); });

  async function inicializarPainel() { mostrarPainel(); await Promise.all([carregarDashboard(), carregarConteudos()]); }
  if (token) { mostrarPainel(); inicializarPainel().catch(error => aviso(error.message, "erro")); }
  else mostrarLogin();
})();
