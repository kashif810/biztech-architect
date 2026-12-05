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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      accounting_settings: {
        Row: {
          address: string
          bank_details: string
          company_name: string
          default_credit_days: number
          default_tax_rate: number
          email: string
          id: number
          invoice_next_seq: number
          invoice_prefix: string
          ntn: string
          phone: string
          quotation_next_seq: number
          quotation_prefix: string
          quotation_terms: string
          strn: string
          updated_at: string
          website: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          bank_details?: string
          company_name?: string
          default_credit_days?: number
          default_tax_rate?: number
          email?: string
          id?: number
          invoice_next_seq?: number
          invoice_prefix?: string
          ntn?: string
          phone?: string
          quotation_next_seq?: number
          quotation_prefix?: string
          quotation_terms?: string
          strn?: string
          updated_at?: string
          website?: string
        }
        Update: {
          address?: string
          bank_details?: string
          company_name?: string
          default_credit_days?: number
          default_tax_rate?: number
          email?: string
          id?: number
          invoice_next_seq?: number
          invoice_prefix?: string
          ntn?: string
          phone?: string
          quotation_next_seq?: number
          quotation_prefix?: string
          quotation_terms?: string
          strn?: string
          updated_at?: string
          website?: string
        }
        Relationships: []
      }
      cash_transactions: {
        Row: {
          amount: number
          category: string
          created_at: string
          created_by: string | null
          date: string
          description: string
          id: string
          kind: string
          method: string
          notes: string
          reference_no: string
          source_expense_id: string | null
          source_supplier_payment_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          category?: string
          created_at?: string
          created_by?: string | null
          date?: string
          description?: string
          id?: string
          kind: string
          method?: string
          notes?: string
          reference_no?: string
          source_expense_id?: string | null
          source_supplier_payment_id?: string | null
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          created_by?: string | null
          date?: string
          description?: string
          id?: string
          kind?: string
          method?: string
          notes?: string
          reference_no?: string
          source_expense_id?: string | null
          source_supplier_payment_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cash_transactions_source_expense_id_fkey"
            columns: ["source_expense_id"]
            isOneToOne: true
            referencedRelation: "expenses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cash_transactions_source_supplier_payment_id_fkey"
            columns: ["source_supplier_payment_id"]
            isOneToOne: true
            referencedRelation: "supplier_payments"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          address: string
          city: string
          company: string
          country: string
          created_at: string
          email: string
          id: string
          name: string
          notes: string
          ntn: string
          phone: string
          strn: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          city?: string
          company?: string
          country?: string
          created_at?: string
          email?: string
          id?: string
          name: string
          notes?: string
          ntn?: string
          phone?: string
          strn?: string
          updated_at?: string
        }
        Update: {
          address?: string
          city?: string
          company?: string
          country?: string
          created_at?: string
          email?: string
          id?: string
          name?: string
          notes?: string
          ntn?: string
          phone?: string
          strn?: string
          updated_at?: string
        }
        Relationships: []
      }
      employee_activity: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity: string
          entity_id: string | null
          id: string
          record_data: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity: string
          entity_id?: string | null
          id?: string
          record_data?: NonNullable<Json>
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity?: string
          entity_id?: string | null
          id?: string
          record_data?: NonNullable<Json>
        }
        Relationships: []
      }
      expenses: {
        Row: {
          amount: number
          category: string
          created_at: string
          date: string
          description: string
          id: string
          method: string
          notes: string
          reference_no: string
          tax_amount: number
          updated_at: string
          vendor: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          category?: string
          created_at?: string
          date?: string
          description?: string
          id?: string
          method?: string
          notes?: string
          reference_no?: string
          tax_amount?: number
          updated_at?: string
          vendor?: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          date?: string
          description?: string
          id?: string
          method?: string
          notes?: string
          reference_no?: string
          tax_amount?: number
          updated_at?: string
          vendor?: string
        }
        Relationships: []
      }
      inventory_items: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          id: string
          name: string
          notes: string
          quantity: number
          sku: string
          supplier_id: string | null
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          notes?: string
          quantity?: number
          sku?: string
          supplier_id?: string | null
          unit?: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          notes?: string
          quantity?: number
          sku?: string
          supplier_id?: string | null
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_items_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_purchase_events: {
        Row: {
          created_at: string
          created_by: string | null
          description: string
          id: string
          item_id: string
          line_number: number
          purchase_date: string
          quantity: number
          supplier_bill_id: string | null
          supplier_id: string | null
          total_cost: number | null
          unit_cost: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          item_id: string
          line_number?: number
          purchase_date?: string
          quantity: number
          supplier_bill_id?: string | null
          supplier_id?: string | null
          total_cost?: never
          unit_cost?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          item_id?: string
          line_number?: number
          purchase_date?: string
          quantity?: number
          supplier_bill_id?: string | null
          supplier_id?: string | null
          total_cost?: never
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "inventory_purchase_events_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_purchase_events_supplier_bill_id_fkey"
            columns: ["supplier_bill_id"]
            isOneToOne: false
            referencedRelation: "employee_supplier_bills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_purchase_events_supplier_bill_id_fkey"
            columns: ["supplier_bill_id"]
            isOneToOne: false
            referencedRelation: "supplier_bills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_purchase_events_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_items: {
        Row: {
          amount: number
          description: string
          detail: string
          id: string
          invoice_id: string
          quantity: number
          sort_order: number
          tax_amount: number
          tax_rate: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          amount?: number
          description?: string
          detail?: string
          id?: string
          invoice_id: string
          quantity?: number
          sort_order?: number
          tax_amount?: number
          tax_rate?: number
          unit_price?: number
        }
        Update: {
          amount?: number
          description?: string
          detail?: string
          id?: string
          invoice_id?: string
          quantity?: number
          sort_order?: number
          tax_amount?: number
          tax_rate?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          balance: number
          created_at: string
          currency: string
          customer_id: string | null
          customer_snapshot: NonNullable<Json>
          date: string
          due_date: string | null
          id: string
          notes: string
          number: string
          paid_amount: number
          po_date: string | null
          po_number: string
          quotation_id: string | null
          status: string
          subtotal: number
          tax_amount: number
          tax_rate: number
          terms: string
          total: number
          updated_at: string
          wht_amount: number
          wht_rate: number
        }
        ComputedFields: never
        Insert: {
          balance?: number
          created_at?: string
          currency?: string
          customer_id?: string | null
          customer_snapshot?: NonNullable<Json>
          date?: string
          due_date?: string | null
          id?: string
          notes?: string
          number: string
          paid_amount?: number
          po_date?: string | null
          po_number?: string
          quotation_id?: string | null
          status?: string
          subtotal?: number
          tax_amount?: number
          tax_rate?: number
          terms?: string
          total?: number
          updated_at?: string
          wht_amount?: number
          wht_rate?: number
        }
        Update: {
          balance?: number
          created_at?: string
          currency?: string
          customer_id?: string | null
          customer_snapshot?: NonNullable<Json>
          date?: string
          due_date?: string | null
          id?: string
          notes?: string
          number?: string
          paid_amount?: number
          po_date?: string | null
          po_number?: string
          quotation_id?: string | null
          status?: string
          subtotal?: number
          tax_amount?: number
          tax_rate?: number
          terms?: string
          total?: number
          updated_at?: string
          wht_amount?: number
          wht_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoices_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: false
            referencedRelation: "quotations"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          company: string
          created_at: string
          email: string
          id: string
          message: string
          name: string
          phone: string
          product: string
          qty: string | null
          req_type: string
          source: string
        }
        ComputedFields: never
        Insert: {
          company: string
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
          phone: string
          product: string
          qty?: string | null
          req_type: string
          source?: string
        }
        Update: {
          company?: string
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
          phone?: string
          product?: string
          qty?: string | null
          req_type?: string
          source?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount: number
          bank_name: string
          created_at: string
          customer_id: string | null
          date: string
          id: string
          invoice_id: string | null
          method: string
          notes: string
          reference_no: string
          wht_amount: number
          wht_certificate_no: string
          wht_rate: number
        }
        ComputedFields: never
        Insert: {
          amount?: number
          bank_name?: string
          created_at?: string
          customer_id?: string | null
          date?: string
          id?: string
          invoice_id?: string | null
          method?: string
          notes?: string
          reference_no?: string
          wht_amount?: number
          wht_certificate_no?: string
          wht_rate?: number
        }
        Update: {
          amount?: number
          bank_name?: string
          created_at?: string
          customer_id?: string | null
          date?: string
          id?: string
          invoice_id?: string | null
          method?: string
          notes?: string
          reference_no?: string
          wht_amount?: number
          wht_certificate_no?: string
          wht_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "payments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      product_categories: {
        Row: {
          brands: NonNullable<Json>
          created_at: string
          icon: string
          image_url: string | null
          intro: string
          name: string
          short_name: string
          slug: string
          sort_order: number
          tagline: string
          updated_at: string
          use_cases: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          brands?: NonNullable<Json>
          created_at?: string
          icon?: string
          image_url?: string | null
          intro?: string
          name: string
          short_name: string
          slug: string
          sort_order?: number
          tagline?: string
          updated_at?: string
          use_cases?: NonNullable<Json>
        }
        Update: {
          brands?: NonNullable<Json>
          created_at?: string
          icon?: string
          image_url?: string | null
          intro?: string
          name?: string
          short_name?: string
          slug?: string
          sort_order?: number
          tagline?: string
          updated_at?: string
          use_cases?: NonNullable<Json>
        }
        Relationships: []
      }
      products: {
        Row: {
          billing_period: string | null
          brand: string
          category_slug: string
          created_at: string
          description: string
          featured: boolean
          highlight: string
          id: string
          image_url: string | null
          in_stock: boolean
          max_months: number | null
          min_months: number | null
          name: string
          price: string | null
          price_note: string | null
          sort_order: number
          specs: NonNullable<Json>
          stock: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_period?: string | null
          brand?: string
          category_slug: string
          created_at?: string
          description?: string
          featured?: boolean
          highlight?: string
          id?: string
          image_url?: string | null
          in_stock?: boolean
          max_months?: number | null
          min_months?: number | null
          name: string
          price?: string | null
          price_note?: string | null
          sort_order?: number
          specs?: NonNullable<Json>
          stock?: number
          updated_at?: string
        }
        Update: {
          billing_period?: string | null
          brand?: string
          category_slug?: string
          created_at?: string
          description?: string
          featured?: boolean
          highlight?: string
          id?: string
          image_url?: string | null
          in_stock?: boolean
          max_months?: number | null
          min_months?: number | null
          name?: string
          price?: string | null
          price_note?: string | null
          sort_order?: number
          specs?: NonNullable<Json>
          stock?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_slug_fkey"
            columns: ["category_slug"]
            isOneToOne: false
            referencedRelation: "product_categories"
            referencedColumns: ["slug"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          username: string
        }
        Update: {
          created_at?: string
          id?: string
          username?: string
        }
        Relationships: []
      }
      purchase_orders: {
        Row: {
          created_at: string
          currency: string
          date: string
          delivery_address: string
          expected_delivery: string | null
          id: string
          items: NonNullable<Json>
          notes: string
          number: string
          related_invoice_id: string | null
          status: string
          subtotal: number
          supplier_id: string | null
          supplier_snapshot: NonNullable<Json>
          tax_amount: number
          tax_rate: number
          terms: string
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          date?: string
          delivery_address?: string
          expected_delivery?: string | null
          id?: string
          items?: NonNullable<Json>
          notes?: string
          number?: string
          related_invoice_id?: string | null
          status?: string
          subtotal?: number
          supplier_id?: string | null
          supplier_snapshot?: NonNullable<Json>
          tax_amount?: number
          tax_rate?: number
          terms?: string
          total?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency?: string
          date?: string
          delivery_address?: string
          expected_delivery?: string | null
          id?: string
          items?: NonNullable<Json>
          notes?: string
          number?: string
          related_invoice_id?: string | null
          status?: string
          subtotal?: number
          supplier_id?: string | null
          supplier_snapshot?: NonNullable<Json>
          tax_amount?: number
          tax_rate?: number
          terms?: string
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_orders_related_invoice_id_fkey"
            columns: ["related_invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      quotation_items: {
        Row: {
          amount: number
          description: string
          detail: string
          id: string
          quantity: number
          quotation_id: string
          sort_order: number
          tax_amount: number
          tax_rate: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          amount?: number
          description?: string
          detail?: string
          id?: string
          quantity?: number
          quotation_id: string
          sort_order?: number
          tax_amount?: number
          tax_rate?: number
          unit_price?: number
        }
        Update: {
          amount?: number
          description?: string
          detail?: string
          id?: string
          quantity?: number
          quotation_id?: string
          sort_order?: number
          tax_amount?: number
          tax_rate?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "quotation_items_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: false
            referencedRelation: "quotations"
            referencedColumns: ["id"]
          },
        ]
      }
      quotations: {
        Row: {
          created_at: string
          currency: string
          customer_id: string | null
          customer_snapshot: NonNullable<Json>
          date: string
          id: string
          notes: string
          number: string
          status: string
          subtotal: number
          tax_amount: number
          tax_rate: number
          terms: string
          total: number
          updated_at: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          customer_id?: string | null
          customer_snapshot?: NonNullable<Json>
          date?: string
          id?: string
          notes?: string
          number: string
          status?: string
          subtotal?: number
          tax_amount?: number
          tax_rate?: number
          terms?: string
          total?: number
          updated_at?: string
          valid_until?: string | null
        }
        Update: {
          created_at?: string
          currency?: string
          customer_id?: string | null
          customer_snapshot?: NonNullable<Json>
          date?: string
          id?: string
          notes?: string
          number?: string
          status?: string
          subtotal?: number
          tax_amount?: number
          tax_rate?: number
          terms?: string
          total?: number
          updated_at?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quotations_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          created_at: string
          icon: string
          image_url: string | null
          included: NonNullable<Json>
          industries: NonNullable<Json>
          intro: string
          name: string
          process: NonNullable<Json>
          short_name: string
          slug: string
          sort_order: number
          tagline: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icon?: string
          image_url?: string | null
          included?: NonNullable<Json>
          industries?: NonNullable<Json>
          intro?: string
          name: string
          process?: NonNullable<Json>
          short_name: string
          slug: string
          sort_order?: number
          tagline?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          icon?: string
          image_url?: string | null
          included?: NonNullable<Json>
          industries?: NonNullable<Json>
          intro?: string
          name?: string
          process?: NonNullable<Json>
          short_name?: string
          slug?: string
          sort_order?: number
          tagline?: string
          updated_at?: string
        }
        Relationships: []
      }
      supplier_bills: {
        Row: {
          balance: number
          created_at: string
          credit_days: number
          date: string
          due_date: string | null
          id: string
          items: NonNullable<Json>
          notes: string
          number: string
          paid_amount: number
          related_invoice_id: string | null
          status: string
          subtotal: number
          supplier_id: string | null
          supplier_snapshot: NonNullable<Json>
          tax_amount: number
          tax_rate: number
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          created_at?: string
          credit_days?: number
          date?: string
          due_date?: string | null
          id?: string
          items?: NonNullable<Json>
          notes?: string
          number: string
          paid_amount?: number
          related_invoice_id?: string | null
          status?: string
          subtotal?: number
          supplier_id?: string | null
          supplier_snapshot?: NonNullable<Json>
          tax_amount?: number
          tax_rate?: number
          total?: number
          updated_at?: string
        }
        Update: {
          balance?: number
          created_at?: string
          credit_days?: number
          date?: string
          due_date?: string | null
          id?: string
          items?: NonNullable<Json>
          notes?: string
          number?: string
          paid_amount?: number
          related_invoice_id?: string | null
          status?: string
          subtotal?: number
          supplier_id?: string | null
          supplier_snapshot?: NonNullable<Json>
          tax_amount?: number
          tax_rate?: number
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supplier_bills_related_invoice_id_fkey"
            columns: ["related_invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_bills_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      supplier_payments: {
        Row: {
          amount: number
          bank_name: string
          bill_id: string | null
          created_at: string
          date: string
          id: string
          method: string
          notes: string
          reference_no: string
          supplier_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number
          bank_name?: string
          bill_id?: string | null
          created_at?: string
          date?: string
          id?: string
          method?: string
          notes?: string
          reference_no?: string
          supplier_id?: string | null
        }
        Update: {
          amount?: number
          bank_name?: string
          bill_id?: string | null
          created_at?: string
          date?: string
          id?: string
          method?: string
          notes?: string
          reference_no?: string
          supplier_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_payments_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: false
            referencedRelation: "employee_supplier_bills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payments_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: false
            referencedRelation: "supplier_bills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "supplier_payments_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          address: string
          bank_details: string
          city: string
          company: string
          country: string
          created_at: string
          default_credit_days: number
          email: string
          id: string
          name: string
          notes: string
          ntn: string
          phone: string
          strn: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          bank_details?: string
          city?: string
          company?: string
          country?: string
          created_at?: string
          default_credit_days?: number
          email?: string
          id?: string
          name: string
          notes?: string
          ntn?: string
          phone?: string
          strn?: string
          updated_at?: string
        }
        Update: {
          address?: string
          bank_details?: string
          city?: string
          company?: string
          country?: string
          created_at?: string
          default_credit_days?: number
          email?: string
          id?: string
          name?: string
          notes?: string
          ntn?: string
          phone?: string
          strn?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      employee_supplier_bills: {
        Row: {
          balance: number | null
          created_at: string | null
          credit_days: number | null
          date: string | null
          due_date: string | null
          id: string | null
          notes: string | null
          number: string | null
          paid_amount: number | null
          status: string | null
          subtotal: number | null
          supplier_id: string | null
          supplier_snapshot: Json | null
          tax_amount: number | null
          tax_rate: number | null
          total: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          balance?: number | null
          created_at?: string | null
          credit_days?: number | null
          date?: string | null
          due_date?: string | null
          id?: string | null
          notes?: string | null
          number?: string | null
          paid_amount?: number | null
          status?: string | null
          subtotal?: number | null
          supplier_id?: string | null
          supplier_snapshot?: Json | null
          tax_amount?: number | null
          tax_rate?: number | null
          total?: number | null
          updated_at?: string | null
        }
        Update: {
          balance?: number | null
          created_at?: string | null
          credit_days?: number | null
          date?: string | null
          due_date?: string | null
          id?: string | null
          notes?: string | null
          number?: string | null
          paid_amount?: number | null
          status?: string | null
          subtotal?: number | null
          supplier_id?: string | null
          supplier_snapshot?: Json | null
          tax_amount?: number | null
          tax_rate?: number | null
          total?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_bills_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      employee_create_supplier_bill: { Args: { p_bill: Json }; Returns: Json }
      has_app_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      next_document_number: { Args: { doc_type: string }; Returns: string }
    }
    Enums: {
      app_role: "owner" | "employee"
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
      app_role: ["owner", "employee"],
    },
  },
} as const
