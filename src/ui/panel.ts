const CSS = `
.ui-panel{position:fixed;inset:0;margin:auto;width:min(420px,calc(100vw - 24px));max-height:calc(100dvh - 24px);box-sizing:border-box;padding:24px;overflow-y:auto;border:1px solid #fff3;border-radius:12px;background:#172738;color:#fff;font:14px/1.4 system-ui,sans-serif}
.ui-panel header{display:flex;justify-content:space-between;align-items:center;gap:12px}
.ui-panel h2{margin:0;font-size:18px}
.ui-panel fieldset{margin:20px 0 0;padding:8px 18px 18px;border:1px solid #fff3;border-radius:8px}
.ui-panel label{display:block;margin-top:16px}
.ui-panel input[type=range]{display:block;width:100%;margin:10px 0 0}
.ui-panel input[type=checkbox]{margin:0 8px 0 0}
.ui-panel button{margin-top:16px;padding:8px 14px;border:1px solid #fff4;border-radius:6px;background:#ffffff14;color:#fff;font:inherit;cursor:pointer}
.ui-panel header button{margin:0}
`;

function crear<K extends keyof HTMLElementTagNameMap>(tag: K, texto = "") {
  const nodo = document.createElement(tag);
  nodo.textContent = texto;
  return nodo;
}

export interface Seccion {
  casilla(texto: string, valor: boolean, alCambiar: (v: boolean) => void): void;
  deslizador(op: {
    texto: string; min: number; max: number; paso?: number; valor: number;
    formato?: (v: number) => string; alCambiar: (v: number) => void;
  }): void;
  boton(texto: string, alClic: () => void): void;
}

export function crearPanel(titulo: string) {
  if (!document.querySelector("#ui-panel-css")) {
    const estilo = crear("style", CSS);
    estilo.id = "ui-panel-css";
    document.head.append(estilo);
  }
  const dialogo = crear("dialog");
  dialogo.className = "ui-panel";
  const cab = crear("header");
  const cerrar = crear("button", "Cerrar");
  cerrar.onclick = () => dialogo.close();
  cab.append(crear("h2", titulo), cerrar);
  dialogo.append(cab);
  document.body.append(dialogo);

  function seccion(nombre: string): Seccion {
    const caja = crear("fieldset");
    caja.append(crear("legend", nombre));
    dialogo.append(caja);
    return {
      casilla(texto, valor, alCambiar) {
        const etiqueta = crear("label");
        const input = crear("input");
        input.type = "checkbox";
        input.checked = valor;
        input.onchange = () => alCambiar(input.checked);
        etiqueta.append(input, texto);
        caja.append(etiqueta);
      },
      deslizador({ texto, min, max, paso = 1, valor, formato = String, alCambiar }) {
        const etiqueta = crear("label");
        const nombreValor = crear("span");
        const input = crear("input");
        input.type = "range";
        input.min = String(min);
        input.max = String(max);
        input.step = String(paso);
        input.value = String(valor);
        const pintar = () => (nombreValor.textContent = `${texto}: ${formato(Number(input.value))}`);
        input.oninput = () => { pintar(); alCambiar(Number(input.value)); };
        pintar();
        etiqueta.append(nombreValor, input);
        caja.append(etiqueta);
      },
      boton(texto, alClic) {
        const b = crear("button", texto);
        b.onclick = alClic;
        caja.append(b);
      },
    };
  }

  return {
    seccion,
    abrir: () => dialogo.showModal(),
    cerrar: () => dialogo.close(),
  };
}
