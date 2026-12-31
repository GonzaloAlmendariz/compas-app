// Una foto o un mapa del equipo, reducido y sin los datos que guarda la cámara (fecha, ubicación, equipo): al dibujarla otra vez no pasan.
const LADO = 1400, PESO = 260000; // px del lado mayor y caracteres en base64: se lee bien a 17 cm y seis caben en el navegador
export async function leerFoto(archivo) {
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const w = img.naturalWidth || LADO, h = img.naturalHeight || LADO, c = document.createElement("canvas"), x = c.getContext("2d");
    let lado = LADO, calidad = 0.86, datos = "";
    do {
      const k = Math.min(1, lado / Math.max(w, h)); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
      x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); // lo transparente de un mapa queda blanco
      datos = c.toDataURL("image/jpeg", calidad).split(",")[1];
      if (calidad > 0.6) calidad -= 0.1; else lado = Math.round(lado * 0.85);
    } while (datos.length > PESO && lado > 500);
    return { datos, ancho: c.width, alto: c.height };
  } finally { URL.revokeObjectURL(url); }
}
