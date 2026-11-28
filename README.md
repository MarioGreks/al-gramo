# Al Gramo

App Android para hogares: menú semanal, lista de la compra calculada al gramo con
productos reales de supermercados españoles y control de la nevera para no tirar comida.

> Estado: MVP funcional. Se puede instalar como APK en Android y recibir actualizaciones.

> Al Gramo es un proyecto independiente y de código abierto. No está afiliado a ningún
> supermercado ni a otras aplicaciones del sector.

## Cómo funciona

### Uso en casa

```mermaid
flowchart TD
    A([Abrir la app]) --> B{¿Ya hay hogar?}
    B -- No --> C[Crear mi hogar]
    B -- No --> D[Unirme con QR o código]
    C --> E[Añadir personas<br/>ración, alergias, lo que no le gusta]
    D --> F
    E --> F[Menú de la semana<br/>filtros de tiempo y presupuesto]
    F --> G[Lista de la compra al gramo<br/>paquetes y precios reales]
    G --> H[Tachar en el súper<br/>se ve en todos los móviles]
    H --> I[(Nevera compartida)]
    J[📷 Foto o 🎤 audio<br/>Gemini reconoce los alimentos] --> K[Revisar y confirmar] --> I
    I --> L[Cocinar una receta del menú]
    L -- resta lo usado --> I
    I -- sobras --> F
```

### Por dentro

```mermaid
flowchart LR
    subgraph Móviles del hogar
        M1[App Expo<br/>Android]
    end
    subgraph Supabase gratuito
        DB[(Postgres + RLS<br/>hogares, menú, lista, nevera)]
        RT[Realtime]
        FN[Edge Function<br/>identificar-nevera]
    end
    GH[GitHub Actions<br/>cada noche] --> SC[Conector Mercadona] -->|productos y precios| DB
    M1 <-->|datos del hogar| DB
    RT -->|cambios al momento| M1
    M1 -->|foto o audio| FN -->|clave en secreto| GM[Gemini]
    EAS[EAS Update] -->|versiones nuevas| M1
```

## Estructura del repositorio

```
al-gramo/
├─ app/                  # App Expo (React Native + TypeScript, expo-router)
├─ supabase/             # Migraciones y configuración del backend
├─ scrapers/             # Conectores de supermercados
├─ .github/workflows/    # Tareas programadas (actualización de catálogos)
└─ docs/                 # Documentación y diseño
```



## Requisitos

- Node.js LTS y npm.
- Cuenta gratuita de Supabase y de Expo (se detallará en `docs/`).

## Arrancar la app en desarrollo

```bash
cd app
npm install
npx expo start
```

Copia `.env.example` a `.env` y rellena los valores cuando la app los necesite.
Las variables `EXPO_PUBLIC_*` van en `app/.env`. Para conectar la app con Supabase sigue
[docs/CONFIGURAR-SUPABASE.md](docs/CONFIGURAR-SUPABASE.md).

## Documentación

El diseño completo está en [docs/DISENO.md](docs/DISENO.md).
La guía para conectar Supabase está en [docs/CONFIGURAR-SUPABASE.md](docs/CONFIGURAR-SUPABASE.md).
La guía para activar la foto de la nevera (Gemini) está en [docs/FOTO-NEVERA.md](docs/FOTO-NEVERA.md).
Para generar la APK e instalarla en otros móviles, y para publicar actualizaciones, sigue [docs/INSTALAR-APK.md](docs/INSTALAR-APK.md).
Los secretos y el lanzamiento manual de la actualización de catálogos están en [docs/GITHUB.md](docs/GITHUB.md).

## Licencia

[MIT](LICENSE)
