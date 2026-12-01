
import {
    DIAS,
    carregarDados,
    listarGrupos,
    selecionarGrupo,
    gerarGrade
} from "./motor.js";

import {
    $,
    preencherSelect,
    renderizarTabela,
    renderizarGrade,
    renderizarAgenda
} from "./interface.js";

let dados;
let gradeAtual = [];

const CHAVE = "engmat-estudantes-preferencias";

function carregarPreferencias() {
    try {
        return JSON.parse(
            localStorage.getItem(CHAVE) || "{}"
        ) || {};
    } catch {
        return {};
    }
}

const preferencias = carregarPreferencias();

let modo = ["grade", "agenda"].includes(preferencias.modo)
    ? preferencias.modo
    : window.matchMedia("(max-width: 600px)").matches
        ? "agenda"
        : "grade";

function salvarPreferencias() {
    try {
        localStorage.setItem(
            CHAVE,
            JSON.stringify({
                periodo: $("periodo").value,
                grupo: $("grupo").value,
                modo: modo
            })
        );
    } catch {
        // A consulta funciona mesmo sem armazenamento local.
    }
}

function periodoAtual() {
    return dados?.periodos.find(
        p => p.periodo === $("periodo").value
    );
}

function atualizarGrade() {
    $("seletor-dia").hidden = modo !== "agenda";

    $("modo-grade").setAttribute(
        "aria-pressed", String(modo === "grade")
    );

    $("modo-agenda").setAttribute(
        "aria-pressed", String(modo === "agenda")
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

function atualizarPeriodo(grupoPreferido) {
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

    const grupos = listarGrupos(
        p.horarios,
        p.periodo
    );

    preencherSelect(
        $("grupo"),
        grupos.map(g => [g, g])
    );

    if (grupos.includes(grupoPreferido)) {
        $("grupo").value = grupoPreferido;
    }

    atualizarGrupo();
}

function atualizarGrupo() {
    const p = periodoAtual();
    const grupo = $("grupo").value;

    if (!p || !grupo) {
        $("mensagem").textContent =
            "Nenhum horário disponível.";

        $("mensagem").hidden = false;
        $("painel-grade").hidden = true;
        $("painel-disciplinas").hidden = true;

        return;
    }

    const turmas = selecionarGrupo(
        p.horarios,
        p.periodo,
        grupo
    );

    $("titulo-grupo").textContent = grupo;

    $("total-turmas").textContent =
        `${turmas.length} turma(s) publicada(s)`;

    gradeAtual = gerarGrade(turmas);

    atualizarGrade();

    renderizarTabela(
        $("disciplinas"),
        turmas,
        ["codigo", "disciplina", "turma", "professor"],
        ["Código", "Disciplina", "Turma", "Professor"]
    );

    $("mensagem").hidden = true;
    $("painel-grade").hidden = false;
    $("painel-disciplinas").hidden = false;

    salvarPreferencias();
}

$("periodo").addEventListener("change", () => {
    atualizarPeriodo($("grupo").value);
});

$("grupo").addEventListener(
    "change", atualizarGrupo
);

$("dia").addEventListener(
    "change", atualizarGrade
);

$("modo-grade").addEventListener("click", () => {
    modo = "grade";
    atualizarGrade();
    salvarPreferencias();
});

$("modo-agenda").addEventListener("click", () => {
    modo = "agenda";
    atualizarGrade();
    salvarPreferencias();
});

$("imprimir").addEventListener("click", () => {
    window.print();
});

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

        if (dados.periodos.some(
            p => p.periodo === preferencias.periodo
        )) {
            $("periodo").value = preferencias.periodo;
        }

        preencherSelect(
            $("dia"),
            Object.entries(DIAS)
        );

        const hoje = String(new Date().getDay() + 1);

        $("dia").value = Object.hasOwn(DIAS, hoje)
            ? hoje
            : "2";

        atualizarPeriodo(preferencias.grupo);

    } catch (erro) {
        $("mensagem").className = "erro";

        $("mensagem").textContent =
            "Não foi possível carregar os horários: " +
            erro.message;

        $("mensagem").hidden = false;

        console.error(erro);
    }
}

iniciar();

