// Capa táctil (Android/móvil). ESQUELETO: aún no implementada. Diseño completo y pasos pendientes en docs/ai/tactil.md.
// En PC no debe hacer nada (active = false). No acceder a window/location al cargar: las pruebas de Node cargan este archivo.
//
// Contrato ya preparado en G.Input (js/core/input.js):
//   input.touchMove  {x,y} analógico (≤1) del joystick izquierdo, o null  -> lo usa input.axis()
//   input.touchAim   {x,y} dirección unitaria del joystick derecho, o null -> input.updateWorldMouse(camera, player) lo convierte en el "cursor"
//   input.setKey(code,on) · input.pulse(code) · input.setButton(b,on)      -> simulan teclas / botón izquierdo
G.Touch = {
  active: false,                 // true tras el primer toque (o con ?touch)
  init(input, canvas, app) { /* TODO */ },
  update(dt, app) { /* TODO */ },
  draw(ctx, app, camera) { /* TODO */ },
};
