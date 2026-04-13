# Implementation Tasks: Add Set Karma to Specific Value

## 1. API Service Layer
- [x] 1.1 Add `setKarmaValue` method to `KarmaService` (apps/api/src/modules/karma/services/karma.service.ts)
  - [x] Validate family membership (requesting user)
  - [x] Validate parent role for requesting user
  - [x] Validate recipient is family member
  - [x] Validate target value is >= 0
  - [x] Calculate delta between current and target value
  - [x] Create karma event with source `reset` (or `manual_set` if preferred)
  - [x] Atomically update member karma total to target value
  - [x] Return updated karma state and event details

## 2. API Route Handler
- [x] 2.1 Add PUT route handler to grant-karma route module (apps/api/src/modules/karma/routes/set-karma.route.ts)
  - [x] Handle PUT `/` (since route is mounted at `/karma/set`)
  - [x] Extract familyId, userId, targetValue, description from request
  - [x] Call `setKarmaValue` service method
  - [x] Return HTTP 200 with updated karma state

## 3. Validation
- [x] 3.1 Add validator for set karma endpoint (apps/api/src/modules/karma/validators/grant-karma.validator.ts)
  - [x] Validate `userId` is valid ObjectId
  - [x] Validate `value` is non-negative integer (0 to 100,000)
  - [x] Validate optional `description` is string, max 500 chars
  - [x] Reject negative values with clear error message

## 4. Unit Tests
- [x] 4.1 Add unit tests for `setKarmaValue` method (apps/api/tests/unit/karma/karma.service.test.ts)
  - [x] Test successful set with parent role
  - [x] Test sets value to 0 (reset)
  - [x] Test sets value higher than current
  - [x] Test sets value lower than current
  - [x] Test creates event with `reset` source
  - [x] Test event includes description if provided
  - [x] Test rejection when requesting user is not parent
  - [x] Test rejection when recipient is not family member
  - [x] Test rejection when requesting user not family member
  - [x] Test rejection with negative value
  - [x] Test rejection with value > 100,000
  - [x] Test rejection with invalid ObjectIds

## 5. E2E Tests
- [x] 5.1 Add E2E tests for set karma endpoint (apps/api/tests/e2e/karma/grant-karma.e2e.test.ts)
  - [x] Test successful HTTP 200 response with valid parent and family member
  - [x] Test response includes updated totalKarma and event details
  - [x] Test HTTP 400 for negative value
  - [x] Test HTTP 400 for value > 100,000
  - [x] Test HTTP 400 for invalid body (missing fields, wrong types)
  - [x] Test HTTP 401 for unauthenticated request
  - [x] Test HTTP 403 for child member attempting set
  - [x] Test HTTP 403 for parent not in family
  - [x] Test karma history includes reset event
  - [x] Test multiple consecutive sets update correctly

## 6. Verification
- [x] 6.1 All unit tests pass: `pnpm test --testPathPattern=karma`
- [x] 6.2 All E2E tests pass: `pnpm test --testPathPattern=karma --runInBand`
- [x] 6.3 Lint and format checks pass: `pnpm run lint` in apps/api
- [x] 6.4 Manual testing: verify endpoint behavior in API using curl or Postman
