// Control de cambios y solicitudes de un equipo que trabaja en copias.
import assert from "node:assert/strict";
import { test } from "node:test";
import { anotar, aplicar, decidir, diferencia, efecto, estadoDe, faltaEnSolicitud, faltaParaDecidir, historiaDe, invertir, proponer, traer } from "../src/dominio/medicion/cambios.js";
import { ordenar } from "../src/dominio/medicion/ordenar.js";
import { ESTUDIO_EJEMPLO as E } from "../src/ejemplo/estudio.js";
import { ESTUDIO_TALLERES as R } from "../src/ejemplo/talleres.js";

const con = (e, clase, id, x) => ({ ...e, [clase]: e[clase].map((y) => (y.id === id ? { ...y, ...x } : y)) });
const sinFiltra = (e) => ({ ...e, indicadores: e.indicadores.map((i) => ({ ...i, cond: i.cond.map((c) => (c.vals?.includes("filtra") ? { ...c, vals: c.vals.filter((v) => v !== "filtra") } : c)) })) });
const firma = (id, autor = "Ana", mas) => ({ id, fecha: `2026-12-0${id.at(-1)}T10:00:00Z`, autor, ...mas }), LISTAS = ["indicadores", "variables", "secciones", "reglas"];
const hacer = (e, b, x) => ({ ...b, cambios: anotar(e, e, b, x) });

test("un cambio guarda solo los campos que cambiaron, y al invertirlo todo vuelve", () => {
  const b = con(E, "indicadores", "i_trata", { meta: 75 }), p = diferencia(E, b);
  assert.deepEqual(p, [{ clase: "indicadores", id: "i_trata", campos: { meta: { antes: 80, despues: 75 } } }]);
  assert.deepEqual({ ...b, ...aplicar(b, invertir(p)).cambio }.indicadores, E.indicadores); assert.deepEqual(diferencia(E, { ...E, fuentes: [], revisor: "Otra" }), []);
});
test("cambiar el nombre de una columna es un solo cambio del mismo elemento", () => {
  const b = { ...E, variables: E.variables.map((v) => (v.id === "h_litros" ? { ...v, id: "litros_dia", nombre: "Litros diarios" } : v)) }, p = diferencia(E, b);
  assert.equal(p.length, 1); assert.equal(p[0].de, "h_litros"); assert.deepEqual({ ...E, ...aplicar(E, p).cambio }.variables, b.variables); assert.deepEqual({ ...b, ...aplicar(b, invertir(p)).cambio }.variables, E.variables);
  const e = hacer(E, b, firma("c1")), otra = diferencia(E, con(E, "variables", "h_litros", { maximo: 400 })), r = aplicar(e, otra); // otra persona lo cambió con el nombre anterior
  assert.deepEqual(r.choques, []); assert.equal(r.cambio.variables.find((v) => v.id === "litros_dia").maximo, 400); assert.equal(historiaDe(e, "variables", "litros_dia").cambios.length, 1);
});
test("al azar: aplicar la diferencia da el otro estado, y su inversa devuelve el primero", () => {
  let s = 7; const azar = (n) => { s = (s * 48271) % 2147483647; return s % n; };
  for (let k = 0; k < 400; k++) {
    const b = { ...E };
    for (let j = 0; j <= azar(5); j++) {
      const c = LISTAS[azar(4)], l = [...(b[c] ?? [])], i = azar(l.length + 1), que = azar(5);
      if (que === 0) l.splice(i, 0, { id: `n${k}_${j}`, nombre: "Nuevo", clase: "entero" }); else if (que === 1 && i < l.length) l.splice(i, 1); else if (que === 2 && i < l.length) l.splice(azar(l.length), 0, ...l.splice(i, 1)); else if (i < l.length) l[i] = que === 3 ? { ...l[i], nombre: `N${azar(9)}`, meta: azar(2) ? undefined : azar(90) } : { ...l[i], id: `r${k}_${j}` };
      b[c] = l;
    }
    const limpio = (x) => JSON.parse(JSON.stringify(LISTAS.map((c) => x[c] ?? []))), p = JSON.parse(JSON.stringify(diferencia(E, b))), ida = aplicar(E, p), vuelta = aplicar(b, invertir(p));
    assert.deepEqual([ida.choques, vuelta.choques], [[], []]); assert.deepEqual(limpio({ ...E, ...ida.cambio }), limpio(b), `ida ${k}`); assert.deepEqual(limpio({ ...b, ...vuelta.cambio }), limpio(E), `vuelta ${k}`);
  }
});
test("dos personas cambian campos distintos del mismo indicador: entran los dos. Si es el mismo campo, choca y se ve lo que hay hoy", () => {
  const hoy = con(E, "indicadores", "i_trata", { meta: 75 }), nombre = diferencia(E, con(E, "indicadores", "i_trata", { nombre: "Agua tratada" })), meta = diferencia(E, con(E, "indicadores", "i_trata", { meta: 90 }));
  const r = aplicar(hoy, nombre), i = r.cambio.indicadores[0]; assert.deepEqual(r.choques, []); assert.equal(i.meta, 75); assert.equal(i.nombre, "Agua tratada");
  const x = aplicar(hoy, meta); assert.deepEqual(x.cambio, {}); assert.equal(x.choques[0].campo, "meta"); assert.equal(x.choques[0].hoy, 75);
  assert.equal(aplicar({ ...E, indicadores: E.indicadores.slice(1) }, meta).choques[0].motivo, "falta"); assert.deepEqual(aplicar(con(E, "indicadores", "i_trata", { meta: 90 }), meta), { cambio: {}, choques: [] });
});
test("escribir letra por letra queda como un cambio, y si vuelve a como estaba no queda ninguno", () => {
  let e = E; for (const [k, nombre] of ["Hog", "Hogar", "Hogares con agua"].entries()) e = hacer(e, con(e, "indicadores", "i_trata", { nombre }), firma(`c${k + 1}`, "Ana", { sigue: k > 0 }));
  assert.equal(e.cambios.length, 1); assert.deepEqual(e.cambios[0].partes[0].campos.nombre, { antes: "Hogares que tratan el agua que beben", despues: "Hogares con agua" });
  assert.equal(hacer(e, con(e, "indicadores", "i_trata", { nombre: "Hogares que tratan el agua que beben" }), firma("c4", "Ana", { sigue: true })).cambios.length, 0);
  assert.equal(hacer(e, con(e, "indicadores", "i_trata", { nombre: "Otro" }), firma("c5", "Luz", { sigue: true })).cambios.length, 2); // otra persona no continúa el cambio de la primera
});
test("retirar una decisión sobre un dato queda en el historial; una nueva ya lleva su autor", () => {
  const d = { valor: "hierve", autor: "Ana", fecha: "2026-12-01", motivo: "Se confirmó" }, uno = { ...E, valores: { k: d } };
  assert.deepEqual(diferencia({ ...E, valores: {} }, uno), []); const p = diferencia(uno, { ...uno, valores: {} }); assert.deepEqual(p, [{ clase: "valores", id: "k", campos: { decision: { antes: d } } }]);
  assert.deepEqual(aplicar({ ...uno, valores: {} }, invertir(p)).cambio.valores, { k: d });
});
test("efecto de dejar de contar \"Filtra\": cuentas hechas a mano", () => {
  const r = efecto(E, diferencia(E, sinFiltra(E))), de = (i, m) => { const c = r.cifras.find((x) => x.indicador === i && x.medicion === m); return [c.antes.toFixed(1), c.despues.toFixed(1), Boolean(c.deja)]; };
  // Línea base: 7 de 10 pasan a 6 de 10, y 4 de 6 a 3 de 6. Cierre: 15 de 18 a 12 de 18, y 13 de 19 a 10 de 19
  assert.deepEqual([de("i_trata", "base"), de("i_segura", "base"), de("i_trata", "cierre"), de("i_segura", "cierre")], [["70.0", "60.0", false], ["66.7", "50.0", true], ["83.3", "66.7", true], ["68.4", "52.6", true]]);
  assert.equal(r.cifras.length, 4); assert.deepEqual(r.formulario, { nuevas: [], quitadas: [], cambian: [], otros: false }); assert.deepEqual(r.definicion, ["i_trata", "i_segura"]); assert.deepEqual(r.errores, []);
  const q = efecto(E, diferencia(E, con(E, "variables", "h_recipiente", { si: { v: "h_tratamiento", vals: ["hierve", "clora", "filtra"] } }))); assert.deepEqual(q.formulario.cambian.map((v) => v.id), ["h_recipiente"]); assert.deepEqual(q.cifras, []);
  assert.ok(efecto(E, diferencia(E, { ...E, variables: E.variables.filter((v) => v.id !== "h_recipiente") })).errores.length); // deja un indicador sin su pregunta
});
test("una solicitud se acepta, se rechaza con motivo y se vuelve a abrir", () => {
  const s = { ...firma("s1", "Marco"), texto: "Sin filtros", motivo: "Son de tela", partes: diferencia(E, sinFiltra(E)) }; assert.equal(faltaEnSolicitud(s), ""); assert.equal(faltaEnSolicitud({ ...s, motivo: " " }), "Falta el motivo"); assert.equal(faltaEnSolicitud({ ...s, partes: [] }), "No hay ningún cambio");
  assert.equal(faltaParaDecidir("rechazar", { autor: "Ana" }), "Falta el motivo"); assert.equal(faltaParaDecidir("aceptar", { autor: "Ana" }), ""); assert.equal(faltaParaDecidir("aceptar", {}), "Falta la persona que decide");
  let e = { ...E, solicitudes: proponer(E, s) }; const paso = (x) => { e = { ...e, solicitudes: decidir(e, "s1", x) }; return estadoDe(e.solicitudes[0]).estado; };
  assert.equal(estadoDe(e.solicitudes[0]).estado, "pendiente"); assert.equal(paso({ ...firma("p2"), accion: "rechazar", motivo: "Falta evidencia" }), "rechazada"); assert.equal(paso({ ...firma("p3"), accion: "reabrir" }), "pendiente"); assert.equal(paso({ ...firma("p4"), accion: "aceptar" }), "aceptada"); assert.equal(e.solicitudes[0].pasos.length, 3);
});
test("dos copias se unen: lo hecho por otra persona entra como solicitud, sin repetirse, y dos decisiones opuestas se avisan", () => {
  const s = { ...firma("s1", "Marco"), texto: "Sin filtros", motivo: "Son de tela", partes: diferencia(E, sinFiltra(E)) }, comun = { ...E, solicitudes: proponer(E, s) };
  const luz = hacer(comun, con(comun, "indicadores", "i_trata", { meta: 85 }), firma("c2", "Luz")), ana = { ...comun, solicitudes: decidir(comun, "s1", { ...firma("p3", "Ana"), accion: "aceptar" }) }, otraLuz = { ...luz, solicitudes: decidir(luz, "s1", { ...firma("p4", "Luz"), accion: "rechazar", motivo: "No" }) };
  const r = traer(ana, otraLuz), junta = { ...ana, solicitudes: r.solicitudes }; assert.deepEqual(r.resumen, { solicitudes: 0, cambios: 1, decisiones: 1 }); assert.equal(junta.indicadores[0].meta, 80); // nada se aplica solo
  const [de, x] = [junta.solicitudes.find((y) => y.id === "s1"), junta.solicitudes.find((y) => y.id === "c.c2")]; assert.equal(estadoDe(de).estado, "desacuerdo"); assert.equal(x.autor, "Luz"); assert.equal(aplicar(junta, x.partes).cambio.indicadores[0].meta, 85);
  const otraVez = traer(junta, otraLuz); assert.deepEqual(otraVez.resumen, { solicitudes: 0, cambios: 0, decisiones: 0 }); assert.deepEqual(otraVez.solicitudes, junta.solicitudes);
  const cerrada = decidir(junta, "s1", { ...firma("p5"), accion: "aceptar" }).find((y) => y.id === "s1"); assert.equal(estadoDe(cerrada).estado, "aceptada");
  const alReves = traer(otraLuz, ana).solicitudes.find((y) => y.id === "s1"); assert.deepEqual(alReves.pasos.map((p) => p.id), de.pasos.map((p) => p.id)); // el orden de la unión no importa
});
test("lo que la otra persona hizo y deshizo no se propone", () => {
  const b = hacer(E, con(E, "indicadores", "i_trata", { meta: 85 }), firma("c1", "Luz")), c = hacer(b, E, firma("c2", "Luz", { deshace: "c1" })), vuelta = { ...c, cambios: anotar(b, b, E, firma("c2", "Luz", { deshace: "c1" })) };
  assert.equal(vuelta.cambios.length, 2); assert.equal(traer(E, vuelta).solicitudes.length, 0);
});
test("al unir otra copia, sus cambios en el estándar llegan como solicitudes", async () => {
  const { unirCopia } = await import("../src/dominio/medicion/unir.js"), luz = hacer(E, con(E, "indicadores", "i_trata", { meta: 85 }), firma("c1", "Luz")), r = unirCopia(E, luz);
  assert.equal(r.resumen.solicitudes, 1); assert.equal(r.cambio.solicitudes[0].autor, "Luz"); assert.equal(r.cambio.cambios, undefined); assert.equal(r.cambio.indicadores, undefined);
});
test("registro continuo: la solicitud dice cuánto cambia un conteo o una suma, y un ajuste del estudio se deshace", () => {
  // La meta de un conteo no cambia la cifra. Contar solo los talleres de riego sí
  const riego = con(R, "indicadores", "i_talleres", { cond: [{ id: "c9", v: "tema", vals: ["riego"] }] }), x = efecto(R, diferencia(R, riego)), [c] = x.cifras;
  assert.deepEqual([x.cifras.length, c.indicador, c.medicion, c.porcentaje, x.errores, x.choques], [1, "i_talleres", "registro", false, [], []]);
  const son = (e, si = () => true) => { const v = ordenar(e).registros.filter((r) => !r.apartado); return v.filter(si).length; }; assert.deepEqual([c.antes, c.despues], [son(R), son(R, (r) => r.valores.tema === "riego")]);
  const b = { ...R, continuo: undefined, fecha: null, noSabe: "respuesta" }, p = diferencia(R, b); assert.deepEqual(Object.keys(p[0].campos).sort(), ["continuo", "fecha", "noSabe"]);
  const v = { ...b, ...aplicar(b, invertir(p)).cambio }; assert.deepEqual([v.continuo, v.fecha, v.noSabe], [R.continuo, R.fecha, R.noSabe]);
});

// ---------- Lo que hace una persona ----------
import { aceptar, impideVolver, pasarASolicitud, porDecidir, porReflejar, reflejar, volverAtras } from "../src/dominio/medicion/cambios.js";
import { describir, enBreve } from "../src/dominio/medicion/cambios-texto.js";
import { unirCopia } from "../src/dominio/medicion/unir.js";
const meta = (e) => e.indicadores.find((i) => i.id === "i_trata").meta, mas = (e, x) => ({ ...e, ...x });

test("dos copias llegan a lo mismo: se propone, se acepta y quien propuso no lo ve otra vez", () => {
  const luz = hacer(E, con(E, "indicadores", "i_trata", { meta: 85 }), firma("c1", "Luz")); let ana = mas(E, unirCopia(E, luz).cambio);
  assert.equal(porDecidir(ana).length, 1); assert.equal(meta(ana), 80); ana = mas(ana, aceptar(ana, "c.c1", firma("a2", "Ana")));
  assert.equal(meta(ana), 85); assert.equal(ana.cambios.at(-1).solicitud, "c.c1"); assert.equal(porDecidir(ana).length, 0);
  const vuelta = mas(luz, unirCopia(luz, ana).cambio); assert.equal(vuelta.solicitudes.length, 1); assert.equal(estadoDe(vuelta.solicitudes[0]).estado, "aceptada"); assert.equal(porDecidir(vuelta).length, 0);
  // Una tercera copia recibe la decisión y le falta aplicarla
  let leo = mas(E, unirCopia(E, ana).cambio); assert.equal(leo.solicitudes.length, 1); assert.equal(meta(leo), 80); assert.equal(porReflejar(leo, leo.solicitudes[0]), "aplicar"); leo = mas(leo, reflejar(leo, "c.c1", firma("l3", "Leo"))); assert.equal(meta(leo), 85); assert.equal(porDecidir(leo).length, 0);
});
test("una solicitud rechazada se retira de la copia de quien la hizo", () => {
  const luz = hacer(E, con(E, "indicadores", "i_trata", { meta: 85 }), firma("c1", "Luz")); let ana = mas(E, unirCopia(E, luz).cambio); ana = mas(ana, { solicitudes: decidir(ana, "c.c1", { ...firma("p2", "Ana"), accion: "rechazar", motivo: "La fijó el financiador" }) });
  let vuelta = mas(luz, unirCopia(luz, ana).cambio); assert.equal(meta(vuelta), 85); assert.equal(porReflejar(vuelta, vuelta.solicitudes[0]), "retirar"); vuelta = mas(vuelta, reflejar(vuelta, "c.c1", firma("l3", "Luz"))); assert.equal(meta(vuelta), 80); assert.equal(porDecidir(vuelta).length, 0);
});
test("volver atrás devuelve solo ese cambio y se puede deshacer; si se cambió después, dice por qué no", () => {
  let e = hacer(E, con(E, "indicadores", "i_trata", { meta: 85 }), firma("c1")); e = hacer(e, con(e, "indicadores", "i_trata", { nombre: "Agua tratada" }), firma("c2"));
  assert.equal(impideVolver(e, e.cambios[0]), ""); const v = mas(e, volverAtras(e, "c1", firma("c3"))); assert.equal(meta(v), 80); assert.equal(v.indicadores[0].nombre, "Agua tratada"); assert.equal(impideVolver(v, v.cambios[0]), "Ya se deshizo");
  const w = mas(v, volverAtras(v, "c3", firma("c4"))); assert.equal(meta(w), 85); assert.equal(impideVolver(w, w.cambios[0]), "");
  const x = hacer(e, con(e, "indicadores", "i_trata", { meta: 90 }), firma("c5")); assert.equal(impideVolver(x, x.cambios[0]), "Se cambió otra vez después");
});
test("un cambio propio pasa a solicitud: el estudio vuelve a como estaba y queda por decidir", () => {
  const e = hacer(E, con(E, "indicadores", "i_trata", { meta: 85 }), firma("c1", "Luz")), x = mas(e, pasarASolicitud(e, "c1", firma("c2", "Luz", { motivo: "Lo pide el equipo" })));
  assert.equal(meta(x), 80); assert.equal(porDecidir(x).length, 1); const y = mas(x, aceptar(x, porDecidir(x)[0].id, firma("c3", "Ana"))); assert.equal(meta(y), 85);
  const otra = traer(E, y); assert.equal(otra.solicitudes.length, 1); // ni el cambio retirado ni el aceptado se proponen aparte
});
test("preguntas sueltas, sin ningún indicador: se proponen, se aceptan y se devuelven", () => {
  const s = { ...E, indicadores: [], variables: E.variables.map((v) => (v.clase === "calculada" ? v : { ...v, conserva: true })) }, nueva = { id: "techo", nombre: "Material del techo", pregunta: "¿De qué es el techo?", ayuda: "", clase: "opciones", conserva: true, opciones: [{ valor: "teja", rotulo: "Teja" }, { valor: "calamina", rotulo: "Calamina" }] };
  const luz = hacer(s, con({ ...s, variables: [...s.variables, nueva] }, "variables", "h_litros", { pregunta: "¿Cuántos litros usan?" }), firma("c1", "Luz")), ana = mas(s, { solicitudes: traer(s, luz).solicitudes }), [r] = porDecidir(ana), x = efecto(ana, r.partes);
  assert.deepEqual([x.formulario.nuevas.map((v) => v.id), x.formulario.cambian.map((v) => v.id), x.formulario.quitadas, x.cifras, x.choques, x.definicion], [["techo"], ["h_litros"], [], [], [], []]);
  const y = mas(ana, aceptar(ana, r.id, firma("a2", "Ana"))); assert.ok(y.variables.some((v) => v.id === "techo")); const z = mas(y, volverAtras(y, y.cambios.at(-1).id, firma("a3", "Ana"))); assert.deepEqual(z.variables, s.variables);
  assert.equal(historiaDe(y, "variables", "techo").cambios.length, 1);
});
test("un cambio se dice en palabras", () => {
  const de = (b) => describir(E, diferencia(E, b)), i = (x) => con(E, "indicadores", "i_trata", x);
  assert.deepEqual(de(i({ meta: 75 }))[0].lineas, [{ que: "Meta", antes: "80\u00a0% o más", despues: "75\u00a0% o más" }]); assert.deepEqual(de(i({ meta: null }))[0].lineas[0].despues, "Sin meta");
  const [c] = de(sinFiltra(E)); assert.deepEqual(c.lineas, [{ que: "Tratamiento del agua", antes: "Hierve, Clora o Filtra", despues: "Hierve o Clora" }]); assert.equal(enBreve(E, diferencia(E, sinFiltra(E))), "Tratamiento del agua: de Hierve, Clora o Filtra a Hierve o Clora, en 2 indicadores");
  const suma = de(i({ cond: [...E.indicadores[0].cond, { id: "c9", v: "h_recipiente", vals: ["con_tapa"] }] }))[0].lineas[0]; assert.equal(suma.que, "Cuenta"); assert.ok(!suma.antes.includes("Recipiente") && suma.despues.includes("Recipiente \"Con tapa\""));
  const s = de(con(E, "variables", "h_minutos", { si: null }))[0].lineas[0]; assert.equal(s.que, "Condición de la pregunta"); assert.notEqual(s.antes, "Siempre"); assert.equal(s.despues, "Siempre");
  const v = E.variables.find((x) => x.id === "h_tratamiento"); assert.deepEqual(de(con(E, "variables", v.id, { opciones: v.opciones.slice(1) }))[0].lineas, [{ que: "Opción que se quita", antes: v.opciones[0].rotulo }]);
  assert.equal(enBreve(E, diferencia(E, i({ meta: 75 }))), "Meta: de 80\u00a0% o más a 75\u00a0% o más"); assert.equal(describir(E, diferencia(E, { ...E, continuo: true }))[0].lineas[0].que, "Registro continuo");
});
test("un estudio guardado sin registro de cambios se abre igual, y uno con un cambio a medias no", async () => {
  const { revisarEstudio } = await import("../src/datos/almacen.js"), c = hacer(E, con(E, "indicadores", "i_trata", { meta: 85 }), firma("c1")); assert.equal(revisarEstudio(E).cambios, undefined); assert.equal(revisarEstudio(c).cambios.length, 1);
  assert.throws(() => revisarEstudio({ ...E, cambios: [{ id: "x" }] }), /cambio o una solicitud/); assert.throws(() => revisarEstudio({ ...E, solicitudes: {} }), /cambio o una solicitud/);
});
test("deshacer lo deshecho: el cambio que quedó en pie se propone una vez a las demás copias", () => {
  let luz = hacer(E, con(E, "indicadores", "i_trata", { meta: 85 }), firma("c1", "Luz")); const una = luz; luz = mas(luz, volverAtras(luz, "c1", firma("c2", "Luz"))); assert.equal(traer(E, luz).solicitudes.length, 0); assert.deepEqual(traer(una, luz).solicitudes.map((s) => s.id), ["c.c2"]); luz = mas(luz, volverAtras(luz, "c2", firma("c3", "Luz")));
  const r = traer(E, luz).solicitudes; assert.equal(meta(luz), 85); assert.deepEqual(r.map((s) => s.id), ["c.c1"]); assert.equal(traer(una, luz).solicitudes.length, 0);
});
test("una solicitud ya decidida llega una sola vez a una tercera copia, aunque venga de quien la propuso", () => {
  const luz = hacer(E, con(E, "indicadores", "i_trata", { meta: 85 }), firma("c1", "Luz")); let ana = mas(E, unirCopia(E, luz).cambio); ana = mas(ana, aceptar(ana, "c.c1", firma("a2", "Ana")));
  const vuelta = mas(luz, unirCopia(luz, ana).cambio), leo = traer(E, vuelta); assert.deepEqual(leo.solicitudes.map((s) => [s.id, estadoDe(s).estado]), [["c.c1", "aceptada"]]);
  const atras = mas(ana, volverAtras(ana, "a2", firma("a3", "Ana"))); assert.deepEqual(traer(vuelta, atras).solicitudes.map((s) => s.id).sort(), ["c.a3", "c.c1"]); // quien propuso se entera de que se volvió atrás
});
test("la historia de un elemento empieza cuando se creó, aunque otro llevara antes ese nombre de columna", () => {
  const nueva = { id: "variable", nombre: "", clase: "codigo", pregunta: "", ayuda: "" }, sin = (e, id) => ({ ...e, variables: e.variables.filter((v) => v.id !== id) }), mas = (e, v) => ({ ...e, variables: [...e.variables, v] });
  let e = hacer(E, mas(E, nueva), firma("c1")); e = hacer(e, con(e, "variables", "variable", { id: "techo_casa", nombre: "Techo de la casa" }), firma("c2")); // la primera pregunta nueva toma su nombre
  e = hacer(e, mas(e, nueva), firma("c3")); // y la segunda usa otra vez el temporal
  assert.deepEqual(historiaDe(e, "variables", "variable").cambios.map((c) => c.id), ["c3"]); assert.deepEqual(historiaDe(e, "variables", "techo_casa").cambios.map((c) => c.id), ["c2", "c1"]);
  const v = e.variables.find((x) => x.id === "techo_casa"); e = hacer(e, sin(e, "techo_casa"), firma("c4")); e = hacer(e, mas(e, v), firma("c5")); // retirarla y deshacer no borra su historia
  assert.deepEqual(historiaDe(e, "variables", "techo_casa").cambios.map((c) => c.id), ["c5", "c4", "c2", "c1"]);
});
