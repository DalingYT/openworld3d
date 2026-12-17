import { notificar } from "./notificaciones";

export function avisarActualizacion(): void {
  notificar({
    titulo: "Hay una actualización",
    mensaje: "Recarga para instalarla; la partida se reiniciará.",
    duracion: 0,
    fija: true,
    botones: [
      { texto: "Actualizar", onClick: () => location.reload() },
      { texto: "Después" },
    ],
  });
}
