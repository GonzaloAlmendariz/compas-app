// Cómo se reparten las respuestas en la prueba de la guía. Con registros cargados se usa preguntas.jsx.

const cifra = (x) => (typeof x === "string" ? x : x.toLocaleString("en-US", { maximumFractionDigits: 1 }));
/** q: una pregunta de tabular(). breve: solo casos, o el promedio de un número. */
export function RepartoDe({ q, breve }) {
  if (q.clase === "numero") return <dl className="reparto-numero">{q.filas.slice(0, breve ? 1 : undefined).map((f) => <div key={f.nombre}><dt>{f.nombre}</dt><dd>{cifra(f.valores[0])} {q.unidad}</dd></div>)}</dl>;
  return <ul className="reparto">{q.filas.map((f) => <li key={f.nombre}><span>{f.nombre}</span><i style={{ "--parte": `${f.valores[0]}%` }} aria-hidden /><b>{f.casos[0]}{!breve && <small>{f.valores[0].toFixed(1)}&nbsp;%</small>}</b></li>)}</ul>;
}
