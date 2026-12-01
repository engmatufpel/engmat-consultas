
import { DIAS } from "./motor.js";

export const $ = id => document.getElementById(id);

const CORES = [
    ["#dbeafe", "#1e40af"],
    ["#dcfce7", "#166534"],
    ["#fef3c7", "#92400e"],
    ["#f3e8ff", "#6b21a8"],
    ["#ffedd5", "#9a3412"],
    ["#cffafe", "#155e75"],
    ["#fce7f3", "#9d174d"],
    ["#e0e7ff", "#3730a3"],
    ["#ecfccb", "#3f6212"],
    ["#fee2e2", "#991b1b"]
];

export function elemento(tag, texto, classe) {
    const e = document.createElement(tag);

    if (texto !== undefined) {
        e.textContent = texto;
    }

    if (classe) {
        e.className = classe;
    }

    return e;
}

export function preencherSelect(select, opcoes) {
    select.replaceChildren();

    for (const [valor, rotulo] of opcoes) {
        const option = elemento("option", rotulo);
        option.value = valor;
        select.append(option);
    }
}

export function normalizar(valor) {
    return String(valor ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}

export function formatar(valor) {
    if (valor === null || valor === undefined) {
        return "—";
    }

    if (typeof valor === "number") {
        return valor.toLocaleString("pt-BR");
    }

    if (typeof valor === "boolean") {
        return valor ? "Sim" : "Não";
    }

    return String(valor);
}

export function criarIndicador(rotulo, valor) {
    const div = elemento("div", undefined, "indicador");

    div.append(
        elemento(
            "div", rotulo, "indicador-rotulo"
        ),
        elemento(
            "div", formatar(valor), "indicador-valor"
        )
    );

    return div;
}

export function renderizarIndicadores(destino, dados, campos) {
    destino.replaceChildren();

    for (const campo of campos) {
        destino.append(
            criarIndicador(campo, dados[campo])
        );
    }
}

export function criarTabela(cabecalhos) {
    const tabela = elemento("table");
    const thead = elemento("thead");
    const linha = elemento("tr");

    for (const nome of cabecalhos) {
        const th = elemento("th", nome);
        th.scope = "col";
        linha.append(th);
    }

    thead.append(linha);

    const tbody = elemento("tbody");

    tabela.append(thead, tbody);

    return { tabela, tbody };
}

export function renderizarTabela(
    destino, registros, campos, rotulos = campos
) {
    destino.replaceChildren();

    if (!registros.length) {
        destino.append(
            elemento("p", "Nenhum registro encontrado.")
        );
        return;
    }

    const { tabela, tbody } = criarTabela(rotulos);

    tabela.className = "tabela-dados";

    for (const registro of registros) {
        const linha = elemento("tr");

        for (const campo of campos) {
            linha.append(
                elemento("td", formatar(registro[campo]))
            );
        }

        tbody.append(linha);
    }

    destino.append(tabela);
}

// Distribui cores sem repetição enquanto houver
// combinações disponíveis na paleta.

function mapaCores(grade) {
    const codigos = new Set();

    for (const faixa of grade) {
        for (const aulas of Object.values(faixa.dias)) {
            for (const aula of aulas) {
                codigos.add(aula.codigo);
            }
        }
    }

    return new Map(
        [...codigos].sort().map((codigo, i) => [
            codigo,
            CORES[i % CORES.length]
        ])
    );
}

function criarAula(aula, cores) {
    const div = elemento("div", undefined, "aula");

    const [fundo, texto] =
        cores.get(aula.codigo) || CORES[0];

    div.style.backgroundColor = fundo;
    div.style.color = texto;

    div.append(
        elemento("strong", aula.disciplina),
        elemento("span", `${aula.codigo} · ${aula.turma}`),
        elemento(
            "span", aula.professor || "Professor a definir"
        ),
        elemento(
            "span", `Sala: ${aula.sala || "A definir"}`
        )
    );

    return div;
}

// Oculta turnos inteiros quando não há aulas.
// Preserva os intervalos vazios dentro dos turnos ativos.

function filtrarTurnos(grade) {
    const turnosAtivos = new Set();

    for (const faixa of grade) {
        const temAulas = Object.values(faixa.dias)
            .some(aulas => aulas.length > 0);

        if (temAulas) {
            turnosAtivos.add(faixa.slot[0]);
        }
    }

    return grade.filter(
        faixa => turnosAtivos.has(faixa.slot[0])
    );
}

export function renderizarGrade(destino, grade) {
    destino.replaceChildren();

    const faixas = filtrarTurnos(grade);
    const cores = mapaCores(grade);

    if (!faixas.length) {
        destino.append(
            elemento("p", "Não existem horários definidos.")
        );
        return;
    }

    const { tabela, tbody } = criarTabela([
        "Horário",
        ...Object.values(DIAS)
    ]);

    tabela.className = "grade";

    for (const faixa of faixas) {
        const linha = elemento("tr");

        const horario = elemento("th", faixa.horario);
        horario.scope = "row";

        linha.append(horario);

        for (const dia of Object.keys(DIAS)) {
            const td = elemento("td");

            for (const aula of faixa.dias[dia]) {
                td.append(criarAula(aula, cores));
            }

            linha.append(td);
        }

        tbody.append(linha);
    }

    destino.append(tabela);
}

export function renderizarAgenda(destino, grade, dia) {
    destino.replaceChildren();

    const cores = mapaCores(grade);

    destino.append(
        elemento("h3", `${DIAS[dia] || ""}-feira`)
    );

    let quantidade = 0;

    for (const faixa of grade) {
        const aulas = faixa.dias[dia] || [];

        if (!aulas.length) {
            continue;
        }

        const linha = elemento(
            "div", undefined, "agenda-linha"
        );

        const horario = elemento("strong", faixa.horario);
        const conteudo = elemento("div");

        for (const aula of aulas) {
            conteudo.append(criarAula(aula, cores));
            quantidade++;
        }

        linha.append(horario, conteudo);
        destino.append(linha);
    }

    if (!quantidade) {
        destino.append(
            elemento("p", "Não há aulas neste dia.")
        );
    }
}

