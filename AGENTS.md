# Kit de UI (carpeta `ui/`)

Reglas para Codex:
- Para menús de ajustes usa `crearPanel` de `ui/panel.ts`. No escribas HTML/CSS nuevo para eso.
- Para avisos usa `notificar` de `ui/notificaciones.ts`.
- Para el aviso de versión nueva llama `avisarActualizacion()` de `ui/aviso-actualizacion.ts`.
- No modifiques los archivos de `ui/` salvo que se pida.
- Cambia solo lo pedido. No reescribas otras partes del juego.

Ejemplo:
```ts
const panel = crearPanel("Configuración");
const audio = panel.seccion("Audio");
audio.casilla("Activar sonido", true, (v) => {});
audio.deslizador({ texto: "Música", min: 0, max: 100, valor: 100, formato: (v) => v + "%", alCambiar: (v) => {} });
panel.abrir();
```
