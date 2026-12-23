/**
 * Tipos de dominio del planificador. Son independientes de Supabase: quien los use
 * (pantallas, repositorios) se encarga de transformar las filas de la base de datos.
 * Todas las cantidades de ingredientes y de despensa están en la unidad del ingrediente.
 */

export type AmountUnit = 'g' | 'ml' | 'ud';
/** El desayuno es opcional y solo en fin de semana: se pone a mano, nunca al generar el menú. */
export type MealSlot = 'desayuno' | 'comida' | 'cena';

export type Ingredient = {
  id: string;
  slug: string;
  name: string;
  unit: AmountUnit;
  /** Gramos que pesa una unidad (solo tiene sentido si unit = 'ud', pero sirve para convertir). */
  gramsPerUnit: number | null;
  allergens: string[];
  aisle: string;
};

export type Product = {
  id: string;
  ingredientId: string;
  name: string;
  packageAmount: number;
  packageUnit: AmountUnit;
  /** Precio del paquete en euros. */
  price: number;
  /** €/kg, €/l o €/ud según packageUnit. */
  unitPrice: number;
};

export type RecipeIngredient = {
  ingredientId: string;
  /** Cantidad por ración base, en la unidad del ingrediente. */
  amountPerServing: number;
  optional: boolean;
};

export type Recipe = {
  id: string;
  title: string;
  category: string | null;
  mealSlots: MealSlot[];
  /** Minutos de preparación; null o ausente = desconocido (nunca se descarta por tiempo). */
  prepMinutes?: number | null;
  /** Origen de la receta: base de la app, generada por IA o creada en el hogar. */
  source?: 'base' | 'ia' | 'hogar';
  /** Hogar dueño de la receta; null o ausente = receta base. */
  householdId?: string | null;
  /** Etiquetas de la receta (p. ej. 'pide_guarnicion'). */
  tags?: string[];
  ingredients: RecipeIngredient[];
  /** Tiene ingredientes escritos a mano, de los que no se conocen los alérgenos. */
  hasExtras?: boolean;
};

/** Las guarniciones acompañan a un plato principal: nunca son plato principal ni alternativa. */
export function isSide(recipe: Recipe): boolean {
  return recipe.category === 'guarnicion';
}

/** «Sobras»: plato sin ingredientes que solo se pone a mano, en cualquier hueco y las veces que haga falta. */
export function isLeftovers(recipe: Recipe): boolean {
  return recipe.category === 'sobras';
}

/** Recetas que puede usar un hogar: las base y las suyas (la RLS deja ver las de todos tus hogares). */
export function recipesOfHousehold(recipes: Recipe[], householdId: string): Recipe[] {
  return recipes.filter((r) => !r.householdId || r.householdId === householdId);
}

export type Person = {
  id: string;
  /** 1.3 = ración normal, 1.6 = grande, 1 = pequeña... */
  portionFactor: number;
  allergens: string[];
  dislikedIngredientIds: string[];
};

export type PantryItem = {
  ingredientId: string;
  /** En la unidad del ingrediente. */
  amount: number;
};

/** Un hueco del menú (día + desayuno/comida/cena) con quién come. */
export type MealSlotPlan = {
  /** 'YYYY-MM-DD' */
  date: string;
  slot: MealSlot;
  attendeeIds: string[];
};

export type MenuAssignment = {
  date: string;
  slot: MealSlot;
  /** null si no hay ninguna receta válida para el hueco. */
  recipeId: string | null;
  attendeeIds: string[];
  /** Guarnición para todos los comensales del hueco. */
  sideRecipeId?: string | null;
  /** Plato alternativo para quienes tienen alérgenos que chocan con `recipeId`. */
  altRecipeId?: string | null;
  /** Quienes comen la alternativa; el resto de `attendeeIds` come `recipeId`. */
  altAttendeeIds?: string[];
  /** Motivo cuando recipeId es null, o aviso cuando se relajó el filtro de tiempo para el hueco. */
  reason?: string;
};

/** Básico fijo del hogar (leche, pan...) que se suma cada semana. */
export type Staple = {
  ingredientId: string;
  /** En la unidad del ingrediente. */
  weeklyAmount: number;
};

/** Sustitutos por defecto: slug del ingrediente → slugs sustitutos por orden de preferencia. */
export type SubstituteMap = Record<string, string[]>;

export type ShoppingItem = {
  /** Ingrediente cuyo producto se compra (si hubo sustitución, es el sustituto). */
  ingredientId: string;
  /** Ingredientes pedidos por el menú que se han sustituido por este (vacío si ninguno). */
  substitutesFor: string[];
  productId: string;
  /** En la unidad del ingrediente, ya restada la despensa. */
  neededAmount: number;
  unit: AmountUnit;
  packages: number;
  estimatedPrice: number;
  /** Lo que sobra tras comprar, en la unidad del ingrediente. */
  leftoverAmount: number;
  aisle: string;
};

export type MissingItem = {
  ingredientId: string;
  neededAmount: number;
  unit: AmountUnit;
};

export type ShoppingList = {
  items: ShoppingItem[];
  missing: MissingItem[];
  total: number;
};

export type PantryChange = {
  ingredientId: string;
  /** Positivo al comprar, negativo al cocinar (lo realmente descontado). */
  delta: number;
};
