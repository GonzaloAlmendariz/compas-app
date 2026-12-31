// El icono de cada tipo de pregunta o cálculo.
import { CalendarClock, CalendarDays, Calculator, CircleDot, Hash, KeyRound, Sigma, SquareCheck } from "lucide-react";
import { esFecha, esTiempo } from "../../../dominio/medicion/estandar.js";

const ICONO = { codigo: KeyRound, opciones: CircleDot, multiple: SquareCheck, entero: Hash, calculada: Calculator };
export const iconoDe = (v) => (esFecha(v) ? CalendarDays : esTiempo(v) ? CalendarClock : v.resume ? Sigma : ICONO[v.clase]);
