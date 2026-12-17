export type Tipo = "info" | "exito" | "aviso" | "error";

export interface Boton {
  texto: string;
  onClick?: () => void;
}

export interface Opciones {
  titulo: string;
  mensaje?: string;
  tipo?: Tipo;
  app?: string;
  /** Emoji, texto corto, o ruta/URL de una imagen (png, svg, ico...). */
  icono?: string;
  /** "corta" (5 s), "larga" (25 s) o milisegundos. 0 = no se cierra sola. */
  duracion?: "corta" | "larga" | number;
  botones?: Boton[];
  /** true = "ding" incluido, o ruta/URL de un audio. */
  sonido?: boolean | string;
  /** true = un clic fuera de los botones no hace nada. */
  fija?: boolean;
  onClick?: () => void;
}

const ICONOS: Record<Tipo, [string, string]> = {
  info: ["i", "#0078d4"],
  exito: ["✓", "#107c10"],
  aviso: ["!", "#c87f0a"],
  error: ["✕", "#c42b1c"],
};

const CSS = `
.wn-pila{position:fixed;right:16px;bottom:16px;z-index:2147483647;display:flex;flex-direction:column;gap:10px;width:min(360px,calc(100vw - 32px));font-family:"Segoe UI",system-ui,sans-serif}
.wn{background:#f3f3f3;color:#1b1b1b;border:1px solid #0001;border-radius:8px;box-shadow:0 8px 24px #0004;padding:12px 14px;animation:wn-entra .25s ease-out;cursor:pointer;overflow-wrap:anywhere}
.wn-ventana{width:min(420px,calc(100vw - 32px));box-sizing:border-box;padding:14px 18px 22px;border:1px solid #8884;border-radius:8px;box-shadow:0 16px 48px #0006;background:#f3f3f3;color:#1b1b1b;font-family:"Segoe UI",system-ui,sans-serif;overflow-wrap:anywhere}
@media(prefers-color-scheme:dark){.wn-ventana{background:#2b2b2b;color:#fff}}
.wn.sale{animation:wn-sale .2s ease-in forwards}
.wn-cab{display:flex;align-items:center;gap:8px;font-size:12px}
.wn-ico{width:16px;height:16px;border-radius:50%;color:#fff;display:grid;place-items:center;font-size:11px;font-weight:700}
.wn-x{margin-left:auto;background:none;border:0;color:inherit;cursor:pointer;font-size:14px}
.wn-titulo{font-weight:600;font-size:14px;margin-top:8px}
.wn-msg{font-size:14px;opacity:.75;margin-top:2px}
.wn-botones{display:flex;gap:8px;margin-top:12px}
.wn-botones button{flex:1;padding:6px;border-radius:4px;border:1px solid #0002;background:#fff;color:inherit;font:inherit;font-size:13px;cursor:pointer}
@media(prefers-color-scheme:dark){.wn{background:#2b2b2b;color:#fff;border-color:#fff2}.wn-botones button{background:#3a3a3a;border-color:#fff2}}
@keyframes wn-entra{from{transform:translateX(110%);opacity:0}}
@keyframes wn-sale{to{transform:translateX(110%);opacity:0}}
@media(prefers-reduced-motion:reduce){.wn{animation-duration:.01ms}}
`;

const MAXIMO = 4;
let pila: HTMLElement | null = null;

function obtenerPila(): HTMLElement {
  if (pila?.isConnected) return pila;
  const estilo = document.createElement("style");
  estilo.textContent = CSS;
  document.head.append(estilo);
  pila = document.createElement("div");
  pila.className = "wn-pila";
  pila.setAttribute("aria-live", "polite");
  document.body.append(pila);
  return pila;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, clase: string, texto = "") {
  const nodo = document.createElement(tag);
  nodo.className = clase;
  nodo.textContent = texto; // textContent evita inyección de HTML
  return nodo;
}

let audio: AudioContext | null = null;

function sonar(sonido: true | string): void {
  if (typeof sonido === "string") {
    new Audio(sonido).play().catch(() => {});
    return;
  }
  audio ??= new AudioContext();
  void audio.resume();
  const inicio = audio.currentTime;
  [880, 1320].forEach((frecuencia, i) => {
    const osc = audio!.createOscillator();
    const volumen = audio!.createGain();
    const t = inicio + i * 0.1;
    osc.frequency.value = frecuencia;
    volumen.gain.setValueAtTime(0.15, t);
    volumen.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    osc.connect(volumen).connect(audio!.destination);
    osc.start(t);
    osc.stop(t + 0.3);
  });
}

function abrirVentana(op: Opciones): void {
  const ventana = el("dialog", "wn-ventana");
  const cab = el("div", "wn-cab");
  const x = el("button", "wn-x", "✕");
  x.setAttribute("aria-label", "Cerrar");
  x.onclick = () => ventana.close();
  cab.append(el("span", "", op.app ?? document.title), x);
  ventana.append(cab, el("div", "wn-titulo", op.titulo), el("div", "wn-msg", op.mensaje ?? ""));
  ventana.onclose = () => ventana.remove();
  document.body.append(ventana);
  ventana.showModal();
}

/** Muestra una notificación y devuelve una función para cerrarla. */
export function notificar(op: Opciones): () => void {
  const contenedor = obtenerPila();
  const [simbolo, color] = ICONOS[op.tipo ?? "info"];
  const d = op.duracion ?? "corta";
  const duracion = d === "corta" ? 5000 : d === "larga" ? 25000 : d;

  const caja = el("div", "wn");
  const cab = el("div", "wn-cab");
  const icono = el("span", "wn-ico", simbolo);
  if (op.icono) {
    icono.style.background = "none";
    if (/^(https?:|data:image|\.{0,2}\/)|\.(png|jpe?g|gif|svg|webp|ico)$/i.test(op.icono)) {
      const img = el("img", "");
      img.src = op.icono;
      img.alt = "";
      img.width = img.height = 16;
      icono.textContent = "";
      icono.append(img);
    } else {
      icono.textContent = op.icono;
      icono.style.color = "inherit";
      icono.style.fontSize = "14px";
    }
  } else {
    icono.style.background = color;
  }
  const x = el("button", "wn-x", "✕");
  x.setAttribute("aria-label", "Cerrar");
  cab.append(icono, el("span", "", op.app ?? document.title), x);
  caja.append(cab, el("div", "wn-titulo", op.titulo));
  if (op.mensaje) caja.append(el("div", "wn-msg", op.mensaje));

  let timer: number | undefined;
  let cerrada = false;

  const cerrar = () => {
    if (cerrada) return;
    cerrada = true;
    clearTimeout(timer);
    caja.classList.add("sale");
    setTimeout(() => caja.remove(), 200);
  };
  const iniciar = () => {
    clearTimeout(timer);
    if (duracion > 0 && !cerrada) timer = window.setTimeout(cerrar, duracion);
  };

  if (op.botones?.length) {
    const fila = el("div", "wn-botones");
    for (const b of op.botones) {
      const boton = el("button", "", b.texto);
      boton.onclick = (e) => {
        e.stopPropagation();
        b.onClick?.();
        cerrar();
      };
      fila.append(boton);
    }
    caja.append(fila);
  }

  x.onclick = (e) => {
    e.stopPropagation();
    cerrar();
  };
  // Clic en toda la notificación: tu onClick, o si no hay, abre la ventana del mensaje
  caja.onclick = () => {
    if (op.fija) return;
    if (op.onClick) op.onClick();
    else abrirVentana(op);
    cerrar();
  };
  caja.onmouseenter = () => clearTimeout(timer); // pausa al pasar el mouse
  caja.onmouseleave = iniciar;

  contenedor.append(caja);
  if (op.sonido) sonar(op.sonido);
  const activas = contenedor.querySelectorAll(".wn:not(.sale)");
  if (activas.length > MAXIMO) activas[0].querySelector<HTMLButtonElement>(".wn-x")?.click();
  iniciar();
  return cerrar;
}
