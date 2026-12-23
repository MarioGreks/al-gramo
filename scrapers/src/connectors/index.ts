/**
 * Registro de conectores. Para añadir un súper: crea su módulo en esta carpeta
 * (cumpliendo la interfaz Connector) y regístralo aquí.
 */
import type { Connector } from '../types.js';
import { createAhorramasConnector } from './ahorramas.js';
import { createMercadonaConnector } from './mercadona.js';

const factories: Record<string, () => Connector> = {
  mercadona: () => createMercadonaConnector(),
  ahorramas: () => createAhorramasConnector(),
};

export const AVAILABLE_SUPERMARKETS = Object.keys(factories);

export function getConnector(slug: string): Connector {
  const factory = factories[slug];
  if (!factory) {
    throw new Error(`Supermercado desconocido: "${slug}". Disponibles: ${AVAILABLE_SUPERMARKETS.join(', ')}.`);
  }
  return factory();
}
