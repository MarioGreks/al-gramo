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
};

export type PersonInsert = {
  household_id: string;
  name: string;
  portion_factor?: number;
  allergens?: string[];
  disliked_ingredient_ids?: string[];
  is_active?: boolean;
};

export type Ingredient = {
  id: string;
  slug: string;
  name: string;
  category: string;
  aisle: string;
  unit: string;
  grams_per_unit: number | null;
  allergens: string[];
};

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
    };
    Views: { [_ in never]: never };
    Functions: {
      create_household: { Args: { p_name: string }; Returns: Household };
      join_household: { Args: { p_code: string }; Returns: Household };
      regenerate_invite_code: { Args: { hid: string }; Returns: Household };
    };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};
