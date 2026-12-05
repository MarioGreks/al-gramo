# Paleta de color por proporción áurea

Especificación de las tareas `A3` y `A4` del [roadmap](roadmap.md). De un color base en HSB (tono H, saturación S, brillo B) salen cuatro colores.

| Rol | Fórmula | Ejemplo con `#00B2A9` (177°, 100 %, 70 %) | Uso |
|---|---|---|---|
| Principal | (H, S, B) | `#00B2A9` | Color de marca y elementos principales |
| Acento | (H − 137,5° mód. 360, S, B) | 39,5° → `#B27600` | Botones de acción y puntos de atención |
| Complementario | (H, S × 0,382, 81 %) | `#80CFCB` | Fondos secundarios y tarjetas |
| Contraste | (H, S, B × 0,382) | `#004541` | Texto, iconos y bordes |

Notas:
- El acento se puede ajustar de brillo. El material de partida muestra `#F29F00`, que es B = 95 %, no el 70 % de la fórmula.
- Si el brillo base ya supera el 81 %, el complementario se aclara hacia el blanco.

## Por decidir al empezar `A3`
- Color base (hoy el principal es el verde `#3F7D3A`).
- Ajuste de brillo del acento.
- Cómo se derivan el modo oscuro y los fondos, bordes y textos, que la fórmula no cubre.

## Requisito
El texto sobre cada fondo cumple contraste WCAG AA en modo claro y oscuro. Si la fórmula no llega, manda la legibilidad.
