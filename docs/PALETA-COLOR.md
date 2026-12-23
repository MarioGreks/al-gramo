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

## Decidido en `A3`
Color base: verde `#24704F` (154°, 68 %, 44 %). Los valores viven en [`theme.ts`](../app/src/constants/theme.ts); los motivos, en [decisiones.md](decisiones.md).

| Rol | Fórmula | En la app |
|---|---|---|
| Principal | `#24704F` | `primary` claro. También es el color de los botones de acción |
| Acento | `#703924` | `#994D31`, con el brillo subido del 44 al 60 %: avisos, errores, peligro y estrellas |
| Complementario | `#99CFB7` | `#D8EBE1` (`primarySoft`), aclarado: el de la fórmula carga demasiado como fondo |
| Contraste | `#0E2B1E` | `text` claro y `onPrimary` oscuro |

| Token | Claro | Oscuro |
|---|---|---|
| `background` | `#FBF6EC` | `#1B1A17` |
| `surface` | `#FFFFFF` | `#26241F` |
| `surfaceMuted` | `#F3EBDB` | `#302D26` |
| `border` (solo adorno) | `#E7DCC6` | `#3E3A30` |
| `borderStrong` | `#857F70` | `#8F8776` |
| `text` | `#0E2B1E` | `#F5EFE2` |
| `textSecondary` | `#575A50` | `#B5AE9E` |
| `primary` | `#24704F` | `#7CC7A3` |
| `onPrimary` | `#FFFFFF` | `#0E2B1E` |
| `primarySoft` | `#D8EBE1` | `#23402F` |
| `accent` | `#994D31` | `#E58A62` |
| `onAccent` | `#FFFFFF` | `#2E1409` |
| `accentSoft` | `#F8E3D9` | `#44281C` |

| Contraste | Claro | Oscuro |
|---|---|---|
| `text` / `background` | 14,10 | 15,19 |
| `textSecondary` / `background` | 6,53 | 7,88 |
| `textSecondary` / `accentSoft` | 5,69 | 6,07 |
| `primary` / `background` | 5,56 | 8,75 |
| `primary` / `primarySoft` | 4,82 | 5,72 |
| `onPrimary` / `primary` | 5,99 | 7,63 |
| `accent` / `background` | 5,63 | 6,75 |
| `accent` / `accentSoft` | 4,91 | 5,20 |
| `onAccent` / `accent` | 6,07 | 6,67 |
| `borderStrong` / `background` | 3,70 | 4,89 |
| `borderStrong` / `surface` | 3,99 | 4,35 |
| Icono de categoría / su velo (mínimo) | 3,17 | 3,18 |

Fuera de la paleta: el dibujo, el bocadillo y la tarjeta de Pucherito, el confeti, el blanco del QR y las sombras. Los 11 colores de categoría conservan su tono y solo valen para el icono, nunca sobre `surfaceMuted`.

## Requisito
El texto sobre cada fondo cumple contraste WCAG AA en modo claro y oscuro. Si la fórmula no llega, manda la legibilidad. Lo comprueba `app/src/lib/theme.test.ts`: una pareja nueva de texto y fondo se añade ahí.
