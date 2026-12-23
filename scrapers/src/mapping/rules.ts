/**
 * Reglas de asociación producto -> ingrediente del catálogo propio.
 *
 * - Se evalúan EN ORDEN y gana la primera que encaja: pon las más específicas
 *   arriba (p. ej. "tomate triturado" antes que "tomate").
 * - Sin tildes ni mayúsculas: el texto se normaliza antes de comparar.
 * - `all`: todos estos términos deben aparecer en el nombre del producto.
 *   Cada término admite alternativas con "|" ("verde|freir"), prefijos con "*"
 *   ("cocid*") y frases ("sin lactosa"). Sin "*", se admite el plural (s/es).
 * - `none`: si aparece cualquiera de estos términos, la regla no aplica.
 * - `cat`: si se indica, alguna de estas alternativas debe aparecer en la ruta
 *   de categorías del súper (sirve para distinguir fresco / conserva / congelado).
 * - Para correcciones puntuales por producto usa overrides.json.
 */

export interface MappingRule {
  slug: string;
  all: string[];
  none?: string[];
  cat?: string[];
}

const rule = (slug: string, all: string[], none: string[] = [], cat?: string[]): MappingRule => ({
  slug,
  all,
  none,
  ...(cat ? { cat } : {}),
});

/** Categoría de verdura/fruta fresca (nombre de Mercadona; los demás súperes lo imitan). */
const FRESCO = ['fruta y verdura'];
/** Palabras que delatan platos preparados o derivados, no el ingrediente en bruto. */
const ELABORADO = [
  'pizza', 'ensalada', 'crema', 'sopa', 'pure', 'croqueta*', 'empanad*', 'relleno*', 'salsa',
  'gratinad*', 'lasana', 'canelon*', 'rebozad*', 'precocinad*', 'guiso', 'estofad*', 'snack',
  'hamburguesa*', 'burger', 'nugget*', 'sandwich', 'bocadillo',
];

export const MAPPING_RULES: MappingRule[] = [
  // ------------------------------------------------------------ verdura y fruta
  rule('tomate_cherry', ['tomate', 'cherry'], ['seco*'], FRESCO),
  rule('tomate_triturado', ['tomate', 'triturad*|trocead*|pulpa|pelad*|natural'], ['frito', 'ketchup', 'seco*', 'concentrad*', 'sofrito', 'pizza', 'salsa', 'cherry']),
  rule('tomate_frito', ['tomate', 'frito*'], ['ketchup', 'pizza', 'atun', 'bonito', 'sardina', 'caballa']),
  rule('tomate', ['tomate'], ['seco*', 'frito', 'ketchup', 'concentrad*', 'gazpacho', 'zumo', 'salsa', 'sofrito'], FRESCO),
  rule('cebolleta', ['cebolleta'], [], FRESCO),
  rule('cebolla', ['cebolla'], ['lechuga', 'frita*', 'crujiente*', 'en polvo', 'caramelizad*'], FRESCO),
  rule('ajo', ['ajo'], ['polvo', 'granulad*', 'laminad*', 'negro*', 'salsa', 'chips', 'aceite', 'aroma*'], FRESCO),
  rule('patata', ['patata'], ['frita*', 'chips', 'congelad*', 'pure', 'ensaladilla', 'tortilla', 'gajo*', 'bravas'], FRESCO),
  rule('boniato', ['boniato|batata'], [], FRESCO),
  rule('zanahoria', ['zanahoria'], ['zumo', 'pure', 'crema'], FRESCO),
  rule('pimiento_piquillo', ['piquillo*'], ['relleno*', 'pate']),
  rule('pimiento_padron', ['padron'], ['conserva', 'lata', 'frit*', 'snack'], FRESCO),
  rule('pimiento_rojo', ['pimiento', 'rojo*'], ['piquillo*', 'relleno*', 'salsa', 'pate'], FRESCO),
  rule('pimiento_verde', ['pimiento', 'verde*|freir|italiano|cubano'], ['piquillo*', 'relleno*', 'salsa'], FRESCO),
  rule('calabacin', ['calabacin'], ['crema', 'pure', 'noodle*', 'espagueti'], FRESCO),
  rule('berenjena', ['berenjena'], ['crema', 'pate', 'relleno*'], FRESCO),
  rule('puerro', ['puerro'], ['crema', 'sopa'], FRESCO),
  rule('espinacas_congeladas', ['espinaca'], ['crema', 'croqueta*', 'cannelloni', 'canelon*'], ['congelados']),
  rule('espinacas', ['espinaca'], ['crema', 'croqueta*', 'ravioli*', 'pizza', 'canelon*', 'pate', 'hummus', 'lasana'], FRESCO),
  rule('acelgas', ['acelga'], [], FRESCO),
  rule('judias_congeladas', ['judia', 'verde*|plana*|redonda*'], [], ['congelados']),
  rule('judias_verdes', ['judia', 'verde*|plana*|redonda*|bobby'], ['cocid*', 'bote', 'conserva'], FRESCO),
  rule('brocoli', ['brocoli'], ['crema', 'congelad*'], FRESCO),
  rule('coliflor', ['coliflor'], ['crema', 'congelad*'], FRESCO),
  rule('calabaza', ['calabaza'], ['crema', 'pure', 'pipas', 'semilla*'], FRESCO),
  rule('champinon', ['champinon|champi'], ['crema', 'relleno*', 'salsa', 'pate'], FRESCO),
  rule('lechuga', ['lechuga|iceberg|cogollo*|romana*'], ['ensalada', 'mix'], FRESCO),
  rule('rucula', ['rucula'], ['pesto', 'salsa', 'pasta'], FRESCO),
  rule('pepino', ['pepino'], ['encurtid*'], FRESCO),
  rule('apio', ['apio'], ['nabo'], FRESCO),
  rule('repollo', ['repollo*|col|lombarda'], ['ensalada', 'encurtid*', 'chucrut'], FRESCO),
  rule('remolacha', ['remolacha*'], ['crema', 'zumo', 'ensalada']),
  rule('esparragos', ['esparrago'], ['crema', 'blanco*', 'lata', 'conserva'], FRESCO),
  rule('alcachofa', ['alcachofa'], ['crema', 'conserva', 'lata', 'bote'], FRESCO),
  rule('aguacate', ['aguacate'], ['guacamole', 'salsa', 'crema'], FRESCO),
  rule('limon', ['limon'], ['zumo', 'refresco', 'te', 'helado', 'sorbete'], FRESCO),
  rule('naranja', ['naranja'], ['zumo', 'sanguina*', 'mermelada*', 'confitad*'], FRESCO),
  rule('mandarina', ['mandarina|clementina'], ['zumo', 'almibar'], FRESCO),
  rule('manzana', ['manzana'], ['zumo', 'compota', 'sidra', 'asad*', 'pure'], FRESCO),
  rule('pera', ['pera'], ['zumo', 'compota', 'almibar'], FRESCO),
  rule('platano', ['platano|banana'], ['chips', 'zumo', 'pure'], FRESCO),
  rule('fresa', ['fresa|freson'], ['mermelada*', 'zumo', 'yogur', 'golosina*'], FRESCO),
  rule('uva', ['uva'], ['pasa*', 'zumo', 'mosto'], FRESCO),
  rule('kiwi', ['kiwi'], ['zumo'], FRESCO),
  rule('melon', ['melon'], ['zumo'], FRESCO),
  rule('sandia', ['sandia'], ['zumo'], FRESCO),
  rule('perejil', ['perejil'], ['burger', 'deshidratad*', 'seco*', 'molid*', 'salsa', 'pan', 'ajo', 'empanad*']),
  rule('albahaca', ['albahaca'], ['deshidratad*', 'seco*', 'pesto', 'salsa', 'tomate', 'queso']),
  rule('cebollino', ['cebollino'], ['roule', 'deshidratad*', 'seco*']),

  // ---------------------------------------------------------------------- carne
  rule('pavo_pechuga', ['pechuga', 'pavo'], ['fiambre', 'loncheado*', 'lonchas', 'cocid*', 'jamon', 'ahumad*', 'empanad*', 'relleno*', 'salchicha*', 'burger', 'hamburguesa*'], ['carne']),
  rule('pechuga_pollo', ['pechuga', 'pollo'], ['lote', 'fiambre', 'loncheado*', 'lonchas', 'cocid*', 'ahumad*', 'empanad*', 'relleno*', 'asad*', 'salchicha*', 'burger', 'hamburguesa*', 'nugget*', 'adobad*'], ['carne']),
  rule('muslo_pollo', ['muslo|contramuslo', 'pollo'], ['empanad*', 'asad*', 'rebozad*', 'adobad*'], ['carne']),
  rule('alitas_pollo', ['alitas|alas', 'pollo'], ['lote', ...ELABORADO, 'asad*', 'empanad*', 'rebozad*'], ['carne']),
  rule('pollo_troceado', ['pollo', 'troceado*|guisar|entero|cuarto*'], [...ELABORADO, 'asad*'], ['carne']),
  rule('carne_picada_vacuno', ['picada*', 'ternera|vacuno|buey'], ['mixta*', 'cerdo', 'pollo', 'pavo', 'vegetal*'], ['carne']),
  // Las hamburguesas de ternera ya formadas sirven como carne picada para la receta.
  rule('carne_picada_vacuno', ['hamburguesa*|burger', 'ternera|vacuno|buey'], ['pan', 'mini*', 'queso', 'vegetal*', 'vegana*', 'pollo', 'pavo', 'cerdo', 'mixta*', 'sandwich', 'bocadillo'], ['carne']),
  rule('carne_picada_mixta', ['picada*|burger meat', 'mixta*|vacuno y cerdo|cerdo y vacuno|cerdo y ternera|ternera y cerdo'], [], ['carne']),
  rule('ternera_filete', ['filete*', 'ternera|vacuno|anojo'], ['empanad*', 'relleno*', 'rebozad*'], ['carne']),
  rule('ternera_guisar', ['ternera|vacuno|anojo', 'guisar|ragout|estofar|guiso|tacos|morcillo|jarrete|aguja|rabo'], ['empanad*', 'relleno*'], ['carne']),
  rule('cerdo_lomo', ['lomo', 'cerdo'], ['embuchado*', 'curado*', 'cocid*', 'loncheado*', 'fiambre', 'jamon', 'sandwich', 'bocadillo'], ['carne']),
  rule('carrillera_cerdo', ['carrillera*|carrillada*', 'cerdo|iberic*'], [], ['carne']),
  rule('cerdo_costilla', ['costilla'], ['ternera', 'vacuno', 'cordero', 'buey', 'pollo', 'pavo'], ['carne']),
  rule('cerdo_magro', ['cerdo', 'magro*|tacos|picad*|guisar|aguja'], ['carne picada mixta', 'mixta*', 'pizza'], ['carne']),
  rule('cordero_paletilla', ['paletilla', 'cordero'], ['lote', 'asad*'], ['carne']),
  rule('conejo', ['conejo'], ['pate'], ['carne']),

  // ------------------------------------------------------- charcutería y quesos
  rule('jamon_serrano', ['jamon', 'serrano*|curado*|iberico*|reserva|gran reserva|paleta'], ['crema', 'pato', 'cocido*', 'york', 'queso', 'pizza', 'sandwich', 'croqueta*', 'lote', 'codillo'], ['charcuteria']),
  rule('jamon_cocido', ['jamon', 'cocido*|york|fiambre|lonchas|loncheado*'], ['serrano*', 'curado*', 'queso', 'pizza', 'sandwich', 'croqueta*', 'pavo'], ['charcuteria']),
  rule('chorizo', ['chorizo*'], ['pizza', 'pate', 'sandwich', 'croqueta*', 'sobrasada', 'lenteja', 'paella', 'salsa'], ['charcuteria']),
  rule('panceta', ['panceta*|bacon|beicon'], ['queso', 'pizza', 'salsa', 'carbonara', 'dados', 'sandwich'], ['charcuteria|carne']),
  rule('chistorra', ['chistorra*'], ['pizza', 'sandwich', 'bocadillo']),
  rule('salchicha_frankfurt', ['salchicha*', 'frankfurt*|viena|cocktail|pavo|pollo'], ['fresca*', 'cruda*', 'pan', 'vegetal*', 'vegana*', 'chorizo', 'pizza']),
  rule('fiambre_pavo', ['pavo', 'lonchas|loncheado*|fiambre|cocid*'], ['queso', 'pizza', 'sandwich', 'empanad*', 'salchicha*', 'burger', 'hamburguesa*', 'ensalada', 'bocadillo'], ['charcuteria']),
  rule('morcilla', ['morcilla*'], [], ['charcuteria']),
  rule('queso_rallado', ['queso', 'rallad*'], ['pizza', 'untar', 'lasana'], ['charcuteria|quesos']),
  rule('queso_crema', ['queso', 'untar|untable*|crema|philadelphia|mascarpone|cremoso*'], ['rallad*', 'cabra', 'pizza', 'tarta', 'galleta', 'bocadillo'], ['charcuteria|quesos']),
  rule('queso_cabra', ['cabra', 'queso|rulo*'], ['rallad*', 'pizza', 'ensalada'], ['charcuteria|quesos']),
  rule('mozzarella', ['mozzarella*|mozarella*|mozzarela*'], ['rallad*', 'pizza', 'ensalada', 'snack', 'empanad*', 'palitos', 'sandwich', 'burger'], ['charcuteria|quesos']),
  rule('queso_fresco', ['queso', 'fresco*|burgos|batido*|requeson'], ['rallad*', 'untar', 'untable*', 'crema', 'mascarpone', 'cabra', 'pizza', 'tarta', 'postre'], ['charcuteria|quesos']),
  rule('queso_lonchas', ['queso', 'lonchas|loncheado*|lamina*|sandwich|fundido*'], ['rallad*', 'untar', 'crema', 'cabra', 'mozzarella*', 'pizza', 'snack', 'jamon', 'pavo', 'bocadillo', 'tarta'], ['charcuteria|quesos']),
  rule('queso_curado', ['queso', 'curado*|semicurado*|viejo|manchego|tierno|oveja|parmesano|gouda|edam|emmental|tabla'], ['lote', 'rallad*', 'cabra', 'fresco*', 'untar', 'crema', 'pizza', 'tarta', 'fundido*', 'lonchas', 'snack'], ['charcuteria|quesos']),

  // ----------------------------------------------------------- pescado y marisco
  rule('gambas_congeladas', ['gamba|langostino', 'congelad*|ultracongelad*|pelad*'], ['gula*', 'rebozad*', 'empanad*', 'croqueta*', 'ensalada', 'surtido', 'paella', 'arroz']),
  rule('gambas', ['gamba|langostino'], ['gula*', 'congelad*', 'ultracongelad*', 'rebozad*', 'empanad*', 'croqueta*', 'ensalada', 'surtido', 'paella', 'arroz', 'surimi'], ['pescado|marisco']),
  // La pescadilla va antes que la merluza: "Pescadilla de merluza" es pescadilla.
  rule('pescadilla', ['pescadilla'], ['rebozad*', 'empanad*', 'croqueta*', 'palitos', 'ahumad*'], ['pescado|marisco']),
  rule('merluza_congelada', ['merluza'], ['rebozad*', 'empanad*', 'croqueta*', 'palitos', 'nugget*', 'romana', 'varitas', 'surimi', 'pate', 'conserva', 'lata'], ['congelad*|ultracongelad*']),
  rule('merluza', ['merluza'], ['alas', 'congelad*', 'ultracongelad*', 'rebozad*', 'empanad*', 'croqueta*', 'palitos', 'nugget*', 'romana', 'varitas', 'ahumad*', 'conserva', 'lata', 'pate', 'sopa'], ['pescado|marisco']),
  rule('salmon', ['salmon'], ['ahumad*', 'lata', 'pate', 'crema', 'burger', 'hamburguesa*', 'empanad*', 'rebozad*', 'marinad*', 'sushi', 'poke', 'ensalada'], ['pescado|marisco']),
  rule('bacalao_desalado', ['bacalao'], ['croqueta*', 'brandada', 'ahumad*', 'pil pil', 'ajoarriero', 'empanad*', 'rebozad*'], ['pescado|marisco']),
  rule('dorada', ['dorada'], ['ahumad*', 'empanad*'], ['pescado|marisco']),
  rule('lubina', ['lubina'], ['ahumad*', 'empanad*'], ['pescado|marisco']),
  rule('sardinas_lata', ['sardina|sardinilla'], [], ['conservas']),
  rule('sardinas', ['sardina'], ['lata', 'conserva', 'escabeche', 'aceite', 'tomate', 'ahumad*', 'empanad*'], ['pescado|marisco']),
  rule('mejillones_lata', ['mejillon', 'escabeche|lata|conserva|aceite|vinagreta|salsa'], [], ['conservas']),
  rule('mejillones', ['mejillon'], ['escabeche', 'lata', 'conserva', 'cocid*', 'vapor', 'tomate', 'carne', 'ultracongelad*', 'congelad*', 'salsa', 'rebozad*'], ['pescado|marisco']),
  rule('calamares', ['calamar|chipiron'], ['rebozad*', 'romana*', 'empanad*', 'lata', 'conserva', 'tinta', 'croqueta*', 'nugget*'], ['pescado|marisco|congelados']),
  rule('sepia', ['sepia|choco*'], ['tinta', 'lata', 'conserva', 'rebozad*', 'empanad*'], ['pescado|marisco|congelados']),
  rule('atun_lata', ['atun|bonito'], ['ensalada', 'pizza', 'pasta', 'sandwich', 'empanad*', 'croqueta*', 'burger', 'fresco*', 'poke', 'rellen*', 'pate', 'crema'], ['conservas']),

  // ------------------------------------------------------------ lácteos y huevos
  rule('huevo', ['huevo'], ['codorniz', 'chocolate', 'kinder', 'pasta', 'fideo', 'tallarin', 'nido', 'duro*', 'cocid*', 'liquid*', 'clara*', 'yema*', 'hilado', 'mayonesa', 'tortilla', 'ensalada', 'sorpresa'], ['huevos']),
  rule('leche_sin_lactosa', ['leche', 'sin lactosa'], ['dulce de leche', 'evaporizada', 'batido*', 'condensad*', 'evaporad*', 'crecimiento', 'infantil', 'chocolate', 'cacao', 'cafe', 'fermentad*', 'kefir', 'yogur', 'merengada', 'crema', 'arroz', 'flan', 'natilla*', 'bebida*'], ['leche']),
  rule('leche', ['leche'], ['dulce de leche', 'evaporizada', 'batido*', 'condensad*', 'evaporad*', 'crecimiento', 'infantil', 'chocolate', 'cacao', 'cafe', 'fermentad*', 'kefir', 'yogur', 'merengada', 'crema', 'arroz', 'flan', 'natilla*', 'bebida*', 'coco', 'sabor*', 'caramelo', 'fresa', 'vainilla', 'polvo', 'nata', 'avena', 'soja', 'almendra', 'sin lactosa', 'lactea*', 'cabra', 'oveja', 'limpiadora', 'corporal', 'bebe', 'galleta', 'cereal*', 'cuajada', 'helado'], ['huevos, leche|leche']),
  rule('bebida_avena', ['bebida*|leche', 'avena'], ['cereal*', 'galleta', 'yogur', 'barrita*', 'chocolate', 'cafe', 'barista'], ['leche|huevos, leche']),
  rule('yogur_griego', ['yogur', 'griego*'], ['fresa', 'limon', 'sabor*', 'miel', 'coco', 'fruta*', 'frutas', 'arandano*', 'melocoton', 'stracciatella', 'cereza', 'mango', 'vainilla', 'piña', 'higo', 'mermelada', 'cereal*', 'frutos', 'bifidus']),
  rule('yogur_natural', ['yogur', 'natural*'], ['griego*', 'sabor*', 'fruta*', 'coco', 'soja', 'vegetal*', 'azucarad*', 'macedonia', 'fresa', 'limon', 'bifidus', 'liquid*', 'beber', 'pienso'], ['yogures|postres']),
  rule('nata_cocinar', ['nata'], ['helado', 'tarta', 'chocolate', 'pastel*', 'vegetal', 'spray', 'fresa', 'galleta', 'yogur', 'postre', 'flan', 'cafe'], ['huevos, leche']),
  rule('mantequilla', ['mantequilla'], ['cacahuete', 'magdalena*', 'galleta', 'bizcocho*', 'palomitas', 'cacao', 'karite', 'corporal', 'labial', 'croissant*', 'cookie*', 'pan'], ['huevos, leche|leche|mantequilla']),

  // ------------------------------------------------------------------ panadería
  rule('pan_hamburguesa', ['pan', 'hamburguesa*|burger'], ['carne', 'rallado*', 'queso', 'vegetal*']),
  rule('pan_perrito', ['pan', 'perrito*|hot dog'], ['salchicha*', 'rallado*']),
  rule('masa_pizza', ['masa|base*', 'pizza'], ['harina', 'levadura', 'preparad*', 'salsa', 'jamon', 'queso', 'bacon', 'atun', 'barbacoa', 'cuatro quesos', '4 quesos']),
  rule('pan_rallado', ['pan', 'rallado*']),
  rule('pan_molde', ['pan', 'molde'], ['rallado*', 'hamburguesa*', 'perrito*', 'tostad*']),
  rule('picatostes', ['picatoste*|crouton*|crutones|cuscurro*']),
  rule('tortilla_trigo', ['tortilla', 'trigo|fajita|wrap|burrito'], ['patata', 'maiz', 'huevo', 'espanola', 'francesa', 'relleno*', 'pizza', 'nachos']),
  rule('pan', ['pan|barra|baguette|chapata|pistola|hogaza|payes'], ['molde', 'rallado*', 'hamburguesa*', 'perrito*', 'bocadillo*', 'mini*', 'tostad*', 'pasas', 'nueces', 'aceite', 'sin gluten', 'pizza', 'brioche', 'leche', 'bollo*', 'pretzel', 'pico*', 'regana*', 'cereal*', 'barrita*', 'turron', 'chocolate', 'chapata congelad*', 'sandwich', 'rallado'], ['panaderia']),

  // ------------------------------------------------------ despensa: arroz y pasta
  rule('arroz_basmati', ['arroz', 'basmati'], ['leche', 'cocido*', 'microondas', 'vasito*', 'tres delicias', 'pudin', 'snack', 'tortita*', 'cereal*', 'galleta', 'bebida*', 'harina', 'ensalada'], ['arroz']),
  rule('arroz_redondo', ['arroz', 'redondo*|bomba|calasparra|senia|albufera|paella|sushi'], ['leche', 'cocido*', 'microondas', 'vasito*', 'tres delicias', 'pudin', 'snack', 'tortita*', 'cereal*', 'galleta', 'bebida*', 'harina', 'ensalada', 'preparad*', 'salsa', 'vinagre'], ['arroz']),
  rule('arroz_largo', ['arroz', 'largo*|vaporizado*|parboiled|extra|integral|jazmin'], ['leche', 'cocido*', 'microondas', 'vasito*', 'tres delicias', 'pudin', 'snack', 'tortita*', 'cereal*', 'galleta', 'bebida*', 'harina', 'ensalada', 'redondo*', 'basmati', 'preparad*', 'vinagre'], ['arroz']),
  rule('pasta_sin_gluten', ['pasta|macarron|espagueti|spaghetti|fusilli*|penne|tallarin|fideo', 'sin gluten'], ['relleno*', 'pizza', 'galleta']),
  rule('lasana_placas', ['placa', 'lasana|lasagna'], []),
  rule('pasta_fideo', ['fideo|fideua|cabello'], ['oriental*', 'yakisoba', 'noodle*', 'ramen', 'udon', 'instantane*', 'yatekomo', 'sopa instantanea', 'sabor*', 'arroz']),
  rule('pasta_tallarin', ['tallarin|tagliatelle|linguine|nido|pappardelle'], ['relleno*', 'salsa', 'oriental*', 'noodle*', 'sabor*', 'yatekomo']),
  rule('pasta_espagueti', ['spaghetti|espagueti'], ['relleno*', 'salsa', 'noodle*', 'sabor*', 'sin gluten', 'oriental*', 'yatekomo']),
  rule('pasta_macarron', ['macarron|penne|rigatoni|fusilli*|helice|pajarita|tortiglion*|tornillo|plumas|rotini|trottole|fusilloni|tiburon'], ['relleno*', 'salsa', 'sin gluten', 'queso', 'gratinad*', 'ensalada', 'boloñesa', 'bolonesa', 'tomate', 'sabor*'], ['arroz, legumbres|pizzas y platos preparados']),
  rule('pasta_codito', ['pasta', 'estrella|letra|conchita|codito|anillo|sopa|rueda|pastina']),
  rule('cuscus', ['cuscus|couscous'], ['ensalada', 'preparad*']),
  rule('cuscus', ['cous cous'], ['ensalada', 'preparad*']),
  rule('quinoa', ['quinoa'], ['ensalada', 'preparad*', 'barrita*', 'cereal*', 'galleta']),
  rule('avena', ['copos', 'avena'], ['bebida*', 'galleta', 'barrita*', 'yogur', 'leche']),

  // ------------------------------------------------------------------ legumbres
  rule('lentejas_cocidas', ['lenteja', 'cocid*'], ['hamburguesa*', 'ensalada', 'crema', 'chorizo', 'estofad*', 'guisad*', 'verdura*']),
  rule('lentejas_cocidas', ['lenteja'], ['hamburguesa*', 'ensalada', 'crema', 'chorizo', 'estofad*', 'guisad*', 'verdura*', 'pasta', 'snack', 'harina', 'tortita*', 'pure', 'cous'], ['conservas']),
  rule('lentejas_secas', ['lenteja'], ['cocid*', 'estofad*', 'guisad*', 'chorizo', 'verdura*', 'ensalada', 'crema', 'hamburguesa*', 'pasta', 'snack', 'harina', 'tortita*', 'pure', 'preparad*', 'tarro', 'bote', 'precocinad*']),
  rule('garbanzos_cocidos', ['garbanzo', 'cocid*'], ['hummus', 'espinaca', 'callos', 'pisto', 'potaje', 'ensalada', 'crema', 'snack', 'pasta', 'harina']),
  rule('garbanzos_cocidos', ['garbanzo'], ['hummus', 'espinaca', 'callos', 'pisto', 'potaje', 'ensalada', 'crema', 'snack', 'pasta', 'harina', 'tostad*', 'crujiente*', 'cocido', 'ternera', 'verdura*'], ['conservas']),
  rule('garbanzos_secos', ['garbanzo'], ['cocid*', 'hummus', 'espinaca', 'callos', 'pisto', 'potaje', 'ensalada', 'crema', 'snack', 'pasta', 'harina', 'tostad*', 'crujiente*', 'ternera', 'verdura*', 'tarro', 'bote', 'precocinad*', 'preparad*']),
  rule('alubias_cocidas', ['alubia|judia blanca*|judion', 'cocid*'], ['fabada', 'ensalada', 'crema', 'pasta', 'harina']),
  rule('alubias_cocidas', ['alubia|judion'], ['fabada', 'ensalada', 'crema', 'pasta', 'harina', 'chorizo', 'verdinas', 'estofad*', 'guisad*', 'cocido'], ['conservas']),
  rule('alubias_secas', ['alubia|judion'], ['cocid*', 'fabada', 'ensalada', 'crema', 'pasta', 'harina', 'chorizo', 'estofad*', 'guisad*', 'tarro', 'bote', 'precocinad*', 'preparad*']),

  // ------------------------------------------------- despensa: harinas, dulces...
  rule('harina_maiz', ['harina', 'maiz']),
  rule('harina_maiz', ['maicena|maizena']),
  rule('harina_trigo', ['harina'], ['maiz', 'arroz', 'avena', 'garbanzo', 'almendra', 'espelta', 'centeno', 'castana*', 'coco', 'lino', 'sin gluten', 'tempura', 'pan', 'preparad*', 'bizcocho*', 'lentejas', 'soja', 'quinoa', 'cereal*', 'galleta', 'tapioca', 'trigo sarraceno', 'sarraceno']),
  rule('azucar', ['azucar*'], ['sirope', 'panela', 'azucarito*', 'glace', 'sin azucar*', 'caramel*', 'chicle*', 'edulcorante*', 'sacarina', 'sucralosa', 'stevia', 'mermelada*', 'chocolate', 'cacao', 'cereal*', 'galleta', 'bebida*', 'refresco*', 'yogur', 'zumo', 'bajo en azucar*', 'moreno*', 'glass*', 'vainillad*', 'avainillad*', 'sobres'], ['azucar']),
  rule('miel', ['miel'], ['pan', 'cereal*', 'galleta', 'mostaza', 'turron', 'barrita*', 'yogur', 'granola', 'cacahuete', 'frutos secos', 'vinagre', 'salsa', 'te', 'infusion*', 'jamon', 'cerdo', 'pollo', 'queso', 'caramelo*', 'pastel*', 'bizcocho*', 'tostad*', 'copos', 'muesli', 'snack', 'bebida*', 'leche', 'almendra', 'sesamo', 'limon'], ['azucar|aceite, especias|cereales|cacao|desayuno']),
  rule('cacao_polvo', ['cacao', 'polvo|puro|desgrasad*|0'], ['crema', 'untar', 'barrita*', 'galleta', 'yogur', 'batido*', 'cereal*', 'chocolate']),
  rule('galletas_maria', ['galleta', 'maria'], ['chocolate', 'relleno*', 'cacao', 'postre']),
  rule('almendras', ['almendra'], ['leche', 'bebida*', 'crema', 'turron', 'harina', 'garrapinad*', 'chocolate', 'torta', 'pastel*', 'bombon*', 'polvoron*', 'mazapan', 'helado', 'yogur', 'cereal*', 'barrita*', 'snack', 'horchata', 'mantequilla', 'salsa', 'granola', 'bizcocho*', 'caramelizad*', 'miel', 'mezcla', 'mix'], ['frutos secos']),
  rule('nueces', ['nuez|nueces'], ['moscada', 'pecana*', 'pacana*', 'macadamia', 'garrapinad*', 'caramelizad*', 'chocolate', 'crema', 'barrita*', 'mezcla', 'mix', 'cereal*', 'pan'], ['frutos secos']),
  rule('nuez_moscada', ['nuez', 'moscada*']),
  rule('pinones', ['pinon|pinones'], ['pasta', 'vacuno', 'crema', 'pesto', 'salsa', 'pastel*', 'turron']),
  rule('cacahuetes', ['cacahuete'], ['mantequilla', 'crema', 'chocolate', 'salsa', 'garrapinad*', 'japones*', 'horchata', 'barrita*', 'mezcla', 'mix', 'cereal*', 'aceite'], ['frutos secos']),
  rule('pasas', ['pasa*'], ['chocolate', 'yogur', 'cereal*', 'mix', 'muesli', 'galleta', 'pan', 'bizcocho*', 'mezcla', 'turron'], ['frutos secos']),
  rule('salsa_soja', ['salsa', 'soja'], ['ketchup', 'sweet', 'teriyaki', 'tofu', 'yogur', 'postre']),
  rule('ketchup', ['ketchup'], ['patatas', 'snack', 'barbacoa', 'sabor*']),
  rule('mayonesa', ['mayonesa*'], ['ensaladilla', 'sandwich', 'patatas', 'snack', 'burger', 'alioli', 'sabor*']),
  rule('mostaza', ['mostaza*'], ['semilla*', 'grano*', 'pollo', 'miel y mostaza', 'ensalada', 'snack', 'patatas'], ['aceite, especias y salsas']),
  rule('tahini', ['tahini|tahina|crema de sesamo']),
  rule('sesamo', ['sesamo*'], ['picos', 'crisp', 'tahini', 'pan', 'aceite', 'barrita*', 'crackers', 'galleta', 'palitos', 'bagel', 'snack', 'tostad*', 'salsa', 'pollo', 'turron', 'crema']),
  rule('tofu', ['tofu'], ['salsa', 'burger', 'hamburguesa*', 'pate', 'nugget*', 'salchicha*', 'ahumad*', 'relleno*']),

  // ------------------------------------------------------------------ conservas
  rule('caldo_pollo', ['caldo', 'pollo'], ['cubito', 'pastilla', 'polvo', 'granulad*', 'concentrad*', 'sopa', 'pienso', 'gato', 'perro', 'fideos']),
  rule('caldo_pescado', ['caldo', 'pescado|marisco'], ['cubito', 'pastilla', 'polvo', 'granulad*', 'concentrad*', 'sopa']),
  rule('caldo_verduras', ['caldo', 'verdura*'], ['cubito', 'pastilla', 'polvo', 'granulad*', 'concentrad*', 'sopa', 'crema']),
  rule('maiz_lata', ['maiz'], ['palomitas', 'harina', 'tortilla', 'nachos', 'cereal*', 'aceite', 'almidon', 'copos', 'snack', 'ensalada', 'maicena', 'pan', 'galleta', 'tortita*', 'pienso'], ['conservas']),
  rule('pepinillos', ['pepinillo*'], ['salsa', 'ensalada', 'hamburguesa*', 'burger', 'sandwich']),
  rule('aceitunas', ['aceituna'], ['aceite', 'pasta', 'pate', 'tapenade', 'crema', 'pan', 'ensalada', 'pizza', 'palitos', 'snack'], ['aperitivos|conservas']),

  // ------------------------------------------------ aceites, vinagres y especias
  rule('aceite_girasol', ['aceite', 'girasol'], ['spray', 'pulveri*', 'atun', 'sardina', 'conserva'], ['aceite, especias y salsas']),
  rule('aceite_oliva', ['aceite', 'oliva'], ['spray', 'pulveri*', 'condimentad*', 'aromatiz*', 'ajo', 'guindilla', 'limon', 'trufa', 'atun', 'sardina', 'conserva', 'cosmetic*', 'corporal', 'champu', 'crema'], ['aceite, especias y salsas']),
  rule('vinagre', ['vinagre', 'vino|jerez'], ['balsamic*', 'manzana', 'arroz', 'crema', 'reduccion', 'ensalada', 'salsa'], ['aceite, especias y salsas']),
  rule('sal', ['sal'], ['sin sal', 'baja en sal', 'ajo', 'aromatica*', 'ahumad*', 'bano', 'lavavajillas', 'dental', 'pastillas', 'apio', 'vegetal*', 'especias', 'tomate', 'chocolate', 'caramelo', 'gourmet', 'cebolla'], ['aceite, vinagre y sal']),
  rule('pimienta_negra', ['pimienta*'], ['blanca*', 'rosa', 'verde*', 'mezcla*', 'tricolor*', 'cayena', 'jamaica', 'salsa', 'queso', 'jamon', 'paleta', 'lomo', 'snack'], ['especias']),
  rule('pimenton_picante', ['pimenton', 'picante*'], [], ['especias']),
  rule('pimenton_dulce', ['pimenton'], ['picante*', 'salsa', 'snack', 'chorizo'], ['especias']),
  rule('comino', ['comino'], ['queso', 'pastel*'], ['especias']),
  rule('oregano', ['oregano'], ['pizza', 'salsa', 'aceite'], ['especias']),
  rule('tomillo', ['tomillo'], ['miel', 'infusion*', 'aceite', 'te'], ['especias']),
  rule('laurel', ['laurel'], ['salsa', 'aceite'], ['especias|fruta y verdura']),
  rule('canela', ['canela'], ['galleta', 'cereal*', 'te', 'infusion*', 'tostadas', 'pan', 'bizcocho*', 'yogur', 'leche', 'chocolate'], ['especias']),
  rule('azafran', ['azafran'], ['arroz', 'salsa'], ['especias']),
  rule('curry', ['curry'], ['pollo', 'salsa', 'arroz', 'noodle*', 'sopa', 'snack'], ['especias']),
  rule('guindilla', ['guindilla|cayena'], ['salsa', 'aceite', 'chocolate', 'snack']),
  rule('levadura_quimica', ['levadura*', 'quimica*|gasificante*|hornear|reposteria|impulsor*']),
  rule('levadura_quimica', ['gasificante*|impulsor*']),

  // ----------------------------------------------------------------- congelados
  rule('guisantes_congelados', ['guisante'], ['crema', 'pure', 'lata', 'snack'], ['congelados']),
  rule('menestra_congelada', ['menestra'], ['crema', 'lata'], ['congelados']),

  // -------------------------------------------------------------------- bebidas
  rule('zumo_naranja', ['zumo', 'naranja'], ['malla', 'agua', 'multifruta*', 'tomate', 'mango', 'pina', 'manzana', 'melocoton', 'zanahoria', 'limon', 'pomelo', 'uva', 'granada', 'platano', 'fresa', 'mandarina', 'kiwi', 'pera', 'frutas', 'vitamin*', 'lima', 'mosto', 'smoothie', 'nectar', 'cerveza', 'refresco*']),
  rule('vino_blanco', [], ['vinagre', 'espumoso*', 'cava', 'sangria', 'tinto de verano', 'sin alcohol', 'cocina', 'rosado*', 'tinto*'], ['vino blanco']),
  rule('vino_tinto', [], ['vinagre', 'espumoso*', 'cava', 'sangria', 'tinto de verano', 'sin alcohol', 'cocina', 'rosado*', 'blanco*'], ['vino tinto']),
  rule('cerveza', ['cerveza'], ['vinagre', 'salsa', 'sin alcohol', 'radler', 'limon', 'pan', 'queso', 'snack'], ['bodega|cerveza']),
  rule('agua', ['agua*'], ['gas', 'sabor*', 'coco', 'tonic*', 'limon', 'frutas', 'vitamin*', 'isoton*', 'de mar', 'oxigenad*', 'micelar', 'perfumad*', 'colonia'], ['agua y refrescos agua']),
];
