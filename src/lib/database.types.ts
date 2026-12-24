
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "activity": {
                  Row: {
                    "action": string,"actor": string,"business_id": string,"created_at": string,"detail": NonNullable<Json>,"id": number,"lead_id": string | null,"record_id": string,"record_type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor": string,"business_id": string,"created_at"?: string,"detail"?: NonNullable<Json>,"id"?: never,"lead_id"?: string | null,"record_id": string,"record_type": string
                  }
                  Update: {
                    "action"?: string,"actor"?: string,"business_id"?: string,"created_at"?: string,"detail"?: NonNullable<Json>,"id"?: never,"lead_id"?: string | null,"record_id"?: string,"record_type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "business"
      referencedColumns: ["id"]
    }
                  ]
                },"appointment": {
                  Row: {
                    "business_id": string,"created_at": string,"ends_at": string,"id": string,"lead_id": string,"starts_at": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"created_at"?: string,"ends_at": string,"id"?: string,"lead_id": string,"starts_at": string,"status"?: string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"ends_at"?: string,"id"?: string,"lead_id"?: string,"starts_at"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "appointment_business_id_lead_id_fkey"
      columns: ["business_id","lead_id"]
isOneToOne: false
      referencedRelation: "lead"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "appointment_business_id_lead_id_fkey"
      columns: ["business_id","lead_id"]
isOneToOne: false
      referencedRelation: "lead_fact"
      referencedColumns: ["business_id","id"]
    }
                  ]
                },"business": {
                  Row: {
                    "clock_ahead_seconds": number | null,"clock_offset": string,"created_at": string,"form_id": string,"id": string,"name": string,"owner_id": string | null,"phone": string,"reply_target_minutes": number,"services": (string)[],"time_zone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "clock_ahead_seconds"?: never,"clock_offset"?: string,"created_at"?: string,"form_id"?: string,"id"?: string,"name": string,"owner_id"?: string | null,"phone": string,"reply_target_minutes"?: number,"services": (string)[],"time_zone": string
                  }
                  Update: {
                    "clock_ahead_seconds"?: never,"clock_offset"?: string,"created_at"?: string,"form_id"?: string,"id"?: string,"name"?: string,"owner_id"?: string | null,"phone"?: string,"reply_target_minutes"?: number,"services"?: (string)[],"time_zone"?: string
                  }
                  Relationships: [
                    
                  ]
                },"customer": {
                  Row: {
                    "address": string | null,"business_id": string,"contact_consent": boolean,"created_at": string,"email": string | null,"id": string,"name": string,"phone": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"business_id": string,"contact_consent"?: boolean,"created_at"?: string,"email"?: string | null,"id"?: string,"name": string,"phone": string
                  }
                  Update: {
                    "address"?: string | null,"business_id"?: string,"contact_consent"?: boolean,"created_at"?: string,"email"?: string | null,"id"?: string,"name"?: string,"phone"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customer_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "business"
      referencedColumns: ["id"]
    }
                  ]
                },"job": {
                  Row: {
                    "business_id": string,"id": string,"quote_id": string,"scheduled_at": string,"status": string,"technician_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"id"?: string,"quote_id": string,"scheduled_at": string,"status"?: string,"technician_id"?: string | null
                  }
                  Update: {
                    "business_id"?: string,"id"?: string,"quote_id"?: string,"scheduled_at"?: string,"status"?: string,"technician_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "job_business_id_quote_id_fkey"
      columns: ["business_id","quote_id"]
isOneToOne: false
      referencedRelation: "decision_fact"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "job_business_id_quote_id_fkey"
      columns: ["business_id","quote_id"]
isOneToOne: false
      referencedRelation: "quote"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "job_business_id_technician_id_fkey"
      columns: ["business_id","technician_id"]
isOneToOne: false
      referencedRelation: "technician"
      referencedColumns: ["business_id","id"]
    }
                  ]
                },"lead": {
                  Row: {
                    "business_id": string,"created_at": string,"customer_id": string,"id": string,"service": string,"source": string,"status": string,"urgency": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"created_at"?: string,"customer_id": string,"id"?: string,"service": string,"source": string,"status"?: string,"urgency": string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"customer_id"?: string,"id"?: string,"service"?: string,"source"?: string,"status"?: string,"urgency"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lead_business_id_customer_id_fkey"
      columns: ["business_id","customer_id"]
isOneToOne: false
      referencedRelation: "customer"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "lead_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "business"
      referencedColumns: ["id"]
    }
                  ]
                },"member": {
                  Row: {
                    "business_id": string,"role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"role"?: string,"user_id": string
                  }
                  Update: {
                    "business_id"?: string,"role"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "member_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "business"
      referencedColumns: ["id"]
    }
                  ]
                },"message": {
                  Row: {
                    "body": string,"business_id": string,"channel": string,"delivery_status": string,"details": NonNullable<Json>,"direction": string,"id": string,"lead_id": string,"sent_at": string,"submission_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"business_id": string,"channel": string,"delivery_status"?: string,"details"?: NonNullable<Json>,"direction": string,"id"?: string,"lead_id": string,"sent_at"?: string,"submission_id"?: string | null
                  }
                  Update: {
                    "body"?: string,"business_id"?: string,"channel"?: string,"delivery_status"?: string,"details"?: NonNullable<Json>,"direction"?: string,"id"?: string,"lead_id"?: string,"sent_at"?: string,"submission_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "message_business_id_lead_id_fkey"
      columns: ["business_id","lead_id"]
isOneToOne: false
      referencedRelation: "lead"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "message_business_id_lead_id_fkey"
      columns: ["business_id","lead_id"]
isOneToOne: false
      referencedRelation: "lead_fact"
      referencedColumns: ["business_id","id"]
    }
                  ]
                },"payment": {
                  Row: {
                    "amount_cents": number,"business_id": string,"id": string,"kind": string,"provider_reference": string | null,"quote_id": string,"settled_at": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_cents": number,"business_id": string,"id"?: string,"kind"?: string,"provider_reference"?: string | null,"quote_id": string,"settled_at"?: string | null,"status"?: string
                  }
                  Update: {
                    "amount_cents"?: number,"business_id"?: string,"id"?: string,"kind"?: string,"provider_reference"?: string | null,"quote_id"?: string,"settled_at"?: string | null,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_business_id_quote_id_fkey"
      columns: ["business_id","quote_id"]
isOneToOne: false
      referencedRelation: "decision_fact"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "payment_business_id_quote_id_fkey"
      columns: ["business_id","quote_id"]
isOneToOne: false
      referencedRelation: "quote"
      referencedColumns: ["business_id","id"]
    }
                  ]
                },"quote": {
                  Row: {
                    "business_id": string,"created_at": string,"decided_at": string | null,"id": string,"lead_id": string,"status": string,"total_cents": number,"valid_until": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"created_at"?: string,"decided_at"?: string | null,"id"?: string,"lead_id": string,"status"?: string,"total_cents": number,"valid_until": string
                  }
                  Update: {
                    "business_id"?: string,"created_at"?: string,"decided_at"?: string | null,"id"?: string,"lead_id"?: string,"status"?: string,"total_cents"?: number,"valid_until"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quote_business_id_lead_id_fkey"
      columns: ["business_id","lead_id"]
isOneToOne: false
      referencedRelation: "lead"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "quote_business_id_lead_id_fkey"
      columns: ["business_id","lead_id"]
isOneToOne: false
      referencedRelation: "lead_fact"
      referencedColumns: ["business_id","id"]
    }
                  ]
                },"quote_line": {
                  Row: {
                    "business_id": string,"description": string,"id": number,"quantity": number,"quote_id": string,"unit_price_cents": number
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"description": string,"id"?: never,"quantity": number,"quote_id": string,"unit_price_cents": number
                  }
                  Update: {
                    "business_id"?: string,"description"?: string,"id"?: never,"quantity"?: number,"quote_id"?: string,"unit_price_cents"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "quote_line_business_id_quote_id_fkey"
      columns: ["business_id","quote_id"]
isOneToOne: false
      referencedRelation: "decision_fact"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "quote_line_business_id_quote_id_fkey"
      columns: ["business_id","quote_id"]
isOneToOne: false
      referencedRelation: "quote"
      referencedColumns: ["business_id","id"]
    }
                  ]
                },"recent_use": {
                  Row: {
                    "client": string,"created_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "client": string,"created_at"?: string
                  }
                  Update: {
                    "client"?: string,"created_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"technician": {
                  Row: {
                    "business_id": string,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "business_id": string,"id"?: string,"name": string
                  }
                  Update: {
                    "business_id"?: string,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "technician_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "business"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "attention": {
                  Row: {
                    "at": string | null,"day": string | null,"kind": string | null,"lead_id": string | null,"name": string | null,"overdue": boolean | null,"record_id": string | null,"service": string | null,"urgency": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"decision_fact": {
                  Row: {
                    "business_id": string,"day": string | null,"decided_at": string | null,"id": string,"lead_id": string,"name": string,"service": string,"source": string,"status": string,"won": boolean | null,"won_job": boolean | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "quote_business_id_lead_id_fkey"
      columns: ["business_id","lead_id"]
isOneToOne: false
      referencedRelation: "lead"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "quote_business_id_lead_id_fkey"
      columns: ["business_id","lead_id"]
isOneToOne: false
      referencedRelation: "lead_fact"
      referencedColumns: ["business_id","id"]
    }
                  ]
                },"lead_fact": {
                  Row: {
                    "booked": boolean | null,"business_id": string,"created_at": string,"customer_id": string,"day": string | null,"first_reply_at": string | null,"id": string,"name": string,"phone": string,"quoted": boolean | null,"reply_minutes": number | null,"service": string,"source": string,"status": string,"urgency": string,"won_job": boolean | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "lead_business_id_customer_id_fkey"
      columns: ["business_id","customer_id"]
isOneToOne: false
      referencedRelation: "customer"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "lead_business_id_fkey"
      columns: ["business_id"]
isOneToOne: false
      referencedRelation: "business"
      referencedColumns: ["id"]
    }
                  ]
                },"payment_fact": {
                  Row: {
                    "business_id": string,"counts": boolean | null,"day": string | null,"id": string,"kind": string,"lead_id": string,"name": string,"quote_id": string,"service": string,"settled_at": string | null,"signed_cents": number | null,"source": string,"status": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "payment_business_id_quote_id_fkey"
      columns: ["business_id","quote_id"]
isOneToOne: false
      referencedRelation: "decision_fact"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "payment_business_id_quote_id_fkey"
      columns: ["business_id","quote_id"]
isOneToOne: false
      referencedRelation: "quote"
      referencedColumns: ["business_id","id"]
    }
                  ]
                },"quote_total": {
                  Row: {
                    "id": string,"total_cents": number
                  }
                  ComputedFields: never
                  Insert: {
                           "id"?: string | null,"total_cents"?: number | null
                         }
                        Update: {
                           "id"?: string | null,"total_cents"?: number | null
                         }
                        Relationships: [
                    
                  ]
                },"schedule": {
                  Row: {
                    "address": string | null,"at": string | null,"business_id": string | null,"day": string | null,"id": string | null,"kind": string | null,"lead_id": string | null,"name": string | null,"service": string | null,"status": string | null,"technician": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"visit_fact": {
                  Row: {
                    "business_id": string,"counts": boolean | null,"created_at": string,"day": string | null,"id": string,"lead_id": string,"name": string,"service": string,"source": string,"starts_at": string,"status": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "appointment_business_id_lead_id_fkey"
      columns: ["business_id","lead_id"]
isOneToOne: false
      referencedRelation: "lead"
      referencedColumns: ["business_id","id"]
    },{
      foreignKeyName: "appointment_business_id_lead_id_fkey"
      columns: ["business_id","lead_id"]
isOneToOne: false
      referencedRelation: "lead_fact"
      referencedColumns: ["business_id","id"]
    }
                  ]
                }
          }
          Functions: {
            "allow_use":
{ Args: { "p_client": string,"p_limit": number }; Returns: boolean
                           },
"assign_job":
{ Args: { "p_job": string,"p_technician": string }; Returns: undefined
                           },
"book_visit":
{ Args: { "p_lead": string,"p_local": string }; Returns: undefined
                           },
"claim_request":
{ Args: { "p_submission": string }; Returns: string
                           },
"clear_old_demos":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"close_lead":
{ Args: { "p_lead": string }; Returns: undefined
                           },
"decide_quote":
{ Args: { "p_job_day"?: string,"p_quote": string,"p_won": boolean }; Returns: string
                           },
"dice":
{ Args: { "n": number,"salt": string }; Returns: number
                           },
"extend_quote":
{ Args: { "p_days": number,"p_quote": string }; Returns: undefined
                           },
"lead_path":
{ Args: { "p_from": string,"p_source"?: string,"p_to": string }; Returns: {
              "booked": number,"leads": number,"quoted": number,"replied": number,"won": number
            }[]
                           },
"leads_by_week":
{ Args: { "p_from": string,"p_source"?: string,"p_to": string }; Returns: {
              "leads": number,"source": string,"week": string
            }[]
                           },
"log_call":
{ Args: { "p_lead": string,"p_note"?: string }; Returns: undefined
                           },
"log_it":
{ Args: { "b": string,"p_action": string,"p_actor"?: string,"p_detail"?: Json,"p_lead": string,"p_record": string,"p_type": string }; Returns: undefined
                           },
"move_job":
{ Args: { "p_job": string,"p_status": string }; Returns: undefined
                           },
"my_business":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"my_role":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"numbers":
{ Args: { "p_from": string,"p_source"?: string,"p_to": string }; Returns: {
              "booked": number,"decided": number,"first_day": string,"leads": number,"money_cents": number,"replied": number,"reply_minutes": number,"visits": number,"won": number,"won_jobs": number
            }[]
                           },
"own_job":
{ Args: { "p_job": string }; Returns: {
              "business_id": string,
"id": string,
"quote_id": string,
"scheduled_at": string,
"status": string,
"technician_id": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "job"
        isOneToOne: true
        isSetofReturn: false
      } },
"own_lead":
{ Args: { "p_lead": string }; Returns: {
              "business_id": string,
"created_at": string,
"customer_id": string,
"id": string,
"service": string,
"source": string,
"status": string,
"urgency": string
            }
                          SetofOptions: {
        from: "*"
        to: "lead"
        isOneToOne: true
        isSetofReturn: false
      } },
"own_open_quote":
{ Args: { "p_quote": string }; Returns: {
              "business_id": string,
"created_at": string,
"decided_at": string | null,
"id": string,
"lead_id": string,
"status": string,
"total_cents": number,
"valid_until": string
            }
                          SetofOptions: {
        from: "*"
        to: "quote"
        isOneToOne: true
        isSetofReturn: false
      } },
"receive_enquiry":
{ Args: { "p_address"?: string,"p_consent"?: boolean,"p_day_limit"?: number,"p_email"?: string,"p_form": string,"p_name": string,"p_note"?: string,"p_phone": string,"p_service": string,"p_source": string,"p_submission": string,"p_urgency": string }; Returns: {
              "lead_id": string,"outcome": string
            }[]
                           },
"reply_to_lead":
{ Args: { "p_body": string,"p_lead": string }; Returns: undefined
                           },
"save_settings":
{ Args: { "p_name": string,"p_reply_target": number,"p_time_zone": string }; Returns: undefined
                           },
"start_demo":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"switch_role":
{ Args: { "p_role": string }; Returns: undefined
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
