# Matemática en mi comunidad: Golfito

Juego educativo en 3D para **Matemática de 7.° año (MEP)**. Nivel 1: CTP de Golfito.

El estudiante, en el papel de Sofía, recibe una clase sobre π y el área del círculo, camina por Golfito buscando circunferencias y ayuda a la veterinaria del SINAC a calcular la presión de mordida del jaguar Namú.

- Habilidades 6 a 10 de Geometría (circunferencia, área del círculo, figuras compuestas, resolución de problemas, identificación de circunferencias).
- Funciona en Chrome de computadora y celular. Después de abrirlo una vez, funciona sin internet.
- En celulares que no tienen gráficos 3D (WebGL), el juego usa solo un **modo ilustrado** con la misma historia y preguntas.
- Al final muestra un código de resultados y, si está configurado, envía los resultados a una Hoja de Google.

## Resultados en Hoja de Google

1. Crea una Hoja de Google nueva.
2. Menú **Extensiones → Apps Script**. Borra lo que aparece y pega el contenido de `hoja-de-google.gs`. Guarda.
3. **Implementar → Nueva implementación → Tipo: Aplicación web**.
   - Ejecutar como: **Yo**.
   - Quién tiene acceso: **Cualquier usuario**.
4. Copia la URL que termina en `/exec` y pégala en `game.js`, en la línea `const SHEET_URL = '';`.

Si un estudiante juega sin internet, sus resultados se envían solos cuando vuelve la conexión. El código de resultados siempre sirve como respaldo.

## Archivos

- `index.html`: pantalla e interfaz.
- `game.js`: escenas 3D, diálogos, preguntas y resultados. Se edita directo, no hay que compilar nada.
- `three.module.min.js`: motor 3D (Three.js, licencia MIT).
- `sw.js` y `manifest.json`: modo sin internet e instalación en el celular.
