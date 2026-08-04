



//configuración de fechas dannis
const inputFecha = document.querySelector("#fecha-busqueda");
const btnBuscar = document.querySelector("#boton-buscar");

formulario.addEventListener("submit", buscarFecha);


function buscarFecha(event){
    event.preventDefault();   //para que no se recargue la pagina
    const fecha = inputFecha.value;
    if (fecha === "") {
        alert("Selecciona una fecha.");
        return;
    }

    const hoy = new Date().toISOString().split("T")[0];
    if (fecha > hoy) {
        alert("No puedes seleccionar una fecha futura.");
        return;
    }
    obtenerAPOD(fecha);
}

async function obtenerAPOD(fecha){
    const url = `https://api.nasa.gov/planetary/apod?api_key=dannisdannisdannis&date=${fecha}`;
    const respuesta = await fetch(url);
    const datos = await respuesta.json();

    document.querySelector("#titulo-apod").textContent = datos.title;
    document.querySelector("#fecha-resultado").textContent = datos.date;
    document.querySelector("#explicacion-apod").textContent = datos.explanation;


    const imagen = document.querySelector("#imagen-apod");

    imagen.src = datos.url;
    imagen.hidden = false;
}