import type {
  AdminHealthResponse,
  CampusLocation,
  CampusMembership,
  CampusRole,
  ClaimRecord,
  CustodyAction,
  CustodyEvent,
  HandoverReceipt,
  InboxNotification,
  ListingFlag,
  MatchCandidate,
  MatchesResponse,
  MeResponse,
  MembershipState,
  PublicationState,
  ReportKind,
  ReportRecord,
  SafeListing,
} from '../types/foundry';

export interface DemoPersonaInfo {
  slug: string;
  token: string;
  label: string;
  subtitle: string;
  campusName: string;
  role: CampusRole;
  state: MembershipState;
}

export const DEMO_PERSONAS: DemoPersonaInfo[] = [
  {
    slug: 'alice',
    token: 'demo-alice',
    label: 'Alice (Student · Lost Item)',
    subtitle: 'Active member · NIAT × CDU Hyderabad',
    campusName: 'NIAT × CDU Hyderabad',
    role: 'student',
    state: 'active',
  },
  {
    slug: 'bob',
    token: 'demo-bob',
    label: 'Bob (Student · Finder)',
    subtitle: 'Active member · NIAT × CDU Hyderabad',
    campusName: 'NIAT × CDU Hyderabad',
    role: 'student',
    state: 'active',
  },
  {
    slug: 'sam',
    token: 'demo-sam',
    label: 'Sam (Campus Staff)',
    subtitle: 'Staff reviewer & desk custody · Campus A',
    campusName: 'NIAT × CDU Hyderabad',
    role: 'staff',
    state: 'active',
  },
  {
    slug: 'ada',
    token: 'demo-ada',
    label: 'Ada (Campus Admin)',
    subtitle: 'Campus administrator · Campus A',
    campusName: 'NIAT × CDU Hyderabad',
    role: 'admin',
    state: 'active',
  },
  {
    slug: 'cara',
    token: 'demo-cara',
    label: 'Cara (Campus B Student)',
    subtitle: 'Active member · Fictional Campus B',
    campusName: 'Fictional Campus B',
    role: 'student',
    state: 'active',
  },
  {
    slug: 'pending',
    token: 'demo-pending',
    label: 'Pat (Pending Membership)',
    subtitle: 'Awaiting campus admin approval',
    campusName: 'NIAT × CDU Hyderabad',
    role: 'student',
    state: 'pending',
  },
];

export const PUBLIC_PREVIEW_LISTINGS: SafeListing[] = [
  {
    report_id: 'preview-1',
    campus_id: 'campus-a',
    kind: 'found',
    safe_title: 'Black wireless headphones',
    safe_description: 'Over-ear matte black wireless headphones inside a soft zip pouch near study booths.',
    category: 'electronics',
    approximate_location_id: 'loc-a-lib',
    approximate_location_name: 'Library Desk',
    event_date: '2026-12-09',
    safe_attributes: { brand: 'Sony', colour: 'Black' },
    preview_image_id: null,
    publication_state: 'published',
    custody_status: 'in_custody',
    custody_location_name: 'Collection Desk',
    reporter_display_label: 'Bob · Finder',
    source_version: 1,
    updated_at: '2026-12-09T10:30:00Z',
  },
  {
    report_id: 'preview-2',
    campus_id: 'campus-a',
    kind: 'found',
    safe_title: 'Silver insulated water bottle',
    safe_description: 'Brushed stainless 750ml bottle with matte black screw cap left beside charging tables.',
    category: 'drinkware',
    approximate_location_id: 'loc-a-sc',
    approximate_location_name: 'Student Center',
    event_date: '2026-12-09',
    safe_attributes: { colour: 'Silver', material: 'Steel' },
    preview_image_id: null,
    publication_state: 'published',
    custody_status: 'awaiting_deposit',
    reporter_display_label: 'Bob · Finder',
    source_version: 1,
    updated_at: '2026-12-09T11:15:00Z',
  },
  {
    report_id: 'preview-3',
    campus_id: 'campus-a',
    kind: 'found',
    safe_title: 'Navy spiral engineering notebook',
    safe_description: 'A4 grid notebook with blue pen clipped to the spiral binding near lab bench 4.',
    category: 'stationery',
    approximate_location_id: 'loc-a-tech',
    approximate_location_name: 'Tech Block',
    event_date: '2026-12-08',
    safe_attributes: { colour: 'Navy' },
    preview_image_id: null,
    publication_state: 'published',
    custody_status: 'in_custody',
    custody_location_name: 'Collection Desk',
    reporter_display_label: 'Sam · Staff Desk',
    source_version: 1,
    updated_at: '2026-12-08T15:00:00Z',
  },
  {
    report_id: 'preview-4',
    campus_id: 'campus-a',
    kind: 'lost',
    safe_title: 'Blue campus keycard lanyard',
    safe_description: 'Woven blue neck lanyard with clear badge sleeve and two small brass keys.',
    category: 'keys',
    approximate_location_id: 'loc-a-hostel',
    approximate_location_name: 'Hostel Gate',
    event_date: '2026-12-09',
    safe_attributes: { colour: 'Blue' },
    preview_image_id: null,
    publication_state: 'published',
    custody_status: 'awaiting_deposit',
    reporter_display_label: 'Campus Member',
    source_version: 1,
    updated_at: '2026-12-09T09:20:00Z',
  },
  {
    report_id: 'preview-5',
    campus_id: 'campus-a',
    kind: 'found',
    safe_title: 'Charcoal USB-C power bank',
    safe_description: 'Slim 10,000mAh power bank with dual USB-C ports turned in after afternoon seminar.',
    category: 'electronics',
    approximate_location_id: 'loc-a-caf',
    approximate_location_name: 'Cafeteria',
    event_date: '2026-12-08',
    safe_attributes: { colour: 'Charcoal' },
    preview_image_id: null,
    publication_state: 'published',
    custody_status: 'in_custody',
    custody_location_name: 'Collection Desk',
    reporter_display_label: 'Bob · Finder',
    source_version: 1,
    updated_at: '2026-12-08T17:45:00Z',
  },
  {
    report_id: 'preview-6',
    campus_id: 'campus-a',
    kind: 'found',
    safe_title: 'Matte tortoise reading glasses',
    safe_description: 'Lightweight round-frame glasses found inside a felt sleeve on the quiet reading desk.',
    category: 'accessories',
    approximate_location_id: 'loc-a-lib',
    approximate_location_name: 'Library Desk',
    event_date: '2026-12-07',
    safe_attributes: { colour: 'Amber' },
    preview_image_id: null,
    publication_state: 'published',
    custody_status: 'in_custody',
    custody_location_name: 'Collection Desk',
    reporter_display_label: 'Sam · Staff Desk',
    source_version: 1,
    updated_at: '2026-12-07T16:10:00Z',
  },
];

export class DemoApiError extends Error {
  status: number;
  code: string;
  request_id: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.request_id = `demo_req_${Math.random().toString(36).slice(2, 10)}`;
  }
}

interface InternalPickupSession {
  id: string;
  claim_id: string;
  code_hash: string;
  expires_at: string;
  failed_attempts: number;
  max_attempts: number;
  revoked_at: string | null;
  consumed_at: string | null;
  issued_at: string;
}

interface InternalEvidence {
  id: string;
  report_id: string | null;
  claim_id: string | null;
  author_id: string;
  body: string;
  created_at: string;
}

interface DemoState {
  campuses: { id: string; name: string }[];
  locations: CampusLocation[];
  users: Record<
    string,
    {
      user_id: string;
      slug: string;
      display_name: string;
      email: string;
      department: string;
      year: string;
    }
  >;
  memberships: CampusMembership[];
  reports: ReportRecord[];
  listings: SafeListing[];
  privateEvidence: InternalEvidence[];
  custodyEvents: CustodyEvent[];
  claims: ClaimRecord[];
  pickupSessions: InternalPickupSession[];
  handovers: HandoverReceipt[];
  notifications: InboxNotification[];
  flags: ListingFlag[];
  idempotency: Record<string, unknown>;
}

const STORAGE_KEY = 'foundry_demo_store_v1';

function createInitialDemoState(): DemoState {
  const campusA = 'campus-a';
  const campusB = 'campus-b';

  const locations: CampusLocation[] = [
    { id: 'loc-a-lib', campus_id: campusA, name: 'Library Desk', aliases: ['Library', 'Reading Hall'], parent_id: null, is_collection_point: false },
    { id: 'loc-a-desk', campus_id: campusA, name: 'Collection Desk', aliases: ['Security Desk', 'Main Desk'], parent_id: null, is_collection_point: true },
    { id: 'loc-a-sc', campus_id: campusA, name: 'Student Center', aliases: ['Atrium'], parent_id: null, is_collection_point: false },
    { id: 'loc-a-tech', campus_id: campusA, name: 'Tech Block', aliases: ['CS Lab', 'Lab 4'], parent_id: null, is_collection_point: false },
    { id: 'loc-a-hostel', campus_id: campusA, name: 'Hostel Gate', aliases: ['North Gate'], parent_id: null, is_collection_point: false },
    { id: 'loc-a-caf', campus_id: campusA, name: 'Cafeteria', aliases: ['Food Court'], parent_id: null, is_collection_point: false },
    { id: 'loc-b-main', campus_id: campusB, name: 'Campus B Commons', aliases: ['Commons'], parent_id: null, is_collection_point: true },
  ];

  const users: DemoState['users'] = {
    alice: { user_id: 'user-alice', slug: 'alice', display_name: 'Alice', email: 'alice@demo.foundry.local', department: 'Computer Science', year: 'Year 2' },
    bob: { user_id: 'user-bob', slug: 'bob', display_name: 'Bob', email: 'bob@demo.foundry.local', department: 'Design & Media', year: 'Year 3' },
    sam: { user_id: 'user-sam', slug: 'sam', display_name: 'Staff Sam', email: 'sam@demo.foundry.local', department: 'Student Services', year: 'Staff' },
    ada: { user_id: 'user-ada', slug: 'ada', display_name: 'Admin Ada', email: 'ada@demo.foundry.local', department: 'Campus Operations', year: 'Admin' },
    cara: { user_id: 'user-cara', slug: 'cara', display_name: 'Cara', email: 'cara@demo.foundry.local', department: 'Engineering', year: 'Year 2' },
    pending: { user_id: 'user-pending', slug: 'pending', display_name: 'Pending Pat', email: 'pat@demo.foundry.local', department: 'Mathematics', year: 'Year 1' },
    dan: { user_id: 'user-dan', slug: 'dan', display_name: 'Revoked Dan', email: 'dan@demo.foundry.local', department: 'Physics', year: 'Year 4' },
  };

  const memberships: CampusMembership[] = [
    { id: 'mem-alice', user_id: 'user-alice', display_name: 'Alice', campus_id: campusA, campus_name: 'NIAT × CDU Hyderabad', role: 'student', state: 'active' },
    { id: 'mem-bob', user_id: 'user-bob', display_name: 'Bob', campus_id: campusA, campus_name: 'NIAT × CDU Hyderabad', role: 'student', state: 'active' },
    { id: 'mem-sam', user_id: 'user-sam', display_name: 'Staff Sam', campus_id: campusA, campus_name: 'NIAT × CDU Hyderabad', role: 'staff', state: 'active' },
    { id: 'mem-ada', user_id: 'user-ada', display_name: 'Admin Ada', campus_id: campusA, campus_name: 'NIAT × CDU Hyderabad', role: 'admin', state: 'active' },
    { id: 'mem-cara', user_id: 'user-cara', display_name: 'Cara', campus_id: campusB, campus_name: 'Fictional Campus B', role: 'student', state: 'active' },
    { id: 'mem-pending', user_id: 'user-pending', display_name: 'Pending Pat', campus_id: campusA, campus_name: 'NIAT × CDU Hyderabad', role: 'student', state: 'pending' },
    { id: 'mem-dan', user_id: 'user-dan', display_name: 'Revoked Dan', campus_id: campusA, campus_name: 'NIAT × CDU Hyderabad', role: 'student', state: 'revoked' },
  ];

  const reports: ReportRecord[] = [
    {
      id: 'rep-found-headphones',
      campus_id: campusA,
      reporter_id: 'user-bob',
      kind: 'found',
      title: 'Black wireless headphones',
      description: 'Over-ear matte black wireless headphones inside a soft zip pouch near study booths.',
      category: 'electronics',
      brand: 'Sony',
      model: 'WH-CH720N',
      colour: 'Black',
      event_start: '2026-12-09T09:30:00Z',
      event_end: '2026-12-09T10:30:00Z',
      event_location_id: 'loc-a-lib',
      event_location_name: 'Library Desk',
      state: 'open',
      row_version: 1,
      reserved_claim_id: null,
      processing_state: 'succeeded',
      publication_state: 'published',
      custody_status: 'in_custody',
      has_private_clue: true,
      image_count: 0,
      submitted_at: '2026-12-09T10:30:00Z',
      updated_at: '2026-12-09T10:30:00Z',
    },
    {
      id: 'rep-found-bottle',
      campus_id: campusA,
      reporter_id: 'user-bob',
      kind: 'found',
      title: 'Silver insulated water bottle',
      description: 'Brushed stainless 750ml bottle with matte black screw cap left beside charging tables.',
      category: 'drinkware',
      brand: null,
      model: null,
      colour: 'Silver',
      event_start: '2026-12-09T10:45:00Z',
      event_end: '2026-12-09T11:15:00Z',
      event_location_id: 'loc-a-sc',
      event_location_name: 'Student Center',
      state: 'open',
      row_version: 1,
      reserved_claim_id: null,
      processing_state: 'succeeded',
      publication_state: 'published',
      custody_status: 'awaiting_deposit',
      has_private_clue: false,
      image_count: 0,
      submitted_at: '2026-12-09T11:15:00Z',
      updated_at: '2026-12-09T11:15:00Z',
    },
    {
      id: 'rep-found-notebook',
      campus_id: campusA,
      reporter_id: 'user-sam',
      kind: 'found',
      title: 'Navy spiral engineering notebook',
      description: 'A4 grid notebook with blue pen clipped to the spiral binding near lab bench 4.',
      category: 'stationery',
      brand: null,
      model: null,
      colour: 'Navy',
      event_start: '2026-12-08T14:00:00Z',
      event_end: '2026-12-08T15:00:00Z',
      event_location_id: 'loc-a-tech',
      event_location_name: 'Tech Block',
      state: 'open',
      row_version: 1,
      reserved_claim_id: null,
      processing_state: 'succeeded',
      publication_state: 'published',
      custody_status: 'in_custody',
      has_private_clue: false,
      image_count: 0,
      submitted_at: '2026-12-08T15:00:00Z',
      updated_at: '2026-12-08T15:00:00Z',
    },
    {
      id: 'rep-found-powerbank',
      campus_id: campusA,
      reporter_id: 'user-bob',
      kind: 'found',
      title: 'Charcoal USB-C power bank',
      description: 'Slim 10,000mAh power bank with dual USB-C ports turned in after afternoon seminar.',
      category: 'electronics',
      brand: 'Anker',
      model: null,
      colour: 'Charcoal',
      event_start: '2026-12-08T17:00:00Z',
      event_end: '2026-12-08T17:45:00Z',
      event_location_id: 'loc-a-caf',
      event_location_name: 'Cafeteria',
      state: 'open',
      row_version: 1,
      reserved_claim_id: null,
      processing_state: 'succeeded',
      publication_state: 'published',
      custody_status: 'in_custody',
      has_private_clue: false,
      image_count: 0,
      submitted_at: '2026-12-08T17:45:00Z',
      updated_at: '2026-12-08T17:45:00Z',
    },
    {
      id: 'rep-found-glasses',
      campus_id: campusA,
      reporter_id: 'user-sam',
      kind: 'found',
      title: 'Matte tortoise reading glasses',
      description: 'Lightweight round-frame glasses found inside a felt sleeve on the quiet reading desk.',
      category: 'accessories',
      brand: null,
      model: null,
      colour: 'Amber',
      event_start: '2026-12-07T15:30:00Z',
      event_end: '2026-12-07T16:10:00Z',
      event_location_id: 'loc-a-lib',
      event_location_name: 'Library Desk',
      state: 'open',
      row_version: 1,
      reserved_claim_id: null,
      processing_state: 'succeeded',
      publication_state: 'published',
      custody_status: 'in_custody',
      has_private_clue: false,
      image_count: 0,
      submitted_at: '2026-12-07T16:10:00Z',
      updated_at: '2026-12-07T16:10:00Z',
    },
    {
      id: 'rep-lost-alice-sketchbook',
      campus_id: campusA,
      reporter_id: 'user-alice',
      kind: 'lost',
      title: 'Red hardbound field sketchbook',
      description: 'Pocket A5 red sketchbook with elastic band closure misplaced near cafeteria terrace.',
      category: 'stationery',
      brand: null,
      model: null,
      colour: 'Red',
      event_start: '2026-12-09T08:00:00Z',
      event_end: '2026-12-09T09:00:00Z',
      event_location_id: 'loc-a-caf',
      event_location_name: 'Cafeteria',
      state: 'open',
      row_version: 1,
      reserved_claim_id: null,
      processing_state: 'succeeded',
      publication_state: 'published',
      custody_status: 'awaiting_deposit',
      has_private_clue: true,
      image_count: 0,
      submitted_at: '2026-12-09T09:10:00Z',
      updated_at: '2026-12-09T09:10:00Z',
    },
    {
      id: 'rep-found-campus-b',
      campus_id: campusB,
      reporter_id: 'user-cara',
      kind: 'found',
      title: 'Graphing calculator TI-84',
      description: 'Black graphing calculator with protective slide cover left in Campus B Commons.',
      category: 'electronics',
      brand: 'TI',
      model: '84 Plus',
      colour: 'Black',
      event_start: '2026-12-09T11:00:00Z',
      event_end: '2026-12-09T12:00:00Z',
      event_location_id: 'loc-b-main',
      event_location_name: 'Campus B Commons',
      state: 'open',
      row_version: 1,
      reserved_claim_id: null,
      processing_state: 'succeeded',
      publication_state: 'published',
      custody_status: 'in_custody',
      has_private_clue: false,
      image_count: 0,
      submitted_at: '2026-12-09T12:00:00Z',
      updated_at: '2026-12-09T12:00:00Z',
    },
  ];

  const listings: SafeListing[] = [
    {
      report_id: 'rep-found-headphones',
      campus_id: campusA,
      kind: 'found',
      safe_title: 'Black wireless headphones',
      safe_description: 'Over-ear matte black wireless headphones inside a soft zip pouch near study booths.',
      category: 'electronics',
      approximate_location_id: 'loc-a-lib',
      approximate_location_name: 'Library Desk',
      event_date: '2026-12-09',
      safe_attributes: { brand: 'Sony', colour: 'Black' },
      preview_image_id: null,
      publication_state: 'published',
      custody_status: 'in_custody',
      custody_location_name: 'Collection Desk',
      reporter_display_label: 'Bob · Campus Member',
      source_version: 1,
      updated_at: '2026-12-09T10:30:00Z',
    },
    {
      report_id: 'rep-found-bottle',
      campus_id: campusA,
      kind: 'found',
      safe_title: 'Silver insulated water bottle',
      safe_description: 'Brushed stainless 750ml bottle with matte black screw cap left beside charging tables.',
      category: 'drinkware',
      approximate_location_id: 'loc-a-sc',
      approximate_location_name: 'Student Center',
      event_date: '2026-12-09',
      safe_attributes: { colour: 'Silver', material: 'Steel' },
      preview_image_id: null,
      publication_state: 'published',
      custody_status: 'awaiting_deposit',
      reporter_display_label: 'Bob · Campus Member',
      source_version: 1,
      updated_at: '2026-12-09T11:15:00Z',
    },
    {
      report_id: 'rep-found-notebook',
      campus_id: campusA,
      kind: 'found',
      safe_title: 'Navy spiral engineering notebook',
      safe_description: 'A4 grid notebook with blue pen clipped to the spiral binding near lab bench 4.',
      category: 'stationery',
      approximate_location_id: 'loc-a-tech',
      approximate_location_name: 'Tech Block',
      event_date: '2026-12-08',
      safe_attributes: { colour: 'Navy' },
      preview_image_id: null,
      publication_state: 'published',
      custody_status: 'in_custody',
      custody_location_name: 'Collection Desk',
      reporter_display_label: 'Staff Sam · Collection Desk',
      source_version: 1,
      updated_at: '2026-12-08T15:00:00Z',
    },
    {
      report_id: 'rep-found-powerbank',
      campus_id: campusA,
      kind: 'found',
      safe_title: 'Charcoal USB-C power bank',
      safe_description: 'Slim 10,000mAh power bank with dual USB-C ports turned in after afternoon seminar.',
      category: 'electronics',
      approximate_location_id: 'loc-a-caf',
      approximate_location_name: 'Cafeteria',
      event_date: '2026-12-08',
      safe_attributes: { brand: 'Anker', colour: 'Charcoal' },
      preview_image_id: null,
      publication_state: 'published',
      custody_status: 'in_custody',
      custody_location_name: 'Collection Desk',
      reporter_display_label: 'Bob · Campus Member',
      source_version: 1,
      updated_at: '2026-12-08T17:45:00Z',
    },
    {
      report_id: 'rep-found-glasses',
      campus_id: campusA,
      kind: 'found',
      safe_title: 'Matte tortoise reading glasses',
      safe_description: 'Lightweight round-frame glasses found inside a felt sleeve on the quiet reading desk.',
      category: 'accessories',
      approximate_location_id: 'loc-a-lib',
      approximate_location_name: 'Library Desk',
      event_date: '2026-12-07',
      safe_attributes: { colour: 'Amber' },
      preview_image_id: null,
      publication_state: 'published',
      custody_status: 'in_custody',
      custody_location_name: 'Collection Desk',
      reporter_display_label: 'Staff Sam · Collection Desk',
      source_version: 1,
      updated_at: '2026-12-07T16:10:00Z',
    },
    {
      report_id: 'rep-lost-alice-sketchbook',
      campus_id: campusA,
      kind: 'lost',
      safe_title: 'Red hardbound field sketchbook',
      safe_description: 'Pocket A5 red sketchbook with elastic band closure misplaced near cafeteria terrace.',
      category: 'stationery',
      approximate_location_id: 'loc-a-caf',
      approximate_location_name: 'Cafeteria',
      event_date: '2026-12-09',
      safe_attributes: { colour: 'Red' },
      preview_image_id: null,
      publication_state: 'published',
      custody_status: 'awaiting_deposit',
      reporter_display_label: 'Campus Member',
      source_version: 1,
      updated_at: '2026-12-09T09:10:00Z',
    },
    {
      report_id: 'rep-found-campus-b',
      campus_id: campusB,
      kind: 'found',
      safe_title: 'Graphing calculator TI-84',
      safe_description: 'Black graphing calculator with protective slide cover left in Campus B Commons.',
      category: 'electronics',
      approximate_location_id: 'loc-b-main',
      approximate_location_name: 'Campus B Commons',
      event_date: '2026-12-09',
      safe_attributes: { brand: 'TI', colour: 'Black' },
      preview_image_id: null,
      publication_state: 'published',
      custody_status: 'in_custody',
      custody_location_name: 'Campus B Commons',
      reporter_display_label: 'Cara · Campus Member',
      source_version: 1,
      updated_at: '2026-12-09T12:00:00Z',
    },
  ];

  const custodyEvents: CustodyEvent[] = [
    {
      id: 'cust-1',
      found_report_id: 'rep-found-headphones',
      campus_id: campusA,
      staff_id: 'user-sam',
      staff_name: 'Staff Sam',
      location_id: 'loc-a-desk',
      location_name: 'Collection Desk',
      action: 'received',
      note_private: 'Checked into Locker B-12. Soft pouch present.',
      created_at: '2026-12-09T11:00:00Z',
    },
    {
      id: 'cust-2',
      found_report_id: 'rep-found-notebook',
      campus_id: campusA,
      staff_id: 'user-sam',
      staff_name: 'Staff Sam',
      location_id: 'loc-a-desk',
      location_name: 'Collection Desk',
      action: 'received',
      note_private: 'Stored on Shelf A-04.',
      created_at: '2026-12-08T15:30:00Z',
    },
  ];

  const privateEvidence: InternalEvidence[] = [
    {
      id: 'ev-found-hp',
      report_id: 'rep-found-headphones',
      claim_id: null,
      author_id: 'user-bob',
      body: 'Small blue star sticker inside left ear cup.',
      created_at: '2026-12-09T10:30:00Z',
    },
  ];

  const notifications: InboxNotification[] = [
    {
      id: 'notif-alice-welcome',
      recipient_id: 'user-alice',
      campus_id: campusA,
      type: 'system_welcome',
      safe_title: 'Campus membership active',
      safe_body: 'Your NIAT × CDU Hyderabad student membership is active. You can report lost items and view safe campus listings.',
      target_type: 'campus',
      target_id: campusA,
      read_at: null,
      created_at: '2026-12-09T08:00:00Z',
    },
  ];

  return {
    campuses: [
      { id: campusA, name: 'NIAT × CDU Hyderabad' },
      { id: campusB, name: 'Fictional Campus B' },
    ],
    locations,
    users,
    memberships,
    reports,
    listings,
    privateEvidence,
    custodyEvents,
    claims: [],
    pickupSessions: [],
    handovers: [],
    notifications,
    flags: [],
    idempotency: {},
  };
}

function loadState(): DemoState {
  if (typeof window === 'undefined') {
    return createInitialDemoState();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialDemoState();
    return JSON.parse(raw) as DemoState;
  } catch {
    return createInitialDemoState();
  }
}

function saveState(state: DemoState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in ephemeral environments
  }
}

export function resetDemoStore(): void {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(STORAGE_KEY);
  }
}

function resolveActor(state: DemoState, token: string | null) {
  if (!token || !token.startsWith('demo-')) {
    throw new DemoApiError(401, 'UNAUTHORIZED', 'Please sign in to continue.');
  }
  const slug = token.replace(/^demo-/, '');
  const user = state.users[slug];
  if (!user) {
    throw new DemoApiError(401, 'UNAUTHORIZED', 'Demo session expired or unknown persona.');
  }
  const memberships = state.memberships.filter((m) => m.user_id === user.user_id);
  const activeMembership = memberships.find((m) => m.state === 'active') ?? null;
  return { user, memberships, activeMembership };
}

function requireActiveMembership(state: DemoState, token: string | null, campusId?: string) {
  const actor = resolveActor(state, token);
  if (!actor.activeMembership) {
    throw new DemoApiError(403, 'FORBIDDEN', 'Your campus membership is pending approval or revoked.');
  }
  if (campusId && actor.activeMembership.campus_id !== campusId) {
    throw new DemoApiError(404, 'NOT_FOUND', 'This resource is unavailable.');
  }
  return { ...actor, membership: actor.activeMembership };
}

function requireStaff(state: DemoState, token: string | null, campusId?: string) {
  const ctx = requireActiveMembership(state, token, campusId);
  if (ctx.membership.role !== 'staff' && ctx.membership.role !== 'admin') {
    throw new DemoApiError(403, 'FORBIDDEN', 'Staff authorization is required for this action.');
  }
  return ctx;
}

function requireAdmin(state: DemoState, token: string | null, campusId?: string) {
  const ctx = requireActiveMembership(state, token, campusId);
  if (ctx.membership.role !== 'admin') {
    throw new DemoApiError(403, 'FORBIDDEN', 'Campus administrator authorization is required.');
  }
  return ctx;
}

function computeBaselineMatches(state: DemoState, lostReport: ReportRecord): MatchCandidate[] {
  const oppositeKind: ReportKind = lostReport.kind === 'lost' ? 'found' : 'lost';
  const candidates = state.reports.filter(
    (r) =>
      r.campus_id === lostReport.campus_id &&
      r.kind === oppositeKind &&
      r.state === 'open' &&
      r.reporter_id !== lostReport.reporter_id,
  );

  const lostTokens = new Set(
    `${lostReport.title} ${lostReport.description} ${lostReport.brand ?? ''} ${lostReport.colour ?? ''}`
      .toLowerCase()
      .split(/\W+/)
      .filter((t) => t.length >= 3),
  );

  const scored: MatchCandidate[] = [];
  for (const cand of candidates) {
    const listing = state.listings.find((l) => l.report_id === cand.id);
    if (!listing || listing.publication_state !== 'published') continue;

    let score = 0;
    const supporting: string[] = [];
    const conflicting: string[] = [];
    const missing: string[] = [];

    if (cand.category === lostReport.category) {
      score += 35;
      supporting.push(`Same category (${cand.category})`);
    } else {
      conflicting.push(`Different category (${cand.category} vs ${lostReport.category})`);
    }

    const candTokens = new Set(
      `${cand.title} ${cand.description} ${cand.brand ?? ''} ${cand.colour ?? ''}`
        .toLowerCase()
        .split(/\W+/)
        .filter((t) => t.length >= 3),
    );
    const overlap = [...lostTokens].filter((t) => candTokens.has(t));
    const wordPoints = Math.min(35, overlap.length * 10);
    score += wordPoints;
    if (overlap.length > 0) {
      supporting.push(`Shared keywords: ${overlap.slice(0, 4).join(', ')}`);
    } else {
      missing.push('No shared descriptive keywords');
    }

    if (cand.event_location_id === lostReport.event_location_id) {
      score += 20;
      supporting.push(`Same campus location (${listing.approximate_location_name})`);
    } else {
      missing.push(`Different report location (${listing.approximate_location_name})`);
    }

    const lostMs = Date.parse(lostReport.event_start);
    const candMs = Date.parse(cand.event_start);
    if (!Number.isNaN(lostMs) && !Number.isNaN(candMs)) {
      const diffDays = Math.abs(lostMs - candMs) / 86400000;
      if (diffDays <= 3) {
        score += 10;
        supporting.push('Reported within 3 days');
      } else {
        conflicting.push('Reported more than 3 days apart');
      }
    }

    if (lostReport.colour && cand.colour && lostReport.colour.toLowerCase() !== cand.colour.toLowerCase()) {
      conflicting.push(`Colour differs (${cand.colour} vs ${lostReport.colour})`);
    }

    if (!lostReport.image_count) {
      missing.push('Original item photograph');
    }

    if (score >= 45) {
      scored.push({
        match_id: `match_${lostReport.id}_${cand.id}`,
        listing_id: cand.id,
        safe_title: listing.safe_title,
        safe_description: listing.safe_description,
        category: listing.category,
        approximate_location_name: listing.approximate_location_name,
        event_date: listing.event_date,
        custody_status: listing.custody_status,
        score: Math.min(100, score),
        score_label: 'match points',
        scoring_version: 'demo-baseline-v1',
        supporting,
        conflicting,
        missing,
        requires_staff_review: true,
      });
    }
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, 3);
}

function hashPickupCode(code: string): string {
  // Deterministic non-reversible hash inside demo browser store; production uses server salted Argon2/HMAC
  let h = 2166136261;
  for (let i = 0; i < code.length; i += 1) {
    h ^= code.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `h_${(h >>> 0).toString(16)}`;
}

function hydrateClaimForActor(
  state: DemoState,
  claim: ClaimRecord,
  actorUserId: string,
  actorRole: CampusRole,
): ClaimRecord {
  const lost = state.reports.find((r) => r.id === claim.lost_report_id);
  const found = state.reports.find((r) => r.id === claim.found_report_id);
  const claimant = Object.values(state.users).find((u) => u.user_id === claim.claimant_id);
  const reviewer = Object.values(state.users).find((u) => u.user_id === claim.reviewer_id);
  const session = state.pickupSessions.find(
    (s) => s.claim_id === claim.id && !s.revoked_at && !s.consumed_at,
  );
  const receipt = state.handovers.find((h) => h.claim_id === claim.id) ?? null;

  const isStaff = actorRole === 'staff' || actorRole === 'admin';
  const isClaimant = claim.claimant_id === actorUserId;

  // Enforce RLS: Finder of found item cannot read claimant evidence or internal notes
  const evidence =
    isClaimant || isStaff
      ? state.privateEvidence
          .filter((e) => e.claim_id === claim.id)
          .map((e) => ({ id: e.id, body_preview: e.body, created_at: e.created_at }))
      : [];

  return {
    ...claim,
    claimant_name: claimant?.display_name ?? 'Campus Member',
    reviewer_name: reviewer?.display_name ?? null,
    lost_title: lost?.title ?? 'Lost item',
    found_title: found?.title ?? 'Found item',
    custody_status: found?.custody_status ?? 'awaiting_deposit',
    internal_reason: isStaff ? claim.internal_reason : undefined,
    private_evidence_summaries: evidence,
    pickup_session: session
      ? {
          id: session.id,
          claim_id: session.claim_id,
          expires_at: session.expires_at,
          failed_attempts: session.failed_attempts,
          max_attempts: session.max_attempts,
          revoked_at: session.revoked_at,
          consumed_at: session.consumed_at,
          issued_at: session.issued_at,
          active: Date.parse(session.expires_at) > Date.now() && session.failed_attempts < session.max_attempts,
        }
      : null,
    handover_receipt: receipt,
  };
}

export const demoStore = {
  getMe(token: string | null): MeResponse {
    const state = loadState();
    const { user, memberships, activeMembership } = resolveActor(state, token);
    return {
      user_id: user.user_id,
      display_name: user.display_name,
      email: user.email,
      department: user.department,
      year: user.year,
      memberships,
      capabilities: {
        can_browse_board: Boolean(activeMembership),
        can_report: Boolean(activeMembership),
        can_staff_review: Boolean(activeMembership && (activeMembership.role === 'staff' || activeMembership.role === 'admin')),
        can_admin_campus: Boolean(activeMembership && activeMembership.role === 'admin'),
      },
      is_demo: true,
      demo_slug: user.slug,
    };
  },

  updateMe(token: string | null, patch: { display_name?: string; department?: string; year?: string }): MeResponse {
    const state = loadState();
    const { user } = resolveActor(state, token);
    if (patch.display_name && patch.display_name.trim()) {
      user.display_name = patch.display_name.trim().slice(0, 60);
    }
    if (patch.department !== undefined) user.department = patch.department;
    if (patch.year !== undefined) user.year = patch.year;
    saveState(state);
    return this.getMe(token);
  },

  getLocations(token: string | null, campusId: string): CampusLocation[] {
    const state = loadState();
    requireActiveMembership(state, token, campusId);
    return state.locations.filter((l) => l.campus_id === campusId);
  },

  getListings(
    token: string | null,
    params: { campus_id?: string; kind?: string; category?: string; location_id?: string; q?: string },
  ): SafeListing[] {
    const state = loadState();
    const ctx = requireActiveMembership(state, token, params.campus_id);
    const campusId = params.campus_id || ctx.membership.campus_id;
    const query = (params.q ?? '').trim().toLowerCase();

    return state.listings
      .filter((item) => {
        if (item.campus_id !== campusId) return false;
        if (item.publication_state !== 'published') return false;
        if (params.kind && item.kind !== params.kind) return false;
        if (params.category && item.category !== params.category) return false;
        if (params.location_id && item.approximate_location_id !== params.location_id) return false;
        if (query) {
          const hay = `${item.safe_title} ${item.safe_description} ${item.category} ${item.approximate_location_name}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .map((item) => {
        const rep = state.reports.find((r) => r.id === item.report_id);
        return {
          ...item,
          reporter_is_me: rep?.reporter_id === ctx.user.user_id,
        };
      });
  },

  getListing(token: string | null, reportId: string): SafeListing {
    const state = loadState();
    const ctx = requireActiveMembership(state, token);
    const item = state.listings.find((l) => l.report_id === reportId);
    if (!item || item.campus_id !== ctx.membership.campus_id) {
      throw new DemoApiError(404, 'NOT_FOUND', 'This listing is unavailable.');
    }
    if (item.publication_state !== 'published' && ctx.membership.role === 'student') {
      throw new DemoApiError(404, 'NOT_FOUND', 'This listing is unavailable.');
    }
    const rep = state.reports.find((r) => r.id === item.report_id);
    return {
      ...item,
      reporter_is_me: rep?.reporter_id === ctx.user.user_id,
    };
  },

  createReport(
    token: string | null,
    payload: {
      campus_id: string;
      kind: ReportKind;
      title: string;
      description: string;
      category: string;
      brand?: string;
      model?: string;
      colour?: string;
      event_start: string;
      event_end: string;
      event_location_id: string;
      private_clue?: string;
      image_count?: number;
    },
  ): ReportRecord {
    const state = loadState();
    const ctx = requireActiveMembership(state, token, payload.campus_id);
    if (!payload.title.trim() || !payload.description.trim()) {
      throw new DemoApiError(422, 'VALIDATION_ERROR', 'Title and description are required.');
    }
    if (Date.parse(payload.event_start) > Date.parse(payload.event_end)) {
      throw new DemoApiError(422, 'VALIDATION_ERROR', 'Event start must be before or equal to event end.');
    }
    const loc = state.locations.find(
      (l) => l.id === payload.event_location_id && l.campus_id === ctx.membership.campus_id,
    );
    if (!loc) {
      throw new DemoApiError(422, 'VALIDATION_ERROR', 'Selected location does not belong to your active campus.');
    }

    const nowIso = new Date().toISOString();
    const id = `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const report: ReportRecord = {
      id,
      campus_id: ctx.membership.campus_id,
      reporter_id: ctx.user.user_id,
      kind: payload.kind,
      title: payload.title.trim().slice(0, 80),
      description: payload.description.trim().slice(0, 2000),
      category: payload.category,
      brand: payload.brand?.trim() || null,
      model: payload.model?.trim() || null,
      colour: payload.colour?.trim() || null,
      event_start: payload.event_start,
      event_end: payload.event_end,
      event_location_id: loc.id,
      event_location_name: loc.name,
      state: 'open',
      row_version: 1,
      reserved_claim_id: null,
      processing_state: 'succeeded',
      publication_state: 'published',
      custody_status: 'awaiting_deposit',
      has_private_clue: Boolean(payload.private_clue?.trim()),
      image_count: payload.image_count ?? 0,
      submitted_at: nowIso,
      updated_at: nowIso,
    };

    const listing: SafeListing = {
      report_id: id,
      campus_id: ctx.membership.campus_id,
      kind: payload.kind,
      safe_title: report.title,
      safe_description: report.description,
      category: report.category,
      approximate_location_id: loc.id,
      approximate_location_name: loc.name,
      event_date: report.event_start.slice(0, 10),
      safe_attributes: {
        brand: report.brand,
        colour: report.colour,
      },
      preview_image_id: null,
      publication_state: 'published',
      custody_status: 'awaiting_deposit',
      reporter_display_label: `${ctx.user.display_name} · Campus Member`,
      source_version: 1,
      updated_at: nowIso,
    };

    state.reports.unshift(report);
    state.listings.unshift(listing);

    if (payload.private_clue?.trim()) {
      state.privateEvidence.push({
        id: `ev_${Date.now()}`,
        report_id: id,
        claim_id: null,
        author_id: ctx.user.user_id,
        body: payload.private_clue.trim(),
        created_at: nowIso,
      });
    }

    // Notify opposite-type match owners if strong match appears
    if (report.kind === 'found') {
      const openLost = state.reports.filter(
        (r) => r.campus_id === report.campus_id && r.kind === 'lost' && r.state === 'open',
      );
      for (const lost of openLost) {
        const matches = computeBaselineMatches(state, lost);
        if (matches.some((m) => m.listing_id === report.id)) {
          state.notifications.unshift({
            id: `notif_${Date.now()}_${lost.id}`,
            recipient_id: lost.reporter_id,
            campus_id: report.campus_id,
            type: 'match_suggested',
            safe_title: 'New candidate match found',
            safe_body: `A newly reported found item ("${report.title}") may match your lost report "${lost.title}".`,
            target_type: 'report',
            target_id: lost.id,
            read_at: null,
            created_at: nowIso,
          });
        }
      }
    }

    saveState(state);
    return report;
  },

  getMyReports(token: string | null): ReportRecord[] {
    const state = loadState();
    const ctx = requireActiveMembership(state, token);
    return state.reports.filter(
      (r) => r.reporter_id === ctx.user.user_id && r.campus_id === ctx.membership.campus_id,
    );
  },

  updateReport(
    token: string | null,
    reportId: string,
    payload: {
      expected_version: number;
      title?: string;
      description?: string;
      colour?: string;
      brand?: string;
    },
  ): ReportRecord {
    const state = loadState();
    const ctx = requireActiveMembership(state, token);
    const report = state.reports.find((r) => r.id === reportId);
    if (!report || report.campus_id !== ctx.membership.campus_id || report.reporter_id !== ctx.user.user_id) {
      throw new DemoApiError(404, 'NOT_FOUND', 'Report not found.');
    }
    if (report.state !== 'open') {
      throw new DemoApiError(409, 'STATE_CONFLICT', 'Reserved or closed reports cannot be edited.');
    }
    if (report.row_version !== payload.expected_version) {
      throw new DemoApiError(409, 'VERSION_CONFLICT', 'This report changed in another session. Reload before editing.');
    }
    if (payload.title?.trim()) report.title = payload.title.trim().slice(0, 80);
    if (payload.description?.trim()) report.description = payload.description.trim().slice(0, 2000);
    if (payload.colour !== undefined) report.colour = payload.colour.trim() || null;
    if (payload.brand !== undefined) report.brand = payload.brand.trim() || null;
    report.row_version += 1;
    report.updated_at = new Date().toISOString();

    const listing = state.listings.find((l) => l.report_id === reportId);
    if (listing) {
      listing.safe_title = report.title;
      listing.safe_description = report.description;
      listing.safe_attributes = { ...listing.safe_attributes, brand: report.brand, colour: report.colour };
      listing.source_version = report.row_version;
      listing.updated_at = report.updated_at;
    }

    saveState(state);
    return report;
  },

  cancelReport(token: string | null, reportId: string): ReportRecord {
    const state = loadState();
    const ctx = requireActiveMembership(state, token);
    const report = state.reports.find((r) => r.id === reportId);
    if (!report || report.campus_id !== ctx.membership.campus_id || report.reporter_id !== ctx.user.user_id) {
      throw new DemoApiError(404, 'NOT_FOUND', 'Report not found.');
    }
    if (report.state !== 'open') {
      throw new DemoApiError(409, 'STATE_CONFLICT', 'Reserved or returned reports require staff intervention.');
    }
    report.state = 'cancelled';
    report.row_version += 1;
    report.updated_at = new Date().toISOString();
    const listing = state.listings.find((l) => l.report_id === reportId);
    if (listing) {
      listing.publication_state = 'hidden';
      listing.updated_at = report.updated_at;
    }
    saveState(state);
    return report;
  },

  getMatches(token: string | null, reportId: string): MatchesResponse {
    const state = loadState();
    const ctx = requireActiveMembership(state, token);
    const report = state.reports.find((r) => r.id === reportId);
    if (!report || report.campus_id !== ctx.membership.campus_id) {
      throw new DemoApiError(404, 'NOT_FOUND', 'Report not found.');
    }
    if (report.reporter_id !== ctx.user.user_id && ctx.membership.role === 'student') {
      throw new DemoApiError(403, 'FORBIDDEN', 'Only the report owner or campus staff can view candidates.');
    }
    const results = computeBaselineMatches(state, report);
    return {
      report_id: report.id,
      source_version: report.row_version,
      engine: 'demo-baseline-v1',
      is_simulated_engine: true,
      results,
      status_message:
        results.length > 0
          ? `${results.length} candidate(s) retrieved using deterministic demo baseline scoring. Staff review is required before ownership approval.`
          : 'No strong candidate matches right now. Your report remains open and will be re-checked as new items arrive.',
    };
  },

  createClaim(
    token: string | null,
    payload: { lost_report_id: string; found_report_id: string; private_evidence?: string },
  ): ClaimRecord {
    const state = loadState();
    const ctx = requireActiveMembership(state, token);
    const lost = state.reports.find((r) => r.id === payload.lost_report_id);
    const found = state.reports.find((r) => r.id === payload.found_report_id);

    if (!lost || !found || lost.campus_id !== ctx.membership.campus_id || found.campus_id !== ctx.membership.campus_id) {
      throw new DemoApiError(404, 'NOT_FOUND', 'Selected report pair is unavailable.');
    }
    if (lost.kind !== 'lost' || found.kind !== 'found') {
      throw new DemoApiError(422, 'VALIDATION_ERROR', 'Claims require one lost report and one found report.');
    }
    if (lost.reporter_id !== ctx.user.user_id) {
      throw new DemoApiError(403, 'FORBIDDEN', 'You can only submit claims using your own lost report.');
    }
    if (found.reporter_id === ctx.user.user_id) {
      throw new DemoApiError(403, 'FORBIDDEN', 'You cannot claim a found item you reported.');
    }
    if (lost.state !== 'open' || found.state !== 'open') {
      throw new DemoApiError(409, 'STATE_CONFLICT', 'One of these reports is already reserved or closed.');
    }
    const duplicate = state.claims.find(
      (c) =>
        c.claimant_id === ctx.user.user_id &&
        c.found_report_id === found.id &&
        ['submitted', 'under_review', 'needs_information', 'approved', 'ready_for_collection'].includes(c.state),
    );
    if (duplicate) {
      throw new DemoApiError(409, 'STATE_CONFLICT', 'You already have an active claim for this found item.');
    }

    const nowIso = new Date().toISOString();
    const claimId = `claim_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const claim: ClaimRecord = {
      id: claimId,
      match_id: `match_${lost.id}_${found.id}`,
      lost_report_id: lost.id,
      found_report_id: found.id,
      campus_id: ctx.membership.campus_id,
      claimant_id: ctx.user.user_id,
      reviewer_id: null,
      state: 'submitted',
      row_version: 1,
      public_reason: null,
      internal_reason: null,
      approved_at: null,
      questions: [
        {
          id: `q_${claimId}_1`,
          claim_id: claimId,
          question_text: 'Describe any non-public sticker, mark, engraving, or pouch contents inside the item.',
          creator_type: 'template',
          state: payload.private_evidence?.trim() ? 'answered' : 'pending',
          answer_submitted_at: payload.private_evidence?.trim() ? nowIso : null,
          created_at: nowIso,
        },
      ],
      created_at: nowIso,
      updated_at: nowIso,
    };

    state.claims.unshift(claim);
    if (payload.private_evidence?.trim()) {
      state.privateEvidence.push({
        id: `ev_${Date.now()}`,
        report_id: null,
        claim_id: claimId,
        author_id: ctx.user.user_id,
        body: payload.private_evidence.trim(),
        created_at: nowIso,
      });
    }

    // Notify campus staff
    const staffMembers = state.memberships.filter(
      (m) => m.campus_id === ctx.membership.campus_id && m.state === 'active' && (m.role === 'staff' || m.role === 'admin'),
    );
    for (const s of staffMembers) {
      if (s.user_id) {
        state.notifications.unshift({
          id: `notif_claim_${claimId}_${s.user_id}`,
          recipient_id: s.user_id,
          campus_id: ctx.membership.campus_id,
          type: 'claim_submitted',
          safe_title: 'New claim awaiting review',
          safe_body: `A claim was submitted for "${found.title}". Open Staff Desk to inspect private evidence.`,
          target_type: 'claim',
          target_id: claimId,
          read_at: null,
          created_at: nowIso,
        });
      }
    }

    saveState(state);
    return hydrateClaimForActor(state, claim, ctx.user.user_id, ctx.membership.role);
  },

  getMyClaims(token: string | null): ClaimRecord[] {
    const state = loadState();
    const ctx = requireActiveMembership(state, token);
    return state.claims
      .filter((c) => c.claimant_id === ctx.user.user_id && c.campus_id === ctx.membership.campus_id)
      .map((c) => hydrateClaimForActor(state, c, ctx.user.user_id, ctx.membership.role));
  },

  appendClaimEvidence(token: string | null, claimId: string, body: string): ClaimRecord {
    const state = loadState();
    const ctx = requireActiveMembership(state, token);
    const claim = state.claims.find((c) => c.id === claimId);
    if (!claim || claim.claimant_id !== ctx.user.user_id) {
      throw new DemoApiError(404, 'NOT_FOUND', 'Claim not found.');
    }
    if (!body.trim()) {
      throw new DemoApiError(422, 'VALIDATION_ERROR', 'Please enter supporting ownership details.');
    }
    const nowIso = new Date().toISOString();
    state.privateEvidence.push({
      id: `ev_${Date.now()}`,
      report_id: null,
      claim_id: claimId,
      author_id: ctx.user.user_id,
      body: body.trim(),
      created_at: nowIso,
    });
    if (claim.questions) {
      claim.questions = claim.questions.map((q) => ({
        ...q,
        state: 'answered',
        answer_submitted_at: nowIso,
      }));
    }
    if (claim.state === 'needs_information') {
      claim.state = 'under_review';
    }
    claim.row_version += 1;
    claim.updated_at = nowIso;
    saveState(state);
    return hydrateClaimForActor(state, claim, ctx.user.user_id, ctx.membership.role);
  },

  withdrawClaim(token: string | null, claimId: string): ClaimRecord {
    const state = loadState();
    const ctx = requireActiveMembership(state, token);
    const claim = state.claims.find((c) => c.id === claimId);
    if (!claim || claim.claimant_id !== ctx.user.user_id) {
      throw new DemoApiError(404, 'NOT_FOUND', 'Claim not found.');
    }
    if (['returned', 'rejected', 'withdrawn', 'superseded'].includes(claim.state)) {
      throw new DemoApiError(409, 'STATE_CONFLICT', 'This claim is already closed.');
    }
    const nowIso = new Date().toISOString();
    claim.state = 'withdrawn';
    claim.row_version += 1;
    claim.updated_at = nowIso;

    // Revoke active sessions & release reservation if owned by this claim
    for (const sess of state.pickupSessions) {
      if (sess.claim_id === claimId && !sess.revoked_at && !sess.consumed_at) {
        sess.revoked_at = nowIso;
      }
    }
    for (const rep of state.reports) {
      if (rep.reserved_claim_id === claimId && rep.state === 'reserved') {
        rep.state = 'open';
        rep.reserved_claim_id = null;
        rep.row_version += 1;
        rep.updated_at = nowIso;
      }
    }
    const foundListing = state.listings.find((l) => l.report_id === claim.found_report_id);
    if (foundListing && foundListing.custody_status === 'reserved') {
      const hasCustody = state.custodyEvents.some((e) => e.found_report_id === claim.found_report_id && e.action === 'received');
      foundListing.custody_status = hasCustody ? 'in_custody' : 'awaiting_deposit';
    }

    saveState(state);
    return hydrateClaimForActor(state, claim, ctx.user.user_id, ctx.membership.role);
  },

  getStaffQueue(token: string | null): {
    claims: ClaimRecord[];
    found_reports: ReportRecord[];
    custody_events: CustodyEvent[];
    listings: SafeListing[];
    flags: ListingFlag[];
  } {
    const state = loadState();
    const ctx = requireStaff(state, token);
    const campusId = ctx.membership.campus_id;

    return {
      claims: state.claims
        .filter((c) => c.campus_id === campusId)
        .map((c) => hydrateClaimForActor(state, c, ctx.user.user_id, ctx.membership.role)),
      found_reports: state.reports.filter((r) => r.campus_id === campusId && r.kind === 'found'),
      custody_events: state.custodyEvents.filter((e) => e.campus_id === campusId),
      listings: state.listings.filter((l) => l.campus_id === campusId),
      flags: state.flags.filter((f) => {
        const rep = state.reports.find((r) => r.id === f.report_id);
        return rep?.campus_id === campusId;
      }),
    };
  },

  startClaimReview(token: string | null, claimId: string): ClaimRecord {
    const state = loadState();
    const ctx = requireStaff(state, token);
    const claim = state.claims.find((c) => c.id === claimId && c.campus_id === ctx.membership.campus_id);
    if (!claim) throw new DemoApiError(404, 'NOT_FOUND', 'Claim not found.');
    if (claim.claimant_id === ctx.user.user_id) {
      throw new DemoApiError(403, 'FORBIDDEN', 'Staff cannot review or approve their own claim.');
    }
    if (claim.state === 'submitted') {
      claim.state = 'under_review';
      claim.reviewer_id = ctx.user.user_id;
      claim.row_version += 1;
      claim.updated_at = new Date().toISOString();
      saveState(state);
    }
    return hydrateClaimForActor(state, claim, ctx.user.user_id, ctx.membership.role);
  },

  staffClaimDecision(
    token: string | null,
    claimId: string,
    payload: {
      action: 'request_information' | 'approve' | 'reject' | 'revoke_approval';
      expected_version: number;
      safe_message: string;
      internal_reason?: string;
    },
  ): ClaimRecord {
    const state = loadState();
    const ctx = requireStaff(state, token);
    const claim = state.claims.find((c) => c.id === claimId && c.campus_id === ctx.membership.campus_id);
    if (!claim) throw new DemoApiError(404, 'NOT_FOUND', 'Claim not found.');
    if (claim.claimant_id === ctx.user.user_id) {
      throw new DemoApiError(403, 'FORBIDDEN', 'Conflict of interest: staff cannot decide their own claim.');
    }
    if (claim.row_version !== payload.expected_version) {
      throw new DemoApiError(409, 'VERSION_CONFLICT', 'This claim was updated elsewhere. Refresh and retry.');
    }
    if (!payload.safe_message.trim()) {
      throw new DemoApiError(422, 'VALIDATION_ERROR', 'A safe explanation message for the student is required.');
    }

    const nowIso = new Date().toISOString();
    const lost = state.reports.find((r) => r.id === claim.lost_report_id);
    const found = state.reports.find((r) => r.id === claim.found_report_id);

    if (payload.action === 'request_information') {
      if (!['submitted', 'under_review'].includes(claim.state)) {
        throw new DemoApiError(409, 'STATE_CONFLICT', 'Claim is not in reviewable state.');
      }
      claim.state = 'needs_information';
      claim.reviewer_id = ctx.user.user_id;
      claim.public_reason = payload.safe_message.trim();
      claim.internal_reason = payload.internal_reason?.trim() || null;
      claim.questions = [
        ...(claim.questions ?? []),
        {
          id: `q_${Date.now()}`,
          claim_id: claim.id,
          question_text: payload.safe_message.trim(),
          creator_type: 'staff',
          state: 'pending',
          created_at: nowIso,
        },
      ];
    } else if (payload.action === 'approve') {
      if (!['submitted', 'under_review', 'needs_information'].includes(claim.state)) {
        throw new DemoApiError(409, 'STATE_CONFLICT', 'Only active review claims can be approved.');
      }
      if (!lost || !found || lost.state !== 'open' || found.state !== 'open') {
        throw new DemoApiError(409, 'STATE_CONFLICT', 'One of the reports is already reserved or returned.');
      }
      const inCustody = found.custody_status === 'in_custody';
      claim.state = inCustody ? 'ready_for_collection' : 'approved';
      claim.reviewer_id = ctx.user.user_id;
      claim.approved_at = nowIso;
      claim.public_reason = payload.safe_message.trim();
      claim.internal_reason = payload.internal_reason?.trim() || null;

      lost.state = 'reserved';
      lost.reserved_claim_id = claim.id;
      lost.row_version += 1;
      lost.updated_at = nowIso;

      found.state = 'reserved';
      found.reserved_claim_id = claim.id;
      found.custody_status = inCustody ? 'reserved' : found.custody_status;
      found.row_version += 1;
      found.updated_at = nowIso;

      const foundListing = state.listings.find((l) => l.report_id === found.id);
      if (foundListing && inCustody) {
        foundListing.custody_status = 'reserved';
      }
    } else if (payload.action === 'reject') {
      if (['returned', 'rejected', 'withdrawn', 'superseded'].includes(claim.state)) {
        throw new DemoApiError(409, 'STATE_CONFLICT', 'Claim is already closed.');
      }
      claim.state = 'rejected';
      claim.reviewer_id = ctx.user.user_id;
      claim.public_reason = payload.safe_message.trim();
      claim.internal_reason = payload.internal_reason?.trim() || null;
    } else if (payload.action === 'revoke_approval') {
      if (!['approved', 'ready_for_collection'].includes(claim.state)) {
        throw new DemoApiError(409, 'STATE_CONFLICT', 'Only approved claims can have approval revoked.');
      }
      claim.state = 'under_review';
      claim.public_reason = payload.safe_message.trim();
      claim.internal_reason = payload.internal_reason?.trim() || null;

      for (const sess of state.pickupSessions) {
        if (sess.claim_id === claim.id && !sess.revoked_at && !sess.consumed_at) {
          sess.revoked_at = nowIso;
        }
      }
      if (lost && lost.reserved_claim_id === claim.id) {
        lost.state = 'open';
        lost.reserved_claim_id = null;
        lost.row_version += 1;
      }
      if (found && found.reserved_claim_id === claim.id) {
        found.state = 'open';
        found.reserved_claim_id = null;
        const hasCustody = state.custodyEvents.some((e) => e.found_report_id === found.id && e.action === 'received');
        found.custody_status = hasCustody ? 'in_custody' : 'awaiting_deposit';
        found.row_version += 1;
        const foundListing = state.listings.find((l) => l.report_id === found.id);
        if (foundListing) foundListing.custody_status = found.custody_status;
      }
    }

    claim.row_version += 1;
    claim.updated_at = nowIso;

    state.notifications.unshift({
      id: `notif_dec_${Date.now()}`,
      recipient_id: claim.claimant_id,
      campus_id: claim.campus_id,
      type: `claim_${payload.action}`,
      safe_title:
        payload.action === 'approve'
          ? 'Claim approved'
          : payload.action === 'reject'
            ? 'Claim decision update'
            : payload.action === 'revoke_approval'
              ? 'Claim returned to review'
              : 'Additional proof requested',
      safe_body: payload.safe_message.trim(),
      target_type: 'claim',
      target_id: claim.id,
      read_at: null,
      created_at: nowIso,
    });

    saveState(state);
    return hydrateClaimForActor(state, claim, ctx.user.user_id, ctx.membership.role);
  },

  recordCustodyEvent(
    token: string | null,
    foundReportId: string,
    payload: { action: CustodyAction; location_id: string; note_private?: string },
  ): CustodyEvent {
    const state = loadState();
    const ctx = requireStaff(state, token);
    const found = state.reports.find(
      (r) => r.id === foundReportId && r.campus_id === ctx.membership.campus_id && r.kind === 'found',
    );
    if (!found) throw new DemoApiError(404, 'NOT_FOUND', 'Found report not found.');
    const loc = state.locations.find(
      (l) => l.id === payload.location_id && l.campus_id === ctx.membership.campus_id,
    );
    if (!loc) throw new DemoApiError(422, 'VALIDATION_ERROR', 'Invalid campus custody location.');

    const nowIso = new Date().toISOString();
    const evt: CustodyEvent = {
      id: `cust_${Date.now()}`,
      found_report_id: found.id,
      campus_id: ctx.membership.campus_id,
      staff_id: ctx.user.user_id,
      staff_name: ctx.user.display_name,
      location_id: loc.id,
      location_name: loc.name,
      action: payload.action,
      note_private: payload.note_private?.trim() || null,
      created_at: nowIso,
    };
    state.custodyEvents.unshift(evt);

    const nextCustodyStatus: SafeListing['custody_status'] =
      payload.action === 'missing'
        ? 'missing'
        : payload.action === 'released'
          ? 'released'
          : found.state === 'reserved'
            ? 'reserved'
            : 'in_custody';

    found.custody_status = nextCustodyStatus;
    found.updated_at = nowIso;

    const listing = state.listings.find((l) => l.report_id === found.id);
    if (listing) {
      listing.custody_status = nextCustodyStatus;
      listing.custody_location_name = loc.name;
      listing.updated_at = nowIso;
    }

    // If an approved claim was waiting for physical deposit, promote it to ready_for_collection
    if (payload.action === 'received') {
      const approvedClaim = state.claims.find(
        (c) => c.found_report_id === found.id && c.state === 'approved',
      );
      if (approvedClaim) {
        approvedClaim.state = 'ready_for_collection';
        approvedClaim.row_version += 1;
        approvedClaim.updated_at = nowIso;
      }
    }

    // If marked missing, block active pickup sessions
    if (payload.action === 'missing') {
      for (const sess of state.pickupSessions) {
        const claim = state.claims.find((c) => c.id === sess.claim_id);
        if (claim?.found_report_id === found.id && !sess.revoked_at && !sess.consumed_at) {
          sess.revoked_at = nowIso;
        }
      }
    }

    saveState(state);
    return evt;
  },

  issuePickupSession(
    token: string | null,
    claimId: string,
  ): { pickup_session_id: string; collection_code: string; expires_at: string } {
    const state = loadState();
    const ctx = requireActiveMembership(state, token);
    const claim = state.claims.find((c) => c.id === claimId && c.claimant_id === ctx.user.user_id);
    if (!claim) throw new DemoApiError(404, 'NOT_FOUND', 'Claim not found.');
    const found = state.reports.find((r) => r.id === claim.found_report_id);
    if (!found || found.custody_status === 'missing') {
      throw new DemoApiError(409, 'CUSTODY_UNAVAILABLE', 'Item custody is currently under hold.');
    }
    const hasCustody =
      found.custody_status === 'in_custody' ||
      found.custody_status === 'reserved' ||
      state.custodyEvents.some((e) => e.found_report_id === found.id && e.action === 'received');
    if (!hasCustody) {
      throw new DemoApiError(409, 'CUSTODY_REQUIRED', 'Staff must confirm physical desk custody before issuing a pickup code.');
    }
    if (claim.state !== 'approved' && claim.state !== 'ready_for_collection') {
      throw new DemoApiError(409, 'STATE_CONFLICT', 'Pickup code is only available after staff approval.');
    }

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    for (const prev of state.pickupSessions) {
      if (prev.claim_id === claim.id && !prev.revoked_at && !prev.consumed_at) {
        prev.revoked_at = nowIso;
      }
    }

    const randomBuffer = new Uint32Array(1);
    crypto.getRandomValues(randomBuffer);
    const code = String(100000 + (randomBuffer[0] % 900000));
    const expiresAt = new Date(nowMs + 15 * 60 * 1000).toISOString();
    const sessionId = `ps_${nowMs}_${Math.random().toString(36).slice(2, 6)}`;

    state.pickupSessions.push({
      id: sessionId,
      claim_id: claim.id,
      code_hash: hashPickupCode(code),
      expires_at: expiresAt,
      failed_attempts: 0,
      max_attempts: 5,
      revoked_at: null,
      consumed_at: null,
      issued_at: nowIso,
    });

    if (claim.state === 'approved') {
      claim.state = 'ready_for_collection';
      claim.row_version += 1;
      claim.updated_at = nowIso;
    }

    saveState(state);
    return {
      pickup_session_id: sessionId,
      collection_code: code,
      expires_at: expiresAt,
    };
  },

  completeHandover(
    token: string | null,
    claimId: string,
    payload: {
      pickup_session_id: string;
      collection_code: string;
      expected_claim_version: number;
      idempotency_key: string;
    },
  ): HandoverReceipt {
    const state = loadState();
    const ctx = requireStaff(state, token);

    const idemKey = `${ctx.user.user_id}:handover:${claimId}:${payload.idempotency_key}`;
    if (state.idempotency[idemKey]) {
      return state.idempotency[idemKey] as HandoverReceipt;
    }

    const claim = state.claims.find((c) => c.id === claimId && c.campus_id === ctx.membership.campus_id);
    if (!claim) throw new DemoApiError(404, 'NOT_FOUND', 'Claim not found.');
    if (claim.claimant_id === ctx.user.user_id) {
      throw new DemoApiError(403, 'FORBIDDEN', 'Staff cannot complete handover for their own claim.');
    }
    if (claim.state === 'returned') {
      throw new DemoApiError(409, 'ALREADY_RETURNED', 'This item handover was already completed.');
    }
    if (claim.row_version !== payload.expected_claim_version) {
      throw new DemoApiError(409, 'VERSION_CONFLICT', 'Claim state changed. Refresh before completing handover.');
    }
    if (claim.state !== 'ready_for_collection' && claim.state !== 'approved') {
      throw new DemoApiError(409, 'STATE_CONFLICT', 'Claim is not ready for collection.');
    }

    const session = state.pickupSessions.find(
      (s) => s.id === payload.pickup_session_id && s.claim_id === claim.id,
    );
    if (!session || session.revoked_at || session.consumed_at) {
      throw new DemoApiError(422, 'INVALID_CODE', 'Collection code is invalid, expired, or has been reissued.');
    }
    if (Date.parse(session.expires_at) <= Date.now()) {
      throw new DemoApiError(422, 'CODE_EXPIRED', 'Collection code has expired. Ask the student to reissue.');
    }
    if (session.failed_attempts >= session.max_attempts) {
      throw new DemoApiError(429, 'CODE_LOCKED', 'Maximum verification attempts exceeded. Reissue a new code.');
    }

    if (hashPickupCode(payload.collection_code.trim()) !== session.code_hash) {
      session.failed_attempts += 1;
      saveState(state);
      throw new DemoApiError(422, 'INVALID_CODE', 'Invalid or expired collection code.');
    }

    const nowIso = new Date().toISOString();
    const lost = state.reports.find((r) => r.id === claim.lost_report_id);
    const found = state.reports.find((r) => r.id === claim.found_report_id);
    if (!lost || !found) throw new DemoApiError(404, 'NOT_FOUND', 'Linked reports missing.');

    session.consumed_at = nowIso;
    claim.state = 'returned';
    claim.row_version += 1;
    claim.updated_at = nowIso;

    lost.state = 'returned';
    lost.row_version += 1;
    lost.updated_at = nowIso;

    found.state = 'returned';
    found.custody_status = 'released';
    found.row_version += 1;
    found.updated_at = nowIso;

    const foundListing = state.listings.find((l) => l.report_id === found.id);
    if (foundListing) {
      foundListing.custody_status = 'released';
      foundListing.publication_state = 'hidden';
      foundListing.updated_at = nowIso;
    }

    // Supersede competing claims for either report
    for (const other of state.claims) {
      if (
        other.id !== claim.id &&
        (other.found_report_id === found.id || other.lost_report_id === lost.id) &&
        ['submitted', 'under_review', 'needs_information'].includes(other.state)
      ) {
        other.state = 'superseded';
        other.row_version += 1;
        other.updated_at = nowIso;
      }
    }

    state.custodyEvents.unshift({
      id: `cust_rel_${Date.now()}`,
      found_report_id: found.id,
      campus_id: claim.campus_id,
      staff_id: ctx.user.user_id,
      staff_name: ctx.user.display_name,
      location_id: 'loc-a-desk',
      location_name: 'Collection Desk',
      action: 'released',
      note_private: 'Handover verified with one-time collection code.',
      created_at: nowIso,
    });

    const receipt: HandoverReceipt = {
      receipt_id: `rcpt_${Date.now()}`,
      claim_id: claim.id,
      found_report_id: found.id,
      lost_report_id: lost.id,
      completed_at: nowIso,
      safe_item_title: found.title,
      staff_display_name: ctx.user.display_name,
    };

    state.handovers.push(receipt);
    state.idempotency[idemKey] = receipt;

    state.notifications.unshift({
      id: `notif_ret_${Date.now()}`,
      recipient_id: claim.claimant_id,
      campus_id: claim.campus_id,
      type: 'handover_completed',
      safe_title: 'Item returned & receipt recorded',
      safe_body: `Handover for "${found.title}" is complete (Receipt ${receipt.receipt_id}).`,
      target_type: 'claim',
      target_id: claim.id,
      read_at: null,
      created_at: nowIso,
    });

    saveState(state);
    return receipt;
  },

  getNotifications(token: string | null): InboxNotification[] {
    const state = loadState();
    const ctx = resolveActor(state, token);
    return state.notifications.filter((n) => n.recipient_id === ctx.user.user_id);
  },

  markNotificationRead(token: string | null, notifId: string): InboxNotification {
    const state = loadState();
    const ctx = resolveActor(state, token);
    const notif = state.notifications.find((n) => n.id === notifId && n.recipient_id === ctx.user.user_id);
    if (!notif) throw new DemoApiError(404, 'NOT_FOUND', 'Notification not found.');
    notif.read_at = new Date().toISOString();
    saveState(state);
    return notif;
  },

  flagListing(token: string | null, reportId: string, reason: string): ListingFlag {
    const state = loadState();
    const ctx = requireActiveMembership(state, token);
    const listing = state.listings.find((l) => l.report_id === reportId && l.campus_id === ctx.membership.campus_id);
    if (!listing) throw new DemoApiError(404, 'NOT_FOUND', 'Listing not found.');
    if (!reason.trim()) throw new DemoApiError(422, 'VALIDATION_ERROR', 'Please provide a reason for flagging.');
    const flag: ListingFlag = {
      id: `flag_${Date.now()}`,
      report_id: reportId,
      safe_title: listing.safe_title,
      reporter_id: ctx.user.user_id,
      reason: reason.trim(),
      state: 'open',
      created_at: new Date().toISOString(),
    };
    state.flags.unshift(flag);
    saveState(state);
    return flag;
  },

  moderateListing(token: string | null, reportId: string, publicationState: PublicationState): SafeListing {
    const state = loadState();
    const ctx = requireStaff(state, token);
    const listing = state.listings.find((l) => l.report_id === reportId && l.campus_id === ctx.membership.campus_id);
    if (!listing) throw new DemoApiError(404, 'NOT_FOUND', 'Listing not found.');
    listing.publication_state = publicationState;
    listing.updated_at = new Date().toISOString();
    for (const f of state.flags) {
      if (f.report_id === reportId && f.state === 'open') {
        f.state = 'resolved';
        f.reviewed_by = ctx.user.user_id;
      }
    }
    saveState(state);
    return listing;
  },

  getAdminMemberships(token: string | null): CampusMembership[] {
    const state = loadState();
    const ctx = requireAdmin(state, token);
    return state.memberships.filter((m) => m.campus_id === ctx.membership.campus_id);
  },

  decideMembership(
    token: string | null,
    membershipId: string,
    payload: {
      action?: 'approve' | 'revoke' | 'change_role';
      role?: CampusRole;
      state?: MembershipState;
      reason?: string;
    },
  ): CampusMembership {
    const state = loadState();
    const ctx = requireAdmin(state, token);
    const target = state.memberships.find((m) => m.id === membershipId && m.campus_id === ctx.membership.campus_id);
    if (!target) throw new DemoApiError(404, 'NOT_FOUND', 'Membership not found.');

    const nextRole = payload.role ?? target.role;
    const nextState: MembershipState =
      payload.state ?? (payload.action === 'revoke' ? 'revoked' : 'active');

    const activeAdmins = state.memberships.filter(
      (m) => m.campus_id === ctx.membership.campus_id && m.role === 'admin' && m.state === 'active',
    );
    if (
      target.role === 'admin' &&
      target.state === 'active' &&
      (nextRole !== 'admin' || nextState !== 'active') &&
      activeAdmins.length <= 1
    ) {
      throw new DemoApiError(409, 'LAST_ADMIN_GUARD', 'Cannot demote or revoke the last active campus administrator.');
    }

    target.role = nextRole;
    target.state = nextState;
    saveState(state);
    return target;
  },

  createLocation(
    token: string | null,
    payload: { name: string; aliases: string[]; is_collection_point: boolean },
  ): CampusLocation {
    const state = loadState();
    const ctx = requireAdmin(state, token);
    if (!payload.name.trim()) throw new DemoApiError(422, 'VALIDATION_ERROR', 'Location name is required.');
    const duplicate = state.locations.find(
      (l) => l.campus_id === ctx.membership.campus_id && l.name.toLowerCase() === payload.name.trim().toLowerCase(),
    );
    if (duplicate) throw new DemoApiError(409, 'DUPLICATE_LOCATION', 'A campus location with that name already exists.');
    const loc: CampusLocation = {
      id: `loc_${Date.now()}`,
      campus_id: ctx.membership.campus_id,
      name: payload.name.trim(),
      aliases: payload.aliases,
      parent_id: null,
      is_collection_point: payload.is_collection_point,
    };
    state.locations.push(loc);
    saveState(state);
    return loc;
  },

  getAdminHealth(token: string | null): AdminHealthResponse {
    const state = loadState();
    requireAdmin(state, token);
    return {
      status: 'offline_demo_fallback',
      engine_mode: 'demo-baseline-v1 (browser fallback)',
      jobs: {
        queued: 0,
        running: 0,
        retry_wait: 0,
        succeeded: state.reports.length,
        failed: 0,
      },
      outbox_pending: 0,
      checked_at: new Date().toISOString(),
    };
  },
};
