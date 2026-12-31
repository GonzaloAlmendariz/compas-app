// Lugar de una variable en un indicador: se elige una que ya está o se crea ahí mismo, con su nombre y su tipo.
import { Plus } from "lucide-react";
import { useState } from "react";
import { esFecha, esNumero, nombreVariable } from "../../../dominio/medicion/estandar.js";
import { sugeridas } from "../../../dominio/medicion/sugeridas.js";
import { Boton, Campo } from "../../../ui/piezas.jsx";
import { Menu, Ranura, formula } from "./ranura.jsx";

const TIPOS = [["opciones", "Una opción"], ["multiple", "Varias opciones"], ["entero", "Número"]];
/** @param lugar "cond" | "base" | "num" | "den" @param donde "mapa" o "frase": dónde se abre después la respuesta que falta */
export function ElegirVariable({ e, i, lugar, rotulo, vacio, clase, donde, acciones: a }) {
  const numerica = lugar === "num" || lugar === "den", valor = numerica ? i[lugar] : null, usadas = numerica ? [] : i[lugar].map((c) => c.v), en = lugar === "cond" ? undefined : lugar, actual = valor && e.variables.find((v) => v.id === valor);
  const opciones = e.variables.filter((v) => v.clase !== "codigo" && !esFecha(v) && (!numerica || esNumero(v))).map((v) => ({ id: v.id, nombre: nombreVariable(v), detalle: v.clase === "calculada" ? formula(e, v) : v.nombre ? v.pregunta : "", motivo: usadas.includes(v.id) ? "Ya está en la frase" : "" }));
  const libres = opciones.filter((o) => !o.motivo), cerca = valor || libres.length < 5 ? [] : sugeridas(e, i, e.variables.filter((v) => libres.some((o) => o.id === v.id))).map((id) => libres.find((o) => o.id === id));
  return <Ranura rotulo={rotulo} texto={actual ? nombreVariable(actual) : ""} vacio={vacio} clase={clase}>{(cerrar) => <>
    {cerca.length > 0 && <><p className="globo__grupo">Parecidas al nombre del indicador</p><Menu rotulo="Variables parecidas" opciones={cerca} alElegir={(id) => { cerrar(); a.conectar(id, i.id, en, donde); }} /><p className="globo__grupo">Todas</p></>}
    {opciones.length > 0 && <Menu e={e} rotulo={rotulo} valor={valor} opciones={opciones} alElegir={(id) => { cerrar(); a.conectar(id, i.id, en, donde); }} />}
    <Nueva numerica={numerica} sola={!opciones.length} alCrear={(tipo, nombre) => { cerrar(); a.crearYUnir(tipo, nombre, i.id, en, donde); }} /></>}</Ranura>;
}
function Nueva({ numerica, sola, alCrear }) {
  const [nombre, poner] = useState(""), [tipo, elegir] = useState(numerica ? "entero" : "opciones"), falta = nombre.trim() ? "" : "Falta el nombre";
  return <form className={sola ? "nueva" : "nueva nueva--debajo"} onSubmit={(x) => { x.preventDefault(); if (!falta) alCrear(tipo, nombre.trim()); }}>
    <Campo rotulo="Variable nueva"><input type="text" value={nombre} placeholder={numerica ? "Personas en el hogar" : "Tiene huerto"} onChange={(x) => poner(x.target.value)} /></Campo>
    {!numerica && <select aria-label="Tipo de la variable nueva" value={tipo} onChange={(x) => elegir(x.target.value)}>{TIPOS.map(([id, t]) => <option key={id} value={id}>{t}</option>)}</select>}
    <Boton type="submit" icono={Plus} motivo={falta}>Crear y unir</Boton></form>;
}
