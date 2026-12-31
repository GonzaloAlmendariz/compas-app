// Con qué se guarda lo que alguien decidió sobre un código que no está en su base. Aparte, porque lo usan el cálculo y las bases.
import { clave } from "../util.js";
export const claveSuelto = (b, codigo) => `${b.id}|${clave(codigo)}`;
