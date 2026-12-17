# OpenWorld3D

Explora un mundo 3D con tus amigos desde el navegador. Elige tu apodo, ponte un sombrero y sal a recorrer la ciudad con tu Bloquito.

**[Jugar OpenWorld3D](https://dalingyt.github.io/openworld3d/)**

[Ver novedades e historial de cambios](CHANGELOG.md)

## Cómo jugar

Al abrir el juego, elige **Iniciar sesión** o **Crear cuenta**. Los usuarios tienen entre 3 y 20 letras, números o guiones bajos; las contraseñas deben tener al menos 8 caracteres. Al registrarte recibirás un ID `OW-…`, que también aparece junto a tu nombre en **Jugadores**. Las contraseñas se guardan como hashes con sal en el servidor.

En desarrollo local, el servidor guarda las cuentas en `server/data/accounts.json`. Para producción en Render, conecta Supabase para que las cuentas sobrevivan reinicios y suspensiones: crea un proyecto, ejecuta `server/supabase-schema.sql` en el SQL Editor y configura `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` como variables secretas del servicio Render. Usa la clave de servidor solo en Render; no la pongas en GitHub Pages ni en el navegador. Sin esas variables, el servidor usa el archivo local, que se borra cuando el servicio gratuito de Render se reinicia, suspende o redespliega. El plan gratuito de Supabase puede pausar proyectos con poca actividad durante 7 días; se pueden reanudar desde su panel.

La cuenta propietaria se identifica mediante `OWNER_ACCOUNT_ID` (valor predeterminado de esta instalación: `OW-B8A8EF54B3F7`). En el juego, el propietario tiene acceso al panel de administrador y puede restablecer contraseñas mediante el ID de cuenta `OW-…`; el servidor invalida las sesiones de la cuenta restablecida. La opción **Mantener sesión iniciada** guarda en este navegador un token firmado por 30 días, nunca la contraseña; cambiar la contraseña invalida los tokens anteriores.

- **En PC**, usa `WASD` para moverte, `Shift` para correr y `Espacio` para saltar. Pulsa `T` para cambiar de cámara y `C` para abrir el chat.
- **En móvil**, usa el joystick para moverte y arrastra el escenario para mirar. Toca los botones en pantalla para correr, saltar o cambiar de cámara.
- Pulsa **Sacar carro**, acércate y usa `E` o **Subir al carro**. Maneja con `W` para acelerar, `S` para reversa y `A`/`D` para girar. En móvil, usa los dos ejes del joystick.
- En **Tienda** puedes elegir un sombrero gratis. En el chat, prueba **¡Fiesta!** para lanzar confeti.

El paisaje incluye árboles y rocas. Descubre las zonas por su nombre y abre **Jugadores** para ver quién está en la partida.

En **Tienda** también puedes cambiar el color de tu personaje. Usa **Espacio** o **Saltar** para saltar con el carro. Abre **Expresiones faciales** para cambiar la cara de tu avatar; las reacciones del chat siguen apareciendo sobre el personaje. Cerca del punto de aparición encontrarás una máquina **Arcade** con un juego de reflejos y récord guardado en tu dispositivo.

Los carros tienen aceleración progresiva, inercia y derrape en curvas rápidas. Pulsa la dirección opuesta para frenar antes de ir en reversa. Conservan el impulso al saltar y caen al salir de un borde.

En **Configuración → Audio** puedes ajustar la música y los efectos por separado o silenciar el juego. El audio empieza tras tocar o hacer clic y se pausa cuando ocultas la pestaña.

En **Configuración** puedes desactivar las texturas. Al conectar un mando, pulsa un botón para que el navegador lo detecte y elige **Xbox**, **Nintendo**, **PlayStation** o **Genérico**. El stick izquierdo mueve, el derecho gira la cámara y el menú muestra los botones correspondientes. Si el navegador no reconoce el mapa del mando, sigue la configuración guiada de botones y sticks.

Busca **Gubo Tiendini** cerca de la entrada de la ciudad para abrir la tienda de sombreros y colores. Los carros se inclinan automáticamente siguiendo el impulso de la pendiente y la trayectoria del salto. No hay piruetas por teclas ni saltos automáticos para enderezarse.

Abre **Vida** para ver tus **GuboCoins**, comprar una casa y enviar o aceptar solicitudes de amistad. Recibes 100 monedas al entrar y 5 por minuto conectado; una casa cuesta 80. Tus amigos aceptados pueden visitar tu casa. Monedas, casas y amistades se reinician al salir o reconectarte.
`Espacio` o **Saltar** dos veces permite un doble salto, tanto a pie como en carro. Al conducir, mantén **Shift**, el botón **Nitro** o el botón de correr del mando para usar nitro (3 segundos de carga; recarga en 6 segundos). El selector **Velocidad** ofrece Paseo, Normal, Deportivo y Extremo. Extremo supera los 200 km/h en terreno plano sin nitro y tiene frenos reforzados. El contador de FPS aparece en una esquina.

En el selector junto a **Sacar carro**, elige **Taxi · 4 plazas** para sacar un taxi amarillo. El dueño conduce y otros tres jugadores pueden subir con **E** o **Subir al carro**. Cada pasajero puede bajarse por su cuenta; solo el conductor controla velocidad, nitro y saltos. El indicador del taxi muestra cuántas plazas están ocupadas.

**Modo Inquientante** es el modo más rápido: supera los 300 km/h en terreno plano al usar nitro, con frenos reforzados. También está disponible en el taxi.

Elige **Barco** en el selector y acércate a la orilla para sacarlo en agua libre. Se maneja con los mismos controles y se detiene ante tierra firme. El modo **Muerte** añade más velocidad y nitro a carros y taxis. El chat libre y los anuncios tienen un filtro de palabras del servidor; los mensajes detectados aparecen como «[Mensaje filtrado]».

El **Barco · 4 plazas** admite conductor y tres pasajeros. Pulsa **T** o el botón de cámara para conducir en primera o tercera persona. **Muerte** solo aparece para administradores. Tres mensajes filtrados en dos minutos provocan un veto temporal de diez minutos. Las nuevas versiones muestran un aviso para actualizar cuando tú decidas.

En primera persona puedes ver el capó, el tablero y el volante. Abre **Ocupantes** para ver quién viaja contigo; el conductor puede bajar pasajeros. Los apodos también pasan por el filtro al entrar o renombrarse.

Los ocupantes se ven sentados en sus asientos, con sus colores y sombreros, tanto en carros y taxis como en barcos. En primera persona se oculta solo tu propio personaje para no tapar la vista.

## GuboPhone y vida en la ciudad

Abre **Teléfono** para comprar comida, ropa, alerones y stickers, o usar los emotes **Saludar**, **Bailar** y **Celebrar**. Estas compras también están en la tienda. Las compras y las tres barras (hambre, energía y diversión) duran esta sesión.

Con menos de **15% de energía** debes descansar: puedes caminar, pero no correr, saltar ni subir a vehículos. Compra una casa en **Casas y amigos**, entra y usa **Dormir en mi casa · 1 minuto**. Solo puedes dormir en tu propia casa. Dormir tarda 60 segundos y recupera la energía. Comer recupera hambre; jugar y usar emotes aumenta la diversión.

En **Teléfono → Fútbol** elige equipos de **1 a 5 por lado**, incluso desiguales (por ejemplo, 2v1, 3v2 o 5v3). Los equipos se forman automáticamente y empieza al llenarse. Acércate al balón y pulsa **F** o **Patear**. Dura 3 minutos o hasta 5 goles: el equipo ganador recibe 20 GC y el resto 5 GC.

La ciudad tiene vecinos con consejos, bancos y farolas. Acércate a un banco y pulsa **E** (o toca **Sentarse**) para sentarte; usa **Levantarse** o salta para volver a moverte. Puedes encontrar animales y explorar bosque, dunas y tundra. Las casas son un 40% más anchas y profundas, con muebles sencillos; los carros giran un 35% más rápido.

En **Configuración → Tamaño de controles → Escala de interfaz**, ajusta todos los menús y controles de **×0.25 a ×1.50**. En móviles comienza en ×0.75; el ajuste queda guardado en ese dispositivo. El joystick y el chat mantienen sus ajustes individuales.

**GuboPhone** tiene una pantalla de inicio con iconos de aplicaciones. Usa **Inicio** para volver y **Cerrar teléfono** para seguir jugando. Durante la espera o el partido, **Salir del fútbol** aparece directamente en los controles del juego.

También puedes leer el historial desde el botón **Novedades** dentro del juego.
