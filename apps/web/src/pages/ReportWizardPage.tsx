import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ImagePlus,
  Lock,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { foundryApi } from '../lib/api';
import type { CampusLocation, ReportKind } from '../types/foundry';
import { WorkspaceShell } from '../components/layout/WorkspaceShell';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_FILES = 3;

interface SelectedPhoto {
  id: string;
  file: File;
  previewUrl: string;
}

async function verifyMagicBytes(file: File): Promise<boolean> {
  const slice = file.slice(0, 12);
  const buffer = await slice.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 4) return false;
  // JPEG FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return true;
  // PNG 89 50 4E 47
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return true;
  // WEBP RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return true;
  }
  return false;
}

export function ReportWizardPage() {
  const { me, token, demoModeEnabled, activeMembership, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [sampleReport] = useState(
    () => demoModeEnabled && token === 'demo-alice' && searchParams.get('example') === 'headphones',
  );
  const campusId = activeMembership?.campus_id;

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [locations, setLocations] = useState<CampusLocation[]>([]);

  // Step 1: Item details
  const [kind, setKind] = useState<ReportKind>('lost');
  const [title, setTitle] = useState(sampleReport ? 'Black wireless headphones' : '');
  const [category, setCategory] = useState('electronics');
  const [brand, setBrand] = useState('');
  const [colour, setColour] = useState('');
  const [description, setDescription] = useState(
    sampleReport ? 'Over-ear headphones in a soft case near the library study booths.' : '',
  );

  // Step 2: Location & time interval
  const [locationId, setLocationId] = useState('');
  const [eventStart, setEventStart] = useState('2026-12-09T09:00');
  const [eventEnd, setEventEnd] = useState('2026-12-09T11:00');

  // Step 3: Optional photos & private distinguishing clue
  const [photos, setPhotos] = useState<SelectedPhoto[]>([]);
  const [aiConsentNotice, setAiConsentNotice] = useState(false);
  const [privateClue, setPrivateClue] = useState('');
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!campusId) return;
    let cancelled = false;
    foundryApi
      .getLocations(campusId)
      .then((locs) => {
        if (cancelled) return;
        setLocations(locs);
        const library = sampleReport ? locs.find((location) => /^library(?: desk)?$/i.test(location.name)) : undefined;
        setLocationId((current) =>
          locs.some((location) => location.id === current) ? current : (library ?? locs[0])?.id ?? '',
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [campusId, sampleReport]);

  useEffect(() => {
    return () => {
      photos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    };
  }, [photos]);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhotoError(null);
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    if (photos.length + files.length > MAX_FILES) {
      setPhotoError(`Maximum ${MAX_FILES} photos allowed per report.`);
      return;
    }

    const validToAdd: SelectedPhoto[] = [];
    for (const file of files) {
      if (!ALLOWED_MIME.has(file.type)) {
        setPhotoError(`Unsupported file type "${file.name}". Only JPEG, PNG, and WebP are accepted.`);
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        setPhotoError(`"${file.name}" exceeds the 5 MB per-photo limit.`);
        return;
      }
      const validHeader = await verifyMagicBytes(file);
      if (!validHeader) {
        setPhotoError(`"${file.name}" failed image byte validation (invalid JPEG/PNG/WebP header).`);
        return;
      }
      validToAdd.push({
        id: `${Date.now()}_${file.name}`,
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }

    setPhotos((prev) => [...prev, ...validToAdd]);
    e.target.value = '';
  };

  const removePhoto = (id: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== id);
    });
  };

  const canAdvanceStep1 = title.trim().length >= 3 && description.trim().length >= 5;
  const canAdvanceStep2 = Boolean(locationId) && Date.parse(eventStart) <= Date.parse(eventEnd);

  const handleSubmit = async () => {
    if (!activeMembership) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const created = await foundryApi.createReport({
        campus_id: activeMembership.campus_id,
        kind,
        title: title.trim(),
        description: description.trim(),
        category,
        brand: brand.trim() || undefined,
        colour: colour.trim() || undefined,
        event_start: new Date(eventStart).toISOString(),
        event_end: new Date(eventEnd).toISOString(),
        event_location_id: locationId,
        private_clue: privateClue.trim() || undefined,
        image_count: photos.length,
      });
      for (const photo of photos) {
        await foundryApi.uploadReportImage(created.id, photo.file);
      }
      if (created.kind === 'lost') {
        navigate(`/matches/${created.id}`);
      } else {
        navigate('/reports');
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save report.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!authLoading && (!me || !activeMembership)) {
    return (
      <WorkspaceShell title="Report Lost or Found Item" subtitle="Active campus membership required.">
        <div className="cloud-card p-8 text-center">
          <p className="text-sm text-[#4B5563]">
            Sign in with an active campus membership to submit a report.
          </p>
          <Link
            to="/auth"
            className="mt-4 inline-block rounded-full bg-[#111827] px-5 py-2.5 text-xs font-semibold text-white"
          >
            {demoModeEnabled ? 'Go to Sign In / Demo Switcher' : 'Go to Campus Sign In'}
          </Link>
        </div>
      </WorkspaceShell>
    );
  }

  const selectedLocationName =
    locations.find((l) => l.id === locationId)?.name ?? 'Selected campus area';

  return (
    <WorkspaceShell
      title="Report Lost or Found Item"
      subtitle="Photos are optional. Never include serial numbers, IDs, or private contact details in public fields."
    >
      {sampleReport && (
        <p className="mb-4 rounded-2xl bg-[#EAF5FF] px-4 py-3 text-sm leading-relaxed text-[#2F4C66]">
          <strong className="font-bold text-[#174879]">Sample report.</strong> Review the fictional
          details, then submit the report to see Foundry look for matches.
        </p>
      )}
      {/* 4-step progress pills */}
      <div className="mb-6 grid grid-cols-4 gap-2">
        {[
          [1, 'Details'],
          [2, 'Location & Time'],
          [3, 'Photos & Clue'],
          [4, 'Review'],
        ].map(([num, label]) => (
          <button
            key={num}
            type="button"
            onClick={() => {
              if (Number(num) < step) setStep(Number(num) as 1 | 2 | 3 | 4);
            }}
            className={`rounded-2xl px-2 py-2.5 text-center text-xs font-semibold transition ${
              step === num
                ? 'bg-[#111827] text-white shadow-sm'
                : step > Number(num)
                  ? 'bg-[#DBEAFE] text-[#1E3A8A]'
                  : 'bg-white text-[#6B7280]'
            }`}
          >
            <span className="block text-[10px] opacity-80">Step {num}</span>
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      <div className="cloud-card p-6 sm:p-8">
        {/* STEP 1 */}
        {step === 1 && (
          <div className="space-y-5">
            <div>
              <span className="text-xs font-semibold text-[#374151]">Report type</span>
              <div className="mt-2 grid grid-cols-2 gap-3">
                {(['lost', 'found'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setKind(k)}
                    className={`rounded-2xl border p-4 text-left transition ${
                      kind === k
                        ? 'border-[#111827] bg-[#F5FAFF]'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-sm font-bold capitalize text-[#111827]">I {k} an item</p>
                    <p className="mt-1 text-xs text-[#4B5563]">
                      {k === 'lost'
                        ? 'Search candidate matches and submit private ownership proof.'
                        : 'Publish a safe summary and deposit at the campus collection desk.'}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="rep-title" className="block text-xs font-semibold text-[#374151]">
                Item title (max 80 chars)
              </label>
              <input
                id="rep-title"
                type="text"
                maxLength={80}
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Black wireless headphones"
                className="mt-1.5 w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm text-[#111827]"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="rep-cat" className="block text-xs font-semibold text-[#374151]">
                  Category
                </label>
                <select
                  id="rep-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-[#111827]"
                >
                  <option value="electronics">Electronics</option>
                  <option value="accessories">Accessories</option>
                  <option value="drinkware">Drinkware</option>
                  <option value="stationery">Stationery</option>
                  <option value="keys">Keys &amp; Cards</option>
                  <option value="documents">Documents</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label htmlFor="rep-brand" className="block text-xs font-semibold text-[#374151]">
                  Brand (optional)
                </label>
                <input
                  id="rep-brand"
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="e.g. Sony"
                  className="mt-1.5 w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm text-[#111827]"
                />
              </div>
              <div>
                <label htmlFor="rep-colour" className="block text-xs font-semibold text-[#374151]">
                  Primary colour (optional)
                </label>
                <input
                  id="rep-colour"
                  type="text"
                  value={colour}
                  onChange={(e) => setColour(e.target.value)}
                  placeholder="e.g. Black"
                  className="mt-1.5 w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm text-[#111827]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="rep-desc" className="block text-xs font-semibold text-[#374151]">
                Safe public description
              </label>
              <textarea
                id="rep-desc"
                rows={4}
                maxLength={2000}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe visible traits without sharing secret marks, serial numbers, or personal phone numbers."
                className="mt-1.5 w-full rounded-2xl border border-slate-200 p-3.5 text-sm text-[#111827]"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={!canAdvanceStep1}
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 rounded-full bg-[#111827] px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
              >
                Next: Location &amp; Time
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2 */}
        {step === 2 && (
          <div className="space-y-5">
            <div>
              <label htmlFor="rep-loc" className="block text-xs font-semibold text-[#374151]">
                Campus location
              </label>
              <select
                id="rep-loc"
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
                className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-[#111827]"
              >
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                    {loc.is_collection_point ? ' (Staff Collection Point)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="rep-start" className="block text-xs font-semibold text-[#374151]">
                  Approximate start time
                </label>
                <input
                  id="rep-start"
                  type="datetime-local"
                  value={eventStart}
                  onChange={(e) => setEventStart(e.target.value)}
                  className="mt-1.5 w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm text-[#111827]"
                />
              </div>
              <div>
                <label htmlFor="rep-end" className="block text-xs font-semibold text-[#374151]">
                  Approximate end time
                </label>
                <input
                  id="rep-end"
                  type="datetime-local"
                  value={eventEnd}
                  onChange={(e) => setEventEnd(e.target.value)}
                  className="mt-1.5 w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm text-[#111827]"
                />
              </div>
            </div>

            {!canAdvanceStep2 && (
              <p className="text-xs font-medium text-rose-700" role="alert">
                End time must be after or equal to start time.
              </p>
            )}

            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold text-[#374151]"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
              <button
                type="button"
                disabled={!canAdvanceStep2}
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-2 rounded-full bg-[#111827] px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
              >
                Next: Photos &amp; Clue
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3 */}
        {step === 3 && (
          <div className="space-y-6">
            <div>
              <label className="block text-xs font-semibold text-[#374151]">
                Optional photos (up to 3 · JPEG, PNG, WebP · max 5 MB each)
              </label>
              <p className="mt-1 text-xs text-[#6B7280]">
                Raw uploaded photos stay in private storage. Only staff-approved previews appear on
                the discovery board.
              </p>

              <div className="mt-3 rounded-2xl border border-sky-200 bg-sky-50 p-3.5 text-xs text-sky-900">
                <label className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={aiConsentNotice}
                    onChange={(e) => setAiConsentNotice(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300"
                  />
                  <span>
                    <strong>AI processing notice:</strong> When a live vision provider is enabled,
                    optional photos may be analyzed to extract non-private item attributes (colour,
                    brand, category). You can skip photos entirely and still use baseline matching.
                  </span>
                </label>
              </div>

              <label
                htmlFor="photo-upload-input"
                className="mt-3 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-[#F8FBFF] p-6 text-center transition hover:border-slate-300"
              >
                <ImagePlus className="h-7 w-7 text-[#3B82F6]" />
                <span className="mt-2 text-xs font-semibold text-[#111827]">
                  Choose JPEG, PNG, or WebP images ({photos.length}/{MAX_FILES})
                </span>
                <input
                  id="photo-upload-input"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={handlePhotoChange}
                  className="sr-only"
                />
              </label>

              {photoError && (
                <div
                  role="alert"
                  className="mt-3 flex items-center gap-2 rounded-2xl bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {photoError}
                </div>
              )}

              {photos.length > 0 && (
                <div className="mt-3 grid grid-cols-3 gap-3">
                  {photos.map((p) => (
                    <div key={p.id} className="relative overflow-hidden rounded-2xl border border-slate-200">
                      <img
                        src={p.previewUrl}
                        alt={p.file.name}
                        className="h-24 w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removePhoto(p.id)}
                        aria-label={`Remove ${p.file.name}`}
                        className="absolute right-1.5 top-1.5 rounded-full bg-white/90 p-1 text-rose-700 shadow"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t border-slate-100 pt-5">
              <label
                htmlFor="private-clue"
                className="flex items-center gap-1.5 text-xs font-semibold text-[#374151]"
              >
                <Lock className="h-3.5 w-3.5 text-[#1D4ED8]" />
                Private distinguishing clue (optional · never published)
              </label>
              <p className="mt-1 text-xs text-[#6B7280]">
                Example: &ldquo;Blue star sticker inside the left ear cup&rdquo;. Kept strictly out
                of public listings and generic retrieval embeddings.
              </p>
              <textarea
                id="private-clue"
                rows={3}
                value={privateClue}
                onChange={(e) => setPrivateClue(e.target.value)}
                placeholder="Enter a detail only the rightful owner or desk staff would recognize..."
                className="mt-2 w-full rounded-2xl border border-slate-200 p-3.5 text-sm text-[#111827]"
              />
            </div>

            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold text-[#374151]"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
              <button
                type="button"
                disabled={photos.length > 0 && !aiConsentNotice}
                onClick={() => setStep(4)}
                className="inline-flex items-center gap-2 rounded-full bg-[#111827] px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
              >
                Next: Review
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 4 */}
        {step === 4 && (
          <div className="space-y-5">
            <div className="rounded-2xl bg-[#F5FAFF] p-5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1D4ED8]">
                <CheckCircle2 className="h-4 w-4" />
                Review Safe Report Summary
              </div>
              <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-[#6B7280]">Type &amp; Category</dt>
                  <dd className="font-bold capitalize text-[#111827]">
                    {kind} · {category}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-[#6B7280]">Location</dt>
                  <dd className="font-bold text-[#111827]">{selectedLocationName}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-[#6B7280]">Title</dt>
                  <dd className="font-bold text-[#111827]">{title}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-[#6B7280]">Description</dt>
                  <dd className="text-[#374151]">{description}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#6B7280]">Photos attached</dt>
                  <dd className="font-semibold text-[#111827]">{photos.length} optional file(s)</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#6B7280]">Private clue</dt>
                  <dd className="font-semibold text-[#111827]">
                    {privateClue.trim() ? 'Provided (stored privately)' : 'None'}
                  </dd>
                </div>
              </dl>
            </div>

            {kind === 'found' && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
                <strong>Next after submitting:</strong> Deposit the found item at the Campus
                Collection Desk so staff can record physical custody before any handover.
              </div>
            )}

            {submitError && (
              <div role="alert" className="rounded-2xl bg-rose-50 p-3.5 text-xs font-medium text-rose-800">
                {submitError}
              </div>
            )}

            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-5 py-2.5 text-sm font-semibold text-[#374151]"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleSubmit}
                className="rounded-full bg-[#111827] px-7 py-3 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Submit Report'}
              </button>
            </div>
          </div>
        )}
      </div>
    </WorkspaceShell>
  );
}
