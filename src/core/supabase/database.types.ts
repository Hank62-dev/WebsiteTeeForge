/**
 * Database types mirroring supabase/migrations/001_initial_schema.sql.
 * Regenerate with: pnpm dlx supabase gen types typescript --linked > src/core/supabase/database.types.ts
 */
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type ArTrackingMode = 'pose_upper_body' | 'face_matrix' | 'ai_vton'
export type VariantSize = 'S' | 'M' | 'L' | 'XL' | 'ONE_SIZE'

export interface Database {
  __InternalSupabase: {
    PostgrestVersion: '12'
  }
  public: {
    Tables: {
      categories: {
        Row: {
          id: string
          slug: string
          name: string
          ar_tracking_mode: ArTrackingMode
          sort_order: number | null
          created_at: string | null
        }
        Insert: {
          id?: string
          slug: string
          name: string
          ar_tracking_mode: ArTrackingMode
          sort_order?: number | null
          created_at?: string | null
        }
        Update: Partial<Database['public']['Tables']['categories']['Insert']>
        Relationships: []
      }
      products: {
        Row: {
          id: string
          category_id: string
          name: string
          slug: string
          description: string | null
          base_price: number
          thumbnail_url: string
          model_glb_url: string
          ar_config: Json
          tryon_image_url: string | null
          tryon_prompt: string | null
          is_featured: boolean | null
          is_active: boolean | null
          created_at: string | null
        }
        Insert: {
          id?: string
          category_id: string
          name: string
          slug: string
          description?: string | null
          base_price: number
          thumbnail_url: string
          model_glb_url: string
          ar_config?: Json
          tryon_image_url?: string | null
          tryon_prompt?: string | null
          is_featured?: boolean | null
          is_active?: boolean | null
          created_at?: string | null
        }
        Update: Partial<Database['public']['Tables']['products']['Insert']>
        Relationships: [
          {
            foreignKeyName: 'products_category_id_fkey'
            columns: ['category_id']
            isOneToOne: false
            referencedRelation: 'categories'
            referencedColumns: ['id']
          },
        ]
      }
      product_variants: {
        Row: {
          id: string
          product_id: string
          color_name: string
          color_hex: string
          size: VariantSize
          stock_quantity: number
        }
        Insert: {
          id?: string
          product_id: string
          color_name: string
          color_hex: string
          size: VariantSize
          stock_quantity?: number
        }
        Update: Partial<Database['public']['Tables']['product_variants']['Insert']>
        Relationships: [
          {
            foreignKeyName: 'product_variants_product_id_fkey'
            columns: ['product_id']
            isOneToOne: false
            referencedRelation: 'products'
            referencedColumns: ['id']
          },
        ]
      }
      orders: {
        Row: {
          id: string
          customer_name: string
          customer_email: string
          customer_phone: string
          shipping_address: string
          total_amount: number
          status: string
          created_at: string
        }
        Insert: {
          id?: string
          customer_name: string
          customer_email: string
          customer_phone: string
          shipping_address: string
          total_amount: number
          status?: string
          created_at?: string
        }
        Update: Partial<Database['public']['Tables']['orders']['Insert']>
        Relationships: []
      }
      order_items: {
        Row: {
          id: string
          order_id: string
          product_id: string
          variant_id: string
          quantity: number
          unit_price: number
        }
        Insert: {
          id?: string
          order_id: string
          product_id: string
          variant_id: string
          quantity: number
          unit_price: number
        }
        Update: Partial<Database['public']['Tables']['order_items']['Insert']>
        Relationships: [
          {
            foreignKeyName: 'order_items_order_id_fkey'
            columns: ['order_id']
            isOneToOne: false
            referencedRelation: 'orders'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'order_items_product_id_fkey'
            columns: ['product_id']
            isOneToOne: false
            referencedRelation: 'products'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'order_items_variant_id_fkey'
            columns: ['variant_id']
            isOneToOne: false
            referencedRelation: 'product_variants'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: { [_ in never]: never }
    Functions: {
      is_admin: {
        Args: Record<string, never>
        Returns: boolean
      }
      place_order: {
        Args: {
          p_customer_name: string
          p_customer_email: string
          p_customer_phone: string
          p_shipping_address: string
          p_items: Json
        }
        Returns: string
      }
    }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}
