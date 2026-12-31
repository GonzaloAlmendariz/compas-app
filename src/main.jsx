import { createRoot } from "react-dom/client";
import { App } from "./App.jsx";
import { ENCARGO } from "./estado/tienda.js";
import { PaginaDeEntrega } from "./modulos/medicion/pagina-entrega.jsx";

createRoot(document.getElementById("raiz")).render(ENCARGO ? <PaginaDeEntrega encargo={ENCARGO} /> : <App />);
