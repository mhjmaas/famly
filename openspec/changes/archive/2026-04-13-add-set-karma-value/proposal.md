# Change: Add Set Karma to Specific Value Endpoint

## Why
Currently, parents can only grant or deduct karma in incremental amounts using the manual grant endpoint. For use cases like corrections, corrections from external systems, or administrative resets, there's no way to directly set a member's karma to a specific value without calculating the delta. This feature provides a straightforward way for parents to set karma to any non-negative value, simplifying administrative adjustments and eliminating calculation errors.

## What Changes
- **NEW API Endpoint**: `PUT /v1/families/{familyId}/karma/set` - allows parents to set a member's karma total to a specific value
- **Validation**: Amount must be 0 or higher, limited to parent role, with optional description
- **Atomicity**: Operation is atomic—either the total is set to the new value or the request fails
- **Audit Trail**: Creates a karma event with source `reset` to record the change for history and audit purposes
- **Tests**: Unit tests for validators, service logic, and authorization; E2E tests for the endpoint

## Impact
- **Affected specs**: `karma` (new requirement for set-value functionality)
- **Affected code**: 
  - `apps/api/src/modules/karma/routes/grant-karma.route.ts` (add new route)
  - `apps/api/src/modules/karma/services/karma.service.ts` (add setKarmaValue method)
  - `apps/api/src/modules/karma/validators/grant-karma.validator.ts` (add validator for set endpoint)
  - `apps/api/tests/e2e/karma/grant-karma.e2e.test.ts` (add E2E tests)
  - `apps/api/tests/unit/karma/karma.service.test.ts` (add unit tests)

## Breaking Changes
None—this is purely additive functionality.
