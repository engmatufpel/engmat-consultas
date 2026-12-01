// Integração do PWA — EngMat UFPel

function atualizarAviso(offline) {
    const aviso = document.getElementById("aviso-offline");

    if (aviso) {
        aviso.hidden = !offline;
    }
}


window.addEventListener("engmat-dados", event => {
    atualizarAviso(event.detail.offline);
});


window.addEventListener("offline", () => {
    atualizarAviso(true);
});


if (!navigator.onLine) {
    atualizarAviso(true);
}


// Registro do Service Worker

if ("serviceWorker" in navigator) {
    navigator.serviceWorker
        .register("./sw.js")
        .then(registro => {
            console.info(
                "Service Worker registrado:",
                registro.scope
            );
        })
        .catch(erro => {
            console.error(
                "Erro no registro do Service Worker:",
                erro
            );
        });
}


// Instalação do aplicativo

let conviteInstalacao = null;

const botaoInstalar =
    document.getElementById("instalar-pwa");

function aplicativoInstalado() {
    return (
        window.matchMedia(
            "(display-mode: standalone)"
        ).matches ||
        navigator.standalone === true
    );
}


window.addEventListener(
    "beforeinstallprompt",
    event => {
        event.preventDefault();

        conviteInstalacao = event;

        if (
            botaoInstalar &&
            !aplicativoInstalado()
        ) {
            botaoInstalar.hidden = false;
        }
    }
);


if (botaoInstalar) {
    botaoInstalar.addEventListener(
        "click",
        async () => {
            if (!conviteInstalacao) {
                return;
            }

            const convite = conviteInstalacao;
            conviteInstalacao = null;
            botaoInstalar.hidden = true;

            try {
                await convite.prompt();

                const escolha =
                    await convite.userChoice;

                console.info(
                    "Instalação:",
                    escolha.outcome
                );

            } catch (erro) {
                console.error(
                    "Erro na instalação:",
                    erro
                );
            }
        }
    );
}


window.addEventListener(
    "appinstalled",
    () => {
        conviteInstalacao = null;

        if (botaoInstalar) {
            botaoInstalar.hidden = true;
        }

        console.info(
            "EngMat UFPel instalado."
        );
    }
);
