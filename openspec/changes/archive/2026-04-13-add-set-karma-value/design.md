# Design: Set Karma to Specific Value

## Context
The current karma system supports incremental grants (positive and negative amounts) but lacks a direct "set to value" operation. Parents need a straightforward way to:
- Reset a member's karma to zero (administrative correction)
- Set karma to a specific value from an external system or manual correction
- Avoid calculation errors when determining the delta

## Goals
- **Goal 1**: Provide a parent-only endpoint to set karma to any non-negative value (0–100,000)
- **Goal 2**: Maintain audit trail via karma events for all set operations
- **Goal 3**: Ensure atomicity—either the full operation succeeds or fails cleanly
- **Goal 4**: Follow existing karma service patterns (role validation, family isolation, event sourcing)

## Non-Goals
- Auto-calculate adjustments; parents specify the exact target value
- Support negative karma totals via set endpoint (negative totals only via grants)
- Create multiple intermediate events (one event per set operation)

## Decisions

### 1. HTTP Method and Route
**Decision**: Use `PUT /v1/families/{familyId}/karma/set`

**Rationale**:
- `PUT` signals a replace/set operation (idempotent)
- Separate route (`/set`) distinguishes from incremental grant (`/grant`)
- Clearer intent than overloading POST with logic

**Alternatives Considered**:
- `PATCH /v1/families/{familyId}/karma/{userId}` - More RESTful but less explicit about "set" semantics
- `POST /v1/families/{familyId}/karma/reset` - Would require separate endpoint per operation
- Single unified endpoint - Too ambiguous with existing `/grant`

### 2. Request Body
**Decision**: 
```json
{
  "userId": "ObjectId",
  "value": number,
  "description": "optional string, max 500 chars"
}
```

**Rationale**:
- `userId` in body (not URL) aligns with existing grant endpoint pattern
- `value` is explicit (not `amount` which implies delta)
- Optional `description` provides audit context (e.g., "Corrected per external system")

### 3. Karma Event Source
**Decision**: Use source `"reset"` for set operations

**Rationale**:
- Distinct from `manual_grant` (which implies delta) and `task_completion` / `reward_redemption`
- Audit clarity: filtering by source reveals administrative corrections
- Future extensibility (e.g., separate permissions for resets vs. grants)

**Alternatives Considered**:
- `manual_set` - More verbose, same purpose
- `admin_set` - Implies broader admin role; not applicable here
- Reuse `manual_grant` - Loses audit distinction between deltas and absolute values

### 4. Validation & Constraints
**Decision**:
- Minimum value: 0 (no negative totals via set)
- Maximum value: 100,000 (aligns with grant endpoint constraints)
- Only parent role can perform sets
- Target must be integer (no decimals)

**Rationale**:
- Non-negative constraint: prevents accidental negative totals; parents can use grant for penalties
- Max value: consistent with existing karma system ceiling
- Parent role: same as grants (maintains role-based hierarchy)
- Integer only: simplifies UI and prevents fractional karma confusion

### 5. Atomicity Implementation
**Decision**: Use MongoDB atomic update (`$set` operator) to update `totalKarma` directly

**Rationale**:
- Single write operation—cannot partially fail
- Karma event is created first (separate transaction), then total updated
  - If event creation fails → error response, no total update
  - If total update fails → error response, may have orphaned event (handled by logging/monitoring)
- Matches existing `upsertMemberKarma` pattern in service

**Alternatives Considered**:
- Database transaction (multi-document ACID) - Overkill for single-document update
- Calculate delta and use existing grant flow - Loses clarity and introduces race condition if concurrent grants happen

### 6. Response Payload
**Decision**:
```json
{
  "eventId": "ObjectId",
  "familyId": "ObjectId",
  "userId": "ObjectId",
  "previousTotal": number,
  "newTotal": number,
  "description": "string or null",
  "setBy": "ObjectId (requesting user)",
  "createdAt": "ISO 8601"
}
```

**Rationale**:
- `eventId`: Links to audit trail
- `previousTotal` / `newTotal`: Shows the change clearly
- `setBy`: Audit record of who made the change
- `createdAt`: Timestamp for the operation

## Risks & Mitigations

| Risk | Mitigation |
|------|-----------|
| **Parent accidentally sets wrong value** | Clear UI affordance, optional confirmation dialog; events are audit-logged and can be corrected via another set |
| **Race condition with concurrent grants** | Non-issue: set is atomic and last-write-wins; audit trail captures sequence |
| **Orphaned events if update fails** | Logging + monitoring; errors are surfaced immediately to parent |
| **Confusion between grant (delta) and set (absolute)** | Separate endpoint + source type + clear docs minimize this |

## Migration Plan
None required—purely additive feature. No existing APIs or schemas change.

## Open Questions
- Should set operations be loggable to a separate "administrative actions" audit log beyond karma events? *(Out of scope for MVP)*
- Should there be a rate limit on set operations? *(No; defer to general API rate limiting)*
- Should UI show a "revert" button for recent sets? *(UI concern; not blocking implementation)*
