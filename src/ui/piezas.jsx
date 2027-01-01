import { AlertOctagon, ArrowLeft, CheckCircle2, ChevronDown, ChevronUp, CircleDashed, CircleHelp, CircleSlash2, TriangleAlert, UserRound, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { RECORRIDOS } from "../textos/recorridos.js";
import { corto, decimal } from "../textos/formatos.js";
import { iniciarRecorrido } from "./ayuda.js";
import { aSerie, deSerie } from "../dominio/medicion/fechas.js";

export const cx = (...c) => c.filter(Boolean).join(" ");

export function Boton({ tipo = "borde", icono: Icono, children, className, motivo, ...p }) {
  const id = useId();
  return (
    <>
      <button type="button" className={cx("boton", `boton--${tipo}`, className)} aria-describedby={motivo ? id : undefined} {...p} disabled={p.disabled || Boolean(motivo)}>
        {Icono && <Icono size={16} aria-hidden />}{children}
      </button>
      {motivo && <span className="motivo" id={id}>{motivo}</span>}
    </>
  );
}

/** Valor que puso una persona. Lleva un icono, porque el color queda para lo que se puede pulsar. */
export const DePersona = ({ children, ...p }) => <em className="de-persona" {...p}><UserRound size={13} aria-hidden />{children}</em>;

const AYUDA = "compas.ayuda", yaRespondio = () => { try { return Boolean(localStorage.getItem(AYUDA)); } catch { return false; } };
export function Encabezado({ titulo, detalle, recorrido, ofrecer, children }) {
  const [oferta, poner] = useState(() => Boolean(ofrecer) && !yaRespondio());
  const boton = useRef(null);
  const responder = () => { if (!oferta) return; poner(false); boton.current?.focus(); try { localStorage.setItem(AYUDA, "si"); } catch { /* solo vale en esta visita */ } };
  useEffect(() => { document.title = `${titulo} | Compás`; }, [titulo]);
  // Espera a que la oferta deje su lugar, para resaltar cada zona donde queda
  const verRecorrido = () => { responder(); setTimeout(() => iniciarRecorrido(RECORRIDOS[recorrido]), oferta ? 30 : 0); };
  return (
    <header className="encabezado">
      <div className="encabezado__titulo"><h1>{titulo}</h1>{detalle && <p>{detalle}</p>}</div>
      <div className="encabezado__acciones">
        {children}
        {recorrido && <div className="ayuda">
          <button type="button" ref={boton} className="boton boton--plano" data-recorrido={recorrido} data-pasos={RECORRIDOS[recorrido].filter((x) => x.fijo).length} aria-label="Ver cómo funciona" onClick={verRecorrido}>
            <CircleHelp size={18} aria-hidden /><span className="solo-ancho">Ver cómo funciona</span>
          </button>
        </div>}
      </div>
      {oferta && <div className="oferta" role="group" aria-label="Ayuda de la pantalla"><p>Recorrido de la pantalla</p><Boton className="boton--compacto" onClick={verRecorrido}>Ver recorrido</Boton><Boton tipo="plano" className="boton--compacto" onClick={responder}>Ahora no</Boton></div>}
    </header>
  );
}

const ICONOS = { bien: CheckCircle2, medio: TriangleAlert, bajo: CircleSlash2, critico: AlertOctagon, incompleto: CircleDashed };
export function Resultado({ r }) {
  const I = ICONOS[r.tono];
  return <span className={cx("estado", `estado--${r.tono}`)}><I size={14} aria-hidden />{r.nombre}</span>;
}
export const IconoTono = ({ tono, size = 16 }) => { const I = ICONOS[tono]; return <I size={size} className={`tono--${tono}`} aria-hidden />; };

/** Rasgo propio de la app: una regla de 0 a 100 con el aporte de cada sección y las marcas de los mínimos. */
export function Regla({ evaluacion, niveles, grande }) {
  const segmentos = evaluacion.partes.flatMap((p, i) => p.secciones.filter((s) => s.aporte > 0).map((s) => ({ id: s.seccion.id, ancho: s.aporte, parte: i, titulo: `${s.seccion.nombre}: ${decimal(s.aporte)} de ${decimal(s.peso)}` })));
  const abierto = evaluacion.partes.reduce((n, p) => n + p.pendiente, 0);
  const marcas = niveles.filter((n) => n.desde > 0);
  const texto = evaluacion.minimo === null ? "Sin puntaje" : evaluacion.puntaje === null ? `Entre ${decimal(evaluacion.minimo)} y ${decimal(evaluacion.maximo)}` : `${decimal(evaluacion.puntaje)} de 100`;
  return (
    <div className={cx("regla-puntaje", grande && "regla--grande")} role="img" aria-label={`${texto}. Mínimos: ${marcas.map((m) => `${m.nombre}, ${corto(m.desde)}`).join("; ")}`}>
      <div className="regla__pista">
        {segmentos.map((s) => <i key={s.id} className={`regla__tramo parte-${Math.min(s.parte, 2)}`} style={{ width: `${s.ancho}%` }} title={grande ? s.titulo : undefined} />)}
        {abierto > 0 && <i className="regla__abierto" style={{ width: `${abierto}%` }} title={grande ? `Sin responder: ${decimal(abierto)}` : undefined} />}
      </div>
      {marcas.map((m) => <b key={m.id} className="regla__marca" style={{ left: `${m.desde}%` }}>{grande && <span>{corto(m.desde)}</span>}</b>)}
      {grande && <div className="regla__fin" aria-hidden><span>0</span><span>100</span></div>}
    </div>
  );
}

export function Puntaje({ evaluacion: e }) {
  if (e.minimo === null) return <span className="apagado">Sin puntaje</span>;
  return e.puntaje === null ? <span className="cifra-rango">{decimal(e.minimo)} a {decimal(e.maximo)}</span> : <span className="cifra-tabla">{decimal(e.puntaje)}</span>;
}

/** Panel de detalle: columna propia en computadora y pantalla completa con "Atrás" en el teléfono. */
export function Panel({ titulo, detalle, alCerrar, children, pie, ...p }) {
  const ref = useRef(null), T = matchMedia("(max-width: 760px)").matches ? "h1" : "h2"; // en el teléfono ocupa toda la pantalla
  useEffect(() => { ref.current?.focus({ preventScroll: true }); }, [p.id]);
  useEffect(() => {
    const f = (e) => { if (e.key === "Escape" && !document.querySelector("dialog[open]")) alCerrar(); };
    addEventListener("keydown", f);
    return () => removeEventListener("keydown", f);
  });
  return (
    <aside className="panel" aria-label={titulo}>
      <header className="panel__cabeza">
        <button type="button" className="boton boton--plano panel__atras" onClick={alCerrar}><ArrowLeft size={18} aria-hidden />Atrás</button>
        <div ref={ref} tabIndex={-1}><T>{titulo}</T>{detalle && <p>{detalle}</p>}</div>
        <button type="button" className="boton boton--icono panel__cerrar" aria-label="Cerrar el detalle" title="Cerrar el detalle" onClick={alCerrar}><X size={18} aria-hidden /></button>
      </header>
      <div className="panel__cuerpo">{children}</div>
      {pie && <footer className="panel__pie">{pie}</footer>}
    </aside>
  );
}

export function Campo({ rotulo, error, nota, children, className }) {
  const id = useId();
  return (
    <label className={cx("campo", error && "campo--error", className)}>
      <span className="campo__rotulo">{rotulo}</span>
      {typeof children === "function" ? children({ "aria-describedby": error || nota ? id : undefined, "aria-invalid": Boolean(error) || undefined }) : children}
      {(error || nota) && <span className="campo__nota" id={id}>{error || nota}</span>}
    </label>
  );
}

/** Una fecha del estándar, que se guarda como número de días. */
export const CampoFecha = ({ valor, alCambiar, ...p }) => <input type="date" value={deSerie(valor)} {...p} onChange={(e) => alCambiar(aSerie(e.target.value))} />;

/** Número que acepta coma y punto. Informa el valor al escribir. Lo que no es número o pasa del máximo llega como null y se avisa al salir del campo. */
const NUMERO = /^\d+(\.\d+)?$/, leido = (x) => x.trim().replace(",", ".");
export function CampoNumero({ valor, alCambiar, unidad, maximo = Infinity, ...p }) {
  const [fuera, salir] = useState(false), idAviso = useId();
  const [texto, poner] = useState(valor === null || valor === undefined ? "" : String(valor));
  const visto = useRef(valor);
  useEffect(() => { if (valor !== visto.current) { visto.current = valor; poner(valor === null || valor === undefined ? "" : String(valor)); } }, [valor]);
  const t = leido(texto), error = !fuera || !t ? "" : !NUMERO.test(t) ? "Falta un número" : Number(t) > maximo ? `Hasta ${maximo}` : "";
  return (
    <span className="numero">
      <input type="text" inputMode="decimal" autoComplete="off" value={texto} {...p} {...(error && { "aria-invalid": true, "aria-describedby": idAviso })} onBlur={() => salir(true)} onChange={(e) => {
        poner(e.target.value); salir(false);
        const t = leido(e.target.value), n = NUMERO.test(t) && Number(t) <= maximo ? Number(t) : null;
        visto.current = n;
        alCambiar(n);
      }} />
      {unidad && <span>{unidad}</span>}
      {error && <span className="campo__nota" id={idAviso}>{error}</span>}
    </span>
  );
}

export function Vacio({ titulo, children }) { return <div className="vacio" tabIndex={-1}><p>{titulo}</p>{children}</div>; }

export function Orden({ campo, orden, alOrdenar, children, ...p }) {
  const activo = orden.campo === campo;
  return (
    <th {...p} aria-sort={activo ? (orden.sentido > 0 ? "ascending" : "descending") : undefined}>
      <button type="button" className="orden" onClick={() => alOrdenar(campo)}>{children}{activo && (orden.sentido > 0 ? <ChevronUp size={14} aria-hidden /> : <ChevronDown size={14} aria-hidden />)}</button>
    </th>
  );
}

export function Dialogo({ titulo, clase, children, alCerrar, acciones }) {
  const ref = useRef(null);
  const id = useId();
  useEffect(() => { const d = ref.current; d.showModal(); d.scrollTop = 0; /* el foco va al botón del pie y una ventana alta abriría desplazada */ return () => d.close(); }, []);
  return (
    <dialog ref={ref} className={cx("dialogo", clase)} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); alCerrar(); }}>
      <h2 id={id}>{titulo}</h2>
      <div className="dialogo__cuerpo">{children}</div>
      <footer>{acciones}</footer>
    </dialog>
  );
}

/** Bloque que se abre y se cierra. estado: lo que tiene dentro, en pocas palabras, para no tener que abrirlo. */
/** Varios plegables en un solo contenedor, con el nombre de lo que tienen en común. */
export const Agrupados = ({ titulo, clase = "", ayuda, children }) => <section className={`bloque agrupados ${clase}`} data-ayuda={ayuda} aria-label={titulo}><p className="agrupados__titulo">{titulo}</p>{children}</section>;
export function Plegable({ titulo, estado, abierto = false, clase = "", ayuda, children }) {
  return <details className={`bloque plegable ${clase}`} data-ayuda={ayuda} open={abierto || undefined}><summary><h2>{titulo}</h2>{estado && <span>{estado}</span>}</summary><div className="plegable__dentro">{children}</div></details>;
}
