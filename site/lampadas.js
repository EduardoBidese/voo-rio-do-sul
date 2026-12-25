// Lâmpadas que os módulos penduram (x leste, y norte, z altura); o modo noite (noite.js) acende. Arquivo à parte e sem
// dependências: as zonas importam o centro.js, e mexer no noite.js não pode deixar as versões leves delas velhas.
export const lampadas = [];
const vistas = new Set();   // a zona que entra de novo não repete a lâmpada
export const lampadaEm = (x, y, z) => { const k = Math.round(x * 2) + ',' + Math.round(y * 2) + ',' + Math.round(z); if (!vistas.has(k)) { vistas.add(k); lampadas.push([x, y, z]); } };
