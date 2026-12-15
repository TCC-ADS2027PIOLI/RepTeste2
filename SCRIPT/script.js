const avatares = [

    "😀",
    "😎",
    "🤖",
    "👑",
    "🦁",
    "🐺",
    "🐉",
    "🔥",
    "⚡",
    "🎬",
    "🍿",
    "🎮"

];

let categoriasSelecionadas = [];
let tiposSelecionados = [];
let idiomaSelecionado = "Todos";
// A seleção múltipla começa desativada em cada filtro.
let multiplaSelecaoTipoAtiva = false;
let multiplaSelecaoCategoriaAtiva = false;
let indiceBuscaCatalogo = new Map();

let avaliacoes = {};
let historico = [];
let comentarios = {};
let usuarioAtual = JSON.parse(localStorage.getItem("art7Usuario") || "null");
let tokenUsuario = localStorage.getItem("art7Token") || "";
const usuarioLogadoTexto = document.getElementById("usuarioLogadoTexto");
let favoritos = [];
let favoritosRegistros = [];

// ================= ELEMENTOS DO HTML =================

const ListaSeries = document.getElementById("ListaSeries");
const contadorResultados = document.getElementById("contadorResultados");
const ordenacao = document.getElementById("ordenacao");
const campobusca = document.getElementById("campobusca");


// ================= TEMA =================

function alternarTema() {
    document.body.classList.toggle("dark-mode");
}

// ================= CATÁLOGO VINDO DA API / D1 =================
// O catálogo não fica mais armazenado neste arquivo.
let series = [];

const ART7_API_URL = "https://art7-api.art7tccsenai.workers.dev";

async function requisicaoAPI(caminho, opcoes = {}) {
    const headers = new Headers(opcoes.headers || {});
    headers.set("Accept", "application/json");
    if (opcoes.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    if (tokenUsuario) headers.set("Authorization", `Bearer ${tokenUsuario}`);

    let resposta;
    try {
        resposta = await fetch(`${ART7_API_URL}${caminho}`, { ...opcoes, headers });
    } catch {
        throw new Error("Não foi possível conectar à API do ART7. Verifique sua internet.");
    }

    const textoResposta = await resposta.text();
    let dados = {};
    try { dados = textoResposta ? JSON.parse(textoResposta) : {}; }
    catch { throw new Error("A API retornou uma resposta inválida."); }

    if (!resposta.ok || dados.sucesso === false) {
        if (resposta.status === 401 && tokenUsuario) {
            tokenUsuario = "";
            usuarioAtual = null;
            localStorage.removeItem("art7Token");
            localStorage.removeItem("art7Usuario");
        }
        throw new Error(dados.mensagem || `Falha na API (HTTP ${resposta.status}).`);
    }
    return dados;
}

function salvarSessaoUsuario(dados) {
    tokenUsuario = dados.token || "";
    usuarioAtual = dados.usuario || null;
    if (tokenUsuario) localStorage.setItem("art7Token", tokenUsuario);
    if (usuarioAtual) localStorage.setItem("art7Usuario", JSON.stringify(usuarioAtual));
    atualizarAreaUsuario();
}

function atualizarAreaUsuario() {
    const textoBotao = document.getElementById("textoBotaoConta");
    const areaLogin = document.getElementById("areaLoginConta");
    const areaLogada = document.getElementById("areaContaLogada");
    const nome = document.getElementById("nomeContaAtual");
    const email = document.getElementById("emailContaAtual");
    const autenticado = Boolean(usuarioAtual && tokenUsuario);
    if (textoBotao) textoBotao.textContent = autenticado ? (usuarioAtual.usuario || usuarioAtual.nome || "Minha conta") : "Entrar";
    if (areaLogin) areaLogin.hidden = autenticado;
    if (areaLogada) areaLogada.hidden = !autenticado;
    if (nome) nome.textContent = usuarioAtual?.nome || usuarioAtual?.usuario || "Bem-vindo!";
    if (email) email.textContent = usuarioAtual?.email || "";
    const botaoSair = document.querySelector('[onclick="logout()"]');
    if (botaoSair) botaoSair.style.display = "none";
}

let modoCadastroConta = false;
function mostrarMensagemConta(mensagem, tipo = "") {
    const campo = document.getElementById("mensagemConta");
    if (!campo) return;
    campo.textContent = mensagem || "";
    campo.className = `account-feedback ${tipo}`.trim();
}
function alternarModoConta() {
    modoCadastroConta = !modoCadastroConta;
    const loginForm = document.getElementById("formLoginConta");
    const cadastroForm = document.getElementById("formCadastroConta");
    const titulo = document.getElementById("tituloFormularioConta");
    const descricao = document.getElementById("descricaoFormularioConta");
    const texto = document.getElementById("textoAlternarConta");
    const botao = document.getElementById("btnAlternarFormularioConta");
    if (loginForm) loginForm.hidden = modoCadastroConta;
    if (cadastroForm) cadastroForm.hidden = !modoCadastroConta;
    if (titulo) titulo.textContent = modoCadastroConta ? "Crie sua conta ART7" : "Entre na sua conta ART7";
    if (descricao) descricao.textContent = modoCadastroConta ? "Cadastre-se para salvar seus favoritos, histórico e avaliações." : "Acesse sua conta para acompanhar seu histórico, favoritos e avaliações.";
    if (texto) texto.textContent = modoCadastroConta ? "Já possui uma conta?" : "Ainda não tem uma conta?";
    if (botao) botao.textContent = modoCadastroConta ? "Entrar" : "Criar conta";
    mostrarMensagemConta("");
}
function abrirConta() {
    const modal = document.getElementById("modalConta");
    if (!modal) return;
    modal.classList.add("active");
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("account-open");
    atualizarAreaUsuario();
}
function fecharConta() {
    const modal = document.getElementById("modalConta");
    if (!modal) return;
    modal.classList.remove("active");
    modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("account-open");
}
function configurarContaART7() {
    document.getElementById("btnAbrirConta")?.addEventListener("click", abrirConta);
    document.querySelectorAll("[data-fechar-conta]").forEach(el => el.addEventListener("click", fecharConta));
    document.getElementById("btnAlternarFormularioConta")?.addEventListener("click", alternarModoConta);
    document.getElementById("formLoginConta")?.addEventListener("submit", evento => { evento.preventDefault(); login(); });
    document.getElementById("formCadastroConta")?.addEventListener("submit", evento => { evento.preventDefault(); cadastrar(); });
    document.getElementById("btnSairConta")?.addEventListener("click", logout);
    document.addEventListener("keydown", evento => { if (evento.key === "Escape") fecharConta(); });
    atualizarAreaUsuario();
}

async function carregarDadosUsuario() {
    if (!tokenUsuario) {
        usuarioAtual = null;
        historico = [];
        favoritos = [];
        favoritosRegistros = [];
        avaliacoes = {};
        atualizarAreaUsuario();
        return;
    }

    const [conta, dadosFavoritos, dadosHistorico, dadosAvaliacoes] = await Promise.all([
        requisicaoAPI("/conta"),
        requisicaoAPI("/favoritos"),
        requisicaoAPI("/historico"),
        requisicaoAPI("/avaliacoes")
    ]);

    usuarioAtual = conta.usuario || usuarioAtual;
    localStorage.setItem("art7Usuario", JSON.stringify(usuarioAtual));
    favoritosRegistros = dadosFavoritos.favoritos || [];
    favoritos = favoritosRegistros.map(item => item.titulo);
    historico = (dadosHistorico.historico || []).map(item => ({
        ...item,
        usuario: usuarioAtual.usuario,
        titulo: item.titulo,
        data: item.assistido_em || ""
    }));
    avaliacoes = {};
    (dadosAvaliacoes.avaliacoes || []).forEach(item => {
        const conteudo = series.find(s => Number(s.id) === Number(item.catalogo_id));
        if (!conteudo) return;
        if (!avaliacoes[conteudo.titulo]) avaliacoes[conteudo.titulo] = {};
        avaliacoes[conteudo.titulo][item.usuario || item.nome] = Number(item.nota);
    });
    atualizarAreaUsuario();
}

async function carregarCatalogoAPI() {
    const resposta = await fetch(`${ART7_API_URL}/catalogo`, {
        method: "GET",
        headers: { "Accept": "application/json" }
    });

    if (!resposta.ok) {
        throw new Error(`A API respondeu com o status ${resposta.status}.`);
    }

    const dados = await resposta.json();
    const itens = dados.conteudos || dados.catalogo || dados.jogos;

    if (!dados.sucesso || !Array.isArray(itens)) {
        throw new Error(dados.mensagem || "A API não retornou uma lista válida de conteúdos.");
    }

    // Mantém os nomes de propriedades que o restante do script.js já utiliza.
    series = itens.map(item => ({
        id: item.id,
        titulo: item.titulo || "Sem título",
        imagem: item.imagem || "",
        descricao: item.descricao || "",
        temporadas: item.temporadas || "",
        classificacao: item.classificacao || "",
        categoria: Array.isArray(item.generos)
            ? item.generos.map(genero => typeof genero === "string" ? genero : genero.nome).filter(Boolean)
            : [],
        link: item.link || "Não disponivel",
        tipo: item.tipo || "Série",
        destaque: Number(item.destaque) === 1,
        ativo: Number(item.ativo) === 1,
        mediaAvaliacoes: Number(item.media_avaliacoes || 0),
        totalAvaliacoes: Number(item.total_avaliacoes || 0),
        totalAssistidos: Number(item.total_assistidos || 0),
        usuariosUnicos: Number(item.usuarios_unicos || 0),
        opcoes: Array.isArray(item.opcoes) ? item.opcoes : []
    }));

    reconstruirIndiceBusca();
    return series;
}



// ================= LOGIN / LOGOUT =================

async function logout() {
    try {
        if (tokenUsuario) await requisicaoAPI("/logout", { method: "POST" });
    } catch (erro) { console.warn("Não foi possível encerrar a sessão no servidor:", erro); }
    tokenUsuario = "";
    usuarioAtual = null;
    localStorage.removeItem("art7Token");
    localStorage.removeItem("art7Usuario");
    await carregarDadosUsuario().catch(() => {});
    fecharConta();
    atualizarAreaUsuario();
    mostrarContinuarAssistindo();
    mostrarRecomendacoesHome();
    Swal.fire({ icon: "success", title: "Sessão encerrada!", timer: 1200, showConfirmButton: false });
}

async function adicionarAoHistorico(titulo) {
    if (!usuarioAtual) return Swal.fire("Aviso", "Faça login para usar o histórico.", "warning");
    const serie = series.find(item => item.titulo === titulo);
    if (!serie) return;
    if (historico.some(item => Number(item.catalogo_id) === Number(serie.id))) {
        return Swal.fire("Aviso", "Este conteúdo já está no seu histórico.", "info");
    }
    try {
        await requisicaoAPI("/historico", { method: "POST", body: JSON.stringify({ catalogo_id: serie.id, concluido: true }) });
        await carregarDadosUsuario();
        await carregarCatalogoAPI();
        mostrarContinuarAssistindo();
        mostrarRecomendacoesHome();
        aplicarFiltros();
        Swal.fire("Sucesso", "Adicionado ao seu histórico.", "success");
    } catch (erro) { Swal.fire("Erro", erro.message, "error"); }
}

async function removerDoHistorico(id) {
    try {
        await requisicaoAPI(`/historico/${Number(id)}`, { method: "DELETE" });
        await carregarDadosUsuario();
        await carregarCatalogoAPI();
        mostrarHistorico();
        mostrarContinuarAssistindo();
        mostrarRecomendacoesHome();
        aplicarFiltros();
    } catch (erro) { Swal.fire("Erro", erro.message, "error"); }
}

function mostrarHistorico() {

    if (!usuarioAtual) {

        Swal.fire(
            "Aviso",
            "Faça login para visualizar o histórico.",
            "warning"
        );

        return;
    }

    const historicoUsuario = historico;

    if (historicoUsuario.length === 0) {

        Swal.fire(
            "Histórico",
            "Você ainda não marcou nenhum conteúdo como assistido.",
            "info"
        );

        return;
    }

    const totalAssistidos = historicoUsuario.length;

    const html = historicoUsuario
        .slice()
        .reverse()
        .map(item => `
            <div
                class="item-historico"
                style="
                    padding:10px;
                    border-bottom:1px solid #ddd;
                    text-align:left;
                "
            >

                <strong>${item.titulo}</strong><br>

                <small>${item.data ? new Date(item.data).toLocaleString("pt-BR") : ""}</small>

                <br>

                <button
                    class="btn btn-danger btn-sm mt-1"
                    onclick="removerDoHistorico(${Number(item.id)})">
                    🗑️ Remover
                </button>

            </div>
        `)
        .join("");

    Swal.fire({
        title: `📜 Meu Histórico (${totalAssistidos})`,
        html: `
            <p>
                📊 Você assistiu ${totalAssistidos} conteúdo(s)
            </p>

            <input
                id="buscaHistorico"
                class="form-control mb-3"
                placeholder="🔍 Buscar..."
            >

            <div
                id="listaHistorico"
                style="
                    max-height:400px;
                    overflow-y:auto;
                "
            >
                ${html}
            </div>
        `,
        width: 700,

        didOpen: () => {

            const campo =
                document.getElementById("buscaHistorico");

            campo.addEventListener("input", () => {

                const termo =
                    campo.value.toLowerCase();

                document
                    .querySelectorAll(".item-historico")
                    .forEach(item => {

                        item.style.display =
                            item.textContent
                                .toLowerCase()
                                .includes(termo)
                            ? "block"
                            : "none";
                    });
            });
        }
    });
}


function mostrarContinuarAssistindo() {

    if (!usuarioAtual) return;

    const historicoUsuario = historico;

    if (historicoUsuario.length === 0) return;

    const ultimo = historicoUsuario[0];

    const area =
        document.getElementById(
            "continuarAssistindo"
        );

    if (!area) return;

    area.innerHTML = `
        <div class="alert alert-info">

            ⏳ Continue Assistindo:

            <strong>${ultimo.titulo}</strong>

            <br>

            ${ultimo.data}

        </div>
    `;
}


function mostrarFavoritosModal() {

    if (!usuarioAtual) {
        Swal.fire(
            "Aviso",
            "Faça login para visualizar seus favoritos.",
            "warning"
        );
        return;
    }

    const listaFavoritos = series.filter(
        serie => favoritos.includes(serie.titulo)
    );

    if (listaFavoritos.length === 0) {
        Swal.fire(
            "Favoritos",
            "Você ainda não possui favoritos.",
            "info"
        );
        return;
    }

    const html = listaFavoritos.map(serie => `
        <div class="item-favorito"
             style="padding:10px;border-bottom:1px solid #ddd;text-align:left;">

            <strong>${serie.titulo}</strong>

            <br>

            <button
                class="btn btn-danger btn-sm mt-1"
                onclick="toggleFavorito('${escaparParametroInline(serie.titulo)}')">

                ❌ Remover

            </button>
        </div>
    `).join("");

    Swal.fire({
        title: `⭐ Favoritos (${listaFavoritos.length})`,
        html: `
            <input
                id="buscaFavorito"
                class="form-control mb-3"
                placeholder="🔍 Buscar favorito">

            <div id="listaFavoritos"
                 style="max-height:400px;overflow-y:auto;">

                ${html}

            </div>
        `,
        width: 700,

        didOpen: () => {

            document
                .getElementById("buscaFavorito")
                .addEventListener("input", function () {

                    const termo =
                        this.value.toLowerCase();

                    document
                        .querySelectorAll(".item-favorito")
                        .forEach(item => {

                            item.style.display =
                                item.textContent
                                    .toLowerCase()
                                    .includes(termo)
                                ? "block"
                                : "none";
                        });
                });
        }
    });
}


function mostrarEstatisticas() {

    if (!usuarioAtual) {

        Swal.fire(
            "Aviso",
            "Faça login para visualizar suas estatísticas.",
            "warning"
        );

        return;
    }

    const historicoUsuario = historico.filter(
        item => item.usuario === usuarioAtual.usuario
    );

    const comentariosUsuario =
        Object.values(comentarios)
        .flat()
        .filter(c => c.usuario === usuarioAtual.usuario);

    let totalAvaliacoesUsuario = 0;

    Object.values(avaliacoes).forEach(votos => {

        if (votos[usuarioAtual.usuario]) {
            totalAvaliacoesUsuario++;
        }

    });

    const favoritosUsuario = favoritos.length;

    const filmes = historicoUsuario.filter(item => {

        const serie =
            series.find(s => s.titulo === item.titulo);

        return serie?.tipo === "Filme";

    }).length;

    const seriesAssistidas = historicoUsuario.filter(item => {

        const serie =
            series.find(s => s.titulo === item.titulo);

        return serie?.tipo === "Série";

    }).length;

    const animes = historicoUsuario.filter(item => {

        const serie =
            series.find(s => s.titulo === item.titulo);

        return serie?.tipo === "Anime";

    }).length;

    const documentarios = historicoUsuario.filter(item => {

        const serie =
            series.find(s => s.titulo === item.titulo);

        return serie?.tipo === "Documentário";

    }).length;

    Swal.fire({
        title: "📊 Estatísticas",
        html: `
            <div style="text-align:left">

                🎬 Filmes: ${filmes}<br><br>

                📺 Séries: ${seriesAssistidas}<br><br>

                🎌 Animes: ${animes}<br><br>

                🎥 Documentários: ${documentarios}<br><br>

                ⭐ Avaliações: ${totalAvaliacoesUsuario}<br><br>

                💬 Comentários: ${comentariosUsuario.length}<br><br>

                ❤️ Favoritos: ${favoritosUsuario}

            </div>
        `
    });
}


function escolherPorMim() {

    const texto = normalizarBusca(campobusca?.value || "");

    const filtradas = series.filter(serie =>
        // Tipo usa lógica OU: basta corresponder a um dos tipos selecionados.
        (tiposSelecionados.length === 0 || tiposSelecionados.some(tipo => normalizarBusca(tipo) === normalizarBusca(serie.tipo))) &&
        // Categoria usa lógica E: o conteúdo precisa ter todas as categorias selecionadas.
        (categoriasSelecionadas.length === 0 || (Array.isArray(serie.categoria) && categoriasSelecionadas.every(categoria => serie.categoria.some(item => normalizarBusca(item) === normalizarBusca(categoria))))) &&
        (idiomaSelecionado === "Todos" || possuiIdioma(serie, idiomaSelecionado)) &&
        (!texto || pontuarPesquisa(serie, texto) >= 7)
    );

    if (filtradas.length === 0) {

        Swal.fire(
            "Ops",
            "Nenhum conteúdo encontrado.",
            "warning"
        );

        return;
    }

    const sorteada =
        filtradas[
            Math.floor(
                Math.random() * filtradas.length
            )
        ];

    Swal.fire({
        title: "🎲 Escolha por Mim",
        html: `
            <img
                src="${sorteada.imagem}"
                style="width:200px;border-radius:10px">

            <h3>${sorteada.titulo}</h3>

            <p>${sorteada.descricao}</p>
        `
    });
}

async function comentar(titulo) {
    if (!usuarioAtual) return Swal.fire("Aviso", "Faça login para comentar.", "warning");
    const serie = series.find(item => item.titulo === titulo);
    if (!serie) return;
    const textoComentario = await Swal.fire({
        title: "Escreva seu comentário",
        input: "textarea",
        inputPlaceholder: "O que você achou deste conteúdo?",
        showCancelButton: true,
        confirmButtonText: "Publicar",
        cancelButtonText: "Cancelar",
        inputAttributes: { maxlength: 2000 }
    });
    if (!textoComentario.isConfirmed || !textoComentario.value?.trim()) return;
    try {
        await requisicaoAPI("/comentarios", {
            method: "POST",
            body: JSON.stringify({ catalogo_id: serie.id, texto: textoComentario.value.trim() })
        });
        await verDetalhes(titulo);
    } catch (erro) { Swal.fire("Erro", erro.message, "error"); }
}

// ================= NOTAS =================

function calcularNota(serie) {
    const media = Number(serie?.mediaAvaliacoes || 0);
    if (media > 0) return media.toFixed(1);
    const votos = avaliacoes[serie?.titulo];
    if (!votos || Object.keys(votos).length === 0) return "Sem avaliações";
    const notas = Object.values(votos).map(Number).filter(n => n >= 1 && n <= 5);
    if (!notas.length) return "Sem avaliações";
    return (notas.reduce((a, b) => a + b, 0) / notas.length).toFixed(1);
}

function mostrarRanking() {
    const maisAssistidos = [...series].filter(s => Number(s.totalAssistidos || 0) > 0).sort((a,b) => Number(b.usuariosUnicos || 0)-Number(a.usuariosUnicos || 0) || Number(b.totalAssistidos || 0)-Number(a.totalAssistidos || 0)).slice(0,10);
    const melhoresAvaliados = [...series].filter(s => Number(s.totalAvaliacoes || 0) > 0).sort((a,b) => Number(b.mediaAvaliacoes || 0)-Number(a.mediaAvaliacoes || 0) || Number(b.totalAvaliacoes || 0)-Number(a.totalAvaliacoes || 0)).slice(0,10);
    const lista = (itens,tipo) => itens.length ? itens.map((serie,index) => `<div class="ranking-linha"><strong>${index+1}. ${serie.titulo}</strong><span>${tipo === "views" ? `👁️ ${serie.usuariosUnicos} usuário(s) · ${serie.totalAssistidos} registro(s)` : `⭐ ${calcularNota(serie)} · ${serie.totalAvaliacoes} avaliação(ões)`}</span></div>`).join("") : '<p class="text-secondary">Ainda não há dados suficientes.</p>';
    Swal.fire({title:"🏆 Ranking ART7",width:850,html:`<div class="ranking-colunas"><section><h4>Mais assistidos</h4>${lista(maisAssistidos,"views")}</section><section><h4>Melhores avaliações</h4>${lista(melhoresAvaliados,"ratings")}</section></div>`});
}

function totalAvaliacoes(serie) { return Number(serie?.totalAvaliacoes || Object.keys(avaliacoes[serie?.titulo] || {}).length || 0); }


// ================= RENDER =================


function minhaNota(titulo) {
    if (!usuarioAtual) {
        return "";
    }

    const votos = avaliacoes[titulo];

    if (!votos || !votos[usuarioAtual.usuario]) {
        return "";
    }

    return `
        <div class="minha-nota">
            Minha nota: ⭐ ${votos[usuarioAtual.usuario]}
        </div>
    `;
}

function escaparParametroInline(valor) {
    return String(valor ?? "")
        .replace(/\\/g, "\\\\")
        .replace(/'/g, "\\'")
        .replace(/\r/g, "\\r")
        .replace(/\n/g, "\\n")
        .replace(/\u2028/g, "\\u2028")
        .replace(/\u2029/g, "\\u2029")
        .replace(/&/g, "&amp;")
        .replace(/"/g, "&quot;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
}

function mostrarSeries(lista) {

    if (!ListaSeries) return;

    ListaSeries.innerHTML = "";
    contadorResultados.innerHTML = `${lista.length} resultado(s) encontrado(s)`;

    if (lista.length === 0) {
        ListaSeries.innerHTML = `
            <div class="col-12">
                <div class="alert alert-warning text-center">
                    Nenhum título encontrado.
                </div>
            </div>
        `;
        return;
    }

    let html = "";

    lista.forEach(serie => {

        const tituloSeguro = escaparParametroInline(serie.titulo.trim());

        html += `
        <div class="col-lg-3 col-md-4 col-sm-6">
            <div class="card card-filme h-100">

                <img src="${serie.imagem}" class="card-img-top">

                <div class="card-body">

                    <div class="mb-2">
                        <span class="badge bg-dark">${serie.tipo}</span>

                        ${serie.categoria.map(cat => `
                            <span class="categoria">${cat}</span>
                        `).join(" ")}
                    </div>

                    <h3>${serie.titulo}</h3>

                    <span class="classificacao ${serie.classificacao === 'Livre' ? 'idade-livre' : `idade-${serie.classificacao}`}">
                    ${serie.classificacao}
                    </span>

                    <h5>${serie.temporadas}</h5>

                    <div class="nota">
                        ⭐ ${calcularNota(serie)}
                        (${totalAvaliacoes(serie)} avaliações)
                    </div>

                    <p>${serie.descricao}</p>

                    <div class="card-acoes-principais">
                        ${
                            (Array.isArray(serie.opcoes) && serie.opcoes.some(op => op.link_dublado || op.link_legendado)) || (serie.link && serie.link !== "Não disponivel")
                            ? `<button type="button" class="btn btn-success" onclick="assistirAgora('${tituloSeguro}')">▶ Assistir agora</button>`
                            : `<button type="button" class="btn btn-secondary" disabled>Indisponível</button>`
                        }
                        <button type="button" class="btn btn-outline-light" onclick="verDetalhes('${tituloSeguro}')">Detalhes</button>
                    </div>

                    <div class="card-acoes-secundarias">
                        <button type="button" class="btn btn-warning" onclick="toggleFavorito('${tituloSeguro}')">
                            ${favoritos.includes(tituloSeguro) ? "♥ Favorito" : "♡ Favorito"}
                        </button>
                        <button type="button" class="btn btn-secondary" onclick="adicionarAoHistorico('${tituloSeguro}')">
                            ✓ Assistido
                        </button>
                        <button type="button" class="btn btn-info" onclick="comentar('${tituloSeguro}')">
                            💬 Comentar
                        </button>
                    </div>

                    <div class="avaliacao-estrelas mt-2" aria-label="Avaliar ${tituloSeguro}">
                        ${[5,4,3,2,1].map(nota => `<button type="button" class="${Number(avaliacoes[serie.titulo]?.[usuarioAtual?.usuario] || 0) >= nota ? "selecionada" : ""}" title="${nota} estrela(s)" aria-label="${nota} estrela(s)" onclick="avaliarSerie('${tituloSeguro}',${nota})">★</button>`).join("")}
                        <span>${usuarioAtual && avaliacoes[serie.titulo]?.[usuarioAtual.usuario] ? `Sua nota: ${avaliacoes[serie.titulo][usuarioAtual.usuario]}/5` : "Avalie"}</span>
                    </div>

                </div>
            </div>
        </div>
        `;
    });

    ListaSeries.innerHTML = html;
}


// ================= FILTROS E PESQUISA INTELIGENTE =================

function normalizarBusca(valor) {
    return String(valor || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
}

function reconstruirIndiceBusca() {
    indiceBuscaCatalogo = new Map();
    series.forEach(serie => {
        const titulo = normalizarBusca(serie.titulo);
        const descricao = normalizarBusca(serie.descricao);
        const categorias = normalizarBusca(Array.isArray(serie.categoria) ? serie.categoria.join(" ") : serie.categoria);
        indiceBuscaCatalogo.set(serie.id, {
            titulo, descricao, categorias,
            tituloTokens: titulo.split(/\s+/).filter(Boolean),
            textoCompleto: `${titulo} ${descricao} ${categorias} ${normalizarBusca(serie.tipo)}`
        });
    });
}

function distanciaEdicao(a, b, limite = 2) {
    if (Math.abs(a.length - b.length) > limite) return limite + 1;
    let anterior = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
        const atual = [i];
        let minimo = i;
        for (let j = 1; j <= b.length; j++) {
            atual[j] = Math.min(
                atual[j - 1] + 1,
                anterior[j] + 1,
                anterior[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
            );
            minimo = Math.min(minimo, atual[j]);
        }
        if (minimo > limite) return limite + 1;
        anterior = atual;
    }
    return anterior[b.length];
}

function pontuarPesquisa(serie, consulta) {
    if (!consulta) return 0;
    const indice = indiceBuscaCatalogo.get(serie.id) || {
        titulo: normalizarBusca(serie.titulo),
        descricao: normalizarBusca(serie.descricao),
        categorias: normalizarBusca((serie.categoria || []).join(" ")),
        tituloTokens: normalizarBusca(serie.titulo).split(/\s+/),
        textoCompleto: normalizarBusca(`${serie.titulo} ${serie.descricao} ${(serie.categoria || []).join(" ")} ${serie.tipo}`)
    };
    const titulo = indice.titulo;
    if (titulo === consulta) return 100;
    if (titulo.startsWith(consulta)) return 90;
    if (titulo.includes(consulta)) return 82;
    if (indice.textoCompleto.includes(consulta)) return 62;

    const termos = consulta.split(/\s+/).filter(Boolean);
    if (!termos.length) return 0;
    let pontos = 0;
    let encontrados = 0;
    for (const termo of termos) {
        if (indice.tituloTokens.some(token => token === termo)) {
            pontos += 14; encontrados++; continue;
        }
        if (indice.tituloTokens.some(token => token.startsWith(termo))) {
            pontos += 11; encontrados++; continue;
        }
        const limite = termo.length <= 4 ? 1 : 2;
        const melhor = Math.min(...indice.tituloTokens.map(token => distanciaEdicao(termo, token, limite)), limite + 1);
        if (melhor <= limite) {
            pontos += melhor === 1 ? 9 : 7; encontrados++; continue;
        }
        if (indice.descricao.includes(termo) || indice.categorias.includes(termo)) pontos += 3;
    }
    if (encontrados === termos.length) pontos += 18;
    return pontos;
}

function possuiIdioma(serie, idioma) {
    const propriedade = idioma === "Dublado" ? "link_dublado" : "link_legendado";
    return Array.isArray(serie.opcoes) && serie.opcoes.some(opcao =>
        typeof opcao?.[propriedade] === "string" && opcao[propriedade].trim() !== ""
    );
}

function aplicarFiltros() {
    const texto = normalizarBusca(campobusca?.value || "");

    let filtradas = series
        .map(serie => ({ serie, relevancia: texto ? pontuarPesquisa(serie, texto) : 0 }))
        .filter(({ serie, relevancia }) => {
            // Tipo usa lógica OU: mostra qualquer conteúdo que corresponda a um dos tipos selecionados.
            const tipoOK = tiposSelecionados.length === 0 ||
                tiposSelecionados.some(tipo => normalizarBusca(tipo) === normalizarBusca(serie.tipo));
            // Categorias usam lógica E: o conteúdo precisa possuir todas as categorias selecionadas.
            const categoriaOK = categoriasSelecionadas.length === 0 ||
                (Array.isArray(serie.categoria) && categoriasSelecionadas.every(categoria =>
                    serie.categoria.some(item => normalizarBusca(item) === normalizarBusca(categoria))));
            const idiomaOK = idiomaSelecionado === "Todos" || possuiIdioma(serie, idiomaSelecionado);
            const buscaOK = !texto || relevancia >= 7;
            return tipoOK && categoriaOK && idiomaOK && buscaOK;
        });

    if (texto) {
        filtradas.sort((a, b) => b.relevancia - a.relevancia || a.serie.titulo.localeCompare(b.serie.titulo, "pt-BR"));
    } else if (ordenacao?.value === "za") {
        filtradas.sort((a, b) => b.serie.titulo.localeCompare(a.serie.titulo, "pt-BR"));
    } else if (ordenacao?.value === "az") {
        filtradas.sort((a, b) => a.serie.titulo.localeCompare(b.serie.titulo, "pt-BR"));
    }

    mostrarSeries(filtradas.map(item => item.serie));
}

function filtrarIdioma(idioma) {
    if (!["Todos", "Dublado", "Legendado"].includes(idioma)) return;

    // Idioma é de seleção única: Todos, Dublado ou Legendado.
    idiomaSelecionado = idioma;

    document.querySelectorAll('.idiomas-container [data-idioma]').forEach(botao => {
        const ativo = botao.dataset.idioma === idiomaSelecionado;
        botao.classList.toggle('active', ativo);
        botao.setAttribute('aria-pressed', String(ativo));
    });
    aplicarFiltros();
}

// ================= FAVORITOS =================

function salvarFavoritos() { return Promise.resolve(); }



// ================= AVALIAÇÃO =================

async function avaliarSerie(titulo, nota) {
    if (!usuarioAtual) return Swal.fire({ icon: "warning", title: "Faça login para avaliar" });
    const serie = series.find(item => item.titulo === titulo);
    if (!serie) return;
    try {
        await requisicaoAPI("/avaliacoes", { method: "POST", body: JSON.stringify({ catalogo_id: serie.id, nota }) });
        await carregarDadosUsuario();
        await carregarCatalogoAPI();
        mostrarRecomendacoesHome();
        Swal.fire({ icon: "success", title: "Avaliação registrada!", text: `Você deu ${nota} estrela(s).`, timer: 1500, showConfirmButton: false });
        aplicarFiltros();
    } catch (erro) { Swal.fire("Erro", erro.message, "error"); }
}

// ================= OPÇÕES DE REPRODUÇÃO =================

function montarOpcoesReproducao(serie) {
    const opcoes = Array.isArray(serie.opcoes)
        ? [...serie.opcoes].sort((a, b) => Number(a.ordem) - Number(b.ordem))
        : [];

    if (opcoes.length) {
        return opcoes.map(opcao => `
            <div class="opcao-temporada">
                <strong>${opcao.nome}</strong>
                <div class="opcao-links">
${opcao.link_dublado ? `<a data-art7-reproducao="true" class="btn btn-success btn-sm" href="${opcao.link_dublado}" target="_blank" rel="noopener noreferrer">Dublado</a>` : ""}
${opcao.link_legendado ? `<a data-art7-reproducao="true" class="btn btn-outline-light btn-sm" href="${opcao.link_legendado}" target="_blank" rel="noopener noreferrer">Legendado</a>` : ""}
${!opcao.link_dublado && !opcao.link_legendado ? `<span class="text-secondary">Links indisponíveis</span>` : ""}
                </div>
            </div>`).join("");
    }

    return serie.link && serie.link !== "Não disponivel"
    ? `<div class="opcao-temporada"><strong>${serie.tipo === "Filme" ? "Filme" : "Assistir"}</strong><div class="opcao-links"><a data-art7-reproducao="true" href="${serie.link}" target="_blank" rel="noopener noreferrer" class="btn btn-success btn-sm">▶ Assistir</a></div></div>`
    : `<p class="text-secondary">Os links ainda não estão disponíveis.</p>`;
}

async function assistirAgora(titulo) {
    const serie = series.find(item => item.titulo.trim() === titulo.trim());
    if (!serie) return;

    const opcoes = Array.isArray(serie.opcoes) ? serie.opcoes : [];
    const possuiOpcoes = opcoes.some(opcao => opcao.link_dublado || opcao.link_legendado);
    const possuiLinkLegado = serie.link && serie.link !== "Não disponivel";

    if (!possuiOpcoes && !possuiLinkLegado) {
        return Swal.fire({ icon: "info", title: "Em breve", text: "Os links para assistir este conteúdo ainda não estão disponíveis." });
    }

    await Swal.fire({
        title: `Assistir ${serie.titulo}`,
        html: `<div class="assistir-escolha"><p>Escolha a temporada e o idioma para continuar.</p><div class="lista-opcoes">${montarOpcoesReproducao(serie)}</div></div>`,
        width: 650,
        background: "#171923",
        color: "#fff",
        showCloseButton: true,
        showConfirmButton: false,
        customClass: { popup: "art7-assistir-modal" }
    });
}

// ================= DETALHES =================

async function verDetalhes(titulo) {
    const serie = series.find(item => item.titulo.trim() === titulo.trim());
    if (!serie) return;
    try {
        const dadosComentarios = await requisicaoAPI(`/comentarios?catalogo_id=${Number(serie.id)}`).catch(() => ({ comentarios: [] }));
        comentarios[serie.titulo] = dadosComentarios.comentarios || [];
    } catch { comentarios[serie.titulo] = []; }

    const comentariosHtml = (comentarios[serie.titulo] || []).map(c => `
        <div class="comentario-item"><strong>${c.nome || c.usuario || "Usuário"}</strong><p>${c.texto}</p></div>
    `).join("");

    const opcoesHtml = montarOpcoesReproducao(serie);

    Swal.fire({
        width: 900, background: "#171923", color: "#fff", title: serie.titulo,
        html: `
            <div class="detalhes-conteudo">
                <img src="${serie.imagem}" alt="${serie.titulo}" class="detalhes-poster">
                <div class="detalhes-info">
                    <div class="mb-3"><span class="badge bg-success">${serie.tipo}</span> <span class="badge bg-warning text-dark">${serie.classificacao || "Classificação não informada"}</span></div>
                    <div class="mb-3">${serie.categoria.map(cat => `<span class="categoria">${cat}</span>`).join(" ")}</div>
                    <p>${serie.descricao}</p>
                    <h4>Temporadas e idiomas</h4>
                    <div class="lista-opcoes">${opcoesHtml}</div>
                    <p class="mt-3">⭐ Nota média: <strong>${calcularNota(serie)}</strong> · ${totalAvaliacoes(serie)} avaliação(ões)</p>
                </div>
            </div>
            <hr><h4>💬 Comentários</h4>
            <div class="lista-comentarios">${comentariosHtml || "<p>Nenhum comentário ainda.</p>"}</div>
        `,
        showCloseButton: true,
        showDenyButton: true,
        denyButtonText: "Comentar",
        confirmButtonText: "Fechar",
        preDeny: () => { comentar(titulo); return false; }
    });
}


// ================= BUSCA =================

let timeout;

if (campobusca) {
    campobusca.addEventListener("input", () => {
        clearTimeout(timeout);
        timeout = setTimeout(aplicarFiltros, 140);
    });
}


// ================= INIT =================

async function iniciarART7() {
    if (ListaSeries) {
        ListaSeries.innerHTML = `
            <div class="col-12 text-center">
                <div class="alert alert-info">Carregando catálogo...</div>
            </div>
        `;
    }

    try {
        await carregarCatalogoAPI();
        if (tokenUsuario) {
            try { await carregarDadosUsuario(); }
            catch (erroSessao) {
                console.warn("Sessão ART7 não pôde ser restaurada:", erroSessao.message);
                tokenUsuario = "";
                usuarioAtual = null;
                localStorage.removeItem("art7Token");
                localStorage.removeItem("art7Usuario");
                await carregarDadosUsuario();
            }
        } else {
            atualizarAreaUsuario();
        }
        mostrarSeries(series);
        mostrarContinuarAssistindo();
        mostrarRecomendacoesHome();
    } catch (erro) {
        console.error("Erro ao carregar o catálogo da API ART7:", erro);
        if (ListaSeries) {
            ListaSeries.innerHTML = `
                <div class="col-12">
                    <div class="alert alert-danger text-center">
                        Não foi possível carregar o catálogo do banco de dados.<br>
                        Verifique a API ART7 e tente atualizar a página.
                    </div>
                </div>
            `;
        }
        if (contadorResultados) {
            contadorResultados.textContent = "Falha ao carregar o catálogo";
        }
    }
}

configurarContaART7();
iniciarART7();

if (ordenacao) {
    ordenacao.addEventListener("change", aplicarFiltros);
}

//*cadastrar
async function cadastrar() {
    const nome = document.getElementById("cadNome")?.value.trim() || "";
    const usuario = document.getElementById("cadUsuario")?.value.trim() || "";
    const email = document.getElementById("cadEmail")?.value.trim() || "";
    const senha = document.getElementById("cadSenha")?.value || "";
    if (!nome || !usuario || !email || !senha) return mostrarMensagemConta("Preencha todos os campos do cadastro.", "erro");
    const botao = document.querySelector("#formCadastroConta button[type='submit']");
    if (botao) { botao.disabled = true; botao.textContent = "Criando conta..."; }
    mostrarMensagemConta("");
    try {
        const dados = await requisicaoAPI("/cadastro", { method: "POST", body: JSON.stringify({ nome, usuario, email, senha }) });
        salvarSessaoUsuario(dados);
        await carregarDadosUsuario();
        document.getElementById("formCadastroConta")?.reset();
        atualizarAreaUsuario();
        fecharConta();
        Swal.fire({ icon: "success", title: "Conta criada!", text: "Sua conta ART7 está pronta.", timer: 1600, showConfirmButton: false });
        mostrarSeries(series); mostrarContinuarAssistindo(); mostrarRecomendacoesHome();
    } catch (erro) { mostrarMensagemConta(erro.message || "Não foi possível criar sua conta.", "erro"); }
    finally { if (botao) { botao.disabled = false; botao.textContent = "Criar minha conta"; } }
}

//*login
async function login() {
    const identificador = document.getElementById("loginUsuario")?.value.trim() || "";
    const senha = document.getElementById("loginSenha")?.value || "";
    if (!identificador || !senha) return mostrarMensagemConta("Informe usuário/e-mail e senha.", "erro");
    const botao = document.querySelector("#formLoginConta button[type='submit']");
    if (botao) { botao.disabled = true; botao.textContent = "Entrando..."; }
    mostrarMensagemConta("");
    try {
        const dados = await requisicaoAPI("/login", { method: "POST", body: JSON.stringify({ identificador, senha }) });
        salvarSessaoUsuario(dados);
        await carregarDadosUsuario();
        document.getElementById("formLoginConta")?.reset();
        atualizarAreaUsuario();
        fecharConta();
        Swal.fire({ icon: "success", title: "Login realizado!", text: `Bem-vindo(a), ${usuarioAtual?.nome || usuarioAtual?.usuario || "de volta"}!`, timer: 1600, showConfirmButton: false });
        mostrarSeries(series); mostrarContinuarAssistindo(); mostrarRecomendacoesHome();
    } catch (erro) { mostrarMensagemConta(erro.message || "Não foi possível entrar. Confira seus dados.", "erro"); }
    finally { if (botao) { botao.disabled = false; botao.textContent = "Entrar"; } }
}

function atualizarBotoesFiltro(container, selecionados, todosLabel = "Todos") {
    if (!container) return;
    container.querySelectorAll("button").forEach(botao => {
        const valor = botao.dataset.filtroValor || botao.getAttribute("data-filtro-valor") || botao.textContent.trim();
        const ehTodos = valor === todosLabel;
        const ativo = ehTodos ? selecionados.length === 0 : selecionados.includes(valor);
        botao.classList.toggle("active", ativo);
        botao.setAttribute("aria-pressed", String(ativo));
    });
}

function atualizarControleMultiplaSelecao(tipo) {
    const ehTipo = tipo === "tipo";
    const ativo = ehTipo ? multiplaSelecaoTipoAtiva : multiplaSelecaoCategoriaAtiva;
    const botao = document.getElementById(ehTipo ? "toggleMultiplaTipo" : "toggleMultiplaCategoria");
    if (!botao) return;
    botao.classList.toggle("ativo", ativo);
    botao.setAttribute("aria-pressed", String(ativo));
    botao.innerHTML = `<span class="estado-multipla">${ativo ? "✓" : "○"}</span> Seleção múltipla: <strong>${ativo ? "Ativada" : "Desativada"}</strong>`;
}

function alternarSelecaoMultipla(tipo) {
    if (tipo === "tipo") {
        multiplaSelecaoTipoAtiva = !multiplaSelecaoTipoAtiva;
        // Ao desligar, conserva apenas a última opção escolhida.
        if (!multiplaSelecaoTipoAtiva && tiposSelecionados.length > 1) {
            tiposSelecionados = [tiposSelecionados[tiposSelecionados.length - 1]];
        }
        atualizarControleMultiplaSelecao("tipo");
        atualizarBotoesFiltro(document.querySelector(".tipos-container"), tiposSelecionados);
    } else if (tipo === "categoria") {
        multiplaSelecaoCategoriaAtiva = !multiplaSelecaoCategoriaAtiva;
        // Ao desligar, conserva apenas a última categoria escolhida.
        if (!multiplaSelecaoCategoriaAtiva && categoriasSelecionadas.length > 1) {
            categoriasSelecionadas = [categoriasSelecionadas[categoriasSelecionadas.length - 1]];
        }
        atualizarControleMultiplaSelecao("categoria");
        atualizarBotoesFiltro(document.querySelector(".categorias-container"), categoriasSelecionadas);
    }
    aplicarFiltros();
}

function filtrarCategoria(categoria) {
    if (categoria === "Todos") {
        categoriasSelecionadas = [];
    } else if (!multiplaSelecaoCategoriaAtiva) {
        categoriasSelecionadas = categoriasSelecionadas.length === 1 && categoriasSelecionadas[0] === categoria ? [] : [categoria];
    } else if (categoriasSelecionadas.includes(categoria)) {
        categoriasSelecionadas = categoriasSelecionadas.filter(item => item !== categoria);
    } else {
        categoriasSelecionadas.push(categoria);
    }

    atualizarBotoesFiltro(document.querySelector(".categorias-container"), categoriasSelecionadas);
    aplicarFiltros();
}

function filtrarTipo(tipo) {
    if (tipo === "Todos") {
        tiposSelecionados = [];
    } else if (!multiplaSelecaoTipoAtiva) {
        tiposSelecionados = tiposSelecionados.length === 1 && tiposSelecionados[0] === tipo ? [] : [tipo];
    } else if (tiposSelecionados.includes(tipo)) {
        tiposSelecionados = tiposSelecionados.filter(item => item !== tipo);
    } else {
        tiposSelecionados.push(tipo);
    }

    atualizarBotoesFiltro(document.querySelector(".tipos-container"), tiposSelecionados);
    aplicarFiltros();
}

ordenacao?.addEventListener("change", aplicarFiltros);

async function toggleFavorito(titulo) {
    if (!usuarioAtual) return Swal.fire({ icon: "warning", title: "Faça login para favoritar" });
    const serie = series.find(item => item.titulo === titulo);
    if (!serie) return;
    try {
        const registro = favoritosRegistros.find(item => Number(item.catalogo_id) === Number(serie.id));
        if (registro) {
            await requisicaoAPI(`/favoritos/${Number(registro.id)}`, { method: "DELETE" });
        } else {
            await requisicaoAPI("/favoritos", { method: "POST", body: JSON.stringify({ catalogo_id: serie.id }) });
        }
        await carregarDadosUsuario();
        mostrarRecomendacoesHome();
        Swal.fire({ icon: "success", title: registro ? "Removido dos favoritos" : "Adicionado aos favoritos", timer: 1200, showConfirmButton: false });
        aplicarFiltros();
    } catch (erro) { Swal.fire("Erro", erro.message, "error"); }
}


function gerarRecomendacoes() {
    if (!usuarioAtual) return [];
    const pesos = {};
    const adicionarPreferencias = (serie,peso) => { if (serie) (serie.categoria || []).forEach(g => pesos[g] = (pesos[g] || 0) + peso); };
    favoritos.forEach(titulo => adicionarPreferencias(series.find(s => s.titulo === titulo),3));
    historico.forEach(item => adicionarPreferencias(series.find(s => Number(s.id) === Number(item.catalogo_id) || s.titulo === item.titulo),2));
    series.forEach(serie => { const nota = Number(avaliacoes[serie.titulo]?.[usuarioAtual.usuario] || 0); if (nota >= 4) adicionarPreferencias(serie,nota-2); });
    const vistos = new Set(historico.map(item => Number(item.catalogo_id)));
    const favoritosIds = new Set(series.filter(s => favoritos.includes(s.titulo)).map(s => Number(s.id)));
    return series.filter(serie => !vistos.has(Number(serie.id)) && !favoritosIds.has(Number(serie.id)))
        .map(serie => ({serie,pontuacao:(serie.categoria || []).reduce((s,g) => s + (pesos[g] || 0),0)}))
        .filter(item => item.pontuacao > 0)
        .sort((a,b) => b.pontuacao-a.pontuacao || Number(b.serie.mediaAvaliacoes || 0)-Number(a.serie.mediaAvaliacoes || 0))
        .slice(0,10).map(item => item.serie);
}

function mostrarRecomendacoes() {
    if (!usuarioAtual) return Swal.fire("Aviso","Faça login para receber recomendações.","warning");
    const recomendadas = gerarRecomendacoes();
    if (!recomendadas.length) return Swal.fire("Recomendações","Assista a alguns conteúdos ou adicione favoritos para personalizar suas recomendações.","info");
    const html = recomendadas.map((serie,index) => `<div class="recomendacao-linha"><strong>${index+1}. ${serie.titulo}</strong><span>${serie.categoria.join(", ")} · ⭐ ${calcularNota(serie)}</span></div>`).join("");
    Swal.fire({title:"🤖 Recomendado para você",html:`<p>Selecionamos conteúdos com base no seu histórico, favoritos e avaliações.</p>${html}`,width:780});
}

function mostrarContinuarAssistindo() {

    if (!usuarioAtual) return;

    const secao = document.getElementById(
        "secaoContinuarAssistindo"
    );

    const conteudo = document.getElementById(
        "conteudoContinuar"
    );

    if (!secao || !conteudo) return;

    const historicoUsuario = historico
        .filter(item =>
            item.usuario === usuarioAtual.usuario
        )
        .slice()
        .reverse()
        .slice(0, 10);

    if (historicoUsuario.length === 0) {

        secao.style.display = "none";
        return;
    }

    secao.style.display = "block";

    conteudo.innerHTML = historicoUsuario.map(item => {

        const serie = series.find(
            s => s.titulo === item.titulo
        );

        if (!serie) return "";

        return `
            <div class="card-continuar-mini">

                <img src="${serie.imagem}">

                <h5>${serie.titulo}</h5>

                <small>
                    ${item.data}
                </small>

                <button
                    class="btn btn-success btn-sm mt-2"
                    onclick="verDetalhes('${escaparParametroInline(serie.titulo)}')">

                    ▶ Ver

                </button>

            </div>
        `;

    }).join("");
}

function mostrarFavoritos() {

    if (!usuarioAtual) {
        Swal.fire({
            icon: "warning",
            title: "Faça login primeiro"
        });
        return;
    }

    const listaFavoritos = series.filter(
        serie => favoritos.includes(serie.titulo)
    );

    mostrarSeries(listaFavoritos);
}

// Sincroniza o estado inicial dos filtros com as seleções padrão.
// Com arrays vazios, "Todos" deve ser o único botão ativo em Tipo e Categorias.
atualizarBotoesFiltro(document.querySelector(".tipos-container"), tiposSelecionados);
atualizarBotoesFiltro(document.querySelector(".categorias-container"), categoriasSelecionadas);

// O idioma também inicia em "Todos".
document.querySelectorAll('.idiomas-container [data-idioma]').forEach(botao => {
    const ativo = botao.dataset.idioma === idiomaSelecionado;
    botao.classList.toggle("active", ativo);
    botao.setAttribute("aria-pressed", String(ativo));
});

atualizarControleMultiplaSelecao("tipo");
atualizarControleMultiplaSelecao("categoria");

function mostrarConquistas() {

    if (!usuarioAtual) {

        Swal.fire(
            "Aviso",
            "Faça login para visualizar suas conquistas.",
            "warning"
        );

        return;
    }

    const historicoUsuario = historico.filter(
        item => item.usuario === usuarioAtual.usuario
    );

    const totalAssistidos = historicoUsuario.length;

    let conquistaAssistidos = "Nenhuma";

    if (totalAssistidos >= 100) {
        conquistaAssistidos = "🥇 Mestre do ART7";
    }
    else if (totalAssistidos >= 50) {
        conquistaAssistidos = "🥈 Maratonista";
    }
    else if (totalAssistidos >= 10) {
        conquistaAssistidos = "🥉 Iniciante";
    }

    Swal.fire({
        title: "🏅 Conquistas",
        html: `
            <h4>${conquistaAssistidos}</h4>

            <p>
                🎬 Conteúdos assistidos:
                <strong>${totalAssistidos}</strong>
            </p>
        `,
        width: 600
    });

}

function mostrarRecomendacoesHome() {
    const secao = document.getElementById("secaoRecomendacoes");
    const lista = document.getElementById("ListaRecomendacoes");
    if (!secao || !lista) return;
    if (!usuarioAtual) { secao.style.display = "none"; return; }
    const recomendados = gerarRecomendacoes();
    if (!recomendados.length) { secao.style.display = "none"; return; }
    secao.style.display = "block";
    lista.innerHTML = recomendados.map(serie => `<div class="card-recomendacao"><img src="${serie.imagem}" alt="${serie.titulo}"><div class="info"><h5>${serie.titulo}</h5><small>⭐ ${calcularNota(serie)} · ${serie.categoria.join(", ")}</small><button class="btn btn-primary btn-sm" onclick="verDetalhes('${escaparParametroInline(serie.titulo)}')">Ver detalhes</button></div></div>`).join("");
}

function mostrarPerfil() {

    if (!usuarioAtual) {

        Swal.fire(
            "Aviso",
            "Faça login primeiro.",
            "warning"
        );

        return;
    }

    const historicoUsuario = historico.filter(
        item => item.usuario === usuarioAtual.usuario
    );

    const comentariosUsuario = Object.values(comentarios)
        .flat()
        .filter(c =>
            c.usuario === usuarioAtual.usuario
        );

    let totalAvaliacoesUsuario = 0;

    Object.values(avaliacoes).forEach(votos => {

        if (votos[usuarioAtual.usuario]) {
            totalAvaliacoesUsuario++;
        }

    });

    const avatarSalvo =
        localStorage.getItem(
            `avatar_${usuarioAtual.usuario}`
        ) || "👑";

    const nivelInfo = calcularNivelUsuario();

    const tituloUsuario = obterTituloUsuario(
        nivelInfo.nivel
    );

    Swal.fire({

        title: "👑 Meu Perfil",
        width: 700,

        html: `

            <div style="text-align:center;">

                <div style="font-size:70px; margin-bottom:10px;">
                    ${avatarSalvo}
                </div>

                <h3>${usuarioAtual.usuario}</h3>

                <h4 style="color:gold;">
                    ${tituloUsuario}
                </h4>

                <hr>

                <!-- ESTATÍSTICAS -->
                <p>❤️ Favoritos: ${favoritos.length}</p>
                <p>👁️ Assistidos: ${historicoUsuario.length}</p>
                <p>⭐ Avaliações: ${totalAvaliacoesUsuario}</p>
                <p>💬 Comentários: ${comentariosUsuario.length}</p>

                <hr>

                <!-- NÍVEL -->
                <h4>🏅 Nível ${nivelInfo.nivel}</h4>

                <div style="
                    background:#333;
                    border-radius:20px;
                    height:20px;
                    overflow:hidden;
                    margin-bottom:10px;
                ">
                    <div style="
                        width:${nivelInfo.progresso}%;
                        height:100%;
                        background:gold;
                    "></div>
                </div>

                <p>⭐ XP Total: ${nivelInfo.xp}</p>

                <p>
                    Próximo nível:
                    ${100 - nivelInfo.progresso} XP
                </p>

                <hr>

                <button
                    class="btn btn-primary"
                    onclick="trocarAvatar()">

                    Trocar Avatar

                </button>

            </div>

        `
    });

}

function trocarAvatar() {

    if (!usuarioAtual) return;

    const avatarAtual =
        localStorage.getItem(
            `avatar_${usuarioAtual.usuario}`
        ) || "👑";

    const opcoes = avatares
        .map(a => `
            <button
                class="btn btn-light m-1"
                onclick="salvarAvatar('${a}')">

                ${a}

            </button>
        `)
        .join("");

    Swal.fire({

        title: "Escolha seu avatar",

        html: `

            <div style="
                display:flex;
                flex-wrap:wrap;
                justify-content:center;
            ">

                ${opcoes}

            </div>

        `

    });

}

function salvarAvatar(avatar) {

    localStorage.setItem(
        `avatar_${usuarioAtual.usuario}`,
        avatar
    );

    Swal.close();

    mostrarPerfil();
}

function calcularNivelUsuario() {

    if (!usuarioAtual) return null;

    const historicoUsuario = historico.filter(
        item => item.usuario === usuarioAtual.usuario
    );

    const comentariosUsuario = Object.values(comentarios)
        .flat()
        .filter(c =>
            c.usuario === usuarioAtual.usuario
        );

    let totalAvaliacoesUsuario = 0;

    Object.values(avaliacoes).forEach(votos => {

        if (votos[usuarioAtual.usuario]) {
            totalAvaliacoesUsuario++;
        }

    });

    const xp =

        (historicoUsuario.length * 10)

        +

        (favoritos.length * 5)

        +

        (comentariosUsuario.length * 15)

        +

        (totalAvaliacoesUsuario * 8);

    const nivel = Math.floor(xp / 100) + 1;

    const xpAtual = xp % 100;

    return {
        xp,
        nivel,
        progresso: xpAtual
    };
}

function obterTituloUsuario(nivel) {

    if (nivel >= 50)
        return "👑 Lenda ART7";

    if (nivel >= 30)
        return "🏆 Mestre ART7";

    if (nivel >= 20)
        return "🥇 Maratonista";

    if (nivel >= 10)
        return "🥈 Crítico";

    if (nivel >= 5)
        return "🥉 Explorador";

    return "🎬 Iniciante";
}



// ================= LINKS EXTERNOS — ART7 =================

document.addEventListener("click", function (evento) {
    const elemento = evento.target instanceof Element
        ? evento.target
        : evento.target?.parentElement;

    // Intercepta somente os botões identificados como reprodução.
    const link = elemento?.closest(
        'a[data-art7-reproducao="true"][href]'
    );

    if (!link) return;

    let destino;

    try {
        destino = new URL(link.href, window.location.href);
    } catch {
        return;
    }

    // Somente links do Netcine serão direcionados ao Chrome.
    const dominioNetcine =
        destino.hostname === "netcineyt.lat" ||
        destino.hostname.endsWith(".netcineyt.lat");

    if (!dominioNetcine) return;

    if (!["http:", "https:"].includes(destino.protocol)) return;

    evento.preventDefault();
    evento.stopPropagation();

    const protocolo = destino.protocol.slice(0, -1);

    const endereco = destino.host +
        destino.pathname +
        destino.search +
        destino.hash;

    const intent =
        `intent://${endereco}` +
        `#Intent;scheme=${protocolo};` +
        `action=android.intent.action.VIEW;` +
        `category=android.intent.category.BROWSABLE;` +
        `package=com.android.chrome;end`;

    window.location.href = intent;

}, true);
