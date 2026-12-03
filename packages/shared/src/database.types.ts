export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          after: Json | null
          before: Json | null
          created_at: string
          id: number
          row_id: string
          table_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          id?: never
          row_id: string
          table_name: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          id?: never
          row_id?: string
          table_name?: string
        }
        Relationships: []
      }
      brands: {
        Row: {
          id: string
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
          slug: string
        }
        Update: {
          id?: string
          name?: string
          slug?: string
        }
        Relationships: []
      }
      cart_items: {
        Row: {
          created_at: string
          customer_id: string
          qty: number
          updated_at: string
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          qty: number
          updated_at?: string
          variant_id: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          qty?: number
          updated_at?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cart_items_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cart_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cart_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "variant_availability"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          group_id: string
          hygiene_note: string | null
          id: string
          is_active: boolean
          name: string
          slug: string
          sort_order: number
          try_mode: Database["public"]["Enums"]["try_mode"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id: string
          hygiene_note?: string | null
          id?: string
          is_active?: boolean
          name: string
          slug: string
          sort_order?: number
          try_mode: Database["public"]["Enums"]["try_mode"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          group_id?: string
          hygiene_note?: string | null
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          sort_order?: number
          try_mode?: Database["public"]["Enums"]["try_mode"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "category_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      category_attributes: {
        Row: {
          category_id: string
          created_at: string
          id: string
          is_comparable: boolean
          is_filterable: boolean
          key: string
          label: string
          options: string[] | null
          scope: Database["public"]["Enums"]["attribute_scope"]
          sort_order: number
          type: Database["public"]["Enums"]["attribute_type"]
          unit: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          id?: string
          is_comparable?: boolean
          is_filterable?: boolean
          key: string
          label: string
          options?: string[] | null
          scope?: Database["public"]["Enums"]["attribute_scope"]
          sort_order?: number
          type: Database["public"]["Enums"]["attribute_type"]
          unit?: string | null
          updated_at?: string
        }
        Update: {
          category_id?: string
          created_at?: string
          id?: string
          is_comparable?: boolean
          is_filterable?: boolean
          key?: string
          label?: string
          options?: string[] | null
          scope?: Database["public"]["Enums"]["attribute_scope"]
          sort_order?: number
          type?: Database["public"]["Enums"]["attribute_type"]
          unit?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "category_attributes_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      category_groups: {
        Row: {
          id: string
          name: string
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          id?: string
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      demo_areas: {
        Row: {
          capacity: number
          created_at: string
          id: string
          is_active: boolean
          is_reservable: boolean
          kind: Database["public"]["Enums"]["demo_area_kind"]
          name: string
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capacity: number
          created_at?: string
          id?: string
          is_active?: boolean
          is_reservable: boolean
          kind: Database["public"]["Enums"]["demo_area_kind"]
          name: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          capacity?: number
          created_at?: string
          id?: string
          is_active?: boolean
          is_reservable?: boolean
          kind?: Database["public"]["Enums"]["demo_area_kind"]
          name?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      demo_unit_blocks: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_current: boolean
          kind: string
          period: unknown
          unit_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_current?: boolean
          kind: string
          period: unknown
          unit_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_current?: boolean
          kind?: string
          period?: unknown
          unit_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_unit_blocks_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "counted_demo_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demo_unit_blocks_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "demo_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demo_unit_blocks_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "reservable_unit_list"
            referencedColumns: ["unit_id"]
          },
        ]
      }
      demo_unit_events: {
        Row: {
          actor_id: string | null
          created_at: string
          id: string
          new_status: Database["public"]["Enums"]["demo_unit_status"]
          note: string | null
          old_status: Database["public"]["Enums"]["demo_unit_status"]
          service_until: string | null
          unit_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          id?: string
          new_status: Database["public"]["Enums"]["demo_unit_status"]
          note?: string | null
          old_status: Database["public"]["Enums"]["demo_unit_status"]
          service_until?: string | null
          unit_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          id?: string
          new_status?: Database["public"]["Enums"]["demo_unit_status"]
          note?: string | null
          old_status?: Database["public"]["Enums"]["demo_unit_status"]
          service_until?: string | null
          unit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_unit_events_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "counted_demo_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demo_unit_events_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "demo_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demo_unit_events_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "reservable_unit_list"
            referencedColumns: ["unit_id"]
          },
        ]
      }
      demo_unit_occupancy: {
        Row: {
          block_id: string | null
          id: string
          item_id: string | null
          period: unknown
          unit_id: string
        }
        ComputedFields: never
        Insert: {
          block_id?: string | null
          id?: string
          item_id?: string | null
          period: unknown
          unit_id: string
        }
        Update: {
          block_id?: string | null
          id?: string
          item_id?: string | null
          period?: unknown
          unit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_unit_occupancy_block_id_fkey"
            columns: ["block_id"]
            isOneToOne: true
            referencedRelation: "demo_unit_blocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demo_unit_occupancy_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: true
            referencedRelation: "reservation_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demo_unit_occupancy_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "counted_demo_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demo_unit_occupancy_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "demo_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demo_unit_occupancy_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "reservable_unit_list"
            referencedColumns: ["unit_id"]
          },
        ]
      }
      demo_units: {
        Row: {
          area_id: string
          code: string
          created_at: string
          id: string
          service_until: string | null
          status: Database["public"]["Enums"]["demo_unit_status"]
          status_changed_at: string
          updated_at: string
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          area_id: string
          code: string
          created_at?: string
          id?: string
          service_until?: string | null
          status?: Database["public"]["Enums"]["demo_unit_status"]
          status_changed_at?: string
          updated_at?: string
          variant_id: string
        }
        Update: {
          area_id?: string
          code?: string
          created_at?: string
          id?: string
          service_until?: string | null
          status?: Database["public"]["Enums"]["demo_unit_status"]
          status_changed_at?: string
          updated_at?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "demo_units_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "demo_areas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demo_units_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demo_units_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "variant_availability"
            referencedColumns: ["id"]
          },
        ]
      }
      opening_hours: {
        Row: {
          closes_at: string | null
          isodow: number
          opens_at: string | null
        }
        ComputedFields: never
        Insert: {
          closes_at?: string | null
          isodow: number
          opens_at?: string | null
        }
        Update: {
          closes_at?: string | null
          isodow?: number
          opens_at?: string | null
        }
        Relationships: []
      }
      order_items: {
        Row: {
          id: string
          item_name: string
          order_id: string
          qty: number
          unit_price_idr: number
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          item_name: string
          order_id: string
          qty: number
          unit_price_idr: number
          variant_id: string
        }
        Update: {
          id?: string
          item_name?: string
          order_id?: string
          qty?: number
          unit_price_idr?: number
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "variant_availability"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: Database["public"]["Enums"]["order_cancelled_by"] | null
          code: string
          completed_at: string | null
          created_at: string
          customer_id: string | null
          expired_at: string | null
          id: string
          note: string | null
          payment_method: Database["public"]["Enums"]["payment_method"] | null
          pickup_deadline: string | null
          pickup_name: string
          pickup_whatsapp: string
          preparing_at: string | null
          ready_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          total_idr: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?:
            | Database["public"]["Enums"]["order_cancelled_by"]
            | null
          code: string
          completed_at?: string | null
          created_at?: string
          customer_id?: string | null
          expired_at?: string | null
          id?: string
          note?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"] | null
          pickup_deadline?: string | null
          pickup_name: string
          pickup_whatsapp: string
          preparing_at?: string | null
          ready_at?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          total_idr: number
          updated_at?: string
        }
        Update: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?:
            | Database["public"]["Enums"]["order_cancelled_by"]
            | null
          code?: string
          completed_at?: string | null
          created_at?: string
          customer_id?: string | null
          expired_at?: string | null
          id?: string
          note?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"] | null
          pickup_deadline?: string | null
          pickup_name?: string
          pickup_whatsapp?: string
          preparing_at?: string | null
          ready_at?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          total_idr?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      product_images: {
        Row: {
          alt: string
          id: string
          kind: Database["public"]["Enums"]["image_kind"]
          product_id: string
          sort_order: number
          storage_path: string
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          alt?: string
          id?: string
          kind?: Database["public"]["Enums"]["image_kind"]
          product_id: string
          sort_order?: number
          storage_path: string
          variant_id?: string | null
        }
        Update: {
          alt?: string
          id?: string
          kind?: Database["public"]["Enums"]["image_kind"]
          product_id?: string
          sort_order?: number
          storage_path?: string
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_images_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "catalog_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_images_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "compare_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_images_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_images_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_images_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "variant_availability"
            referencedColumns: ["id"]
          },
        ]
      }
      product_variants: {
        Row: {
          attributes: NonNullable<Json>
          created_at: string
          id: string
          is_active: boolean
          name: string
          price_idr: number
          product_id: string
          sku: string
          sort_order: number
          stock_qty: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attributes?: NonNullable<Json>
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          price_idr: number
          product_id: string
          sku: string
          sort_order?: number
          stock_qty?: number
          updated_at?: string
        }
        Update: {
          attributes?: NonNullable<Json>
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          price_idr?: number
          product_id?: string
          sku?: string
          sort_order?: number
          stock_qty?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "catalog_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "compare_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          brand_id: string
          category_id: string
          contour_side_svg: string | null
          contour_top_svg: string | null
          created_at: string
          description: string
          eloshapes_url: string | null
          id: string
          is_active: boolean
          is_for_sale: boolean
          model_name: string
          slug: string
          spec_source_url: string | null
          specs: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand_id: string
          category_id: string
          contour_side_svg?: string | null
          contour_top_svg?: string | null
          created_at?: string
          description?: string
          eloshapes_url?: string | null
          id?: string
          is_active?: boolean
          is_for_sale?: boolean
          model_name: string
          slug: string
          spec_source_url?: string | null
          specs?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          brand_id?: string
          category_id?: string
          contour_side_svg?: string | null
          contour_top_svg?: string | null
          created_at?: string
          description?: string
          eloshapes_url?: string | null
          id?: string
          is_active?: boolean
          is_for_sale?: boolean
          model_name?: string
          slug?: string
          spec_source_url?: string | null
          specs?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string
          id: string
          is_active: boolean
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name?: string
          id: string
          is_active?: boolean
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          is_active?: boolean
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      reservation_items: {
        Row: {
          id: string
          is_active: boolean
          lost_unit_id: string | null
          period: unknown
          reservation_id: string
          unit_id: string | null
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          is_active?: boolean
          lost_unit_id?: string | null
          period: unknown
          reservation_id: string
          unit_id?: string | null
          variant_id: string
        }
        Update: {
          id?: string
          is_active?: boolean
          lost_unit_id?: string | null
          period?: unknown
          reservation_id?: string
          unit_id?: string | null
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reservation_items_lost_unit_id_fkey"
            columns: ["lost_unit_id"]
            isOneToOne: false
            referencedRelation: "counted_demo_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservation_items_lost_unit_id_fkey"
            columns: ["lost_unit_id"]
            isOneToOne: false
            referencedRelation: "demo_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservation_items_lost_unit_id_fkey"
            columns: ["lost_unit_id"]
            isOneToOne: false
            referencedRelation: "reservable_unit_list"
            referencedColumns: ["unit_id"]
          },
          {
            foreignKeyName: "reservation_items_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservation_items_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "counted_demo_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservation_items_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "demo_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservation_items_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "reservable_unit_list"
            referencedColumns: ["unit_id"]
          },
          {
            foreignKeyName: "reservation_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservation_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "variant_availability"
            referencedColumns: ["id"]
          },
        ]
      }
      reservation_seats: {
        Row: {
          area_id: string
          id: string
          is_active: boolean
          period: unknown
          reservation_id: string
          seat_no: number
        }
        ComputedFields: never
        Insert: {
          area_id: string
          id?: string
          is_active?: boolean
          period: unknown
          reservation_id: string
          seat_no: number
        }
        Update: {
          area_id?: string
          id?: string
          is_active?: boolean
          period?: unknown
          reservation_id?: string
          seat_no?: number
        }
        Relationships: [
          {
            foreignKeyName: "reservation_seats_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "demo_areas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reservation_seats_reservation_id_fkey"
            columns: ["reservation_id"]
            isOneToOne: false
            referencedRelation: "reservations"
            referencedColumns: ["id"]
          },
        ]
      }
      reservations: {
        Row: {
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          code: string
          created_at: string
          customer_id: string
          ends_at: string
          id: string
          note: string | null
          starts_at: string
          status: Database["public"]["Enums"]["reservation_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          code: string
          created_at?: string
          customer_id: string
          ends_at: string
          id?: string
          note?: string | null
          starts_at: string
          status?: Database["public"]["Enums"]["reservation_status"]
          updated_at?: string
        }
        Update: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          code?: string
          created_at?: string
          customer_id?: string
          ends_at?: string
          id?: string
          note?: string | null
          starts_at?: string
          status?: Database["public"]["Enums"]["reservation_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reservations_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          actor: string | null
          created_at: string
          delta: number
          id: string
          note: string | null
          order_id: string | null
          reason: Database["public"]["Enums"]["stock_reason"]
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          actor?: string | null
          created_at?: string
          delta: number
          id?: string
          note?: string | null
          order_id?: string | null
          reason: Database["public"]["Enums"]["stock_reason"]
          variant_id: string
        }
        Update: {
          actor?: string | null
          created_at?: string
          delta?: number
          id?: string
          note?: string | null
          order_id?: string | null
          reason?: Database["public"]["Enums"]["stock_reason"]
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "variant_availability"
            referencedColumns: ["id"]
          },
        ]
      }
      store_closures: {
        Row: {
          date: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          date: string
          reason?: string
        }
        Update: {
          date?: string
          reason?: string
        }
        Relationships: []
      }
      store_settings: {
        Row: {
          address: string
          cancel_cutoff_minutes: number
          checkin_open_minutes: number
          compare_example_current_id: string | null
          compare_example_target_id: string | null
          directions: string | null
          id: boolean
          maps_url: string | null
          max_active_orders: number
          max_active_reservations: number
          max_days_ahead: number
          max_units_per_order: number
          min_lead_minutes: number
          no_show_after_minutes: number
          pickup_hours: number
          session_minutes: number
          updated_at: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          address: string
          cancel_cutoff_minutes?: number
          checkin_open_minutes?: number
          compare_example_current_id?: string | null
          compare_example_target_id?: string | null
          directions?: string | null
          id?: boolean
          maps_url?: string | null
          max_active_orders?: number
          max_active_reservations?: number
          max_days_ahead?: number
          max_units_per_order?: number
          min_lead_minutes?: number
          no_show_after_minutes?: number
          pickup_hours?: number
          session_minutes?: number
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          address?: string
          cancel_cutoff_minutes?: number
          checkin_open_minutes?: number
          compare_example_current_id?: string | null
          compare_example_target_id?: string | null
          directions?: string | null
          id?: boolean
          maps_url?: string | null
          max_active_orders?: number
          max_active_reservations?: number
          max_days_ahead?: number
          max_units_per_order?: number
          min_lead_minutes?: number
          no_show_after_minutes?: number
          pickup_hours?: number
          session_minutes?: number
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "store_settings_compare_example_current_id_fkey"
            columns: ["compare_example_current_id"]
            isOneToOne: false
            referencedRelation: "catalog_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_settings_compare_example_current_id_fkey"
            columns: ["compare_example_current_id"]
            isOneToOne: false
            referencedRelation: "compare_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_settings_compare_example_current_id_fkey"
            columns: ["compare_example_current_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_settings_compare_example_target_id_fkey"
            columns: ["compare_example_target_id"]
            isOneToOne: false
            referencedRelation: "catalog_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_settings_compare_example_target_id_fkey"
            columns: ["compare_example_target_id"]
            isOneToOne: false
            referencedRelation: "compare_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_settings_compare_example_target_id_fkey"
            columns: ["compare_example_target_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      user_gear: {
        Row: {
          category_id: string
          id: string
          manual_specs: Json | null
          product_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          id?: string
          manual_specs?: Json | null
          product_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          category_id?: string
          id?: string
          manual_specs?: Json | null
          product_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_gear_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_gear_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "catalog_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_gear_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "compare_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_gear_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      wishlist_items: {
        Row: {
          created_at: string
          customer_id: string
          product_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          product_id: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wishlist_items_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wishlist_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "catalog_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wishlist_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "compare_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wishlist_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      catalog_items: {
        Row: {
          brand_name: string | null
          brand_slug: string | null
          category_name: string | null
          category_slug: string | null
          created_at: string | null
          demo_status: string | null
          demo_variant_name: string | null
          demo_variant_sku: string | null
          group_name: string | null
          group_slug: string | null
          group_sort_order: number | null
          id: string | null
          image_path: string | null
          model_name: string | null
          price_max: number | null
          price_min: number | null
          slug: string | null
          specs: Json | null
          stock_total: number | null
          try_mode: Database["public"]["Enums"]["try_mode"] | null
          variant_attributes: Json | null
        }
        ComputedFields: never
        Relationships: []
      }
      compare_items: {
        Row: {
          brand_name: string | null
          brand_slug: string | null
          category_slug: string | null
          demo_status: string | null
          demo_variant_name: string | null
          demo_variant_sku: string | null
          eloshapes_url: string | null
          id: string | null
          is_for_sale: boolean | null
          model_name: string | null
          price_max: number | null
          price_min: number | null
          slug: string | null
          specs: Json | null
        }
        ComputedFields: never
        Relationships: []
      }
      counted_demo_units: {
        Row: {
          code: string | null
          id: string | null
          product_id: string | null
          rank: number | null
          status: Database["public"]["Enums"]["demo_unit_status"] | null
          variant_id: string | null
          variant_name: string | null
          variant_sku: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "demo_units_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demo_units_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "variant_availability"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "catalog_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "compare_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      reservable_unit_list: {
        Row: {
          area_id: string | null
          code: string | null
          service_until: string | null
          status: Database["public"]["Enums"]["demo_unit_status"] | null
          unit_id: string | null
          variant_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "demo_units_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "demo_areas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demo_units_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "demo_units_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "variant_availability"
            referencedColumns: ["id"]
          },
        ]
      }
      variant_availability: {
        Row: {
          attributes: Json | null
          demo_status: string | null
          id: string | null
          image_path: string | null
          name: string | null
          price_idr: number | null
          product_id: string | null
          sku: string | null
          sort_order: number | null
          stock_qty: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "catalog_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "compare_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      area_has_free_seat: {
        Args: { p_area_id: string; p_period: unknown }
        Returns: boolean
      }
      cancel_order: { Args: { p_code: string }; Returns: undefined }
      cancel_reservation: { Args: { p_code: string }; Returns: undefined }
      cart_add: { Args: { p_variant_id: string }; Returns: number }
      cart_lines: {
        Args: Record<PropertyKey, never>
        Returns: {
          added_at: string
          brand_name: string
          category_slug: string
          image_path: string
          model_name: string
          price_idr: number
          product_slug: string
          qty: number
          sellable: boolean
          sku: string
          stock_qty: number
          variant_id: string
          variant_name: string
        }[]
      }
      cart_set_qty: {
        Args: { p_qty: number; p_variant_id: string }
        Returns: undefined
      }
      checkout: {
        Args: {
          p_expected_total: number
          p_note: string
          p_pickup_name: string
          p_pickup_whatsapp: string
          p_profile_whatsapp?: string
        }
        Returns: string
      }
      close_overdue_reservations: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      create_reservation: {
        Args: { p_note?: string; p_starts_at: string; p_variant_ids: string[] }
        Returns: string
      }
      current_app_role: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["app_role"]
      }
      default_reservation_area: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      displace_unit_items: {
        Args: { p_period: unknown; p_unit: string }
        Returns: undefined
      }
      heal_unit_items: { Args: { p_unit: string }; Returns: undefined }
      is_owner: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_variant_sellable: { Args: { p_variant_id: string }; Returns: boolean }
      keep_reservation_without_lost: {
        Args: { p_code: string }
        Returns: undefined
      }
      lock_variant: { Args: { p_variant: string }; Returns: undefined }
      new_order_code: { Args: Record<PropertyKey, never>; Returns: string }
      new_reservation_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      plan_reservation: {
        Args: { p_customer: string; p_period: unknown; p_variant_ids: string[] }
        Returns: {
          plan: Json
          reason: string
          reason_variant_id: string
        }[]
      }
      release_walk_in_units: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      reservable_units: {
        Args: Record<PropertyKey, never>
        Returns: {
          area_id: string
          code: string
          status: Database["public"]["Enums"]["demo_unit_status"]
          unit_id: string
          variant_id: string
        }[]
      }
      reservable_variants: {
        Args: Record<PropertyKey, never>
        Returns: {
          area_id: string
          area_name: string
          assignable_units: number
          brand_name: string
          category_name: string
          category_slug: string
          category_sort: number
          model_name: string
          product_slug: string
          servicing_units: number
          servicing_until: string
          sku: string
          variant_id: string
          variant_name: string
        }[]
      }
      reservation_contacts: {
        Args: { p_reservation_ids: string[] }
        Returns: {
          full_name: string
          reservation_id: string
          whatsapp: string
        }[]
      }
      reservation_ops_check: {
        Args: Record<PropertyKey, never>
        Returns: {
          items_published: boolean
          job_active: boolean
          job_schedule: string
          realtime_published: boolean
          units_published: boolean
          walk_in_job_active: boolean
          walk_in_job_schedule: string
        }[]
      }
      reservation_slots: {
        Args: { p_from: string; p_to: string; p_variant_ids: string[] }
        Returns: {
          available: boolean
          ends_at: string
          reason: string
          reason_variant_id: string
          starts_at: string
        }[]
      }
      revalidate_category_values: {
        Args: { p_category_id: string }
        Returns: undefined
      }
      revalidate_gear_values: {
        Args: { p_category_id: string }
        Returns: undefined
      }
      showroom_horizon: { Args: Record<PropertyKey, never>; Returns: string }
      showroom_seats: {
        Args: { p_until: string }
        Returns: {
          area_id: string
          capacity: number
          overdue_sessions: number
          seats: Json
        }[]
      }
      showroom_units: {
        Args: { p_until: string }
        Returns: {
          area_capacity: number
          area_id: string
          area_kind: Database["public"]["Enums"]["demo_area_kind"]
          area_name: string
          area_reservable: boolean
          area_sort: number
          brand_name: string
          busy: Json
          category_name: string
          category_slug: string
          category_sort: number
          model_name: string
          overdue_session: boolean
          product_slug: string
          service_until: string
          sku: string
          status: Database["public"]["Enums"]["demo_unit_status"]
          try_mode: Database["public"]["Enums"]["try_mode"]
          unit_id: string
          variant_id: string
          variant_name: string
        }[]
      }
      staff_retry_lost_units: { Args: { p_code: string }; Returns: number }
      staff_set_reservation_status: {
        Args: {
          p_code: string
          p_reason?: string
          p_status: Database["public"]["Enums"]["reservation_status"]
        }
        Returns: undefined
      }
      staff_set_unit_status: {
        Args: {
          p_code: string
          p_from?: Database["public"]["Enums"]["demo_unit_status"]
          p_note?: string
          p_status: Database["public"]["Enums"]["demo_unit_status"]
          p_until?: string
        }
        Returns: {
          kind: string
          reservation_code: string
          starts_at: string
          unit_code: string
        }[]
      }
      try_assign_lost_item: { Args: { p_item: string }; Returns: boolean }
      unit_history: {
        Args: { p_code: string }
        Returns: {
          actor_name: string
          created_at: string
          new_status: Database["public"]["Enums"]["demo_unit_status"]
          note: string
          old_status: Database["public"]["Enums"]["demo_unit_status"]
          service_until: string
        }[]
      }
      validate_spec_values: {
        Args: {
          p_category_id: string
          p_scope: Database["public"]["Enums"]["attribute_scope"]
          p_values: Json
        }
        Returns: undefined
      }
      walk_in_release_at: { Args: { p_lent_at: string }; Returns: string }
    }
    Enums: {
      app_role: "customer" | "operator" | "owner"
      attribute_scope: "product" | "variant"
      attribute_type: "number" | "enum" | "multi_enum" | "boolean" | "text"
      demo_area_kind: "desk" | "station" | "free"
      demo_unit_status: "available" | "in_use" | "servicing" | "retired"
      image_kind: "main" | "side" | "detail"
      order_cancelled_by: "customer" | "staff"
      order_status:
        | "pending"
        | "preparing"
        | "ready"
        | "completed"
        | "cancelled"
        | "expired"
      payment_method: "cash" | "qris" | "debit"
      reservation_status:
        | "scheduled"
        | "checked_in"
        | "completed"
        | "cancelled"
        | "no_show"
        | "unrecorded"
      stock_reason:
        | "order"
        | "order_cancelled"
        | "order_expired"
        | "restock"
        | "opname"
        | "damaged"
        | "sold_in_store"
      try_mode: "unit" | "station" | "free"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["customer", "operator", "owner"],
      attribute_scope: ["product", "variant"],
      attribute_type: ["number", "enum", "multi_enum", "boolean", "text"],
      demo_area_kind: ["desk", "station", "free"],
      demo_unit_status: ["available", "in_use", "servicing", "retired"],
      image_kind: ["main", "side", "detail"],
      order_cancelled_by: ["customer", "staff"],
      order_status: [
        "pending",
        "preparing",
        "ready",
        "completed",
        "cancelled",
        "expired",
      ],
      payment_method: ["cash", "qris", "debit"],
      reservation_status: [
        "scheduled",
        "checked_in",
        "completed",
        "cancelled",
        "no_show",
        "unrecorded",
      ],
      stock_reason: [
        "order",
        "order_cancelled",
        "order_expired",
        "restock",
        "opname",
        "damaged",
        "sold_in_store",
      ],
      try_mode: ["unit", "station", "free"],
    },
  },
} as const
