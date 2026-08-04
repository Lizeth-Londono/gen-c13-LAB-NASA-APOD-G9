const CONFIGURACION_API = Object.freeze({
    urlBase: "https://api.nasa.gov/planetary/apod",
    claveApi: "DEMO_KEY",
    fechaMinima: "1995-06-16",
    tiempoMaximoEspera: 15000
});

const CLAVE_FAVORITOS = "favoritosApod";

const estadoAplicacion = {
    apodActual: null,
    favoritos: []
};

let elementos = {};

document.addEventListener("DOMContentLoaded", inicializarAplicacion);

function inicializarAplicacion() {
    elementos = obtenerElementosHtml();

    if (!validarEstructuraHtml()) {
        return;
    }

    configurarSelectorFecha();

    estadoAplicacion.favoritos = obtenerFavoritosGuardados();

    mostrarFavoritos();
    registrarEventos();
    cargarApod();
}

function obtenerElementosHtml() {
    const formularioBusqueda = document.querySelector(
        "#formularioBusqueda"
    );

    return {
        formularioBusqueda,
        fechaBusqueda: document.querySelector("#fechaBusqueda"),

        botonBuscar:
            document.querySelector("#botonBuscar") ||
            formularioBusqueda?.querySelector(
                "button[type='submit']"
            ),

        tituloApod: document.querySelector("#tituloApod"),
        fechaApod: document.querySelector("#fechaApod"),

        contenidoMultimedia: document.querySelector(
            "#contenidoMultimedia"
        ),

        explicacionApod: document.querySelector(
            "#explicacionApod"
        ),

        botonFavorito: document.querySelector("#botonFavorito"),

        listaFavoritos: document.querySelector(
            "#listaFavoritos"
        ),

        mensajeAplicacion: document.querySelector(
            "#mensajeAplicacion"
        )
    };
}

function validarEstructuraHtml() {
    const elementosObligatorios = [
        "formularioBusqueda",
        "fechaBusqueda",
        "botonBuscar",
        "tituloApod",
        "fechaApod",
        "contenidoMultimedia",
        "explicacionApod",
        "botonFavorito",
        "listaFavoritos"
    ];

    const elementosFaltantes = elementosObligatorios.filter(
        nombreElemento => !elementos[nombreElemento]
    );

    if (elementosFaltantes.length === 0) {
        return true;
    }

    console.error(
        "No fue posible iniciar la aplicación. " +
        "Faltan los siguientes elementos del HTML:",
        elementosFaltantes
    );

    return false;
}

function configurarSelectorFecha() {
    const fechaActual = obtenerFechaActualLocal();

    elementos.fechaBusqueda.min =
        CONFIGURACION_API.fechaMinima;

    elementos.fechaBusqueda.max = fechaActual;
    elementos.fechaBusqueda.value = fechaActual;
}

function registrarEventos() {
    elementos.formularioBusqueda.addEventListener(
        "submit",
        manejarBusquedaPorFecha
    );

    elementos.fechaBusqueda.addEventListener(
        "input",
        limpiarErrorFecha
    );

    elementos.botonFavorito.addEventListener(
        "click",
        guardarApodEnFavoritos
    );

    elementos.listaFavoritos.addEventListener(
        "click",
        manejarSeleccionFavorito
    );
}

async function obtenerApodDesdeApi(fecha = "") {
    const url = construirUrlApi(fecha);
    const controladorSolicitud = new AbortController();

    const temporizador = setTimeout(() => {
        controladorSolicitud.abort();
    }, CONFIGURACION_API.tiempoMaximoEspera);

    try {
        const respuesta = await fetch(url, {
            method: "GET",
            signal: controladorSolicitud.signal
        });

        const datos = await leerRespuestaJson(respuesta);

        if (!respuesta.ok) {
            const mensajeApi =
                datos?.error?.message ||
                datos?.msg ||
                "La NASA no pudo procesar la solicitud.";

            throw new Error(mensajeApi);
        }

        return normalizarDatosApod(datos);

    } catch (error) {
        if (error.name === "AbortError") {
            throw new Error(
                "La consulta tardó demasiado tiempo. " +
                "Revisa tu conexión e inténtalo nuevamente."
            );
        }

        throw error;

    } finally {
        clearTimeout(temporizador);
    }
}

function construirUrlApi(fecha) {
    const url = new URL(CONFIGURACION_API.urlBase);

    url.searchParams.set(
        "api_key",
        CONFIGURACION_API.claveApi
    );

    url.searchParams.set("thumbs", "true");

    if (fecha) {
        url.searchParams.set("date", fecha);
    }

    return url;
}

async function leerRespuestaJson(respuesta) {
    try {
        return await respuesta.json();
    } catch (error) {
        return null;
    }
}

function normalizarDatosApod(datos) {
    const propiedadesObligatorias = [
        "title",
        "date",
        "explanation",
        "url",
        "media_type"
    ];

    const respuestaIncompleta =
        !datos ||
        propiedadesObligatorias.some(
            propiedad => !datos[propiedad]
        );

    if (respuestaIncompleta) {
        throw new Error(
            "La respuesta recibida desde la NASA está incompleta."
        );
    }

    if (
        datos.media_type !== "image" &&
        datos.media_type !== "video"
    ) {
        throw new Error(
            "La NASA devolvió un tipo de contenido no compatible."
        );
    }

    return {
        titulo: datos.title.trim(),
        fecha: datos.date,
        explicacion: datos.explanation.trim(),
        url: datos.url,
        urlAltaResolucion: datos.hdurl || datos.url,
        tipoContenido: datos.media_type,
        miniatura: datos.thumbnail_url || "",
        autor: datos.copyright?.trim() || ""
    };
}

async function cargarApod(fecha = "") {
    establecerEstadoCarga(true);

    try {
        const apod = await obtenerApodDesdeApi(fecha);

        estadoAplicacion.apodActual = apod;

        mostrarApod(apod);
        elementos.fechaBusqueda.value = apod.fecha;

        ocultarMensaje();

    } catch (error) {
        console.error(
            "No fue posible cargar la APOD:",
            error
        );

        mostrarMensaje(
            error.message ||
            "No fue posible cargar la publicación.",
            "error"
        );

    } finally {
        establecerEstadoCarga(false);
    }
}

async function manejarBusquedaPorFecha(evento) {
    evento.preventDefault();

    const fechaSeleccionada =
        elementos.fechaBusqueda.value;

    const validacion = validarFecha(fechaSeleccionada);

    if (!validacion.esValida) {
        mostrarErrorFecha(validacion.mensaje);
        return;
    }

    await cargarApod(fechaSeleccionada);
}

function validarFecha(fecha) {
    if (!fecha) {
        return {
            esValida: false,
            mensaje: "Selecciona una fecha."
        };
    }

    const formatoFecha = /^\d{4}-\d{2}-\d{2}$/;

    if (!formatoFecha.test(fecha)) {
        return {
            esValida: false,
            mensaje: "La fecha seleccionada no es válida."
        };
    }

    if (fecha < CONFIGURACION_API.fechaMinima) {
        return {
            esValida: false,
            mensaje:
                "La APOD está disponible desde el " +
                "16 de junio de 1995."
        };
    }

    const fechaActual = obtenerFechaActualLocal();

    if (fecha > fechaActual) {
        return {
            esValida: false,
            mensaje: "No puedes consultar fechas futuras."
        };
    }

    return {
        esValida: true,
        mensaje: ""
    };
}

function mostrarErrorFecha(mensaje) {
    elementos.fechaBusqueda.setCustomValidity(mensaje);
    elementos.fechaBusqueda.reportValidity();

    mostrarMensaje(mensaje, "error");
}

function limpiarErrorFecha() {
    elementos.fechaBusqueda.setCustomValidity("");
    ocultarMensaje();
}

function mostrarApod(apod) {
    elementos.tituloApod.textContent = apod.titulo;

    elementos.fechaApod.textContent =
        formatearFecha(apod.fecha);

    elementos.explicacionApod.textContent =
        apod.explicacion;

    mostrarContenidoMultimedia(apod);
    actualizarBotonFavorito();
}

function mostrarContenidoMultimedia(apod) {
    elementos.contenidoMultimedia.replaceChildren();

    if (apod.tipoContenido === "image") {
        mostrarImagen(apod);
        return;
    }

    mostrarVideo(apod);
}

function mostrarImagen(apod) {
    const enlaceImagen = document.createElement("a");

    enlaceImagen.href = apod.urlAltaResolucion;
    enlaceImagen.target = "_blank";
    enlaceImagen.rel = "noopener noreferrer";
    enlaceImagen.title =
        "Abrir imagen en alta resolución";

    const imagen = document.createElement("img");

    imagen.src = apod.url;
    imagen.alt =
        `Imagen astronómica: ${apod.titulo}`;

    imagen.className = "apod-imagen";
    imagen.loading = "lazy";

    imagen.addEventListener("error", () => {
        mostrarMensaje(
            "La publicación fue cargada, pero la imagen " +
            "no pudo mostrarse.",
            "error"
        );
    });

    enlaceImagen.appendChild(imagen);

    elementos.contenidoMultimedia.appendChild(
        enlaceImagen
    );
}

function mostrarVideo(apod) {
    const video = document.createElement("iframe");

    video.src = apod.url;
    video.title = `Video astronómico: ${apod.titulo}`;

    video.className = "apod-video";
    video.loading = "lazy";
    video.allowFullscreen = true;

    video.allow =
        "accelerometer; autoplay; clipboard-write; " +
        "encrypted-media; gyroscope; picture-in-picture; " +
        "web-share";

    video.referrerPolicy =
        "strict-origin-when-cross-origin";

    const enlaceVideo = document.createElement("a");

    enlaceVideo.href = apod.url;
    enlaceVideo.target = "_blank";
    enlaceVideo.rel = "noopener noreferrer";
    enlaceVideo.textContent =
        "Abrir video en una nueva pestaña";

    enlaceVideo.className = "apod-enlace-video";

    elementos.contenidoMultimedia.append(
        video,
        enlaceVideo
    );
}


function guardarApodEnFavoritos() {
    const apodActual = estadoAplicacion.apodActual;

    if (!apodActual) {
        mostrarMensaje(
            "Primero debes cargar una publicación.",
            "error"
        );

        return;
    }

    if (apodYaEstaGuardada(apodActual.fecha)) {
        mostrarMensaje(
            "Esta publicación ya se encuentra en favoritos.",
            "informacion"
        );

        actualizarBotonFavorito();
        return;
    }

    const favoritosAnteriores = [
        ...estadoAplicacion.favoritos
    ];

    estadoAplicacion.favoritos = [
        apodActual,
        ...estadoAplicacion.favoritos
    ];

    ordenarFavoritosPorFecha();

    const guardadoExitoso =
        guardarFavoritosEnLocalStorage();

    if (!guardadoExitoso) {
        estadoAplicacion.favoritos =
            favoritosAnteriores;

        return;
    }

    mostrarFavoritos();
    actualizarBotonFavorito();

    mostrarMensaje(
        "La publicación se guardó en favoritos.",
        "exito"
    );
}

function apodYaEstaGuardada(fecha) {
    return estadoAplicacion.favoritos.some(
        favorito => favorito.fecha === fecha
    );
}

function ordenarFavoritosPorFecha() {
    estadoAplicacion.favoritos.sort(
        (primerFavorito, segundoFavorito) =>
            segundoFavorito.fecha.localeCompare(
                primerFavorito.fecha
            )
    );
}


function guardarFavoritosEnLocalStorage() {
    try {
        const favoritosConvertidos = JSON.stringify(
            estadoAplicacion.favoritos
        );

        localStorage.setItem(
            CLAVE_FAVORITOS,
            favoritosConvertidos
        );

        return true;

    } catch (error) {
        console.error(
            "No fue posible guardar los favoritos:",
            error
        );

        mostrarMensaje(
            "No fue posible guardar la publicación " +
            "en el navegador.",
            "error"
        );

        return false;
    }
}

function obtenerFavoritosGuardados() {
    try {
        const favoritosGuardados =
            localStorage.getItem(CLAVE_FAVORITOS);

        if (!favoritosGuardados) {
            return [];
        }

        const favoritosConvertidos =
            JSON.parse(favoritosGuardados);

        if (!Array.isArray(favoritosConvertidos)) {
            return [];
        }

        const favoritosValidos =
            favoritosConvertidos.filter(
                esFavoritoValido
            );

        const favoritosSinDuplicados =
            eliminarFavoritosDuplicados(
                favoritosValidos
            );

        return favoritosSinDuplicados.sort(
            (primerFavorito, segundoFavorito) =>
                segundoFavorito.fecha.localeCompare(
                    primerFavorito.fecha
                )
        );

    } catch (error) {
        console.error(
            "No fue posible recuperar los favoritos:",
            error
        );

        localStorage.removeItem(CLAVE_FAVORITOS);

        return [];
    }
}

function esFavoritoValido(favorito) {
    return Boolean(
        favorito &&
        favorito.titulo &&
        favorito.fecha &&
        favorito.explicacion &&
        favorito.url &&
        favorito.tipoContenido
    );
}

function eliminarFavoritosDuplicados(favoritos) {
    const favoritosPorFecha = new Map();

    favoritos.forEach(favorito => {
        favoritosPorFecha.set(
            favorito.fecha,
            favorito
        );
    });

    return Array.from(
        favoritosPorFecha.values()
    );
}


function mostrarFavoritos() {
    elementos.listaFavoritos.replaceChildren();

    if (estadoAplicacion.favoritos.length === 0) {
        mostrarListaFavoritosVacia();
        return;
    }

    const fragmento = document.createDocumentFragment();

    estadoAplicacion.favoritos.forEach(favorito => {
        const elementoFavorito =
            crearElementoFavorito(favorito);

        fragmento.appendChild(elementoFavorito);
    });

    elementos.listaFavoritos.appendChild(fragmento);
}

function mostrarListaFavoritosVacia() {
    const mensaje = document.createElement("p");

    mensaje.textContent =
        "Todavía no tienes publicaciones favoritas.";

    mensaje.className = "lista-favoritos-vacia";

    elementos.listaFavoritos.appendChild(mensaje);
}

function crearElementoFavorito(favorito) {
    const contenedor = document.createElement("article");

    contenedor.className = "favorito-item";

    const boton = document.createElement("button");

    boton.type = "button";
    boton.className = "favorito-boton";

    boton.dataset.fechaFavorito = favorito.fecha;

    boton.setAttribute(
        "aria-label",
        `Cargar ${favorito.titulo}`
    );

    const titulo = document.createElement("span");

    titulo.textContent = favorito.titulo;
    titulo.className = "favorito-titulo";

    const fecha = document.createElement("span");

    fecha.textContent = formatearFecha(
        favorito.fecha
    );

    fecha.className = "favorito-fecha";

    boton.append(titulo, fecha);
    contenedor.appendChild(boton);

    return contenedor;
}


function manejarSeleccionFavorito(evento) {
    const botonFavorito = evento.target.closest(
        "[data-fecha-favorito]"
    );

    if (
        !botonFavorito ||
        !elementos.listaFavoritos.contains(
            botonFavorito
        )
    ) {
        return;
    }

    const fechaFavorito =
        botonFavorito.dataset.fechaFavorito;

    const favoritoSeleccionado =
        estadoAplicacion.favoritos.find(
            favorito =>
                favorito.fecha === fechaFavorito
        );

    if (!favoritoSeleccionado) {
        mostrarMensaje(
            "No fue posible encontrar ese favorito.",
            "error"
        );

        return;
    }

    estadoAplicacion.apodActual =
        favoritoSeleccionado;

    elementos.fechaBusqueda.value =
        favoritoSeleccionado.fecha;

    mostrarApod(favoritoSeleccionado);

    mostrarMensaje(
        "Publicación favorita cargada correctamente.",
        "exito"
    );

    elementos.tituloApod.scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}

function establecerEstadoCarga(estaCargando) {
    elementos.fechaBusqueda.disabled = estaCargando;
    elementos.botonBuscar.disabled = estaCargando;

    elementos.botonBuscar.textContent =
        estaCargando
            ? "Buscando..."
            : "Buscar APOD";

    if (estaCargando) {
        elementos.botonFavorito.disabled = true;

        mostrarMensaje(
            "Cargando publicación de la NASA...",
            "carga"
        );

        return;
    }

    actualizarBotonFavorito();
}

function actualizarBotonFavorito() {
    const apodActual = estadoAplicacion.apodActual;

    if (!apodActual) {
        elementos.botonFavorito.disabled = true;
        elementos.botonFavorito.textContent =
            "☆ Guardar en favoritos";

        return;
    }

    const yaEstaGuardada = apodYaEstaGuardada(
        apodActual.fecha
    );

    elementos.botonFavorito.disabled =
        yaEstaGuardada;

    elementos.botonFavorito.textContent =
        yaEstaGuardada
            ? "★ Guardada en favoritos"
            : "☆ Guardar en favoritos";
}


function mostrarMensaje(
    mensaje,
    tipo = "informacion"
) {
    if (!elementos.mensajeAplicacion) {
        registrarMensajeEnConsola(mensaje, tipo);
        return;
    }

    elementos.mensajeAplicacion.textContent = mensaje;
    elementos.mensajeAplicacion.dataset.tipo = tipo;
    elementos.mensajeAplicacion.hidden = false;

    elementos.mensajeAplicacion.setAttribute(
        "role",
        tipo === "error" ? "alert" : "status"
    );

    elementos.mensajeAplicacion.setAttribute(
        "aria-live",
        tipo === "error" ? "assertive" : "polite"
    );
}

function ocultarMensaje() {
    if (!elementos.mensajeAplicacion) {
        return;
    }

    elementos.mensajeAplicacion.textContent = "";
    elementos.mensajeAplicacion.hidden = true;
    elementos.mensajeAplicacion.removeAttribute(
        "data-tipo"
    );
}

function registrarMensajeEnConsola(mensaje, tipo) {
    if (tipo === "error") {
        console.error(mensaje);
        return;
    }

    if (tipo === "informacion") {
        console.info(mensaje);
        return;
    }

    console.log(mensaje);
}


function obtenerFechaActualLocal() {
    const fechaActual = new Date();

    const anio = fechaActual.getFullYear();

    const mes = String(
        fechaActual.getMonth() + 1
    ).padStart(2, "0");

    const dia = String(
        fechaActual.getDate()
    ).padStart(2, "0");

    return `${anio}-${mes}-${dia}`;
}

function formatearFecha(fecha) {
    const fechaConvertida = new Date(
        `${fecha}T00:00:00Z`
    );

    if (Number.isNaN(fechaConvertida.getTime())) {
        return fecha;
    }

    return new Intl.DateTimeFormat("es-CO", {
        dateStyle: "long",
        timeZone: "UTC"
    }).format(fechaConvertida);
}