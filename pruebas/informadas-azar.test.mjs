// Estudios al azar: las causas de un cambio suman la diferencia, y una entrega da las mismas cifras que cargar la hoja directamente.
import assert from "node:assert/strict";
import { test } from "node:test";
import { revisarEstudio } from "../src/datos/almacen.js";
import { encargoDe, entregaDe, leerEntrega, paraPagina, unirEntregas } from "../src/dominio/medicion/encargo.js";
import { conIndicador } from "../src/dominio/medicion/estandar.js";
import { calcular, efectoFuentes, medicionesConDatos } from "../src/dominio/medicion/indicador.js";
import { contraste, registrarCifras } from "../src/dominio/medicion/informadas.js";
import { ordenar, revision } from "../src/dominio/medicion/ordenar.js";
import { agregarPedido } from "../src/dominio/medicion/pedidos.js";
import { ESTUDIO_EJEMPLO as E } from "../src/ejemplo/estudio.js";

test("al azar: causas de un cambio y entregas frente a la carga directa", (t) => {
const falla = (...x) => t.diagnostic(JSON.stringify(x).slice(0, 600));
let s=11;const r=()=>(s=(s*16807)%2147483647)/2147483647,el=(l)=>l[Math.floor(r()*l.length)];
const V={h_region:["Ribera","Rivera","Ladera","Meseta","","x"],h_integrantes:["3","5","0","tres","",25],h_tratamiento:["Hierve","hervida","Clora","cloro","No trata","","S/D","1"],h_minutos:["3","1","","90"],h_recipiente:["Con tapa","tapa","Sin tapa",""],h_litros:["60","2","","400","1 000"]};
const F=(id,m)=>{const base=E.fuentes[0],cs=Object.keys(V).filter(()=>r()<.85);return{...base,id,nombre:id,archivo:id+".csv",medicion:m,transcripcion:undefined,fijos:{},columnas:Object.fromEntries(["h_codigo",...cs].map(c=>[c,c])),preguntas:{},sinOpciones:{},filas:Array.from({length:3+Math.floor(r()*12)},()=>Object.fromEntries([["h_codigo",r()<.08?el(["","H-1","zz"]):"H-"+String(1+Math.floor(r()*20)).padStart(3,"0")],...cs.map(c=>[c,String(el(V[c]))])]))}};
const decidir=(e,p)=>{const o=ordenar(e),v=revision(e,o),val={...e.valores},rep={...e.repetidos};for(const l of v.pendientes)if(r()<p){const x=l.variable;val[l.clave]={valor:r()<.3?null:x.opciones?el(x.opciones).valor:x.clase==="codigo"?"H-0"+(10+Math.floor(r()*10)):el([1,4,9]),autor:"a",fecha:"2026-01-01",motivo:""}}for(const g of v.repetidos)if(r()<p)rep[g.clave]={registro:el(g.registros).id,autor:"a",fecha:"2026-01-01",motivo:""};return{...e,valores:val,repetidos:rep}};
const quitar=(o,p)=>Object.fromEntries(Object.entries(o).filter(()=>r()>p));let casos=0,mov=0,mal=0,fuentesVistas=0;const cif=(e,o=ordenar(e))=>medicionesConDatos(e).flatMap(m=>e.indicadores.map(i=>{const w=conIndicador(e,i.id);const c=calcular(w,o,m.id);return [m.id,i.id,c.cifra,c.minimo,c.maximo,c.total]}));
for(let k=0;k<80;k++){
 let e={...E,semilla:"z"+k,ejemplo:false,informadas:[],valores:{},repetidos:{},pedidos:[],fuentes:Array.from({length:1+Math.floor(r()*3)},(_,j)=>F("f"+j,el(["base","cierre"])))};e=decidir(e,.5);
 const x=registrarCifras(e,ordenar(e),{documento:"d",autor:"a",fecha:"2026-01-01"}).informadas[0];
 let y={...e,valores:quitar(e.valores,r()*.3),repetidos:quitar(e.repetidos,r()*.3)};if(r()<.5)y={...y,fuentes:[...y.fuentes,F("n",el(["base","cierre"]))]};if(r()<.3)y={...y,fuentes:y.fuentes.map((f,j)=>j?f:{...f,filas:f.filas.slice(1)})};if(r()<.2&&y.fuentes.length>1)y={...y,fuentes:y.fuentes.slice(1)};if(r()<.3)y={...y,indicadores:y.indicadores.map(i=>i.tipo==="porcentaje"&&i.cond[0].vals?{...i,cond:[{...i.cond[0],vals:[i.cond[0].vals[0]]},...i.cond.slice(1)]}:i)};y=decidir(y,.4);
 const o=ordenar(y);for(const f of contraste(y,o,x).filas){casos++;const w=calcular(conIndicador(y,f.indicador),o,f.medicion).cifra;if(f.hoy!==w){mal++;falla("hoy",k,f)}if(f.hoy!==null){const t=f.causas.reduce((a,c)=>a+c.mueve,0);if(Math.abs(t-f.cambio)>1e-6){mal++;falla("suma",k,f)}if(f.cambio)mov++}}
 // cada fuente fuera, y cada una sola, frente a ordenar el estudio completo con esa selección
 for(const m of medicionesConDatos(y))for(const i of y.indicadores){const w=conIndicador(y,i.id),q=(c)=>[c.cifra,c.minimo,c.maximo,c.total,c.conDato].map(v=>v===null?null:+v.toFixed(6)).join();for(const x of efectoFuentes(w,o,m.id)){fuentesVistas++;const sin={...w,fuentes:w.fuentes.filter(f=>f.id!==x.fuente.id)},sola={...w,fuentes:[x.fuente]};if(q(calcular(sin,ordenar(sin),m.id))!==q(x.sin)){mal++;falla('sin',k,i.id,x.fuente.id,q(x.sin),q(calcular(sin,ordenar(sin),m.id)))}if(q(calcular(sola,ordenar(sola),m.id))!==q(x.propia)){mal++;falla('sola',k,i.id,q(x.propia),q(calcular(sola,ordenar(sola),m.id)))}}}
 // página de entrega frente a carga directa
 const conP={...e,...agregarPedido(e,{nombre:"P",responsable:"R",medicion:"cierre",limite:"",parte:null,indicadores:null})},p=conP.pedidos.at(-1),pag=revisarEstudio(structuredClone(encargoDe(conP,p))),g={...F(p.id,"cierre"),nombre:"P"};const hecho=decidir({...pag,fuentes:[g]},.6),env=JSON.parse(JSON.stringify(entregaDe(hecho,paraPagina(conP,null,p).estandar)));
 const l=leerEntrega(conP,env);if(l.error||l.cambio){mal++;falla("entrega",k,l.error,l.cambio);continue}const u=unirEntregas(conP,[{...l,otra:revisarEstudio(l.otra)}]);
 const directo={...conP,fuentes:[...conP.fuentes,g],valores:{...conP.valores,...hecho.valores},repetidos:{...hecho.repetidos,...conP.repetidos}};
 if(u.unidas.length){const a=JSON.stringify(cif({...conP,...u.cambio})),b=JSON.stringify(cif(directo));if(a!==b){mal++;falla("unir",k,a.slice(0,300),b.slice(0,300))}}else mov+=0;
}
assert.ok(casos > 200 && mov > 80 && fuentesVistas > 200); assert.equal(mal, 0);
});
