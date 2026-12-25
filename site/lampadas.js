// Lâmpadas que os módulos penduram (x leste, y norte, z altura); o modo noite (noite.js) acende. Arquivo à parte e sem
// dependências: as zonas importam o centro.js, e mexer no noite.js não pode deixar as versões leves delas velhas.
export const lampadas = [];
export const lampadaEm = (x, y, z) => { lampadas.push([x, y, z]); };
