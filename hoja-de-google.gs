// Recibe los resultados del juego y los guarda en tu Hoja de Google.
// Instrucciones en README.md (sección "Resultados en Hoja de Google").
function doPost(e) {
  var hoja = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Resultados')
          || SpreadsheetApp.getActiveSpreadsheet().insertSheet('Resultados');
  if (hoja.getLastRow() === 0) {
    hoja.appendRow(['Recibido', 'Nivel', 'Nombre', 'Sección', 'Puntos', 'Máximo', 'Habilidades (%)', 'Fecha en el juego', 'Código']);
    hoja.getRange(1, 1, 1, 9).setFontWeight('bold');
  }
  var d = JSON.parse(e.postData.contents);
  hoja.appendRow([new Date(), d.nivel, d.nombre, d.seccion, d.puntos, d.maximo, d.habilidades, d.fecha, d.codigo]);
  return ContentService.createTextOutput('ok');
}
