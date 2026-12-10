"""Strict Pydantic request and response schemas enforcing allowlisted fields (`extra='forbid'`)."""

from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, StringConstraints, model_validator

Short = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
Version = Annotated[int, Field(strict=True, ge=1)]
Role = Literal["student", "staff", "admin"]
Media = Literal["image/jpeg", "image/png", "image/webp"]
MAX_IMAGE = 5 * 1024 * 1024


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Empty(Input):
    pass


class ProfileEdit(Input):
    display_name: Short | None = None
    department: Short | None = None
    year: Short | None = None


class MembershipRequest(Input):
    campus_id: UUID


class MembershipDecision(Input):
    action: Literal["approve", "revoke", "change_role"]
    role: Role | None = None
    reason: Text | None = None

    @model_validator(mode="after")
    def check_role(self):
        if self.action == "change_role" and self.role is None:
            raise ValueError("A role is required to change campus privileges.")
        if self.action == "revoke" and self.role is not None:
            raise ValueError("Revocation does not change the role.")
        return self


class LocationCreate(Input):
    campus_id: UUID
    name: Short
    aliases: list[Short] = Field(default_factory=list, max_length=20)
    parent_id: UUID | None = None
    is_collection_point: bool = False


class ReportEdit(Input):
    expected_version: Version
    title: Short | None = None
    description: Text | None = None
    category: Short | None = None
    brand: Short | None = None
    model: Short | None = None
    colour: Short | None = None
    event_start: AwareDatetime | None = None
    event_end: AwareDatetime | None = None
    event_location_id: UUID | None = None


class ReportCreate(Input):
    campus_id: UUID
    kind: Literal["lost", "found"]
    title: Short
    description: Text
    category: Short
    brand: Short | None = None
    model: Short | None = None
    colour: Short | None = None
    event_start: AwareDatetime
    event_end: AwareDatetime
    event_location_id: UUID


class OptionalVersion(Input):
    expected_version: Version | None = None


class RequiredVersion(Input):
    expected_version: Version


class Evidence(Input):
    private_evidence: Text


class Reason(Input):
    reason: Text


class Moderate(Input):
    action: Literal["approve", "publish", "hide"]
    expected_version: Version | None = None
    safe_title: Short | None = None
    safe_description: Text | None = None
    preview_image_id: UUID | None = None


class UploadIntent(Input):
    media_type: Media
    byte_size: Annotated[int, Field(strict=True, gt=0, le=MAX_IMAGE)]


class ClaimCreate(Input):
    lost_report_id: UUID
    found_report_id: UUID
    private_evidence: Text | None = None


class ClaimDecision(RequiredVersion):
    action: Literal["request_information", "approve", "reject"]
    safe_message: Text | None = None
    internal_reason: Text | None = None

    @model_validator(mode="after")
    def check_reason(self):
        if self.action == "reject" and not (self.safe_message and self.internal_reason):
            raise ValueError("Rejection requires public and internal reasons.")
        if self.action == "request_information" and not self.safe_message:
            raise ValueError("An information request requires a message.")
        return self


class RevokeApproval(RequiredVersion):
    reason: Text


class Custody(Input):
    location_id: UUID
    action: Literal["received", "moved", "missing", "released"]
    note_private: Text | None = None


class Handover(Input):
    pickup_session_id: UUID
    collection_code: Annotated[str, StringConstraints(pattern=r"^[0-9]{6}$")]
    expected_claim_version: Version


class ReportOut(BaseModel):
    id: UUID
    campus_id: UUID
    reporter_id: UUID
    kind: Literal["lost", "found"]
    title: str
    description: str
    category: str
    brand: str | None
    model: str | None
    colour: str | None
    event_start: datetime
    event_end: datetime
    event_location_id: UUID
    state: Literal["open", "reserved", "returned", "cancelled"]
    row_version: int
    processing_state: str
    submitted_at: datetime
    updated_at: datetime


class ClaimOut(BaseModel):
    id: UUID
    match_id: UUID
    campus_id: UUID
    lost_report_id: UUID
    found_report_id: UUID
    claimant_id: UUID
    reviewer_id: UUID | None
    state: Literal["submitted", "under_review", "needs_information", "approved", "ready_for_collection", "returned", "rejected", "withdrawn", "superseded"]
    row_version: int
    public_reason: str | None
    approved_at: datetime | None
    created_at: datetime
    updated_at: datetime


class ErrorDetails(BaseModel):
    code: str
    message: str
    request_id: str


class ErrorOut(BaseModel):
    error: ErrorDetails
