/** Unidad en la que se normaliza el tamaño de un paquete. */
export type PackageUnit = 'g' | 'ml' | 'ud';

/** Producto ya normalizado, común a todos los supermercados. */
export interface NormalizedProduct {
  /** Identificador del producto en el súper (estable entre ejecuciones). */
  externalId: string;
  name: string;
  brand: string | null;
  /** Cantidad total del paquete en `packageUnit` (g, ml o ud). */
  packageAmount: number;
  packageUnit: PackageUnit;
  /** Precio del paquete en euros. */
  price: number;
  /** €/kg, €/l o €/ud según `packageUnit`. */
  unitPrice: number;
  /** Ruta de categorías separada por " > ". */
  categoryPath: string;
  imageUrl: string | null;
}

/** Motivo por el que un producto leído se descarta. */
export interface DiscardedProduct {
  externalId: string;
  name: string;
  reason: string;
}

/** Contadores que el conector va rellenando mientras recorre el catálogo. */
export interface FetchStats {
  /** Productos distintos leídos del súper. */
  read: number;
  discarded: DiscardedProduct[];
  /** Rutas de las subcategorías que no se pudieron leer. */
  failedCategories: string[];
}

/** Producto tal como lo devuelve el súper, con su ruta de categorías (para reprocesar sin red). */
export interface RawItem {
  categoryPath: string;
  product: unknown;
}

export type NormalizeResult =
  | { ok: true; product: NormalizedProduct }
  | { ok: false; reason: string };

export interface FetchOptions {
  /** Solo para pruebas: limita el número de subcategorías que se recorren. */
  limitCategories?: number;
  /** Recibe cada producto en bruto (para guardarlo y reprocesarlo sin red). */
  rawSink?: (item: RawItem) => void;
  /** El conector la rellena (leídos y descartados). */
  stats?: FetchStats;
  /** Mensajes de progreso. */
  log?: (message: string) => void;
}

/** Contrato que cumple cada supermercado (un módulo en src/connectors/). */
export interface Connector {
  /** Slug del súper; debe coincidir con supermarkets.slug en la base de datos. */
  slug: string;
  /** Nombre que ve el usuario; la subida da de alta el súper si no existe. */
  name: string;
  fetchProducts(opts?: FetchOptions): AsyncIterable<NormalizedProduct>;
  /** Normaliza un producto en bruto ya descargado (modo --from-file, sin red). */
  normalizeRaw(item: RawItem): NormalizeResult;
}

/** Producto normalizado más el ingrediente asociado (slug) o null. */
export interface MappedProduct extends NormalizedProduct {
  ingredientSlug: string | null;
}
