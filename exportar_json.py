
#!/usr/bin/env python3
"""Exportação dos horários públicos para o GitHub Pages."""

import json
import sqlite3
import os
import tempfile
from pathlib import Path

BASE = Path(__file__).resolve().parent

BANCO = BASE / "dados_publicos" / "horarios-publicos.sqlite3"
DESTINO = BASE / "docs" / "dados" / "horarios.json"

# Campos explicitamente autorizados para publicação.

CAMPOS_HORARIOS = [
    "semestre",
    "codigo",
    "disciplina",
    "turma",
    "professor",
    "departamento",
    "creditos",
    "ppc",
] + [
    f"horario {i}" for i in range(1, 7)
] + [
    f"sala {i}" for i in range(1, 7)
]

CAMPOS_INDICADORES = [
    "Turmas distintas",
    "Disciplinas distintas",
    "Estudantes com sugestões",
    "Matrículas previstas",
    "Vagas informadas",
    "Turmas sem professor",
    "Turmas sem horário",
    "Turmas com demanda acima das vagas",
]

CAMPOS_OFERTAS = [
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
    "Sala definida",
]

CAMPOS_PROFESSORES = [
    "Professor",
    "Turmas",
    "Disciplinas",
    "Créditos associados",
    "Matrículas previstas",
    "Estudantes distintos",
]



# Campos adicionais dos encargos docentes.

CAMPOS_INDICADORES = tuple(CAMPOS_INDICADORES) + (
    "Versão encargos",
    "Professores definidos",
    "Atribuições provisórias",
    "Créditos docentes totais",
    "Créditos docentes definidos",
    "Créditos docentes provisórios",
    "Horários compartilhados",
    "Avisos de encargos",
    "Créditos docentes T",
    "Créditos docentes P",
    "Créditos docentes E",
    "Créditos docentes EAD",
    "Créditos docentes EXT",
)

CAMPOS_PROFESSORES = tuple(CAMPOS_PROFESSORES) + (
    "Tipo",
    "T",
    "P",
    "E",
    "EAD",
    "EXT",
    "Créditos docentes",
    "Vagas informadas",
    "Detalhamento",
)

CAMPOS_DETALHAMENTO = (
    "Professor",
    "Código",
    "Disciplina",
    "Turma",
    "PPC",
    "Créditos curriculares",
    "T",
    "P",
    "E",
    "EAD",
    "EXT",
    "Créditos docentes",
)


def filtrar_detalhamento(valor):

    if not isinstance(valor, list):
        raise ValueError("Detalhamento deve ser uma lista.")

    resultado = []

    for item in valor:

        if not isinstance(item, dict):
            raise ValueError("Detalhamento inválido.")

        registro = {}

        for campo in CAMPOS_DETALHAMENTO:

            if campo not in item:
                continue

            dado = item[campo]

            if not isinstance(
                dado, (str, int, float, bool, type(None))
            ):
                raise ValueError(
                    f"Campo inválido no detalhamento: {campo}"
                )

            registro[campo] = dado

        resultado.append(registro)

    return resultado


def filtrar_dados(texto, campos):
    """Decodifica o JSON e mantém somente campos autorizados."""

    dados = json.loads(texto)

    if not isinstance(dados, dict):
        raise ValueError("Registro JSON inválido.")

    resultado = {}

    for campo in campos:
        if campo not in dados:
            continue

        valor = dados[campo]

        if (
            campo == "Detalhamento"
            and campos is CAMPOS_PROFESSORES
        ):
            resultado[campo] = filtrar_detalhamento(valor)
            continue

        if not isinstance(valor, (str, int, float, bool, type(None))):
            raise ValueError(
                f"Valor não escalar no campo: {campo}"
            )

        resultado[campo] = valor

    return resultado


def carregar_registros(con, consulta, periodo, campos):
    registros = con.execute(
        consulta, (periodo,)
    ).fetchall()

    return [
        filtrar_dados(registro[0], campos)
        for registro in registros
    ]


def exportar():

    if not BANCO.is_file():
        raise FileNotFoundError(
            f"Banco não encontrado: {BANCO}"
        )

    resultado = {
        "versao_schema": 1,
        "instituicao": "Universidade Federal de Pelotas",
        "curso": "Engenharia de Materiais",
        "periodos": [],
    }

    con = sqlite3.connect(
        BANCO.as_uri() + "?mode=ro",
        uri=True,
    )

    try:
        con.execute("BEGIN")

        integridade = con.execute(
            "PRAGMA integrity_check"
        ).fetchall()

        if integridade != [("ok",)]:
            raise RuntimeError(
                f"Falha de integridade: {integridade}"
            )

        publicacoes = con.execute(
            """
            SELECT periodo, publicado_em
            FROM publicacoes
            ORDER BY periodo DESC
            """
        ).fetchall()

        for periodo, publicado_em in publicacoes:

            horarios = carregar_registros(
                con,
                """
                SELECT dados FROM horarios
                WHERE periodo = ?
                ORDER BY ppc, codigo, turma
                """,
                periodo,
                CAMPOS_HORARIOS,
            )

            indicadores = carregar_registros(
                con,
                """
                SELECT dados FROM indicadores
                WHERE periodo = ?
                """,
                periodo,
                CAMPOS_INDICADORES,
            )

            ofertas = carregar_registros(
                con,
                """
                SELECT dados FROM oferta_demanda
                WHERE periodo = ?
                ORDER BY ordem
                """,
                periodo,
                CAMPOS_OFERTAS,
            )

            professores = carregar_registros(
                con,
                """
                SELECT dados FROM resumo_professores
                WHERE periodo = ?
                ORDER BY professor
                """,
                periodo,
                CAMPOS_PROFESSORES,
            )

            resultado["periodos"].append({
                "periodo": periodo,
                "publicado_em": publicado_em,
                "horarios": horarios,
                "indicadores": (
                    indicadores[0] if indicadores else {}
                ),
                "oferta_demanda": ofertas,
                "resumo_professores": professores,
            })

            print(f"\nPeríodo: {periodo}")
            print(f"  Horários: {len(horarios)}")
            print(f"  Ofertas: {len(ofertas)}")
            print(f"  Professores: {len(professores)}")

    finally:
        con.close()

    DESTINO.parent.mkdir(parents=True, exist_ok=True)

    conteudo = json.dumps(
        resultado,
        ensure_ascii=False,
        indent=2,
        allow_nan=False,
    ) + "\n"

    temporario = None

    try:
        with tempfile.NamedTemporaryFile(
            mode="w",
            encoding="utf-8",
            dir=DESTINO.parent,
            delete=False,
        ) as arquivo:
            temporario = Path(arquivo.name)
            arquivo.write(conteudo)

        os.chmod(temporario, 0o644)
        os.replace(temporario, DESTINO)

    finally:
        if temporario and temporario.exists():
            temporario.unlink()

    print("\nExportação concluída com sucesso.")
    print(f"Arquivo: {DESTINO}")
    print(f"Tamanho: {DESTINO.stat().st_size / 1024:.2f} KiB")
    print(f"Períodos: {len(resultado['periodos'])}")


if __name__ == "__main__":
    exportar()

