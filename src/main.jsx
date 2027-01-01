import { createRoot } from "react-dom/client";
import { App } from "./App.jsx";
import { ENCARGO } from "./estado/tienda.js";
import { ordenarGrupos } from "./ui/grupos.js";
import { ESCRITORIO, Escritorio } from "./modulos/escritorio.jsx";
import { Resguardo } from "./modulos/resguardo.jsx";
import { PaginaDeEntrega } from "./modulos/medicion/pagina-entrega.jsx";

ordenarGrupos();
createRoot(document.getElementById("raiz")).render(<Resguardo raiz>{ENCARGO ? <PaginaDeEntrega encargo={ENCARGO} /> : <App />}{ESCRITORIO && !ENCARGO && <Escritorio />}</Resguardo>);
