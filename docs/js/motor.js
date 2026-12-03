
// Motor de consultas — Engenharia de Materiais / UFPel

export const DIAS = {
    "2": "Segunda",
    "3": "Terça",
    "4": "Quarta",
    "5": "Quinta",
    "6": "Sexta"
};

export const SLOTS = {
    "11": "08:00–08:50",
    "12": "08:50–09:40",
    "13": "10:00–10:50",
    "14": "10:50–11:40",
    "15": "11:40–12:30",
    "21": "13:30–14:20",
    "22": "14:20–15:10",
    "23": "15:10–16:00",
    "24": "16:00–16:50",
    "25": "17:10–18:00",
    "31": "19:00–19:50",
    "32": "19:50–20:40",
    "33": "20:50–21:40",
    "34": "21:40–22:30"
};


// Carregamento dos dados públicos

export async function carregarDados() {
    const url = new URL(
        "../dados/horarios.json",
        import.meta.url
    );

    const resposta = await fetch(url, {
        cache: "no-cache"
    });

    if (!resposta.ok) {
        throw new Error(
            `Erro ao carregar dados: ${resposta.status}`
        );
    }

    const dados = await resposta.json();

    if (
        dados.versao_schema !== 1 ||
        !Array.isArray(dados.periodos)
    ) {
        throw new Error("Formato de dados incompatível.");
    }

    window.dispatchEvent(
        new CustomEvent("engmat-dados", {
            detail: {
                offline:
                    resposta.headers.get(
                        "X-EngMat-Offline"
                    ) === "1"
            }
        })
    );

    return dados;
}


// Classificação acadêmica

export function classificar(semestre, periodo) {
    const texto = String(semestre ?? "").trim();

    if (!/^\d+$/.test(texto)) {
        return null;
    }

    const numero = Number(texto);
    const etapa = Number(periodo.split("-").at(-1));

    if (numero === 88) {
        return "Optativas";
    }

    if (numero < 1 || numero > 10) {
        return null;
    }

    if (numero % 2 !== etapa % 2) {
        return "Reofertas";
    }

    return `${numero}º semestre`;
}


// Grupos disponíveis para consulta

export function listarGrupos(horarios, periodo) {
    const grupos = new Set(
        horarios
            .map(h => classificar(h.semestre, periodo))
            .filter(Boolean)
    );

    const regulares = [...grupos]
        .filter(g => g.endsWith("º semestre"))
        .sort((a, b) => parseInt(a) - parseInt(b));

    return [
        ...regulares,
        ...["Reofertas", "Optativas"]
            .filter(g => grupos.has(g))
    ];
}


// Eliminação de duplicidades entre PPCs

export function removerDuplicidades(horarios) {
    const vistos = new Set();

    return horarios.filter(h => {
        const campos = Object.keys(h)
            .filter(c => !["ppc", "semestre", "grupo"].includes(c))
            .sort();

        const chave = JSON.stringify(
            campos.map(c => [c, h[c]])
        );

        if (vistos.has(chave)) {
            return false;
        }

        vistos.add(chave);
        return true;
    });
}


// Consulta dos estudantes

export function selecionarGrupo(horarios, periodo, grupo) {
    const selecionados = horarios.filter(
        h => classificar(h.semestre, periodo) === grupo
    );

    return removerDuplicidades(selecionados);
}


// Consulta dos professores

export function normalizarProfessor(valor) {
    return String(valor ?? "")
        .trim()
        .replace(/\s+/g, " ")
        .toLocaleLowerCase("pt-BR");
}

export function separarProfessores(valor) {
    return [...new Set(
        String(valor ?? "")
            .split(/[,/]/)
            .map(normalizarProfessor)
            .filter(nome =>
                !["", "nan", "none", "a definir"].includes(nome)
            )
    )];
}

export function selecionarProfessor(horarios, professor) {
    const nome = normalizarProfessor(professor);

    const selecionados = horarios.filter(h =>
        separarProfessores(h.professor).includes(nome)
    );

    return removerDuplicidades(selecionados);
}


// Normalização dos campos textuais

function texto(valor) {
    const s = String(valor ?? "").trim();

    return ["nan", "None"].includes(s) ? "" : s;
}


// Conversão dos códigos em encontros semanais

export function gerarEncontros(horarios) {
    const encontros = [];

    for (const turma of horarios) {
        for (let i = 1; i <= 6; i++) {
            const h = texto(turma[`horario ${i}`]);

            if (h.length !== 3) {
                continue;
            }

            const dia = h[0];
            const slot = h.slice(1);

            if (
                !Object.hasOwn(DIAS, dia) ||
                !Object.hasOwn(SLOTS, slot)
            ) {
                continue;
            }

            encontros.push({
                codigo: texto(turma.codigo),
                disciplina: texto(turma.disciplina),
                turma: texto(turma.turma),
                professor: texto(turma.professor),
                sala: texto(turma[`sala ${i}`]),
                dia: dia,
                slot: slot
            });
        }
    }

    return encontros;
}


// Agrupamento de turmas coincidentes

export function agruparTurmas(encontros) {
    const grupos = new Map();

    for (const e of encontros) {
        const chave = JSON.stringify([
            e.codigo,
            e.disciplina,
            e.professor,
            e.sala,
            e.dia,
            e.slot
        ]);

        if (!grupos.has(chave)) {
            grupos.set(chave, {
                ...e,
                turmas: new Set()
            });
        }

        if (e.turma) {
            grupos.get(chave).turmas.add(e.turma);
        }
    }

    return [...grupos.values()].map(g => {
        const { turmas, ...resto } = g;

        return {
            ...resto,
            turma: [...turmas].join("/")
        };
    });
}


// Construção da grade semanal

export function gerarGrade(horarios) {
    const encontros = agruparTurmas(
        gerarEncontros(horarios)
    );

    return Object.entries(SLOTS).map(([slot, horario]) => {
        const dias = {};

        for (const dia of Object.keys(DIAS)) {
            dias[dia] = encontros.filter(
                e => e.slot === slot && e.dia === dia
            );
        }

        return {
            slot,
            horario,
            dias
        };
    });
}

