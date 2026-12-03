
import {
    DIAS,
    carregarDados,
    selecionarProfessor,
    separarProfessores,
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



const CATEGORIAS = ["T", "P", "E", "EAD", "EXT"];

const CAMPOS_ENCARGOS_INDIVIDUAIS = [
    "Disciplinas",
    "Turmas",
    "Créditos docentes",
    "T",
    "P",
    "E",
    "EAD",
    "EXT",
    "Matrículas previstas",
    "Estudantes distintos"
];

const CAMPOS_ENCARGOS_PROFESSORES = [
    "Professor",
    "Tipo",
    "Turmas",
    "Disciplinas",
    "T",
    "P",
    "E",
    "EAD",
    "EXT",
    "Créditos docentes",
    "Matrículas previstas",
    "Estudantes distintos"
];

const CAMPOS_ENCARGOS_GERAIS = [
    "Professores definidos",
    "Atribuições provisórias",
    "Créditos docentes totais",
    "Créditos docentes definidos",
    "Créditos docentes provisórios",
    "Horários compartilhados",
    "Avisos de encargos"
];

function temEncargos(periodo) {
    return periodo.indicadores["Versão encargos"] === 1;
}

function agruparDetalhamento(detalhes) {
    const grupos = new Map();

    for (const item of detalhes) {
        const chave = item["Código"];

        if (!grupos.has(chave)) {
            grupos.set(chave, {
                "Código": item["Código"],
                "Disciplina": item["Disciplina"],
                turmas: new Set(),
                "T": 0,
                "P": 0,
                "E": 0,
                "EAD": 0,
                "EXT": 0,
                "Créditos docentes": 0
            });
        }

        const grupo = grupos.get(chave);

        grupo.turmas.add(item["Turma"]);

        for (const k of CATEGORIAS) {
            grupo[k] += Number(item[k] ?? 0);
        }

        grupo["Créditos docentes"] += Number(
            item["Créditos docentes"] ?? 0
        );
    }

    return [...grupos.values()]
        .map(g => {
            const { turmas, ...resto } = g;

            return {
                ...resto,
                "Turma": [...turmas].sort().join("/")
            };
        })
        .sort((a, b) =>
            a.Disciplina.localeCompare(
                b.Disciplina, "pt-BR"
            )
        );
}

function formatarCreditos(valor) {
    return Number(valor).toLocaleString("pt-BR", {
        maximumFractionDigits: 2
    });
}

function formatarEncargos(registro) {
    const resultado = { ...registro };

    for (const k of [
        ...CATEGORIAS, "Créditos docentes"
    ]) {
        if (typeof resultado[k] === "number") {
            resultado[k] = formatarCreditos(resultado[k]);
        }
    }

    return resultado;
}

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
            r.Tipo === "Atribuição provisória"
                ? `${r.Professor} (a definir)`
                : r.Professor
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
        $("aviso-encargos").textContent = "";

        gradeAtual = [];
        atualizarGrade();

        return;
    }

    $("nome-professor").textContent = nome;

    renderizarIndicadores(
        $("resumo-individual"),
        temEncargos(p)
            ? formatarEncargos(resumo)
            : resumo,
        temEncargos(p)
            ? CAMPOS_ENCARGOS_INDIVIDUAIS
            : CAMPOS_INDIVIDUAIS
    );

    const turmas = selecionarProfessor(
        p.horarios,
        nome
    );

    gradeAtual = gerarGrade(turmas);

    atualizarGrade();

    if (
        temEncargos(p) &&
        Array.isArray(resumo.Detalhamento)
    ) {
        const detalhes = agruparDetalhamento(
            resumo.Detalhamento
        );

        renderizarTabela(
            $("disciplinas"),
            detalhes.map(formatarEncargos),
            [
                "Código",
                "Disciplina",
                "Turma",
                ...CATEGORIAS,
                "Créditos docentes"
            ]
        );
    } else {
        renderizarTabela(
            $("disciplinas"),
            turmas,
            ["codigo", "disciplina", "turma", "creditos"],
            ["Código", "Disciplina", "Turma", "Créditos"]
        );
    }

    const avisos = [];

    if (resumo.Tipo === "Atribuição provisória") {
        avisos.push(
            "Atribuição provisória: os horários e créditos " +
            "podem corresponder a mais de um professor."
        );
    }

    if (turmas.some(t =>
        separarProfessores(t.professor).length > 1
    )) {
        avisos.push(
            "Há disciplinas com docência compartilhada. " +
            "A grade apresenta todos os horários da turma, " +
            "sem individualizar a presença de cada docente."
        );
    }

    if (temEncargos(p)) {
        avisos.push(
            "Encargos docentes previstos no planejamento. " +
            "Não correspondem necessariamente aos encargos oficiais."
        );
    } else {
        avisos.push(
            "Publicação anterior ao novo cálculo de encargos."
        );
    }

    $("aviso-encargos").textContent = avisos.join(" ");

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
        temEncargos(p)
            ? [...CAMPOS_INDICADORES, ...CAMPOS_ENCARGOS_GERAIS]
            : CAMPOS_INDICADORES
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

    const tipo = $("filtro-tipo-professor").value;

    $("filtro-tipo-professor").disabled = !temEncargos(p);

    const registros = p.resumo_professores.filter(r =>
        normalizar(r.Professor).includes(busca) &&
        (
            !temEncargos(p) ||
            tipo === "todos" ||
            r.Tipo === tipo
        )
    );

    $("total-professores").textContent =
        `${registros.length} de ` +
        `${p.resumo_professores.length} registros`;

    if (temEncargos(p)) {
        const total = registros.reduce(
            (soma, r) =>
                soma + Number(r["Créditos docentes"] ?? 0),
            0
        );

        $("total-professores").textContent +=
            ` · ${formatarCreditos(total)} créditos docentes`;
    }

    renderizarTabela(
        $("tabela-professores"),
        temEncargos(p)
            ? registros.map(formatarEncargos)
            : registros,
        temEncargos(p)
            ? CAMPOS_ENCARGOS_PROFESSORES
            : CAMPOS_PROFESSORES
    );
}


// Eventos

$("filtro-tipo-professor").addEventListener(
    "change", atualizarResumo
);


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

