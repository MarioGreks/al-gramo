/**
 * Línea de comandos de los conectores.
 *
 *   npm run sync -- --super mercadona [--dry-run] [--limit-categories N] [--from-file <ruta>]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config as loadEnv } from 'dotenv';
import { classifyProducts, type Classification } from './classify.js';
import { AVAILABLE_SUPERMARKETS, getConnector } from './connectors/index.js';
import { matchIngredient } from './mapping/index.js';
import { loadRecipeIngredientUsage, REPO_ROOT } from './mapping/seed.js';
import { buildMappingDetail, buildReport } from './report.js';
import { createServiceClient, requireSupabaseEnv, syncProducts } from './sync.js';
import type { DiscardedProduct, FetchStats, MappedProduct, RawItem } from './types.js';

const OUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'out');

interface CliArgs {
  supermarket: string;
  dryRun: boolean;
  limitCategories?: number;
  fromFile?: string;
}

const USAGE =
  'Uso: npm run sync -- --super <súper> [--dry-run] [--limit-categories N] [--from-file <ruta>]\n' +
  `Súperes disponibles: ${AVAILABLE_SUPERMARKETS.join(', ')}`;

export function parseArgs(argv: string[]): CliArgs {
  const args: Partial<CliArgs> = { dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    const value = () => {
      const v = argv[++i];
      if (!v) throw new Error(`Falta el valor de ${arg}.\n${USAGE}`);
      return v;
    };
    if (arg === '--super') args.supermarket = value();
    else if (arg === '--dry-run') args.dryRun = true;
    else if (arg === '--limit-categories') {
      const n = Number(value());
      if (!Number.isInteger(n) || n < 1) throw new Error('--limit-categories debe ser un entero positivo.');
      args.limitCategories = n;
    } else if (arg === '--from-file') args.fromFile = value();
    else throw new Error(`Opción desconocida: ${arg}\n${USAGE}`);
  }
  if (!args.supermarket) throw new Error(`Falta --super.\n${USAGE}`);
  return args as CliArgs;
}

const log = (message: string) => console.log(message);

async function main(): Promise<void> {
  // Las claves viven en el .env de la raíz (ignorado por git); en CI llegan como variables.
  const envPath = resolve(REPO_ROOT, '.env');
  if (existsSync(envPath)) loadEnv({ path: envPath });

  const args = parseArgs(process.argv.slice(2));
  const connector = getConnector(args.supermarket);
  const date = new Date().toISOString().slice(0, 10);
  const dryRun = args.dryRun || Boolean(args.fromFile);

  // En producción exigimos las credenciales antes de descargar nada.
  if (!dryRun) requireSupabaseEnv();

  const stats: FetchStats = { read: 0, discarded: [], failedCategories: [] };
  const rawItems: RawItem[] = [];
  const products: MappedProduct[] = [];

  if (args.fromFile) {
    log(`Reprocesando ${args.fromFile} sin red...`);
    const saved = JSON.parse(readFileSync(resolve(args.fromFile), 'utf8')) as { raw?: RawItem[] };
    if (!saved.raw) throw new Error('El archivo no contiene el campo "raw"; genera uno nuevo con --dry-run.');
    for (const item of saved.raw) {
      stats.read++;
      const result = connector.normalizeRaw(item);
      if (result.ok) {
        products.push({ ...result.product, ingredientSlug: matchIngredient(result.product) });
      } else {
        const p = item.product as { id?: unknown; display_name?: unknown; name?: unknown };
        stats.discarded.push({ externalId: String(p.id), name: String(p.display_name ?? p.name), reason: result.reason });
      }
    }
  } else {
    for await (const p of connector.fetchProducts({
      limitCategories: args.limitCategories,
      stats,
      log,
      rawSink: (item) => rawItems.push(item),
    })) {
      products.push({ ...p, ingredientSlug: matchIngredient(p) });
    }
  }

  const supabase = dryRun ? undefined : createServiceClient();
  let ai: Classification | undefined;
  if (supabase) {
    log('Clasificando con Gemini lo que las reglas no asocian...');
    ai = await classifyProducts(supabase, args.supermarket, products, log);
    if (ai.warning) log(`AVISO: clasificación con Gemini incompleta. ${ai.warning}`);
  }

  const report = buildReport({
    supermarket: args.supermarket,
    read: stats.read,
    products,
    discarded: stats.discarded as DiscardedProduct[],
    recipeUsage: loadRecipeIngredientUsage(),
    ai,
  });

  if (!supabase) {
    mkdirSync(OUT_DIR, { recursive: true });
    const base = resolve(OUT_DIR, `${args.supermarket}-${date}`);
    if (!args.fromFile) {
      writeFileSync(
        `${base}.json`,
        JSON.stringify({ supermarket: args.supermarket, date, stats, products, raw: rawItems }, null, 1),
      );
      log(`JSON escrito en ${base}.json`);
    }
    writeFileSync(`${base}-informe.txt`, report + '\n');
    writeFileSync(`${base}-mapeo.txt`, buildMappingDetail(products));
    log(`Informe y detalle del mapeo escritos en ${base}-informe.txt y ${base}-mapeo.txt`);
    log('Modo prueba: no se ha tocado Supabase.\n');
  } else {
    log('Subiendo a Supabase...');
    const incomplete = stats.failedCategories.length > 0 || args.limitCategories !== undefined;
    const result = await syncProducts(connector, products, supabase, log, incomplete);
    log(`Subidos ${result.upserted} productos; desactivados ${result.deactivated}.`);
    if (result.deactivationSkipped) log(`AVISO: ${result.deactivationSkipped}`);
    if (result.unknownSlugs.length > 0) {
      log(`AVISO: slugs sin ingrediente en la base de datos (¿falta cargar la semilla?): ${result.unknownSlugs.join(', ')}`);
    }
    log('');
  }
  log(report);

  if (stats.failedCategories.length > 0) {
    log(`\nERROR: subcategorías sin leer (${stats.failedCategories.length}):`);
    for (const path of stats.failedCategories) log(`  - ${path}`);
    process.exitCode = 1;
  }
}

main().catch((err: unknown) => {
  console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
