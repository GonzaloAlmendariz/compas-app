/* Núcleo de Compás: un indicador, de la ficha a la entrega. Datos inventados.
   La primera parte calcula y no conoce la página. La segunda dibuja. */
(function (raizGlobal) {
  "use strict";
  var REGIONES = ["Cumbre", "Ladera", "Laguna", "Meseta", "Quebrada", "Ribera"];
  var TRATA = ["Hierve", "Clora", "Filtra", "No trata"];
  var VERBO = { "Hierve": "hierven", "Clora": "cloran", "Filtra": "filtran", "No trata": "no tratan el agua" };
  var TAMANOS = ["De 1 a 3", "De 4 a 5", "6 o más"];

  // registro: [código, región, tratamiento, integrantes], como llegó
  var FUENTES = [
    { id: "kobo", nombre: "Levantamiento en Kobo", tipo: "Levantamiento", columnas: ["h_codigo", "h_region", "h_tratamiento", "h_integrantes"], filas: [
      ["H-001", "Ribera", "Hierve", "5"], ["H-002", "Ladera", "Clora", "3"], ["H-003", "Ribera", "No trata", "4"],
      ["H-004", "Cumbre", "Hierve", "6"], ["H-005", "Laguna", "Filtra", "2"], ["H-006", "Meseta", "No trata", "7"]] },
    { id: "zonal", nombre: "Hoja de la oficina zonal", tipo: "Carga de archivo", columnas: ["HOGAR", "ZONA", "agua_trat", "miembros"], filas: [
      ["h3", "ribera", "hervida", "4"], ["h7", "ribera", "hervida", "5 pers."], ["h8", "Lad.", "cloro", "4"],
      ["h9", "laguna", "ninguno", "6"], ["h10", "meseta", "a veces", "3"], ["h11", "quebrada", "filtro", "2"]] },
    { id: "encuesta", nombre: "Encuesta de otra oficina", tipo: "Carga de archivo", codigos: true, columnas: ["ID", "REG", "P14", "P03"], filas: [
      ["012", "CUMBRE", "1", "4"], ["013", "CUMBRE", "4", "5"], ["014", "QUEBRADA", "2", "3"],
      ["015", "LADERA", "4", "8"], ["016", "MESETA", "9", "2"], ["017", "LAGUNA", "1", "5"]] },
    { id: "lista", nombre: "Lista de la asociación", tipo: "Carga de archivo", columnas: ["Hogar", "Sector", "Agua", "N°"], filas: [
      ["H 18", "Ribera", "hervida", "3"], ["H 19", "Quebrada", "clorada", "4"], ["H 20", "Cumbre", "hervida", "6"]] }
  ];
  var PROPUESTAS = {
    "region|lad.": ["Ladera", "Coincide con el inicio de una sola región"],
    "trata|hervida": ["Hierve", "Otra forma del mismo verbo"], "trata|cloro": ["Clora", "Nombra lo que se usa para clorar"],
    "trata|clorada": ["Clora", "Otra forma del mismo verbo"], "trata|filtro": ["Filtra", "Nombra lo que se usa para filtrar"],
    "trata|ninguno": ["No trata", "Indica que no hay tratamiento"], "trata|a veces": ["", "No dice qué tratamiento usa"],
    "trata|encuesta:1": ["Hierve", "Código 1 en el cuestionario de esa encuesta"], "trata|encuesta:2": ["Clora", "Código 2 en el cuestionario de esa encuesta"],
    "trata|encuesta:4": ["No trata", "Código 4 en el cuestionario de esa encuesta"], "trata|encuesta:9": ["", "Su cuestionario no define el código 9"]
  };

  // Muestra prevista: veinte hogares, de H-001 a H-020
  var PREVISTOS = []; for (var q = 1; q <= 20; q++) PREVISTOS.push("H-" + ("00" + q).slice(-3));
  function avance(e) {
    var hay = {}; registros(e).forEach(function (r) { hay[r.cod] = 1; });
    var faltan = PREVISTOS.filter(function (c) { return !hay[c]; });
    return { previstos: PREVISTOS.length, recibidos: PREVISTOS.length - faltan.length, faltan: faltan };
  }
  function inicial() { return { nombre: "Hogares que tratan el agua que beben", origen: "Equipo técnico", cuentan: ["Hierve", "Clora", "Filtra"], cruces: ["region", "tamano"], fuentes: ["kobo", "zonal", "encuesta"], eq: {}, rep: {}, cierreIgual: true }; }
  function llano(t) { return String(t).trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function deCatalogo(cat, t) { return cat.filter(function (o) { return llano(o) === llano(t); })[0] || null; }
  function clave(variable, fuente, t) { return variable + "|" + (fuente.codigos && /^\d+$/.test(t) ? fuente.id + ":" : "") + llano(t); }
  function codigo(t) { var n = /(\d+)/.exec(t); return n ? "H-" + ("00" + Number(n[1])).slice(-3) : null; }
  function entero(t) { var n = /^(\d+)(\s*pers\.?)?$/.exec(String(t).trim()); return n && +n[1] >= 1 && +n[1] <= 20 ? +n[1] : null; }
  function tamano(n) { return n == null ? null : n <= 3 ? TAMANOS[0] : n <= 5 ? TAMANOS[1] : TAMANOS[2]; }
  function activas(e) { return FUENTES.filter(function (f) { return e.fuentes.indexOf(f.id) >= 0; }); }

  // Lleva cada fila al estándar. Lo que solo difiere en mayúsculas o tildes se resuelve solo; lo demás espera una decisión
  function registros(e) {
    var todos = [];
    activas(e).forEach(function (f) {
      f.filas.forEach(function (r) {
        var kr = clave("region", f, r[1]), kt = clave("trata", f, r[2]);
        todos.push({ cod: codigo(r[0]), fuente: f, crudo: r, region: deCatalogo(REGIONES, r[1]) || e.eq[kr] || null, trata: deCatalogo(TRATA, r[2]) || e.eq[kt] || null, n: entero(r[3]), apartado: false, conflicto: false });
      });
    });
    var porCod = {};
    todos.forEach(function (r) { (porCod[r.cod] = porCod[r.cod] || []).push(r); });
    Object.keys(porCod).forEach(function (c) {
      var g = porCod[c]; if (g.length < 2) return;
      var iguales = g.every(function (r) { return r.trata && r.trata === g[0].trata; }), elegido = e.rep[c];
      g.forEach(function (r, i) {
        r.repetido = true;
        if (elegido) r.apartado = r.fuente.id !== elegido;
        else { r.apartado = i > 0; r.conflicto = i === 0 && !iguales; }
      });
    });
    return todos;
  }
  function base(e) { return registros(e).filter(function (r) { return !r.apartado; }); }
  function contar(e, filas) {
    var si = 0, conDato = 0;
    filas.forEach(function (r) { if (r.conflicto || !r.trata) return; conDato++; if (e.cuentan.indexOf(r.trata) >= 0) si++; });
    var pend = filas.length - conDato, pct = function (a, b) { return b ? a / b * 100 : null; };
    return { si: si, conDato: conDato, pend: pend, total: filas.length, cifra: pct(si, conDato), min: pct(si, filas.length), max: pct(si + pend, filas.length) };
  }
  function calcular(e) { return e.cuentan.length ? contar(e, base(e)) : null; }
  function cruzar(e, cual) {
    var filas = base(e), op = cual === "region" ? REGIONES : TAMANOS, de = function (r) { return cual === "region" ? r.region : tamano(r.n); };
    var out = op.map(function (o) { return { nombre: o, c: contar(e, filas.filter(function (r) { return de(r) === o; })) }; });
    var sin = filas.filter(function (r) { return !de(r); });
    if (sin.length) out.push({ nombre: "Por revisar", c: contar(e, sin) });
    return out.filter(function (x) { return x.c.total; });
  }
  // Valores de una fuente que esperan o ya tienen una decisión
  function decisiones(e, f) {
    var vistos = {}, out = [], otras = activas(e);
    f.filas.forEach(function (r) {
      [["region", REGIONES, 1], ["trata", TRATA, 2]].forEach(function (d) {
        if (deCatalogo(d[1], r[d[2]])) return;
        var k = clave(d[0], f, r[d[2]]);
        if (vistos[k]) { vistos[k].veces++; return; }
        var p = PROPUESTAS[k] || ["", "Sin propuesta"];
        var antes = otras.slice(0, otras.indexOf(f)).filter(function (o) { return o.filas.some(function (x) { return clave(d[0], o, x[d[2]]) === k; }); })[0];
        out.push(vistos[k] = { k: k, crudo: r[d[2]], cat: d[1], prop: p[0], motivo: p[1], valor: e.eq[k] || "", veces: 1, antes: antes ? antes.nombre : "" });
      });
    });
    return out;
  }
  function repetidos(e, f) {
    var g = {}; registros(e).forEach(function (r) { (g[r.cod] = g[r.cod] || []).push(r); });
    return Object.keys(g).filter(function (c) { return g[c].length > 1 && g[c].some(function (r) { return r.fuente === f; }) && f !== g[c][0].fuente; }).map(function (c) { return { cod: c, regs: g[c], valor: e.rep[c] || "" }; });
  }
  function sinDecidir(e, f) { return decisiones(e, f).filter(function (d) { return !d.valor; }).length + repetidos(e, f).filter(function (r) { return !r.valor; }).length; }
  // Cuánto se movería la cifra si cada decisión ya tomada hubiera sido otra
  function efectos(e) {
    var actual = calcular(e), out = []; if (!actual) return out;
    var con = function (campo, k, v) { var c = JSON.parse(JSON.stringify(e)); c[campo][k] = v; return calcular(c).cifra; };
    var sumar = function (campo, k, nombre, valor, opciones, rotulo) {
      var otras = opciones.filter(function (o) { return o !== valor; }).map(function (o) { return con(campo, k, o); }).filter(function (x) { return x != null && Math.abs(x - actual.cifra) > 1e-9; });
      out.push({ nombre: nombre, valor: rotulo || valor, min: otras.length ? Math.min.apply(null, otras) : null, max: otras.length ? Math.max.apply(null, otras) : null, mueve: otras.reduce(function (m, x) { return Math.max(m, Math.abs(x - actual.cifra)); }, 0) });
    };
    var vistos = {};
    activas(e).forEach(function (f) {
      decisiones(e, f).forEach(function (d) { if (d.valor && d.cat === TRATA && !vistos[d.k]) { vistos[d.k] = 1; sumar("eq", d.k, (f.codigos ? "Código " : "") + d.crudo, d.valor, TRATA); } });
      repetidos(e, f).forEach(function (x) { if (x.valor && !vistos[x.cod]) { vistos[x.cod] = 1; sumar("rep", x.cod, x.cod + ", repetido", x.valor, x.regs.map(function (y) { return y.fuente.id; }), "Conservar " + (x.valor === "kobo" ? "Kobo" : "la hoja")); } });
    });
    return out.sort(function (a, b) { return b.mueve - a.mueve; });
  }
  // Definición fijada antes de recibir datos, y lo que daría si luego se cambió
  var FIJADA = ["Hierve", "Clora", "Filtra"];
  function contraFijada(e) {
    if (e.cuentan.join() === FIJADA.join()) return null;
    var c = JSON.parse(JSON.stringify(e)); c.cuentan = FIJADA.slice(); return calcular(c);
  }
  /* Comparación: cuarenta hogares por grupo y medición. Orden: hierve, clora, filtra, no trata, por revisar */
  var GRUPOS = { base: { con: [12, 4, 2, 20, 2], sin: [13, 3, 2, 20, 2] }, cierre: { con: [16, 9, 3, 9, 3], sin: [14, 5, 2, 17, 2] } };
  function comparar(e) {
    if (!e.cuentan.length) return null;
    var celda = function (m, g) {
      var v = GRUPOS[m][g].slice();
      if (m === "cierre" && !e.cierreIgual) { v[4] += v[2]; v[2] = 0; } // sin la opción, no se sabe qué respondieron
      var total = v.reduce(function (a, b) { return a + b; }, 0), conDato = total - v[4], si = TRATA.reduce(function (a, o, i) { return a + (e.cuentan.indexOf(o) >= 0 ? v[i] : 0); }, 0);
      return { si: si, conDato: conDato, pend: v[4], total: total, cifra: si / conDato * 100, min: si / total * 100, max: (si + v[4]) / total * 100 };
    };
    var x = { base: { con: celda("base", "con"), sin: celda("base", "sin") }, cierre: { con: celda("cierre", "con"), sin: celda("cierre", "sin") } };
    var cambio = function (g) { var a = x.base[g], b = x.cierre[g]; return { v: b.cifra - a.cifra, min: b.min - a.max, max: b.max - a.min }; };
    x.con = cambio("con"); x.sin = cambio("sin");
    x.dif = { v: x.con.v - x.sin.v, min: x.con.min - x.sin.max, max: x.con.max - x.sin.min };
    return x;
  }
  function lista(a, y) { return a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " " + y + " " + a[a.length - 1]; }
  function cuenta(e) { return "Hogares que " + lista(e.cuentan.map(function (o) { return VERBO[o]; }), "o") + ", entre los hogares con dato"; }
  function variables(e) {
    var v = [
      { n: "h_codigo", tipo: "text", sello: "T", p: "¿Cuál es el código del hogar?", uso: "Identificación", regla: "H, guion y tres cifras", con: "regex(., '^H-[0-9]{3}$')", msj: "Escribe H, un guion y tres cifras.", ob: true, ayuda: "Está en la lista de hogares previstos." },
      { n: "h_tratamiento", tipo: "select_one tratamiento", sello: "o", p: "¿Qué hacen con el agua antes de beberla?", uso: "Indicador", regla: "Una opción de " + TRATA.length, ayuda: "Marca lo que hacen casi siempre. Si usan dos formas, elige la principal." }];
    if (e.cruces.indexOf("region") >= 0) v.push({ n: "h_region", tipo: "select_one region", sello: "o", p: "¿En qué región está el hogar?", uso: "Cruce por región", regla: "Una opción de " + REGIONES.length, ayuda: "Donde está la vivienda, no donde trabajan." });
    if (e.cruces.indexOf("tamano") >= 0) v.push({ n: "h_integrantes", tipo: "integer", sello: "#", p: "¿Cuántas personas viven en el hogar?", uso: "Cruce por tamaño del hogar", regla: "Entero de 1 a 20", con: ". >= 1 and . <= 20", msj: "Escribe un número de 1 a 20.", ayuda: "Cuenta a quienes duermen ahí la mayor parte de la semana." });
    return v;
  }
  function nombreOpcion(o) { return llano(o).replace(/[^a-z0-9]+/g, "_"); }
  function xlsform(e) {
    var v = variables(e), ch = [["list_name", "name", "label"]];
    TRATA.forEach(function (o) { ch.push(["tratamiento", nombreOpcion(o), o]); });
    if (e.cruces.indexOf("region") >= 0) REGIONES.forEach(function (o) { ch.push(["region", nombreOpcion(o), o]); });
    return { survey: [["type", "name", "label", "hint", "required", "constraint", "constraint_message"]].concat(v.map(function (x) { return [x.tipo, x.n, x.p, x.ayuda, x.ob ? "yes" : "", x.con || "", x.msj || ""]; })),
      choices: ch, settings: [["form_title", "form_id", "version"], [e.nombre.trim() || "Indicador sin nombre", "compas_linea_base", "1"]] };
  }
  function pc(x) { return x == null ? "Sin dato" : x.toFixed(1) + " %"; }
  function entregas(e) {
    var r = calcular(e), v = variables(e), region = e.cruces.indexOf("region") >= 0, tam = e.cruces.indexOf("tamano") >= 0;
    var ficha = [["Campo", "Contenido"], ["Indicador", e.nombre.trim() || "Sin nombre"], ["Definición fijada por", e.origen], ["Cuenta", e.cuentan.length ? cuenta(e) : "Sin definir"], ["Definición fijada antes de los datos", "Hogares que " + lista(FIJADA.map(function (o) { return VERBO[o]; }), "o") + (contraFijada(e) ? ". Se cambió después" : "")], ["Unidad", "Porcentaje de hogares"], ["Registro", "Un hogar"],
      ["Cruces", lista([region && "Región", tam && "Tamaño del hogar"].filter(Boolean), "y") || "Ninguno"], ["Medición", "Línea base"], ["Fuentes", activas(e).map(function (f) { return f.nombre; }).join(", ")],
      ["Resultado", r ? pc(r.cifra) : "Sin cifra"], ["Base", r ? r.si + " de " + r.conDato + " hogares con dato" : ""], ["Por revisar", r ? r.pend + (r.pend ? ", la cifra quedaría entre " + pc(r.min) + " y " + pc(r.max) : "") : ""]];
    var cab = ["h_codigo", "h_tratamiento"].concat(region ? ["h_region"] : [], tam ? ["h_integrantes"] : [], ["fuente", "estado", "original_tratamiento"], region ? ["original_region"] : [], tam ? ["original_integrantes"] : []);
    var filas = registros(e).map(function (x) {
      var estado = x.apartado ? "Apartado por repetido" : x.conflicto || !x.trata ? "Por revisar" : "En el estándar";
      return [x.cod, x.conflicto ? "" : x.trata || ""].concat(region ? [x.region || ""] : [], tam ? [x.n == null ? "" : x.n] : [], [x.fuente.nombre, estado, x.crudo[2]], region ? [x.crudo[1]] : [], tam ? [x.crudo[3]] : []);
    });
    var libro = [["Variable", "Pregunta", "Valores", "Uso"]].concat(v.map(function (x) { return [x.n, x.p, x.n === "h_tratamiento" ? TRATA.join(", ") : x.n === "h_region" ? REGIONES.join(", ") : x.regla, x.uso]; }));
    var eq = [["Fuente", "Como llegó", "En el estándar", "Motivo"]];
    activas(e).forEach(function (f) {
      decisiones(e, f).forEach(function (d) { eq.push([f.nombre, d.crudo, d.valor || "Por revisar", d.valor && d.valor !== d.prop ? "Decisión distinta de la propuesta" : d.motivo]); });
      repetidos(e, f).forEach(function (x) { var q = x.regs.filter(function (y) { return y.fuente.id === x.valor; })[0]; eq.push([f.nombre, x.cod + ", repetido", q ? "Se conserva: " + q.fuente.nombre : "Por revisar", "Mismo código en dos fuentes"]); });
    });
    // Las fórmulas leen la hoja base: si allí cambia un valor, la cifra se vuelve a calcular en Excel
    var col = function (n) { return "base!$" + String.fromCharCode(65 + cab.indexOf(n)) + "$2:$" + String.fromCharCode(65 + cab.indexOf(n)) + "$" + (filas.length + 1); };
    var fx = function (f, v) { return { f: f, v: v }; }, est = col("estado");
    var calculo = [["Paso", "Resultado"]].concat(r ? [
      ["Hogares que suman", fx(e.cuentan.map(function (o) { return "COUNTIFS(" + col("h_tratamiento") + ",\"" + o + "\"," + est + ",\"En el estándar\")"; }).join("+"), r.si)],
      ["Hogares con dato", fx("COUNTIF(" + est + ",\"En el estándar\")", r.conDato)], ["Hogares por revisar", fx("COUNTIF(" + est + ",\"Por revisar\")", r.pend)],
      ["Cifra, en porcentaje", fx("IF(B3=0,\"\",B2/B3*100)", r.cifra)], ["Cifra mínima", fx("B2/(B3+B4)*100", r.min)], ["Cifra máxima", fx("(B2+B4)/(B3+B4)*100", r.max)]] : [["Cifra", "Sin definir"]]);
    var efecto = [["Decisión", "Valor elegido", "Cifra con otra respuesta"]].concat(efectos(e).map(function (x) { return [x.nombre, x.valor, x.min == null ? "No cambia" : pc(x.min) + (x.max - x.min > .05 ? " a " + pc(x.max) : "")]; }));
    var form = xlsform(e);
    return { calculo: calculo, efecto: efecto, formulario: form.survey, opciones: form.choices, ficha: ficha, base: [cab].concat(filas), libro: libro, equivalencias: eq };
  }

  /* Libro de Excel mínimo: hojas con texto y números, sin compresión */
  function libroXlsx(hojas) {
    var x = function (t) { return String(t).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
    var cab = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', ns = 'http://schemas.openxmlformats.org/', arch = [];
    var col = function (i) { return String.fromCharCode(65 + i); };
    arch.push(["[Content_Types].xml", cab + '<Types xmlns="' + ns + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' + hojas.map(function (h, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join("") + "</Types>"]);
    arch.push(["_rels/.rels", cab + '<Relationships xmlns="' + ns + 'package/2006/relationships"><Relationship Id="rId1" Type="' + ns + 'officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>']);
    arch.push(["xl/workbook.xml", cab + '<workbook xmlns="' + ns + 'spreadsheetml/2006/main" xmlns:r="' + ns + 'officeDocument/2006/relationships"><sheets>' + hojas.map(function (h, i) { return '<sheet name="' + x(h[0]) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join("") + "</sheets></workbook>"]);
    arch.push(["xl/_rels/workbook.xml.rels", cab + '<Relationships xmlns="' + ns + 'package/2006/relationships">' + hojas.map(function (h, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="' + ns + 'officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join("") + "</Relationships>"]);
    hojas.forEach(function (h, i) {
      arch.push(["xl/worksheets/sheet" + (i + 1) + ".xml", cab + '<worksheet xmlns="' + ns + 'spreadsheetml/2006/main"><cols>' + h[1][0].map(function (_, c) { return '<col min="' + (c + 1) + '" max="' + (c + 1) + '" width="26" customWidth="1"/>'; }).join("") + "</cols><sheetData>" + h[1].map(function (f, r) {
        return '<row r="' + (r + 1) + '">' + f.map(function (v, c) {
          if (v === "" || v == null) return "";
          if (v.f) return '<c r="' + col(c) + (r + 1) + '"><f>' + x(v.f) + "</f>" + (v.v == null ? "" : "<v>" + v.v + "</v>") + "</c>";
          return typeof v === "number" ? '<c r="' + col(c) + (r + 1) + '"><v>' + v + "</v></c>" : '<c r="' + col(c) + (r + 1) + '" t="inlineStr"><is><t xml:space="preserve">' + x(v) + "</t></is></c>";
        }).join("") + "</row>";
      }).join("") + "</sheetData></worksheet>"]);
    });
    var tabla = []; for (var n = 0; n < 256; n++) { var k = n; for (var b = 0; b < 8; b++) k = k & 1 ? 0xEDB88320 ^ k >>> 1 : k >>> 1; tabla[n] = k >>> 0; }
    var crc = function (d) { var c = 0xFFFFFFFF; for (var j = 0; j < d.length; j++) c = tabla[(c ^ d[j]) & 255] ^ c >>> 8; return (c ^ 0xFFFFFFFF) >>> 0; };
    var enc = new TextEncoder(), partes = [], central = [], pos = 0;
    var bytes = function (campos) { var o = []; campos.forEach(function (p) { for (var j = 0; j < p[1]; j++) o.push(p[0] >>> 8 * j & 255); }); return new Uint8Array(o); };
    arch.forEach(function (a) {
      var nom = enc.encode(a[0]), d = enc.encode(a[1]), comun = [[20, 2], [2048, 2], [0, 2], [0, 2], [33, 2], [crc(d), 4], [d.length, 4], [d.length, 4], [nom.length, 2], [0, 2]];
      var local = bytes([[0x04034b50, 4]].concat(comun));
      central.push(bytes([[0x02014b50, 4], [20, 2]].concat(comun, [[0, 2], [0, 2], [0, 2], [0, 4], [pos, 4]])), nom);
      partes.push(local, nom, d); pos += local.length + nom.length + d.length;
    });
    var largo = central.reduce(function (s, p) { return s + p.length; }, 0);
    var todo = partes.concat(central, [bytes([[0x06054b50, 4], [0, 2], [0, 2], [arch.length, 2], [arch.length, 2], [largo, 4], [pos, 4], [0, 2]])]);
    var out = new Uint8Array(pos + largo + 22), q = 0; todo.forEach(function (p) { out.set(p, q); q += p.length; });
    return out;
  }

  var api = { inicial: inicial, calcular: calcular, cruzar: cruzar, decisiones: decisiones, repetidos: repetidos, registros: registros, entregas: entregas, xlsform: xlsform, libroXlsx: libroXlsx, variables: variables, avance: avance, efectos: efectos, comparar: comparar, contraFijada: contraFijada, FUENTES: FUENTES };
  if (typeof document === "undefined") { raizGlobal.CompasNucleo = api; return; }

  /* ---------- Página ---------- */
  var raiz = document.getElementById("nuc"); if (!raiz) return;
  var cuerpo = raiz.querySelector(".nuc__cuerpo"), pie = raiz.querySelector(".nuc__pie"), pasos = raiz.querySelector(".nuc__pasos");
  var PASOS = [["ficha", "Ficha"], ["formulario", "Formulario"], ["fuentes", "Fuentes"], ["cifra", "Cifra"], ["comparacion", "Comparación"], ["entregas", "Entregas"]];
  var e = inicial(), paso = "ficha", fuente = "zonal", vistaF = "preguntas", hoja = "ficha", cruce = "region", pila = [], guardar = null;
  var esc = function (t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); };
  var REV = "<span class=\"nuc__rev\"><svg class=\"ico\"><use href=\"#i-inc\"/></svg>Por revisar</span>";
  var hog = function (n) { return n + (n === 1 ? " hogar" : " hogares"); };
  function cambiar(texto, f) { pila.push({ e: JSON.stringify(e), texto: texto }); if (pila.length > 25) pila.shift(); f(); pintar(); }
  function boton(ac, t, cls, extra) { return "<button type=\"button\" class=\"boton " + (cls || "") + "\" data-ac=\"" + ac + "\"" + (extra || "") + ">" + t + "</button>"; }
  function segm(nombre, ops, actual, rotulo) { return "<div class=\"vista\" role=\"group\" aria-label=\"" + rotulo + "\">" + ops.map(function (o) { return "<button type=\"button\" data-s=\"" + nombre + "\" data-v=\"" + o[0] + "\" aria-pressed=\"" + (o[0] === actual) + "\">" + o[1] + "</button>"; }).join("") + "</div>"; }
  function casillas(grupo, rotulo, ops, marcadas) { return "<fieldset><legend>" + rotulo + "</legend>" + ops.map(function (o) { return "<label class=\"nuc__op\"><input type=\"checkbox\" data-g=\"" + grupo + "\" value=\"" + o[0] + "\"" + (marcadas.indexOf(o[0]) >= 0 ? " checked" : "") + ">" + o[1] + "</label>"; }).join("") + "</fieldset>"; }
  function tabla(filas, cls, num) {
    return "<div class=\"nuc__caja\"><table class=\"" + (cls || "") + "\"><thead><tr>" + filas[0].map(function (c, i) { return "<th scope=\"col\"" + (num && i >= num ? " class=\"d\"" : "") + ">" + c + "</th>"; }).join("") + "</tr></thead><tbody>"
      + filas.slice(1).map(function (f) { return "<tr>" + f.map(function (c, i) { return "<td data-r=\"" + esc(filas[0][i]) + "\"" + (num && i >= num ? " class=\"d\"" : "") + "><span>" + c + "</span></td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>";
  }
  function pts(x) { return (x > .049 ? "+" : x < -.049 ? "\u2212" : "") + Math.abs(x).toFixed(1); }
  function muestra() {
    var a = avance(e);
    return "<div class=\"nuc__muestra\"><b>Avance de la muestra</b><progress max=\"" + a.previstos + "\" value=\"" + a.recibidos + "\" aria-label=\"Hogares recibidos\"></progress><span>" + a.recibidos + " de " + hog(a.previstos) + " previstos. " + (a.faltan.length ? (a.faltan.length === 1 ? "Falta " : "Faltan ") + lista(a.faltan, "y") + "." : "No falta ninguno.") + "</span></div>";
  }
  function descarga(ac, t) { return guardar ? boton(ac, t, "boton--principal") : ""; }

  var DIBUJO = {
    ficha: function () {
      var v = variables(e);
      return "<div class=\"nuc__dos\"><div><h3>Ficha del indicador</h3>"
        + "<label class=\"nuc__campo\"><span>Nombre</span><input type=\"text\" id=\"nuc-nombre\" autocomplete=\"off\" value=\"" + esc(e.nombre) + "\"></label>"
        + "<label class=\"nuc__campo\"><span>Definición fijada por</span><select id=\"nuc-origen\">" + ["Equipo técnico", "Financiador"].map(function (o) { return "<option" + (o === e.origen ? " selected" : "") + ">" + o + "</option>"; }).join("") + "</select></label>"
        + casillas("cuentan", "Respuestas que suman al indicador", TRATA.map(function (o) { return [o, o]; }), e.cuentan)
        + casillas("cruces", "Cruces", [["region", "Región"], ["tamano", "Tamaño del hogar"]], e.cruces)
        + "</div><div><h3>Cuenta y variables</h3><p class=\"nuc__frase\">" + (e.cuentan.length ? cuenta(e) + "." : "Sin definir.") + "</p>"
        + (e.cuentan.length ? (function () { var f = contraFijada(e); return f ? "<p class=\"nuc__aviso\">Distinta de la definición fijada antes de recibir datos. Con aquella, la cifra sería " + pc(f.cifra) + ".</p>" : "<p class=\"nuc__ant\">Igual a la definición fijada antes de recibir datos.</p>"; })() : "")
        + (!e.cuentan.length ? "<p class=\"nuc__aviso\">Falta elegir al menos una respuesta.</p>" : e.cuentan.length === TRATA.length ? "<p class=\"nuc__aviso\">Con todas las respuestas, la cifra siempre sería 100 %.</p>" : "")
        + tabla([["Variable", "Uso"]].concat(v.map(function (x) { return ["<code>" + x.n + "</code>", x.uso]; }))) + "</div></div>";
    },
    formulario: function () {
      var x = xlsform(e), fuera = [["region", "h_region"], ["tamano", "h_integrantes"]].filter(function (c) { return e.cruces.indexOf(c[0]) < 0; }).map(function (c) { return "<code>" + c[1] + "</code>"; });
      var cod = function (f) { return f.map(function (c) { return c ? "<code>" + esc(c) + "</code>" : ""; }); };
      return "<div class=\"nuc__tit\"><h3>Formulario de Kobo</h3>" + segm("vistaF", [["preguntas", "Preguntas"], ["archivo", "XLSForm"]], vistaF, "Vista del formulario") + "</div>"
        + (vistaF === "preguntas" ? tabla([["Pregunta", "Regla", "Uso"]].concat(variables(e).map(function (v) { return ["<b>" + v.p + "</b><small>" + v.ayuda + "</small><small><code>" + v.n + "</code></small>", v.regla, v.uso]; })), "nuc__apila")
          : "<h4>survey</h4>" + tabla([x.survey[0]].concat(x.survey.slice(1).map(cod))) + "<h4>choices</h4>" + tabla([x.choices[0]].concat(x.choices.slice(1).map(cod))))
        + (fuera.length ? "<p class=\"nuc__ant\">Fuera del formulario por no tener uso: " + lista(fuera, "y") + ".</p>" : "")
        + "<div class=\"acciones\">" + descarga("bajar-form", "Descargar XLSForm") + "</div>";
    },
    fuentes: function () {
      var f = FUENTES.filter(function (x) { return x.id === fuente; })[0], ds = decisiones(e, f), rs = repetidos(e, f);
      var conProp = ds.filter(function (d) { return !d.valor && d.prop; }).length + rs.filter(function (r) { return !r.valor; }).length;
      var regs = registros(e).filter(function (r) { return r.fuente === f; });
      var celda = function (std, crudo) { return std == null || std === "" ? REV + "<small>Llegó como \"" + esc(crudo) + "\"</small>" : esc(std) + (String(std) === crudo ? "" : "<small>Llegó como \"" + esc(crudo) + "\"</small>"); };
      var op = function (v, ops) { return "<option value=\"\">Por revisar</option>" + ops.map(function (o) { return "<option value=\"" + o[0] + "\"" + (o[0] === v ? " selected" : "") + ">" + o[1] + "</option>"; }).join(""); };
      var li = ds.map(function (d) {
        return "<li><div><b>" + esc(d.crudo) + "</b><small>" + (d.antes && d.valor ? "Ya resuelta en " + d.antes : (d.prop ? "Propuesta: " + d.prop + ". " : "Sin propuesta. ") + d.motivo) + "</small></div><select data-eq=\"" + esc(d.k) + "\" aria-label=\"Valor para " + esc(d.crudo) + "\">" + op(d.valor, d.cat.map(function (o) { return [o, o]; })) + "</select></li>";
      }).concat(rs.map(function (r) {
        return "<li><div><b>" + r.cod + ", repetido</b><small>Está en dos fuentes" + (r.regs[1].trata && r.regs[1].trata !== r.regs[0].trata ? " y no coincide: " + r.regs[0].trata + " y " + r.regs[1].trata : "") + ". Propuesta: conservar Kobo, que es el levantamiento del estudio</small></div><select data-rep=\"" + r.cod + "\" aria-label=\"Registro que se conserva para " + r.cod + "\">" + op(r.valor, r.regs.map(function (x) { return [x.fuente.id, x.fuente.id === "kobo" ? "Conservar Kobo" : "Conservar la hoja"]; })) + "</select></li>";
      }));
      return "<div class=\"nuc__tit\">" + segm("fuente", activas(e).map(function (x) { var n = sinDecidir(e, x); return [x.id, x.nombre + (n ? "<em aria-label=\"" + n + " por decidir\">" + n + "</em>" : "")]; }), fuente, "Fuentes")
        + (e.fuentes.indexOf("lista") < 0 ? boton("otra", "Cargar otra fuente") : "") + "</div>" + muestra()
        + "<div class=\"nuc__fuentes\"><div><div class=\"nuc__tit nuc__tit--fila\"><h4>Registros en el estándar</h4></div>" + tabla([["Hogar", "Región", "Tratamiento", "Integrantes"]].concat(regs.map(function (r) {
          return [celda(r.cod, r.crudo[0]) + (r.apartado && e.rep[r.cod] ? "<small>Apartado</small>" : ""), celda(r.region, r.crudo[1]), celda(r.trata, r.crudo[2]), celda(r.n, r.crudo[3])]; })), "nuc__apila")
        + "<p class=\"pie\">Columnas emparejadas: " + f.columnas.map(function (c, i) { return "\"" + c + "\" con " + ["hogar", "región", "tratamiento", "integrantes"][i]; }).join(", ") + ".</p></div>"
        + "<div><div class=\"nuc__tit nuc__tit--fila\"><h4>Equivalencias</h4>" + (conProp ? boton("aceptar", conProp === 1 ? "Aceptar 1 propuesta" : "Aceptar " + conProp + " propuestas", "boton--principal") : "") + "</div>"
        + (li.length ? "<ul class=\"nuc__dec\">" + li.join("") + "</ul>" : "<p class=\"nuc__ant\">Esta fuente ya llega en el estándar, porque usa el formulario.</p>") + "</div></div>";
    },
    cifra: function () {
      var r = calcular(e); if (!r) return "<h3>" + esc(e.nombre) + "</h3><p class=\"nuc__aviso\">Sin cifra. Falta elegir en la ficha las respuestas que suman.</p>";
      if (e.cruces.indexOf(cruce) < 0) cruce = e.cruces[0] || "";
      var ops = [["region", "Región"], ["tamano", "Tamaño del hogar"]].filter(function (o) { return e.cruces.indexOf(o[0]) >= 0; });
      return "<div class=\"nuc__dos\"><div><h3>" + esc(e.nombre) + "</h3><div class=\"nuc__cifra\"><strong class=\"num\">" + pc(r.cifra) + "</strong><p>" + r.si + " de " + hog(r.conDato) + " con dato</p></div>"
        + "<div class=\"nuc__rango\" role=\"img\" aria-label=\"Cifra " + pc(r.cifra) + ", entre " + pc(r.min) + " y " + pc(r.max) + "\"><i style=\"left:" + r.min + "%;width:" + (r.max - r.min) + "%\"></i><b style=\"left:" + r.cifra + "%\"></b><span style=\"left:0\">0 %</span><span style=\"right:0\">100 %</span></div>"
        + "<p>" + (r.pend ? hog(r.pend) + " por revisar. Según cómo se " + (r.pend === 1 ? "resuelva" : "resuelvan") + ", la cifra quedaría entre " + pc(r.min) + " y " + pc(r.max) + "." : "Ningún hogar por revisar.") + (avance(e).faltan.length ? " " + avance(e).faltan.length + " hogares previstos no tienen registro y no entran en ese rango." : "") + "</p>"
        + "<p class=\"nuc__frase\">" + cuenta(e) + ": " + r.si + " ÷ " + r.conDato + " × 100 = " + pc(r.cifra) + "</p></div><div><div class=\"nuc__tit\"><h3>Cruce</h3>" + (ops.length > 1 ? segm("cruce", ops, cruce, "Cruce") : "") + "</div>"
        + (cruce ? tabla([[cruce === "region" ? "Región" : "Integrantes", "Suman", "Con dato", "Por revisar", "Cifra"]].concat(cruzar(e, cruce).map(function (x) { return [x.nombre, x.c.si, x.c.conDato, x.c.pend, pc(x.c.cifra)]; })), "nuc__cruce", 1) + "<p class=\"pie\" style=\"margin:0\">Con bases tan pequeñas, los porcentajes por grupo solo muestran el funcionamiento.</p>" : "<p class=\"nuc__ant\">La ficha no tiene cruces.</p>") + "</div></div>"
        + (function () {
          var ef = efectos(e);
          return "<h3>Efecto de cada decisión en la cifra</h3>" + (ef.length ? tabla([["Decisión", "Valor elegido", "Cifra con otra respuesta"]].concat(ef.map(function (x) {
            return [esc(x.nombre), x.valor, x.min == null ? "No cambia" : pc(x.min) + (x.max - x.min > .05 ? " a " + pc(x.max) : "")];
          })), "nuc__apila") : "<p class=\"nuc__ant\">Todavía no hay decisiones tomadas en Fuentes.</p>");
        })();
    },
    comparacion: function () {
      var x = comparar(e); if (!x) return "<h3>Comparación</h3><p class=\"nuc__aviso\">Sin cifra. Falta elegir en la ficha las respuestas que suman.</p>";
      var c = function (y) { return "<b>" + pc(y.cifra) + "</b><small>" + y.si + " de " + y.conDato + ", " + y.pend + " por revisar</small>"; };
      var k = function (y) { return "<b>" + pts(y.v) + "</b><small>Entre " + pts(y.min) + " y " + pts(y.max) + "</small>"; };
      return "<div class=\"nuc__tit\"><h3>Línea base y cierre, con grupo de comparación</h3>" + segm("cierre", [["igual", "Mismo formulario"], ["otro", "Cierre sin la opción \"Filtra\""]], e.cierreIgual ? "igual" : "otro", "Formulario del cierre") + "</div>"
        + tabla([["Grupo", "Línea base", "Cierre", "Cambio en puntos"], ["Con intervención", c(x.base.con), c(x.cierre.con), k(x.con)], ["De comparación", c(x.base.sin), c(x.cierre.sin), k(x.sin)]], "nuc__apila")
        + "<div class=\"nuc__dos\"><div><h3>Diferencia de los cambios</h3><div class=\"nuc__cifra\"><strong class=\"num\">" + pts(x.dif.v) + "</strong><p>puntos porcentuales</p></div><p>" + (x.dif.min > .049 || x.dif.max < -.049 ? "Conserva el signo" : x.dif.min < -.049 && x.dif.max > .049 ? "Puede cambiar de signo" : "Puede llegar a cero") + " según cómo se resuelvan los datos por revisar: entre " + pts(x.dif.min) + " y " + pts(x.dif.max) + ".</p></div>"
        + "<div><h3>Comparabilidad</h3><p>" + (e.cierreIgual ? "La pregunta, las opciones y la cuenta son las mismas en las dos mediciones." : "<span class=\"nuc__rev\"><svg class=\"ico\"><use href=\"#i-inc\"/></svg>No comparable en \"Filtra\"</span><br>El cierre no tiene esa opción. Los hogares que filtran quedan por revisar y el rango se amplía.") + "</p><p class=\"nuc__ant\">El rango no incluye el error de muestreo. Atribuir la diferencia a la intervención depende del diseño del estudio, y esa prueba se hace en Stata, R u otro programa con la base entregada.</p></div></div>";
    },
    entregas: function () {
      var t = entregas(e), n = { ficha: "Ficha del indicador", base: "Base", libro: "Libro de códigos", equivalencias: "Equivalencias", calculo: "Cálculo" };
      return "<div class=\"nuc__tit\">" + segm("hoja", Object.keys(n).map(function (k) { return [k, n[k]]; }), hoja, "Entregas") + descarga("bajar-entrega", "Descargar Excel") + "</div>"
        + tabla([t[hoja][0].map(esc)].concat(t[hoja].slice(1).map(function (f) { return f.map(function (c) { return c === "Por revisar" ? REV : c && c.f ? (c.v == null ? "Sin dato" : (Math.round(c.v * 10) / 10)) + "<small><code>" + esc(c.f.replace(/\$/g, "")) + "</code></small>" : esc(c); }); })), hoja === "base" ? "" : "nuc__apila") + "<p class=\"pie\" style=\"margin:0\">El Excel incluye también el formulario, sus opciones y el efecto de cada decisión. Las fórmulas del cálculo leen la hoja \"base\".</p>";
    }
  };
  function pintarPie() {
    var r = calcular(e), u = pila[pila.length - 1];
    pie.innerHTML = (paso === "comparacion" ? "<p>160 hogares inventados, 40 por grupo y medición</p>" : paso === "cifra" ? "<p>" + hog(base(e).length) + " de " + activas(e).length + " fuentes</p>" : "<strong class=\"num\">" + (r ? pc(r.cifra) : "Sin cifra") + "</strong><p>" + (r ? r.si + " de " + hog(r.conDato) + " con dato." + (r.pend ? " " + r.pend + " por revisar: entre " + pc(r.min) + " y " + pc(r.max) + "." : " Ninguno por revisar.") : "Falta elegir las respuestas que suman.") + "</p>")
      + (u ? boton("deshacer", "<svg class=\"ico\"><use href=\"#i-deshacer\"/></svg>Deshacer", "", " title=\"" + esc(u.texto) + "\"") : "");
  }
  function pintarPasos() {
    var n = activas(e).reduce(function (s, f) { return s + sinDecidir(e, f); }, 0);
    pasos.innerHTML = PASOS.map(function (p, i) { return "<button type=\"button\" data-paso=\"" + p[0] + "\" aria-pressed=\"" + (p[0] === paso) + "\"><small>" + (i + 1) + "</small>" + p[1] + (p[0] === "fuentes" && n ? "<em aria-label=\"" + n + " por decidir\">" + n + "</em>" : "") + "</button>"; }).join("");
  }
  // Se vuelve a dibujar todo y el foco regresa al mismo control
  function pintar() {
    var a = document.activeElement, s = null;
    if (a && raiz.contains(a)) { if (a.id) s = "#" + a.id; else ["data-paso", "data-eq", "data-rep", "data-g", "data-s", "data-ac"].some(function (k) { if (!a.hasAttribute(k)) return false; s = "[" + k + "=\"" + a.getAttribute(k) + "\"]" + (k === "data-s" ? "[data-v=\"" + a.getAttribute("data-v") + "\"]" : k === "data-g" ? "[value=\"" + a.value + "\"]" : ""); return true; }); }
    pintarPasos(); cuerpo.innerHTML = DIBUJO[paso](); pintarPie();
    if (s) { var b = raiz.querySelector(s) || pasos.querySelector("[aria-pressed=true]"); b.focus({ preventScroll: true }); }
  }
  raiz.addEventListener("click", function (ev) {
    var b = ev.target.closest("button"); if (!b) return;
    if (b.hasAttribute("data-paso")) { paso = b.getAttribute("data-paso"); return pintar(); }
    if (b.hasAttribute("data-s")) { var v = b.getAttribute("data-v"); if (b.getAttribute("data-s") === "cierre") { if ((v === "igual") !== e.cierreIgual) cambiar("Formulario del cierre cambiado", function () { e.cierreIgual = v === "igual"; }); return; } ({ vistaF: function () { vistaF = v; }, fuente: function () { fuente = v; }, hoja: function () { hoja = v; }, cruce: function () { cruce = v; } })[b.getAttribute("data-s")](); return pintar(); }
    var ac = b.getAttribute("data-ac");
    if (ac === "deshacer") { var u = pila.pop(); if (u) { e = JSON.parse(u.e); if (e.fuentes.indexOf(fuente) < 0) fuente = "zonal"; pintar(); } }
    else if (ac === "otra") cambiar("Fuente cargada", function () { e.fuentes.push("lista"); fuente = "lista"; });
    else if (ac === "aceptar") { var f = FUENTES.filter(function (x) { return x.id === fuente; })[0]; cambiar("Propuestas aceptadas", function () { decisiones(e, f).forEach(function (d) { if (!d.valor && d.prop) e.eq[d.k] = d.prop; }); repetidos(e, f).forEach(function (r) { if (!r.valor) e.rep[r.cod] = "kobo"; }); }); }
    else if (ac === "bajar-form") { var x = xlsform(e); guardar("xlsform-linea-base.xlsx", libroXlsx([["survey", x.survey], ["choices", x.choices], ["settings", x.settings]])); }
    else if (ac === "bajar-entrega") { var t = entregas(e); guardar("entrega-linea-base.xlsx", libroXlsx([["ficha", t.ficha], ["base", t.base], ["libro_de_codigos", t.libro], ["equivalencias", t.equivalencias], ["formulario", t.formulario], ["opciones", t.opciones], ["calculo", t.calculo], ["efecto_decisiones", t.efecto]])); }
  });
  raiz.addEventListener("change", function (ev) {
    var c = ev.target, poner = function (a, v, si) { var i = a.indexOf(v); if (si && i < 0) a.push(v); if (!si && i >= 0) a.splice(i, 1); };
    if (c.id === "nuc-nombre") { if (c.value !== e.nombre) cambiar("Nombre cambiado", function () { e.nombre = c.value; }); }
    else if (c.id === "nuc-origen") cambiar("Origen de la definición cambiado", function () { e.origen = c.value; });
    else if (c.hasAttribute("data-g")) cambiar("Ficha cambiada", function () { var g = c.getAttribute("data-g"); poner(e[g], c.value, c.checked); if (g === "cuentan") e.cuentan.sort(function (a, b) { return TRATA.indexOf(a) - TRATA.indexOf(b); }); });
    else if (c.hasAttribute("data-eq")) cambiar("Equivalencia cambiada", function () { var k = c.getAttribute("data-eq"); if (c.value) e.eq[k] = c.value; else delete e.eq[k]; });
    else if (c.hasAttribute("data-rep")) cambiar("Registro repetido resuelto", function () { var k = c.getAttribute("data-rep"); if (c.value) e.rep[k] = c.value; else delete e.rep[k]; });
  });
  function decir(t) { var p = pie.querySelector("p"); if (p) p.textContent = t; }
  if (window.claude && window.claude.use) window.claude.use("downloads").then(function (d) {
    if (!d) return;
    guardar = function (n, datos) { d.save({ filename: n, data: datos }).then(function () { decir("Archivo entregado: " + n); }, function (er) { decir(er && er.code === "declined" ? "Descarga cancelada" : "No se pudo descargar. La vista previa sigue disponible"); }); };
    pintar();
  }, function () {});
  else guardar = function (n, datos) { var a = document.createElement("a"), u = URL.createObjectURL(new Blob([datos])); a.href = u; a.download = n; a.click(); setTimeout(function () { URL.revokeObjectURL(u); }, 5000); };
  pintar();
})(typeof globalThis !== "undefined" ? globalThis : this);
