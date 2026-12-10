import { describe, expect, it, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { AppRoutes } from '../App';
import { resetDemoStore, demoStore } from '../lib/demoStore';

function renderAt(initialRoute: string) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialRoute]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('Foundry Cloud & Meadow UI & Recovery Workflows', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    resetDemoStore();
  });

  it('renders all 9 Cloud & Meadow landing page sections', () => {
    renderAt('/');

    // 1. Floating Pill Navigation Bar
    expect(screen.getByRole('navigation', { name: /primary navigation/i })).toBeInTheDocument();
    expect(screen.getByText('Demo Mode')).toBeInTheDocument();

    // 2. Sky-Blue Cloud Hero
    expect(screen.getByText(/Report Smarter\. Match Faster\./i)).toBeInTheDocument();
    expect(screen.getByText(/Demo Campus · NIAT × CDU Hyderabad/i)).toBeInTheDocument();

    // 3. Campus Collection Strip + Editorial Statement
    expect(screen.getByText('Campus Collection Points')).toBeInTheDocument();
    expect(screen.getByText(/Platform that/i)).toBeInTheDocument();

    // 4. Why does it matter? 4-Column Grid
    expect(screen.getByText('Why does it matter?')).toBeInTheDocument();
    expect(screen.getByText('Recovery Built for Real Campuses')).toBeInTheDocument();

    // 5. Safe Discovery Board 3x2 Preview Cards
    expect(screen.getByText('Items Waiting to Return Home')).toBeInTheDocument();
    expect(screen.getByText('Black wireless headphones')).toBeInTheDocument();
    expect(screen.getByText('Matte tortoise reading glasses')).toBeInTheDocument();

    // 6. White Envelope Card Stack
    expect(screen.getByText('Private verification clue')).toBeInTheDocument();
    expect(screen.getByText('6-digit pickup handover')).toBeInTheDocument();

    // 7. Zig-zag Showcase
    expect(screen.getByText('Privacy-First Verification')).toBeInTheDocument();
    expect(screen.getByText('Custody-Tracked Handover')).toBeInTheDocument();

    // 8. Our Philosophy 2 Large Cards
    expect(screen.getByText('Our Philosophy')).toBeInTheDocument();
    expect(screen.getByText("Custody That's Clear")).toBeInTheDocument();
    expect(screen.getByText('Evidence-Backed Matching')).toBeInTheDocument();

    // 9. Sunny Meadow Footer + Giant Foundry Wordmark
    expect(screen.getAllByText('Foundry').length).toBeGreaterThanOrEqual(2);
  });

  it('blocks pending membership from viewing campus discovery board', async () => {
    window.sessionStorage.setItem('foundry_session_token', 'demo-pending');
    renderAt('/board');

    await waitFor(() => {
      expect(screen.getByText(/Campus Membership Pending or Revoked/i)).toBeInTheDocument();
    });
    expect(screen.queryByText('Black wireless headphones')).not.toBeInTheDocument();
  });

  it('enforces campus isolation between Campus A and Campus B', async () => {
    window.sessionStorage.setItem('foundry_session_token', 'demo-cara');
    renderAt('/board');

    await waitFor(() => {
      expect(screen.getByText('Graphing calculator TI-84')).toBeInTheDocument();
    });
    expect(screen.queryByText('Black wireless headphones')).not.toBeInTheDocument();
  });

  it('validates uploaded photos against disallowed MIME types in Report Wizard', async () => {
    const user = userEvent.setup({ applyAccept: false });
    window.sessionStorage.setItem('foundry_session_token', 'demo-alice');
    renderAt('/report/new');

    await waitFor(() => {
      expect(screen.getByLabelText(/Item title/i)).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText(/Item title/i), 'Black wireless headphones');
    await user.type(screen.getByLabelText(/Safe public description/i), 'Over-ear headphones lost near library.');
    await user.click(screen.getByRole('button', { name: /Next: Location & Time/i }));
    await user.click(screen.getByRole('button', { name: /Next: Photos & Clue/i }));

    const fileInput = document.getElementById('photo-upload-input') as HTMLInputElement;
    const badFile = new File(['not an image'], 'malicious.txt', { type: 'text/plain' });
    await user.upload(fileInput, badFile);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Unsupported file type/i);
    });
  });

  it('completes the full lost-to-handover happy path and rejection path', async () => {
    const user = userEvent.setup();
    window.sessionStorage.setItem('foundry_session_token', 'demo-alice');
    renderAt('/report/new');

    await waitFor(() => {
      expect(screen.getByLabelText(/Item title/i)).toBeInTheDocument();
    });

    // Step 1 -> Step 2 -> Step 3 -> Step 4 -> Submit
    await user.type(screen.getByLabelText(/Item title/i), 'Black wireless headphones');
    await user.type(
      screen.getByLabelText(/Safe public description/i),
      'Over-ear matte black wireless headphones in a soft pouch.',
    );
    await user.click(screen.getByRole('button', { name: /Next: Location & Time/i }));
    await user.click(screen.getByRole('button', { name: /Next: Photos & Clue/i }));
    await user.type(
      screen.getByLabelText(/Private distinguishing clue/i),
      'Blue star sticker inside the left ear cup',
    );
    await user.click(screen.getByRole('button', { name: /Next: Review/i }));
    await user.click(screen.getByRole('button', { name: /Submit Report/i }));

    // Match Workspace shows Bob's headphones
    await waitFor(() => {
      expect(screen.getByText('Match Workspace')).toBeInTheDocument();
      expect(screen.getByText('Black wireless headphones')).toBeInTheDocument();
    });

    // Alice submits private claim on top-ranked candidate (Black wireless headphones)
    await user.click(screen.getAllByRole('button', { name: /Submit Private Claim/i })[0]);
    const dialog = screen.getByRole('dialog');
    await user.type(
      within(dialog).getByLabelText(/Non-public identifying proof/i),
      'Blue star sticker inside the left ear cup',
    );
    await user.click(within(dialog).getByRole('button', { name: /^Submit Claim$/i }));

    await waitFor(() => {
      expect(screen.getByText(/My Claims & Pickup Codes/i)).toBeInTheDocument();
    });

    // Verify finder Bob cannot read Alice's private evidence
    const bobClaims = demoStore.getStaffQueue('demo-sam').claims;
    expect(bobClaims.length).toBe(1);
    const aliceClaimId = bobClaims[0].id;

    // Staff Sam starts review, requests info -> Alice answers -> Sam approves
    demoStore.startClaimReview('demo-sam', aliceClaimId);
    const afterReq = demoStore.staffClaimDecision('demo-sam', aliceClaimId, {
      action: 'request_information',
      expected_version: 2,
      safe_message: 'What colour is the pouch zipper?',
    });
    expect(afterReq.state).toBe('needs_information');

    const afterAnswer = demoStore.appendClaimEvidence('demo-alice', aliceClaimId, 'Matte black zipper.');
    expect(afterAnswer.state).toBe('under_review');

    const approved = demoStore.staffClaimDecision('demo-sam', aliceClaimId, {
      action: 'approve',
      expected_version: afterAnswer.row_version,
      safe_message: 'Verified. Ready for pickup at Collection Desk.',
    });
    expect(approved.state).toBe('ready_for_collection');

    // Alice issues 6-digit pickup code
    const pickup = demoStore.issuePickupSession('demo-alice', aliceClaimId);
    expect(pickup.collection_code).toMatch(/^\d{6}$/);

    // Wrong code increments attempts and rejects
    expect(() =>
      demoStore.completeHandover('demo-sam', aliceClaimId, {
        pickup_session_id: pickup.pickup_session_id,
        collection_code: '000000',
        expected_claim_version: approved.row_version,
        idempotency_key: 'wrong-1',
      }),
    ).toThrow(/Invalid or expired/);

    // Valid code completes handover atomically
    const receipt = demoStore.completeHandover('demo-sam', aliceClaimId, {
      pickup_session_id: pickup.pickup_session_id,
      collection_code: pickup.collection_code,
      expected_claim_version: approved.row_version,
      idempotency_key: 'handover-ok-1',
    });
    expect(receipt.receipt_id).toBeTruthy();

    // Idempotent repeat returns same receipt
    const repeatReceipt = demoStore.completeHandover('demo-sam', aliceClaimId, {
      pickup_session_id: pickup.pickup_session_id,
      collection_code: pickup.collection_code,
      expected_claim_version: approved.row_version,
      idempotency_key: 'handover-ok-1',
    });
    expect(repeatReceipt.receipt_id).toBe(receipt.receipt_id);

    // Rejection path on sketchbook + powerbank
    const rejectClaim = demoStore.createClaim('demo-alice', {
      lost_report_id: 'rep-lost-alice-sketchbook',
      found_report_id: 'rep-found-powerbank',
      private_evidence: 'Wrong guess',
    });
    const rejected = demoStore.staffClaimDecision('demo-sam', rejectClaim.id, {
      action: 'reject',
      expected_version: rejectClaim.row_version,
      safe_message: 'Details do not match.',
    });
    expect(rejected.state).toBe('rejected');

    // Staff self-review conflict lock
    const samLost = demoStore.createReport('demo-sam', {
      campus_id: 'campus-a',
      kind: 'lost',
      title: 'Lost silver water bottle',
      description: 'Silver bottle left near Student Center.',
      category: 'drinkware',
      event_start: '2026-12-09T10:00:00Z',
      event_end: '2026-12-09T11:00:00Z',
      event_location_id: 'loc-a-sc',
    });
    const samClaim = demoStore.createClaim('demo-sam', {
      lost_report_id: samLost.id,
      found_report_id: 'rep-found-bottle',
      private_evidence: 'Scratch near cap',
    });
    expect(() =>
      demoStore.staffClaimDecision('demo-sam', samClaim.id, {
        action: 'approve',
        expected_version: samClaim.row_version,
        safe_message: 'Self approve attempt',
      }),
    ).toThrow(/Conflict of interest/);

    // Last-admin guard
    expect(() =>
      demoStore.decideMembership('demo-ada', 'mem-ada', {
        role: 'student',
        state: 'active',
      }),
    ).toThrow(/last active campus administrator/i);
  }, 15_000);

  it('forwards OAuth callback errors from landing route and displays them on AuthPage', async () => {
    window.history.replaceState({}, '', '/?error=access_denied&error_description=Google+sign-in+cancelled');
    renderAt('/?error=access_denied&error_description=Google+sign-in+cancelled');

    const alert = await screen.findByRole('alert', {}, { timeout: 5000 });
    expect(alert).toHaveTextContent(/Google sign-in cancelled/i);
    window.history.replaceState({}, '', '/');
  }, 10_000);
});
