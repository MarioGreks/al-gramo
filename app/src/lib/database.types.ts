/**
 * Tipos mínimos escritos a mano de las tablas y funciones de Supabase que usa la app.
 * Reflejan supabase/migrations (esquema inicial). Si el esquema crece, conviene
 * sustituirlos por los generados con `supabase gen types`.
 */

export type Household = {
  id: string;
  created_at: string;
  name: string;
  invite_code: string;
  /** { maxPrepWeekday, maxPrepWeekend, weeklyBudget }: ver supabase/migrations/20261128000002. */
  menu_prefs: Record<string, number | boolean | null>;
};

/** APK que hay que instalar a mano: ver supabase/migrations/20261224000002. */
export type AppRelease = {
  id: boolean;
  runtime_version: string;
  version: string;
  url: string;
};

export type HouseholdMember = {
  household_id: string;
  user_id: string;
  role: 'admin' | 'miembro';
  created_at: string;
};

export type Person = {
  id: string;
  created_at: string;
  household_id: string;
  name: string;
  portion_factor: number;
  allergens: string[];
  disliked_ingredient_ids: string[];
  is_active: boolean;
  /** Emoji que eligió la persona; null = iniciales. */
  icon: string | null;
};

export type PersonInsert = {
  household_id: string;
  name: string;
  portion_factor?: number;
  allergens?: string[];
  disliked_ingredient_ids?: string[];
  is_active?: boolean;
  icon?: string | null;
};

export type Ingredient = {
  id: string;
  slug: string;
  name: string;
  category: string;
  aisle: string;
  unit: AmountUnit;
  grams_per_unit: number | null;
  allergens: string[];
};

export type AmountUnit = 'g' | 'ml' | 'ud';
export type MealSlotName = 'desayuno' | 'comida' | 'cena';

export type Supermarket = { id: string; created_at: string; slug: string; name: string };

export type Product = {
  id: string;
  created_at: string;
  supermarket_id: string;
  external_id: string;
  name: string;
  brand: string | null;
  package_amount: number | null;
  package_unit: AmountUnit | null;
  price: number | null;
  unit_price: number | null;
  ingredient_id: string | null;
  category_path: string | null;
  image_url: string | null;
  is_active: boolean;
  updated_at: string;
};

export type Recipe = {
  id: string;
  created_at: string;
  title: string;
  description: string | null;
  steps: string[];
  base_servings: number;
  prep_minutes: number | null;
  meal_slots: MealSlotName[];
  category: string | null;
  tags: string[];
  photo_url: string | null;
  /** Autor de la foto. */
  photo_credit: string | null;
  /** Título de la obra: solo en licencias CC anteriores a la 4.0, que obligan a citarlo. */
  photo_title: string | null;
  photo_license: string | null;
  photo_license_url: string | null;
  photo_source_url: string | null;
  source: 'base' | 'ia' | 'hogar';
  household_id: string | null;
  /** Ingredientes escritos a mano (solo se muestran). */
  extra_ingredients: string[];
};

export type RecipeInsert = {
  title: string;
  description?: string | null;
  steps?: string[];
  base_servings: number;
  prep_minutes?: number | null;
  meal_slots: MealSlotName[];
  category?: string | null;
  source: 'base' | 'ia' | 'hogar';
  household_id: string | null;
  extra_ingredients?: string[];
};

export type RecipeIngredient = {
  recipe_id: string;
  ingredient_id: string;
  grams_per_serving: number;
  optional: boolean;
};

export type Menu = {
  id: string;
  created_at: string;
  household_id: string;
  week_start: string;
  supermarket_id: string | null;
};

export type MenuMeal = {
  id: string;
  created_at: string;
  menu_id: string;
  date: string;
  slot: MealSlotName;
  recipe_id: string;
  cooked_at: string | null;
  side_recipe_id: string | null;
  alt_recipe_id: string | null;
};

export type MenuMealInsert = {
  menu_id: string;
  date: string;
  slot: MealSlotName;
  recipe_id: string;
  cooked_at?: string | null;
  side_recipe_id?: string | null;
  alt_recipe_id?: string | null;
};

export type MealAttendance = { menu_meal_id: string; person_id: string; eats_alt: boolean };
export type MealAttendanceInsert = { menu_meal_id: string; person_id: string; eats_alt?: boolean };

export type RecipeRating = {
  recipe_id: string;
  household_id: string;
  user_id: string;
  stars: number;
  updated_at: string;
};

export type RecipeRatingInsert = {
  recipe_id: string;
  household_id: string;
  user_id?: string;
  stars: number;
  updated_at?: string;
};

export type PantryItem = {
  id: string;
  created_at: string;
  household_id: string;
  ingredient_id: string;
  amount: number;
  unit: AmountUnit;
  updated_at: string;
};

export type PantryItemInsert = {
  household_id: string;
  ingredient_id: string;
  amount: number;
  unit?: AmountUnit;
  updated_at?: string;
};

export type ShoppingItemRow = {
  id: string;
  created_at: string;
  household_id: string;
  menu_id: string | null;
  ingredient_id: string | null;
  custom_name: string | null;
  product_id: string | null;
  needed_amount: number | null;
  unit: AmountUnit | null;
  packages: number | null;
  estimated_price: number | null;
  aisle: string | null;
  checked: boolean;
  checked_by: string | null;
  checked_at: string | null;
};

export type ShoppingItemInsert = {
  household_id: string;
  menu_id?: string | null;
  ingredient_id?: string | null;
  custom_name?: string | null;
  product_id?: string | null;
  needed_amount?: number | null;
  unit?: AmountUnit | null;
  packages?: number | null;
  estimated_price?: number | null;
  aisle?: string | null;
  checked?: boolean;
  checked_by?: string | null;
  checked_at?: string | null;
};

export type HouseholdStaple = {
  id: string;
  household_id: string;
  ingredient_id: string;
  weekly_amount: number;
};

/** Línea guardada de un ticket; los importes son los pagados. */
export type ReceiptLine = {
  name: string;
  quantity: number;
  /** Kilos si se vende a peso; 0 si se vende por unidades. */
  kg: number;
  unitPrice: number;
  price: number;
};

export type Receipt = {
  id: string;
  created_at: string;
  household_id: string;
  week_start: string;
  purchased_on: string;
  store: string;
  total: number;
  created_by: string | null;
  lines: ReceiptLine[];
};

export type PreferredProduct = { household_id: string; ingredient_id: string; product_id: string };

export type Database = {
  public: {
    Tables: {
      households: {
        Row: Household;
        Insert: { name: string; invite_code: string };
        Update: { name?: string };
        Relationships: [];
      };
      household_members: {
        Row: HouseholdMember;
        Insert: { household_id: string; user_id: string; role?: 'admin' | 'miembro' };
        Update: { role?: 'admin' | 'miembro' };
        Relationships: [];
      };
      people: {
        Row: Person;
        Insert: PersonInsert;
        Update: Partial<PersonInsert>;
        Relationships: [];
      };
      ingredients: {
        Row: Ingredient;
        Insert: never;
        Update: never;
        Relationships: [];
      };
      app_release: { Row: AppRelease; Insert: never; Update: never; Relationships: [] };
      supermarkets: { Row: Supermarket; Insert: never; Update: never; Relationships: [] };
      products: { Row: Product; Insert: never; Update: never; Relationships: [] };
      recipes: { Row: Recipe; Insert: RecipeInsert; Update: Partial<RecipeInsert>; Relationships: [] };
      recipe_ingredients: {
        Row: RecipeIngredient;
        Insert: { recipe_id: string; ingredient_id: string; grams_per_serving: number; optional?: boolean };
        Update: Partial<RecipeIngredient>;
        Relationships: [];
      };
      menus: {
        Row: Menu;
        Insert: { household_id: string; week_start: string; supermarket_id?: string | null };
        Update: { supermarket_id?: string | null };
        Relationships: [];
      };
      menu_meals: {
        Row: MenuMeal;
        Insert: MenuMealInsert;
        Update: Partial<MenuMealInsert>;
        Relationships: [];
      };
      meal_attendance: {
        Row: MealAttendance;
        Insert: MealAttendanceInsert;
        Update: Partial<MealAttendanceInsert>;
        Relationships: [];
      };
      recipe_ratings: {
        Row: RecipeRating;
        Insert: RecipeRatingInsert;
        Update: Partial<RecipeRatingInsert>;
        Relationships: [];
      };
      pantry_items: {
        Row: PantryItem;
        Insert: PantryItemInsert;
        Update: Partial<PantryItemInsert>;
        Relationships: [];
      };
      shopping_items: {
        Row: ShoppingItemRow;
        Insert: ShoppingItemInsert;
        Update: Partial<ShoppingItemInsert>;
        Relationships: [];
      };
      receipts: { Row: Receipt; Insert: never; Update: never; Relationships: [] };
      household_staples: { Row: HouseholdStaple; Insert: never; Update: never; Relationships: [] };
      preferred_products: { Row: PreferredProduct; Insert: never; Update: never; Relationships: [] };
    };
    Views: { [_ in never]: never };
    Functions: {
      create_household: { Args: { p_name: string }; Returns: Household };
      join_household: { Args: { p_code: string }; Returns: Household };
      regenerate_invite_code: { Args: { hid: string }; Returns: Household };
      leave_household: { Args: { hid: string }; Returns: undefined };
      set_menu_prefs: { Args: { p_household: string; p_prefs: Record<string, number | boolean | null> }; Returns: Household };
      adjust_pantry: {
        Args: { p_household: string; p_items: { ingredient_id: string; delta: number; unit: AmountUnit }[] };
        Returns: PantryItem[];
      };
      check_shopping_item: {
        Args: { p_item: string; p_checked: boolean; p_pantry: { ingredient_id: string; delta: number; unit: AmountUnit }[] };
        Returns: boolean;
      };
      mark_meal_cooked: {
        Args: { p_meal: string; p_pantry: { ingredient_id: string; delta: number; unit: AmountUnit }[] };
        Returns: boolean;
      };
      save_receipt: {
        Args: {
          p_household: string;
          p_week: string;
          p_date: string;
          p_store: string;
          p_total: number;
          p_pantry: { ingredient_id: string; delta: number; unit: AmountUnit }[];
          p_items: string[];
          p_lines?: ReceiptLine[];
        };
        Returns: undefined;
      };
      add_menu_meal: {
        Args: {
          p_menu: string;
          p_date: string;
          p_slot: MealSlotName;
          p_recipe: string;
          p_side: string | null;
          p_attendees: string[];
        };
        Returns: string;
      };
      replace_shopping_items: {
        Args: { p_household: string; p_menu: string; p_rows: ShoppingItemInsert[] };
        Returns: undefined;
      };
      replace_menu_meals: {
        Args: {
          p_menu: string;
          p_meals: {
            date: string;
            slot: MealSlotName;
            recipe_id: string;
            side_recipe_id: string | null;
            alt_recipe_id: string | null;
            attendee_ids: string[];
            alt_attendee_ids: string[];
          }[];
        };
        Returns: undefined;
      };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
