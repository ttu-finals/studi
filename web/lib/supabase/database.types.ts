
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
            "chat_requests": {
                  Row: {
                    "created_at": string,"id": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"conversations": {
                  Row: {
                    "created_at": string,"id": string,"title": string,"title_is_auto": boolean,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"title"?: string,"title_is_auto"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"title"?: string,"title_is_auto"?: boolean,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"document_chunks": {
                  Row: {
                    "chunk_index": number,"content": string,"document_id": string,"embedding": unknown,"id": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "chunk_index": number,"content": string,"document_id": string,"embedding"?: unknown,"id"?: never,"user_id": string
                  }
                  Update: {
                    "chunk_index"?: number,"content"?: string,"document_id"?: string,"embedding"?: unknown,"id"?: never,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "document_chunks_document_id_user_id_fkey"
      columns: ["document_id","user_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"documents": {
                  Row: {
                    "chunk_count": number,"created_at": string,"embedded_count": number,"embedding_dims": number | null,"embedding_model": string | null,"error": string | null,"id": string,"locked_until": string | null,"original_file_name": string,"pdf_path": string,"processed_at": string | null,"status": Database["public"]['Enums']["document_status"],"text_path": string,"title": string,"type": Database["public"]['Enums']["document_type"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "chunk_count"?: number,"created_at"?: string,"embedded_count"?: number,"embedding_dims"?: number | null,"embedding_model"?: string | null,"error"?: string | null,"id"?: string,"locked_until"?: string | null,"original_file_name": string,"pdf_path"?: never,"processed_at"?: string | null,"status"?: Database["public"]['Enums']["document_status"],"text_path"?: never,"title": string,"type": Database["public"]['Enums']["document_type"],"user_id"?: string
                  }
                  Update: {
                    "chunk_count"?: number,"created_at"?: string,"embedded_count"?: number,"embedding_dims"?: number | null,"embedding_model"?: string | null,"error"?: string | null,"id"?: string,"locked_until"?: string | null,"original_file_name"?: string,"pdf_path"?: never,"processed_at"?: string | null,"status"?: Database["public"]['Enums']["document_status"],"text_path"?: never,"title"?: string,"type"?: Database["public"]['Enums']["document_type"],"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"messages": {
                  Row: {
                    "content": string,"conversation_id": string,"created_at": string,"id": number,"role": Database["public"]['Enums']["message_role"],"sources": NonNullable<Json>,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content": string,"conversation_id": string,"created_at"?: string,"id"?: never,"role": Database["public"]['Enums']["message_role"],"sources"?: NonNullable<Json>,"user_id"?: string
                  }
                  Update: {
                    "content"?: string,"conversation_id"?: string,"created_at"?: string,"id"?: never,"role"?: Database["public"]['Enums']["message_role"],"sources"?: NonNullable<Json>,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_conversation_id_user_id_fkey"
      columns: ["conversation_id","user_id"]
isOneToOne: false
      referencedRelation: "conversations"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"created_at": string,"display_name": string | null,"id": string,"plan": Database["public"]['Enums']["plan_tier"],"premium_waitlist_at": string | null,"school_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"created_at"?: string,"display_name"?: string | null,"id": string,"plan"?: Database["public"]['Enums']["plan_tier"],"premium_waitlist_at"?: string | null,"school_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "avatar_url"?: string | null,"created_at"?: string,"display_name"?: string | null,"id"?: string,"plan"?: Database["public"]['Enums']["plan_tier"],"premium_waitlist_at"?: string | null,"school_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_school_id_fkey"
      columns: ["school_id"]
isOneToOne: false
      referencedRelation: "schools"
      referencedColumns: ["id"]
    }
                  ]
                },"quiz_attempts": {
                  Row: {
                    "answers": (number)[],"created_at": string,"id": string,"quiz_id": string,"score": number,"total": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answers": (number)[],"created_at"?: string,"id"?: string,"quiz_id": string,"score": number,"total": number,"user_id": string
                  }
                  Update: {
                    "answers"?: (number)[],"created_at"?: string,"id"?: string,"quiz_id"?: string,"score"?: number,"total"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quiz_attempts_quiz_id_fkey"
      columns: ["quiz_id"]
isOneToOne: false
      referencedRelation: "quizzes"
      referencedColumns: ["id"]
    }
                  ]
                },"quizzes": {
                  Row: {
                    "created_at": string,"document_id": string | null,"id": string,"kind": string,"questions": NonNullable<Json>,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"document_id"?: string | null,"id"?: string,"kind"?: string,"questions": NonNullable<Json>,"title": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"document_id"?: string | null,"id"?: string,"kind"?: string,"questions"?: NonNullable<Json>,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quizzes_document_id_fkey"
      columns: ["document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id"]
    }
                  ]
                },"schools": {
                  Row: {
                    "id": string,"name": string,"short_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"name": string,"short_name": string
                  }
                  Update: {
                    "id"?: string,"name"?: string,"short_name"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "claim_document":
{ Args: { "p_document_id"?: string,"p_lease_seconds"?: number }; Returns: {
              "embedding_dims": number,"embedding_model": string,"id": string,"title": string,"user_id": string
            }[]
                           },
"consume_chat_quota":
{ Args: Record<PropertyKey, never>; Returns: {
              "allowed": boolean,"reason": string,"retry_after_seconds": number
            }[]
                           },
"fail_document":
{ Args: { "p_document_id": string,"p_error": string }; Returns: undefined
                           },
"kick_ingestion":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"match_chunks":
{ Args: { "document_ids"?: (string)[],"match_count"?: number,"query_embedding": unknown }; Returns: {
              "chunk_index": number,"content": string,"document_id": string,"id": number,"similarity": number,"title": string
            }[]
                           },
"my_plan":
{ Args: Record<PropertyKey, never>; Returns: {
              "daily_questions": number,"documents_used": number,"max_documents": number,"max_pdf_bytes": number,"on_waitlist": boolean,"plan": Database["public"]['Enums']["plan_tier"],"questions_used_today": number
            }[]
                           },
"plan_limits":
{ Args: { "p_plan": Database["public"]['Enums']["plan_tier"] }; Returns: {
              "daily_questions": number,"max_documents": number,"max_pdf_bytes": number
            }[]
                           },
"queue_document":
{ Args: { "p_dims": number,"p_document_id": string,"p_model": string }; Returns: undefined
                           },
"release_document":
{ Args: { "p_delay_seconds"?: number,"p_document_id": string }; Returns: undefined
                           },
"save_chunk_embeddings":
{ Args: { "p_document_id": string,"p_lease_seconds"?: number,"p_rows": Json }; Returns: {
              "chunk_count": number,"done": boolean,"embedded_count": number
            }[]
                           },
"set_my_plan":
{ Args: { "p_plan": Database["public"]['Enums']["plan_tier"] }; Returns: undefined
                           },
"submit_quiz_attempt":
{ Args: { "p_answers": (number)[],"p_quiz_id": string }; Returns: {
              "score": number,"total": number
            }[]
                           },
"user_plan":
{ Args: { "p_user": string }; Returns: Database["public"]['Enums']["plan_tier"]
                           },
"write_document_chunks":
{ Args: { "p_chunks": (string)[],"p_document_id": string,"p_offset": number }; Returns: undefined
                           }
          }
          Enums: {
            "document_status": "uploading"|"queued"|"processing"|"ready"|"failed","document_type": "pasco"|"handout"|"onepager"|"manual","message_role": "user"|"assistant","plan_tier": "free"|"premium"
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
            "document_status": ["uploading", "queued", "processing", "ready", "failed"],"document_type": ["pasco", "handout", "onepager", "manual"],"message_role": ["user", "assistant"],"plan_tier": ["free", "premium"]
          }
        }
} as const
