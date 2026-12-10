import type {
  AdminHealthResponse,
  ApiErrorEnvelope,
  BackendConnectionMode,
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
  PublicationState,
  ReportKind,
  ReportRecord,
  SafeListing,
} from '../types/foundry';
import { DemoApiError, demoStore } from './demoStore';
import { getIdempotencyKey } from './idempotency';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api/v1';
const DEMO_MODE_ENABLED = (import.meta.env.VITE_DEMO_MODE as string | undefined) !== 'false';

let currentToken: string | null = null;
let connectionMode: BackendConnectionMode = 'live_api';
const modeListeners = new Set<(mode: BackendConnectionMode) => void>();

export function setApiToken(token: string | null): void {
  currentToken = token;
}

export function getConnectionMode(): BackendConnectionMode {
  return connectionMode;
}

export function subscribeConnectionMode(listener: (mode: BackendConnectionMode) => void): () => void {
  modeListeners.add(listener);
  return () => modeListeners.delete(listener);
}

function updateConnectionMode(next: BackendConnectionMode) {
  if (connectionMode !== next) {
    connectionMode = next;
    for (const l of modeListeners) l(next);
  }
}

export class FoundryApiError extends Error {
  status: number;
  code: string;
  request_id: string;

  constructor(status: number, code: string, message: string, requestId = 'client') {
    super(message);
    this.status = status;
    this.code = code;
    this.request_id = requestId;
  }
}

function normalizeDemoError(err: unknown): never {
  if (err instanceof DemoApiError) {
    throw new FoundryApiError(err.status, err.code, err.message, err.request_id);
  }
  throw err;
}

async function requestWithFallback<T>(
  path: string,
  options: RequestInit & { idempotencyScope?: string; idempotencyPayload?: unknown },
  demoHandler: () => T,
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('Content-Type', 'application/json');
  if (currentToken) {
    headers.set('Authorization', `Bearer ${currentToken}`);
  }
  if (options.idempotencyScope) {
    headers.set('Idempotency-Key', getIdempotencyKey(options.idempotencyScope, options.idempotencyPayload));
  }

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });

    const contentType = res.headers.get('content-type') || '';
    if (!res.ok) {
      // If proxy returns 502/503/504/404 HTML when FastAPI isn't running, fall back in demo mode
      if (
        DEMO_MODE_ENABLED &&
        currentToken?.startsWith('demo-') &&
        (res.status === 502 || res.status === 503 || res.status === 504 || !contentType.includes('application/json'))
      ) {
        updateConnectionMode('offline_demo_fallback');
        try {
          return demoHandler();
        } catch (demoErr) {
          normalizeDemoError(demoErr);
        }
      }

      const body = contentType.includes('application/json') ? ((await res.json()) as Partial<ApiErrorEnvelope>) : null;
      throw new FoundryApiError(
        res.status,
        body?.error?.code ?? `HTTP_${res.status}`,
        body?.error?.message ?? 'Request failed. Please try again.',
        body?.error?.request_id ?? 'unavailable',
      );
    }

    if (!contentType.includes('application/json')) {
      if (DEMO_MODE_ENABLED && currentToken?.startsWith('demo-')) {
        updateConnectionMode('offline_demo_fallback');
        try {
          return demoHandler();
        } catch (demoErr) {
          normalizeDemoError(demoErr);
        }
      }
      throw new FoundryApiError(502, 'BAD_GATEWAY', 'Unexpected non-JSON API response.');
    }

    updateConnectionMode('live_api');
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof FoundryApiError) throw err;
    if (DEMO_MODE_ENABLED && currentToken?.startsWith('demo-')) {
      updateConnectionMode('offline_demo_fallback');
      try {
        return demoHandler();
      } catch (demoErr) {
        normalizeDemoError(demoErr);
      }
    }
    throw new FoundryApiError(
      503,
      'NETWORK_UNREACHABLE',
      'Backend API is unreachable. Start FastAPI or enable Demo Mode.',
    );
  }
}

export const foundryApi = {
  getMe(): Promise<MeResponse> {
    return requestWithFallback('/me', { method: 'GET' }, () => demoStore.getMe(currentToken));
  },

  updateMe(patch: { display_name?: string; department?: string; year?: string }): Promise<MeResponse> {
    return requestWithFallback(
      '/me',
      { method: 'PATCH', body: JSON.stringify(patch) },
      () => demoStore.updateMe(currentToken, patch),
    );
  },

  requestMembership(campusId: string): Promise<CampusMembership> {
    return requestWithFallback(
      '/membership-requests',
      {
        method: 'POST',
        body: JSON.stringify({ campus_id: campusId }),
        idempotencyScope: `membership-req-${campusId}`,
      },
      () => demoStore.getMe(currentToken).memberships[0],
    );
  },

  async getLocations(campusId: string): Promise<CampusLocation[]> {
    const data = await requestWithFallback<CampusLocation[] | { items: CampusLocation[] }>(
      `/locations?campus_id=${encodeURIComponent(campusId)}`,
      { method: 'GET' },
      () => demoStore.getLocations(currentToken, campusId),
    );
    return Array.isArray(data) ? data : data.items;
  },

  async getListings(params: {
    campus_id?: string;
    kind?: string;
    category?: string;
    location_id?: string;
    q?: string;
  }): Promise<SafeListing[]> {
    const qs = new URLSearchParams();
    if (params.campus_id) qs.set('campus_id', params.campus_id);
    if (params.kind) qs.set('kind', params.kind);
    if (params.category) qs.set('category', params.category);
    if (params.location_id) qs.set('location_id', params.location_id);
    if (params.q) qs.set('q', params.q);
    const data = await requestWithFallback<SafeListing[] | { items: SafeListing[] }>(
      `/listings?${qs.toString()}`,
      { method: 'GET' },
      () => demoStore.getListings(currentToken, params),
    );
    return Array.isArray(data) ? data : data.items;
  },

  getListing(reportId: string): Promise<SafeListing> {
    return requestWithFallback(
      `/listings/${encodeURIComponent(reportId)}`,
      { method: 'GET' },
      () => demoStore.getListing(currentToken, reportId),
    );
  },

  async createReport(payload: {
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
  }): Promise<ReportRecord> {
    const { private_clue, image_count: _imageCount, ...apiPayload } = payload;
    const created = await requestWithFallback(
      '/reports',
      {
        method: 'POST',
        body: JSON.stringify(apiPayload),
        idempotencyScope: 'create-report',
        idempotencyPayload: apiPayload,
      },
      () => demoStore.createReport(currentToken, payload),
    );

    if (private_clue && private_clue.trim() && connectionMode === 'live_api') {
      await requestWithFallback(
        `/reports/${encodeURIComponent(created.id)}/evidence`,
        {
          method: 'POST',
          body: JSON.stringify({ private_evidence: private_clue.trim() }),
          idempotencyScope: `report-evidence-${created.id}`,
          idempotencyPayload: { private_evidence: private_clue.trim() },
        },
        () => ({ id: 'demo-ev' }),
      );
    }

    return created;
  },

  async uploadReportImage(reportId: string, file: File): Promise<void> {
    if (connectionMode !== 'live_api') return;
    const intent = await requestWithFallback<{ upload_id: string; upload_url: string }>(
      `/reports/${encodeURIComponent(reportId)}/upload-intents`,
      {
        method: 'POST',
        body: JSON.stringify({ media_type: file.type, byte_size: file.size }),
        idempotencyScope: `upload-intent-${reportId}-${file.name}-${file.size}`,
        idempotencyPayload: { media_type: file.type, byte_size: file.size },
      },
      () => ({ upload_id: 'demo-upload', upload_url: '' }),
    );
    const putHeaders = new Headers();
    putHeaders.set('Content-Type', file.type);
    if (currentToken) putHeaders.set('Authorization', `Bearer ${currentToken}`);
    const putRes = await fetch(`${API_BASE}/uploads/${encodeURIComponent(intent.upload_id)}`, {
      method: 'PUT',
      headers: putHeaders,
      body: file,
    });
    if (!putRes.ok) {
      throw new FoundryApiError(putRes.status, 'UPLOAD_FAILED', 'Image upload validation failed.');
    }
    await requestWithFallback(
      `/uploads/${encodeURIComponent(intent.upload_id)}/finalize`,
      {
        method: 'POST',
        body: JSON.stringify({}),
        idempotencyScope: `upload-finalize-${intent.upload_id}`,
      },
      () => ({ id: intent.upload_id }),
    );
  },

  async getMyReports(): Promise<ReportRecord[]> {
    const data = await requestWithFallback<ReportRecord[] | { items: ReportRecord[] }>(
      '/reports/mine',
      { method: 'GET' },
      () => demoStore.getMyReports(currentToken),
    );
    return Array.isArray(data) ? data : data.items;
  },

  updateReport(
    reportId: string,
    payload: {
      expected_version: number;
      title?: string;
      description?: string;
      colour?: string;
      brand?: string;
    },
  ): Promise<ReportRecord> {
    return requestWithFallback(
      `/reports/${encodeURIComponent(reportId)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      () => demoStore.updateReport(currentToken, reportId, payload),
    );
  },

  cancelReport(reportId: string, expectedVersion?: number): Promise<ReportRecord> {
    const body = expectedVersion ? { expected_version: expectedVersion } : {};
    return requestWithFallback(
      `/reports/${encodeURIComponent(reportId)}/cancel`,
      {
        method: 'POST',
        body: JSON.stringify(body),
        idempotencyScope: `cancel-${reportId}`,
        idempotencyPayload: body,
      },
      () => demoStore.cancelReport(currentToken, reportId),
    );
  },

  async getMatches(reportId: string): Promise<MatchesResponse> {
    type RawMatchCandidate = Partial<MatchCandidate> & {
      match_id: string;
      listing_id: string;
      listing?: Partial<SafeListing>;
    };
    type RawMatchesResponse = Omit<MatchesResponse, 'results' | 'status_message'> & {
      status_message?: string;
      results: RawMatchCandidate[];
    };
    const raw = await requestWithFallback<RawMatchesResponse>(
      `/reports/${encodeURIComponent(reportId)}/matches`,
      { method: 'GET' },
      () => demoStore.getMatches(currentToken, reportId) as RawMatchesResponse,
    );
    return {
      ...raw,
      status_message:
        raw.status_message ??
        (raw.results.length > 0
          ? 'Baseline matching surfaced ranked candidates using safe item attributes.'
          : 'No strong match candidates yet.'),
      results: raw.results.map((cand) => {
        const listing = cand.listing;
        return {
          match_id: cand.match_id,
          listing_id: cand.listing_id,
          safe_title: cand.safe_title ?? listing?.safe_title ?? 'Campus Listing',
          safe_description: cand.safe_description ?? listing?.safe_description ?? '',
          category: String(cand.category ?? listing?.category ?? 'other'),
          approximate_location_name: cand.approximate_location_name ?? listing?.approximate_location_name ?? 'Campus',
          event_date: cand.event_date ?? listing?.event_date ?? '',
          custody_status: cand.custody_status ?? listing?.custody_status ?? 'awaiting_deposit',
          score: Number(cand.score ?? 0),
          score_label: cand.score_label ?? 'match points',
          scoring_version: cand.scoring_version ?? raw.engine ?? 'baseline-v1',
          supporting: Array.isArray(cand.supporting) ? cand.supporting : [],
          conflicting: Array.isArray(cand.conflicting) ? cand.conflicting : [],
          missing: Array.isArray(cand.missing) ? cand.missing : [],
          requires_staff_review: Boolean(cand.requires_staff_review ?? true),
        };
      }),
    };
  },

  createClaim(payload: {
    lost_report_id: string;
    found_report_id: string;
    private_evidence?: string;
  }): Promise<ClaimRecord> {
    return requestWithFallback(
      '/claims',
      {
        method: 'POST',
        body: JSON.stringify(payload),
        idempotencyScope: `claim-${payload.lost_report_id}-${payload.found_report_id}`,
        idempotencyPayload: payload,
      },
      () => demoStore.createClaim(currentToken, payload),
    );
  },

  async getMyClaims(): Promise<ClaimRecord[]> {
    const data = await requestWithFallback<ClaimRecord[] | { items: ClaimRecord[] }>(
      '/claims/mine',
      { method: 'GET' },
      () => demoStore.getMyClaims(currentToken),
    );
    return Array.isArray(data) ? data : data.items;
  },

  appendClaimEvidence(claimId: string, body: string): Promise<ClaimRecord> {
    return requestWithFallback(
      `/claims/${encodeURIComponent(claimId)}/evidence`,
      {
        method: 'POST',
        body: JSON.stringify({ private_evidence: body }),
        idempotencyScope: `evidence-${claimId}`,
        idempotencyPayload: { private_evidence: body },
      },
      () => demoStore.appendClaimEvidence(currentToken, claimId, body),
    );
  },

  withdrawClaim(claimId: string, expectedVersion?: number): Promise<ClaimRecord> {
    const body = expectedVersion ? { expected_version: expectedVersion } : {};
    return requestWithFallback(
      `/claims/${encodeURIComponent(claimId)}/withdraw`,
      {
        method: 'POST',
        body: JSON.stringify(body),
        idempotencyScope: `withdraw-${claimId}`,
        idempotencyPayload: body,
      },
      () => demoStore.withdrawClaim(currentToken, claimId),
    );
  },

  issuePickupSession(
    claimId: string,
    existingSessionId?: string | null,
  ): Promise<{ pickup_session_id: string; collection_code: string; expires_at: string }> {
    return requestWithFallback(
      `/claims/${encodeURIComponent(claimId)}/pickup-session`,
      {
        method: 'POST',
        body: JSON.stringify({}),
        idempotencyScope: `pickup-${claimId}`,
        idempotencyPayload: { reissue_after: existingSessionId ?? null },
      },
      () => demoStore.issuePickupSession(currentToken, claimId),
    );
  },

  async getStaffQueue(): Promise<{
    claims: ClaimRecord[];
    found_reports: ReportRecord[];
    custody_events: CustodyEvent[];
    listings: SafeListing[];
    flags: ListingFlag[];
  }> {
    const data = await requestWithFallback<{
      claims?: ClaimRecord[];
      items?: ClaimRecord[];
      found_reports?: ReportRecord[];
      custody?: ReportRecord[];
      custody_events?: CustodyEvent[];
      listings?: SafeListing[];
      flags?: ListingFlag[];
    }>('/staff/queue', { method: 'GET' }, () => demoStore.getStaffQueue(currentToken));
    return {
      claims: data.claims ?? data.items ?? [],
      found_reports: data.found_reports ?? data.custody ?? [],
      custody_events: data.custody_events ?? [],
      listings: data.listings ?? [],
      flags: data.flags ?? [],
    };
  },

  startClaimReview(claimId: string, expectedVersion = 1): Promise<ClaimRecord> {
    return requestWithFallback(
      `/staff/claims/${encodeURIComponent(claimId)}/start-review`,
      {
        method: 'POST',
        body: JSON.stringify({ expected_version: expectedVersion }),
        idempotencyScope: `start-rev-${claimId}-${expectedVersion}`,
        idempotencyPayload: { expected_version: expectedVersion },
      },
      () => demoStore.startClaimReview(currentToken, claimId),
    );
  },

  staffClaimDecision(
    claimId: string,
    payload: {
      action: 'request_information' | 'approve' | 'reject' | 'revoke_approval';
      expected_version: number;
      safe_message: string;
      internal_reason?: string;
    },
  ): Promise<ClaimRecord> {
    if (payload.action === 'revoke_approval') {
      const body = { expected_version: payload.expected_version, reason: payload.safe_message };
      return requestWithFallback(
        `/staff/claims/${encodeURIComponent(claimId)}/revoke-approval`,
        {
          method: 'POST',
          body: JSON.stringify(body),
          idempotencyScope: `decision-${claimId}-revoke-${payload.expected_version}`,
          idempotencyPayload: body,
        },
        () => demoStore.staffClaimDecision(currentToken, claimId, payload),
      );
    }
    return requestWithFallback(
      `/staff/claims/${encodeURIComponent(claimId)}/decision`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
        idempotencyScope: `decision-${claimId}-${payload.action}-${payload.expected_version}`,
        idempotencyPayload: payload,
      },
      () => demoStore.staffClaimDecision(currentToken, claimId, payload),
    );
  },

  recordCustodyEvent(
    foundReportId: string,
    payload: { action: CustodyAction; location_id: string; note_private?: string },
  ): Promise<CustodyEvent> {
    return requestWithFallback(
      `/staff/reports/${encodeURIComponent(foundReportId)}/custody`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
        idempotencyScope: `custody-${foundReportId}-${payload.action}`,
        idempotencyPayload: payload,
      },
      () => demoStore.recordCustodyEvent(currentToken, foundReportId, payload),
    );
  },

  completeHandover(
    claimId: string,
    payload: {
      pickup_session_id: string;
      collection_code: string;
      expected_claim_version: number;
    },
  ): Promise<HandoverReceipt> {
    const idempotency_key = getIdempotencyKey(`handover-${claimId}`, payload);
    return requestWithFallback(
      `/staff/claims/${encodeURIComponent(claimId)}/handover`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
        idempotencyScope: `handover-${claimId}`,
        idempotencyPayload: payload,
      },
      () => demoStore.completeHandover(currentToken, claimId, { ...payload, idempotency_key }),
    );
  },

  async getNotifications(): Promise<InboxNotification[]> {
    const data = await requestWithFallback<InboxNotification[] | { items: InboxNotification[] }>(
      '/notifications',
      { method: 'GET' },
      () => demoStore.getNotifications(currentToken),
    );
    return Array.isArray(data) ? data : data.items;
  },

  markNotificationRead(notifId: string): Promise<InboxNotification> {
    return requestWithFallback(
      `/notifications/${encodeURIComponent(notifId)}/read`,
      {
        method: 'POST',
        body: JSON.stringify({}),
        idempotencyScope: `notif-read-${notifId}`,
      },
      () => demoStore.markNotificationRead(currentToken, notifId),
    );
  },

  flagListing(reportId: string, reason: string): Promise<ListingFlag> {
    return requestWithFallback(
      `/listings/${encodeURIComponent(reportId)}/flags`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
        idempotencyScope: `flag-${reportId}`,
        idempotencyPayload: { reason },
      },
      () => demoStore.flagListing(currentToken, reportId, reason),
    );
  },

  moderateListing(
    reportId: string,
    publication_state: PublicationState,
    expectedVersion?: number,
  ): Promise<SafeListing> {
    const action = publication_state === 'published' ? 'publish' : 'hide';
    const body = expectedVersion ? { action, expected_version: expectedVersion } : { action };
    return requestWithFallback(
      `/staff/listings/${encodeURIComponent(reportId)}/moderate`,
      {
        method: 'POST',
        body: JSON.stringify(body),
        idempotencyScope: `moderate-${reportId}-${action}-${expectedVersion ?? 0}`,
        idempotencyPayload: body,
      },
      () => demoStore.moderateListing(currentToken, reportId, publication_state),
    );
  },

  async getAdminMemberships(): Promise<CampusMembership[]> {
    const data = await requestWithFallback<CampusMembership[] | { items: CampusMembership[] }>(
      '/admin/memberships',
      { method: 'GET' },
      () => demoStore.getAdminMemberships(currentToken),
    );
    return Array.isArray(data) ? data : data.items;
  },

  decideMembership(
    membershipId: string,
    payload: {
      action: 'approve' | 'revoke' | 'change_role';
      role?: CampusRole;
      reason?: string;
    },
  ): Promise<CampusMembership> {
    return requestWithFallback(
      `/admin/memberships/${encodeURIComponent(membershipId)}/decision`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
        idempotencyScope: `mem-decision-${membershipId}`,
        idempotencyPayload: payload,
      },
      () => demoStore.decideMembership(currentToken, membershipId, payload),
    );
  },

  createLocation(payload: {
    campus_id: string;
    name: string;
    aliases: string[];
    is_collection_point: boolean;
  }): Promise<CampusLocation> {
    return requestWithFallback(
      '/admin/locations',
      {
        method: 'POST',
        body: JSON.stringify(payload),
        idempotencyScope: `create-loc-${payload.name}`,
        idempotencyPayload: payload,
      },
      () => demoStore.createLocation(currentToken, payload),
    );
  },

  async getAdminHealth(): Promise<AdminHealthResponse> {
    const data = await requestWithFallback<
      AdminHealthResponse & { matching_engine?: string }
    >('/admin/health', { method: 'GET' }, () => demoStore.getAdminHealth(currentToken));
    return {
      status: data.status ?? 'ok',
      engine_mode: data.engine_mode ?? data.matching_engine ?? 'intelligent-v2',
      jobs: {
        queued: data.jobs?.queued ?? 0,
        running: data.jobs?.running ?? 0,
        retry_wait: data.jobs?.retry_wait ?? 0,
        succeeded: data.jobs?.succeeded ?? 0,
        failed: data.jobs?.failed ?? 0,
      },
      outbox_pending: data.outbox_pending ?? 0,
      checked_at: data.checked_at ?? new Date().toISOString(),
    };
  },

  getSuggestedQuestions(claimId: string): Promise<{ claim_id: string; questions: string[]; source: string }> {
    return requestWithFallback(
      `/staff/claims/${encodeURIComponent(claimId)}/suggested-questions`,
      { method: 'GET' },
      () => ({
        claim_id: claimId,
        questions: [
          'What exact brand name or logo is visible on the item?',
          'Describe a non-public sticker, scratch, or inside detail only the owner would know.',
          'Roughly what time window and specific spot in that area was it last seen?',
        ],
        source: 'intelligent-assistant-v2',
      }),
    );
  },
};
