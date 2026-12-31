export const RESPUESTA = { vacio: "Sin respuesta", noReconocido: "Valor no reconocido", fueraDeRango: "Fuera de rango", noAplica: "No aplica" };
export const PROBLEMA = {
  impide: { titulo: "Impiden calcular el puntaje", orden: 0 },
  repetido: { titulo: "Registros repetidos", orden: 1 },
  identificacion: { titulo: "Datos de identificación", orden: 2 },
  homonimo: { titulo: "Posibles repetidos con otro código", orden: 3 },
};
export const grupoDe = (p) => (p.impide ? "impide" : p.tipo);
