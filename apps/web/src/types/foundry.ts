export type CampusRole = 'student' | 'staff' | 'admin';
export type MembershipState = 'pending' | 'active' | 'revoked';
export type ReportKind = 'lost' | 'found';
export type ReportState = 'open' | 'reserved' | 'returned' | 'cancelled';
export type ProcessingState = 'queued' | 'running' | 'succeeded' | 'retry_wait' | 'failed';
export type PublicationState = 'pending' | 'published' | 'hidden';
export type CustodyAction = 'received' | 'moved' | 'missing' | 'released';
export type ClaimState =
  | 'submitted'
  | 'under_review'
  | 'needs_information'
  | 'approved'
  | 'ready_for_collection'
  | 'returned'
  | 'rejected'
  | 'withdrawn'
  | 'superseded';

export type ItemCategory =
  | 'electronics'
  | 'accessories'
  | 'documents'
  | 'stationery'
  | 'drinkware'
  | 'keys'
  | 'other';

export interface CampusMembership {
  id: string;
  campus_id: string;
  campus_name: string;
  role: CampusRole;
  state: MembershipState;
  user_id?: string;
  display_name?: string;
}

export interface MeResponse {
  user_id: string;
  display_name: string;
  email?: string;
  department?: string | null;
  year?: string | null;
  memberships: CampusMembership[];
  campuses?: { id: string; name: string; timezone?: string }[];
  capabilities: {
    can_browse_board: boolean;
    can_report: boolean;
    can_staff_review: boolean;
    can_admin_campus: boolean;
  };
  is_demo?: boolean;
  demo_slug?: string | null;
}

export interface CampusLocation {
  id: string;
  campus_id: string;
  name: string;
  aliases: string[];
  parent_id: string | null;
  is_collection_point: boolean;
}

export interface SafeListing {
  report_id: string;
  campus_id: string;
  kind: ReportKind;
  safe_title: string;
  safe_description: string;
  category: ItemCategory | string;
  approximate_location_id: string;
  approximate_location_name: string;
  event_date: string;
  safe_attributes: {
    brand?: string | null;
    colour?: string | null;
    material?: string | null;
  };
  preview_image_id: string | null;
  preview_image_url?: string | null;
  publication_state: PublicationState;
  custody_status: 'awaiting_deposit' | 'in_custody' | 'reserved' | 'missing' | 'released';
  custody_location_name?: string | null;
  reporter_display_label: string;
  source_version: number;
  updated_at: string;
  reporter_is_me?: boolean;
}

export interface ReportRecord {
  id: string;
  campus_id: string;
  reporter_id: string;
  kind: ReportKind;
  title: string;
  description: string;
  category: ItemCategory | string;
  brand?: string | null;
  model?: string | null;
  colour?: string | null;
  event_start: string;
  event_end: string;
  event_location_id: string;
  event_location_name?: string;
  state: ReportState;
  row_version: number;
  reserved_claim_id?: string | null;
  processing_state: ProcessingState;
  publication_state?: PublicationState;
  custody_status?: SafeListing['custody_status'];
  has_private_clue?: boolean;
  image_count?: number;
  submitted_at: string;
  updated_at: string;
}

export interface MatchCandidate {
  match_id: string;
  listing_id: string;
  safe_title: string;
  safe_description: string;
  category: string;
  approximate_location_name: string;
  event_date: string;
  custody_status: SafeListing['custody_status'];
  score: number;
  score_label: string;
  scoring_version: string;
  supporting: string[];
  conflicting: string[];
  missing: string[];
  evidence_coverage?: 'strong' | 'partial' | 'weak';
  requires_staff_review: boolean;
}

export interface MatchesResponse {
  report_id: string;
  source_version: number;
  engine: string;
  is_simulated_engine?: boolean;
  results: MatchCandidate[];
  status_message: string;
}

export interface VerificationQuestion {
  id: string;
  claim_id: string;
  question_text: string;
  creator_type: 'template' | 'model' | 'staff';
  state: 'pending' | 'answered';
  answer_submitted_at?: string | null;
  created_at: string;
}

export interface CustodyEvent {
  id: string;
  found_report_id: string;
  campus_id: string;
  staff_id: string;
  staff_name?: string;
  location_id: string;
  location_name?: string;
  action: CustodyAction;
  note_private?: string | null;
  created_at: string;
}

export interface PickupSessionStatus {
  id: string;
  claim_id: string;
  expires_at: string;
  failed_attempts: number;
  max_attempts: number;
  revoked_at?: string | null;
  consumed_at?: string | null;
  issued_at: string;
  active: boolean;
}

export interface HandoverReceipt {
  receipt_id: string;
  claim_id: string;
  found_report_id: string;
  lost_report_id: string;
  completed_at: string;
  safe_item_title: string;
  staff_display_name: string;
}

export interface ClaimRecord {
  id: string;
  match_id: string;
  lost_report_id: string;
  found_report_id: string;
  campus_id: string;
  claimant_id: string;
  claimant_name?: string;
  reviewer_id?: string | null;
  reviewer_name?: string | null;
  state: ClaimState;
  row_version: number;
  public_reason?: string | null;
  internal_reason?: string | null;
  approved_at?: string | null;
  lost_title?: string;
  found_title?: string;
  custody_status?: SafeListing['custody_status'];
  questions?: VerificationQuestion[];
  private_evidence_summaries?: { id: string; body_preview: string; created_at: string }[];
  pickup_session?: PickupSessionStatus | null;
  handover_receipt?: HandoverReceipt | null;
  created_at: string;
  updated_at: string;
}

export interface InboxNotification {
  id: string;
  recipient_id: string;
  campus_id: string;
  type: string;
  safe_title: string;
  safe_body: string;
  target_type: string;
  target_id: string;
  read_at: string | null;
  created_at: string;
}

export interface ListingFlag {
  id: string;
  report_id: string;
  safe_title?: string;
  reporter_id: string;
  reason: string;
  state: 'open' | 'resolved';
  reviewed_by?: string | null;
  created_at: string;
}

export interface AdminHealthResponse {
  status: string;
  engine_mode: string;
  jobs: {
    queued: number;
    running: number;
    retry_wait: number;
    succeeded: number;
    failed: number;
  };
  outbox_pending: number;
  checked_at: string;
}

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    request_id: string;
  };
}

export type BackendConnectionMode = 'live_api' | 'offline_demo_fallback';
