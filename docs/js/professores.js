
import {
    DIAS,
    carregarDados,
    selecionarProfessor,
    gerarGrade
} from "./motor.js";

import {
    $,
    preencherSelect,
    normalizar,
    renderizarIndicadores,
    renderizarTabela,
    renderizarGrade,
    renderizarAgenda
} from "./interface.js";

let dados;
let gradeAtual = [];

let modo = window.matchMedia("(max-width: 600px)").matches
    ? "agenda"
    : "grade";

const CAMPOS_INDICADORES = [
    "Turmas distintas",
    "Disciplinas distintas",
    "Estudantes com sugestões",
    "Matrículas previstas",
    "Vagas informadas",
    "Turmas sem professor",
    "Turmas sem horário",
    "Turmas com demanda acima das vagas"
];

const CAMPOS_INDIVIDUAIS = [
    "Disciplinas",
    "Créditos associados",
    "Matrículas previstas"
];

const CAMPOS_OFERTAS = [
    "Código",
    "Disciplina",
    "Turma",
    "Semestre",
    "PPC",
    "Professor",
    "Créditos",
    "Vagas",
    "Previstos",
    "Confirmados",
    "Ocupação (%)",
    "Horários definidos",
    "Sala definida"
];

const CAMPOS_PROFESSORES = [
    "Professor",
    "Turmas",
    "Disciplinas",
    "Créditos associados",
    "Matrículas previstas",
    "Estudantes distintos"
];


// Navegação

function selecionarAba(nome) {
    for (const botao of document.querySelectorAll("[data-aba]")) {
        const ativa = botao.dataset.aba === nome;

        botao.setAttribute(
            "aria-selected", String(ativa)
        );

        $(`aba-${botao.dataset.aba}`).hidden = !ativa;
    }
}

for (const botao of document.querySelectorAll("[data-aba]")) {
    botao.addEventListener("click", () => {
        selecionarAba(botao.dataset.aba);
    });
}


// Período letivo

function periodoAtual() {
    return dados?.periodos.find(
        p => p.periodo === $("periodo").value
    );
}

function atualizarPeriodo() {
    const p = periodoAtual();

    if (!p) {
        return;
    }

    const data = new Date(p.publicado_em);

    $("publicacao").textContent =
        "Publicado em " +
        (Number.isNaN(data.getTime())
            ? p.publicado_em
            : data.toLocaleString("pt-BR"));

    const professorAnterior = $("professor").value;

    preencherSelect(
        $("professor"),
        p.resumo_professores.map(r => [
            r.Professor,
            r.Professor
        ])
    );

    if (p.resumo_professores.some(
        r => r.Professor === professorAnterior
    )) {
        $("professor").value = professorAnterior;
    }

    $("busca-ofertas").value = "";
    $("busca-professores").value = "";

    atualizarProfessor();
    atualizarIndicadores();
    atualizarOfertas();
    atualizarResumo();
}


// Consulta individual

function atualizarProfessor() {
    const p = periodoAtual();

    if (!p) {
        return;
    }

    const nome = $("professor").value;

    const resumo = p.resumo_professores.find(
        r => r.Professor === nome
    );

    if (!resumo) {
        $("nome-professor").textContent =
            "Nenhum professor disponível.";

        $("resumo-individual").replaceChildren();
        $("disciplinas").replaceChildren();

        gradeAtual = [];
        atualizarGrade();

        return;
    }

    $("nome-professor").textContent = nome;

    renderizarIndicadores(
        $("resumo-individual"),
        resumo,
        CAMPOS_INDIVIDUAIS
    );

    const turmas = selecionarProfessor(
        p.horarios,
        nome
    );

    gradeAtual = gerarGrade(turmas);

    atualizarGrade();

    renderizarTabela(
        $("disciplinas"),
        turmas,
        ["codigo", "disciplina", "turma", "creditos"],
        ["Código", "Disciplina", "Turma", "Créditos"]
    );
}

function atualizarGrade() {
    $("seletor-dia").hidden = modo !== "agenda";

    $("modo-grade").setAttribute(
        "aria-pressed",
        String(modo === "grade")
    );

    $("modo-agenda").setAttribute(
        "aria-pressed",
        String(modo === "agenda")
    );

    if (modo === "agenda") {
        renderizarAgenda(
            $("grade"),
            gradeAtual,
            $("dia").value
        );
    } else {
        renderizarGrade(
            $("grade"),
            gradeAtual
        );
    }
}


// Indicadores gerais

function atualizarIndicadores() {
    const p = periodoAtual();

    if (!p) {
        return;
    }

    renderizarIndicadores(
        $("indicadores-gerais"),
        p.indicadores,
        CAMPOS_INDICADORES
    );
}


// Oferta e demanda

function atualizarOfertas() {
    const p = periodoAtual();

    if (!p) {
        return;
    }

    const busca = normalizar(
        $("busca-ofertas").value
    );

    const registros = p.oferta_demanda.filter(
        registro => Object.values(registro).some(
            valor => normalizar(valor).includes(busca)
        )
    );

    $("total-ofertas").textContent =
        `${registros.length} de ` +
        `${p.oferta_demanda.length} registros`;

    renderizarTabela(
        $("tabela-ofertas"),
        registros,
        CAMPOS_OFERTAS
    );
}


// Resumo dos professores

function atualizarResumo() {
    const p = periodoAtual();

    if (!p) {
        return;
    }

    const busca = normalizar(
        $("busca-professores").value
    );

    const registros = p.resumo_professores.filter(
        r => normalizar(r.Professor).includes(busca)
    );

    $("total-professores").textContent =
        `${registros.length} de ` +
        `${p.resumo_professores.length} registros`;

    renderizarTabela(
        $("tabela-professores"),
        registros,
        CAMPOS_PROFESSORES
    );
}


// Eventos

$("periodo").addEventListener(
    "change", atualizarPeriodo
);

$("professor").addEventListener(
    "change", atualizarProfessor
);

$("dia").addEventListener(
    "change", atualizarGrade
);

$("busca-ofertas").addEventListener(
    "input", atualizarOfertas
);

$("busca-professores").addEventListener(
    "input", atualizarResumo
);

$("modo-grade").addEventListener("click", () => {
    modo = "grade";
    atualizarGrade();
});

$("modo-agenda").addEventListener("click", () => {
    modo = "agenda";
    atualizarGrade();
});

$("imprimir").addEventListener("click", () => {
    window.print();
});


// Inicialização

async function iniciar() {
    try {
        dados = await carregarDados();

        if (!dados.periodos.length) {
            $("mensagem").textContent =
                "Ainda não há horários publicados.";
            return;
        }

        preencherSelect(
            $("periodo"),
            dados.periodos.map(p => [
                p.periodo,
                p.periodo.replace("-", "/")
            ])
        );

        preencherSelect(
            $("dia"),
            Object.entries(DIAS)
        );

        const hoje = String(new Date().getDay() + 1);

        $("dia").value = Object.hasOwn(DIAS, hoje)
            ? hoje
            : "2";

        atualizarPeriodo();

        $("mensagem").hidden = true;
        $("conteudo").hidden = false;

    } catch (erro) {
        $("mensagem").className = "erro";

        $("mensagem").textContent =
            "Não foi possível carregar os dados: " +
            erro.message;

        $("mensagem").hidden = false;
        $("conteudo").hidden = true;

        console.error(erro);
    }
}

iniciar();

