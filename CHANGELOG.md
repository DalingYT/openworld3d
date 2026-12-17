# Historial de cambios

Novedades de OpenWorld3D para jugadores, de la más reciente a la más antigua.

## 2026-12-16

### Administración de cuentas
- El propietario tiene acceso permanente al panel de administrador mediante su ID de cuenta.
- El panel permite restablecer contraseñas por ID y cierra las sesiones de la cuenta afectada.
- Las cuentas pueden guardarse en Supabase para conservarse entre reinicios del servidor.
- Opción para mantener la sesión iniciada durante 30 días en el mismo navegador.

### Cuentas
- Pantalla inicial con **Iniciar sesión** y **Crear cuenta**.
- Usuarios únicos con ID `OW-…` y contraseña almacenada como hash con sal.
- El nombre de usuario identifica al jugador en la partida; el ID aparece en la lista de jugadores.
- Cuentas guardadas en el servidor mediante un archivo configurable con `ACCOUNT_STORE_PATH`.

## 2026-11-17

### Novedades dentro del juego
- Botón **Novedades** para consultar este historial sin salir de la partida.
- El historial incluido en cada actualización se genera desde este mismo archivo.

### GuboPhone y fútbol
- Nuevo diseño de teléfono con marco, reloj, pantalla de inicio e iconos de aplicaciones.
- Botones para volver a Inicio y cerrar el teléfono.
- **Salir del fútbol** directamente en los controles del juego, durante la espera y el partido.
- Arenas para todos los tamaños desde 1v1 hasta 5v5, incluidas combinaciones con equipos desiguales.
- Chat libre y velocidades extremas restauradas para la cuenta propietaria al iniciar sesión.
- Reacciones del chat con las expresiones PNG del paquete de emoticonos.
- Botón **Sentarse** al acercarse a los bancos de la ciudad; moverse permite levantarse.
- Botón **Patear** más grande y destacado en dispositivos móviles.

### Interfaz y controles
- Escala de interfaz configurable entre **×0.25 y ×1.50**, guardada por dispositivo.
- Escala inicial **×0.75** en móviles.
- Menús limitados al tamaño de la pantalla y controles que se distribuyen en varias filas.
- Indicador del joystick ajustado a la escala de interfaz.

### Vida y personalización
- GuboPhone con acceso a vida, comida, ropa, taller, emotes, fútbol y exploración.
- Comida, ropa, alerones y stickers comprables con GuboCoins de la sesión.
- Barras de hambre, energía y diversión.
- Con menos del 15% de energía, puedes caminar pero necesitas descansar para correr, saltar o subir a vehículos.
- Descanso de **60 segundos**, disponible únicamente dentro de tu propia casa. Se retiró el descanso público.
- Emotes para saludar, bailar y celebrar.

### Fútbol multijugador
- Partidos **1v1, 2v2, 3v3, 4v4 y 5v5**, con equipos automáticos.
- Comienzo al llenarse los equipos; duración de 3 minutos o hasta 5 goles.
- Patea cerca del balón con **F** o el botón táctil.
- Recompensas: 20 GuboCoins para ganadores y 5 para los demás.

### Mundo y conducción
- NPCs sencillos con consejos y animales que recorren el entorno.
- Ambientes de bosque, dunas y tundra.
- Bancos, farolas y mejoras visuales en la ciudad.
- Casas un 40% más anchas y profundas, con muebles sencillos.
- Giro de carros un 35% más rápido.

Las monedas, compras, casas y amistades siguen siendo por sesión.

## Funciones anteriores

Resumen de funciones existentes antes de este historial:

- Mundo procedural por chunks, montañas, playas y agua.
- Multijugador web con apodos, colores y sombreros.
- Controles de teclado, pantalla táctil y mandos; primera y tercera persona.
- Carros, taxis y barcos, vehículos de cuatro plazas, nitro y doble salto.
- Ocupantes visibles, cámara interior y controles de pasajeros.
- Chat con frases, reacciones y moderación de mensajes y apodos.
- Música, efectos, texturas opcionales, coordenadas y contador de FPS.
- Avisos de nuevas versiones y estado de actualización.
