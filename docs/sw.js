// Service Worker — EngMat UFPel

const PREFIXO = "engmat-ufpel-";
const CACHE = PREFIXO + "v4";

const ARQUIVOS = [
    "./",
    "./index.html",
    "./estudantes.html",
    "./professores.html",
    "./css/style.css",
    "./js/motor.js",
    "./js/interface.js",
    "./js/estudantes.js",
    "./js/professores.js",
    "./js/pwa.js",
    "./manifest.webmanifest",
    "./icons/icon-192.png",
    "./icons/icon-512.png",
    "./icons/icon-maskable-512.png",
    "./icons/apple-touch-icon.png",
    "./icons/favicon.png",
    "./dados/horarios.json"
];


// Instalação e armazenamento inicial

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE).then(cache =>
            cache.addAll(
                ARQUIVOS.map(url =>
                    new Request(url, { cache: "reload" })
                )
            )
        )
    );
});


// Remoção de caches antigos do aplicativo

self.addEventListener("activate", event => {
    event.waitUntil(
        (async () => {
            const nomes = await caches.keys();

            await Promise.all(
                nomes
                    .filter(nome =>
                        nome.startsWith(PREFIXO) &&
                        nome !== CACHE
                    )
                    .map(nome => caches.delete(nome))
            );

            await self.clients.claim();
        })()
    );
});


// Prioridade para a rede

async function redePrimeiro(request, dados = false) {
    const cache = await caches.open(CACHE);

    try {
        const resposta = await fetch(request, {
            cache: dados ? "no-store" : "no-cache"
        });

        if (!resposta.ok) {
            throw new Error(`HTTP ${resposta.status}`);
        }

        if (dados) {
            const json = await resposta.clone().json();

            if (
                json.versao_schema !== 1 ||
                !Array.isArray(json.periodos)
            ) {
                throw new Error("JSON incompatível");
            }
        }

        await cache.put(request, resposta.clone());

        return resposta;

    } catch (erro) {
        const armazenado = await cache.match(request);

        if (armazenado) {
            if (dados) {
                const headers = new Headers(
                    armazenado.headers
                );

                headers.set("X-EngMat-Offline", "1");

                return new Response(
                    await armazenado.arrayBuffer(),
                    {
                        status: 200,
                        headers: headers
                    }
                );
            }

            return armazenado;
        }

        return new Response(
            "Conteúdo indisponível sem conexão.",
            {
                status: 503,
                headers: {
                    "Content-Type":
                        "text/plain; charset=utf-8"
                }
            }
        );
    }
}


// Prioridade para o cache

async function cachePrimeiro(request) {
    const cache = await caches.open(CACHE);
    const armazenado = await cache.match(request);

    if (armazenado) {
        return armazenado;
    }

    return redePrimeiro(request);
}


// Interceptação das requisições

self.addEventListener("fetch", event => {
    const request = event.request;
    const url = new URL(request.url);

    if (
        request.method !== "GET" ||
        !url.href.startsWith(self.registration.scope)
    ) {
        return;
    }

    if (url.pathname.endsWith("/dados/horarios.json")) {
        event.respondWith(
            redePrimeiro(request, true)
        );
        return;
    }

    if (url.pathname.includes("/icons/")) {
        event.respondWith(
            cachePrimeiro(request)
        );
        return;
    }

    event.respondWith(
        redePrimeiro(request)
    );
});
