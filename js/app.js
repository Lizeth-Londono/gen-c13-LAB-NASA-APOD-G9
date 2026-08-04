/* CONFIGURACION */

const API_KEY = "DEMO_KEY";
const API_URL = "https://api.nasa.gov/planetary/apod";

let apodActual = null;

/* OBTENER APOD */

async function obtenerAPOD(fecha = "") {
  let url = `${API_URL}?api_key=${API_KEY}`;

  if (fecha !== "") {
    url += `&date=${fecha}`;
  }

  try {
    const respuesta = await fetch(url);

    if (!respuesta.ok) {
      throw new Error("Error al obtener la información.");
    }

    const data = await respuesta.json();

    apodActual = data;

    mostrarAPOD(data);
  } catch (error) {
    alert(error.message);
  }
}

/* MOSTRAR APOD */

function mostrarAPOD(data) {
  document.getElementById("titulo").textContent = data.title;

  document.getElementById("fecha").textContent = data.date;

  document.getElementById("descripcion").textContent = data.explanation;

  const imagen = document.getElementById("imagen");

  if (data.media_type === "image") {
    imagen.innerHTML = `
            <img
                src="${data.url}"
                alt="${data.title}"
                class="img-fluid rounded shadow">
        `;
  } else {
    imagen.innerHTML = `
            <iframe
                src="${data.url}"
                width="100%"
                height="500"
                frameborder="0"
                allowfullscreen>
            </iframe>
        `;
  }
}

/* BUSCAR POR FECHA */

document.getElementById("buscarBtn").addEventListener("click", () => {
  const fecha = document.getElementById("fechaInput").value;

  if (fecha === "") {
    alert("Seleccione una fecha.");

    return;
  }

  const hoy = new Date().toISOString().split("T")[0];

  if (fecha > hoy) {
    alert("No puede seleccionar una fecha futura.");

    return;
  }

  obtenerAPOD(fecha);
});

/* GUARDAR FAVORITOS */

document.getElementById("favoritoBtn").addEventListener("click", () => {
  if (!apodActual) return;

  let favoritos = JSON.parse(localStorage.getItem("favoritos")) || [];

  const existe = favoritos.some((item) => item.date === apodActual.date);

  if (existe) {
    alert("Esta imagen ya está en favoritos.");

    return;
  }

  favoritos.push(apodActual);

  localStorage.setItem("favoritos", JSON.stringify(favoritos));

  mostrarFavoritos();
});

/* MOSTAR FAVORITOS */

function mostrarFavoritos() {
  const lista = document.getElementById("favoritos");

  lista.innerHTML = "";

  const favoritos = JSON.parse(localStorage.getItem("favoritos")) || [];

  favoritos.forEach((item) => {
    const elemento = document.createElement("li");

    elemento.className = "list-group-item list-group-item-action";

    elemento.style.cursor = "pointer";

    elemento.textContent = `${item.date} - ${item.title}`;

    elemento.addEventListener("click", () => {
      apodActual = item;

      mostrarAPOD(item);
    });

    lista.appendChild(elemento);
  });
}

/* CARGA INICIAL */

obtenerAPOD();

mostrarFavoritos();
