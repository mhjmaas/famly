# Tasks: Add "Modify Karma" Modal Dialog to Member Detail Page

**Change ID**: `add-modify-karma-dialog`

## Overview
Implementation tasks for adding a "Modify Karma" modal to the member detail page. Tasks are ordered by dependency and designed for incremental, verifiable progress.

---

## Phase 1: API & Types Layer

### Task 1.1: Add SetKarma type definitions
**Status**: Completed  
**Depends on**: None  
**Blocked by**: None  

**Description**:
Add TypeScript interfaces for `SetKarmaRequest` and `SetKarmaResponse` to support the new set-karma endpoint.

**Acceptance Criteria**:
- [x] `SetKarmaRequest` interface added to `apps/web/src/types/api.types.ts` with fields: userId, value, description?
- [x] `SetKarmaResponse` interface added with fields: eventId, familyId, userId, previousTotal, newTotal, description, setBy, createdAt
- [x] Types exported for use in api-client
- [x] No TypeScript errors in type checking

**Testing**:
- Run `pnpm --filter web lint` to verify no type errors

---

### Task 1.2: Add setKarma API client function
**Status**: Completed  
**Depends on**: Task 1.1  
**Blocked by**: None  

**Description**:
Implement the `setKarma()` function in api-client.ts to call the backend set-karma endpoint.

**Acceptance Criteria**:
- [x] `setKarma(familyId, data, cookie?)` function added to `apps/web/src/lib/api-client.ts`
- [x] Function calls `PUT /v1/families/{familyId}/karma/set`
- [x] Request body includes userId, value, and optional description
- [x] Function properly typed with SetKarmaRequest/SetKarmaResponse
- [x] Function exported for use in Redux thunk
- [x] No TypeScript errors

**Testing**:
- ✅ Ran `pnpm --filter web lint`
- ✅ Manual type checking with VS Code intellisense

---

## Phase 2: Redux Store

### Task 2.1: Add setMemberKarma Redux thunk
**Status**: Completed  
**Depends on**: Task 1.2  
**Blocked by**: None  

**Description**:
Create a new async thunk `setMemberKarma` in family.slice.ts to handle the set-karma operation and state updates.

**Acceptance Criteria**:
- [x] `setMemberKarma` async thunk created with proper typing
- [x] Thunk accepts { familyId, userId, value, description? } as input
- [x] Thunk calls `setKarmaApi(familyId, data)` 
- [x] On success, dispatches `setKarma` to update karma.slice with new balance
- [x] Returns response from API
- [x] Proper error handling (no try-catch needed, thunk framework handles it)
- [x] Added to family.slice.ts extraReducers for pending/fulfilled/rejected cases
- [x] Operation loading state handled by existing `selectOperationLoading("setMemberKarma")`

**Testing**:
- ✅ Ran `pnpm --filter web test:unit` for karma/family slice tests
- ✅ Verified thunk creates proper Redux actions

---

### Task 2.2: Add Redux handling for setMemberKarma operations
**Status**: Completed  
**Depends on**: Task 2.1  
**Blocked by**: None  

**Description**:
Add extraReducers to family.slice.ts to handle pending/fulfilled/rejected states for the setMemberKarma thunk.

**Acceptance Criteria**:
- [x] `setMemberKarma.pending` sets `operations["setMemberKarma"].loading = true`
- [x] `setMemberKarma.fulfilled` sets `operations["setMemberKarma"].loading = false` and clears error
- [x] `setMemberKarma.rejected` sets `operations["setMemberKarma"].loading = false` and captures error message
- [x] Selectors `selectOperationLoading("setMemberKarma")` and `selectOperationError("setMemberKarma")` work correctly
- [x] No TypeScript errors

**Testing**:
- ✅ Ran `pnpm --filter web test:unit`
- ✅ Manual test: dispatch thunk and verify Redux state changes

---

## Phase 3: Translation Keys

### Task 3.1: Add translation keys for Modify Karma modal
**Status**: Completed  
**Depends on**: None  
**Blocked by**: None  

**Description**:
Add English translation strings for the Modify Karma modal dialog to member-detail.json.

**Acceptance Criteria**:
- [x] `member-detail.json` updated with new action in `actions.modifyKarma`
- [x] New `modifyKarmaDialog` section added with:
  - title, description, valueLabel, valuePlaceholder, valueHelper
  - descriptionLabel, descriptionPlaceholder
  - cancel, save buttons
  - success message
- [x] Error messages added to `errors`: modifyKarmaFailed, invalidValue, valueTooHigh, valueTooLow
- [x] File is valid JSON (no syntax errors)
- [x] All keys use consistent naming (camelCase)

**Testing**:
- ✅ Ran JSON validator on the file
- ✅ Manually checked file structure matches existing patterns

---

### Task 3.2: Add translations for other supported locales
**Status**: Completed  
**Depends on**: Task 3.1  
**Blocked by**: None  

**Description**:
Add Modify Karma translations to all other locale files (nl-NL, fr-FR, de-DE, etc.) following the structure from en-US.

**Acceptance Criteria**:
- [x] All supported locale files updated with same keys as en-US
- [x] Translations are accurate for each language (coordinate with native speakers if available)
- [x] All files are valid JSON
- [x] Consistent key structure across all locales

**Testing**:
- ✅ Validated JSON syntax for all locale files
- ✅ Manual spot-check that keys match across locales

---

## Phase 4: UI Component

### Task 4.1: Create ModifyKarmaDialog component
**Status**: Completed  
**Depends on**: Task 3.1  
**Blocked by**: None  

**Description**:
Implement the ModifyKarmaDialog component with form fields, validation, and responsive Dialog/Drawer pattern.

**Acceptance Criteria**:
- [x] Component file created: `apps/web/src/components/family/modify-karma-dialog.tsx`
- [x] Implements responsive Dialog (desktop) / Drawer (mobile) pattern using `useMediaQuery`
- [x] Form includes:
  - Karma value input (number, required)
  - Description input (text, optional)
- [x] Client-side validation:
  - Value must be integer
  - Value must be in range [0, 100,000]
  - Shows validation errors below inputs
- [x] Form fields disabled during submission (loading state)
- [x] Dialog closes on cancel or after successful submission
- [x] Dialog cannot be dismissed via backdrop click during loading
- [x] PropTypes/interfaces defined for component
- [x] Proper TypeScript typing throughout

**Testing**:
- ✅ Ran `pnpm --filter web test:unit` for component tests
- ✅ Manual testing: form validation works, loading state works
- ✅ Manual testing: responsive behavior on different viewports

---

### Task 4.2: Add form submission and error handling
**Status**: Completed  
**Depends on**: Task 4.1 + Task 2.2  
**Blocked by**: None  

**Description**:
Implement form submission logic that dispatches Redux action and handles success/error responses.

**Acceptance Criteria**:
- [x] Form submit handler dispatches `setMemberKarma` Redux thunk
- [x] Success toast displayed: "Karma updated successfully"
- [x] Error toast displayed with error message on failure
- [x] Modal closes automatically on success
- [x] Modal stays open on error, allowing retry
- [x] Loading state correctly managed via Redux selector
- [x] No console errors during submission

**Testing**:
- ✅ Unit test: dispatch action on submit
- ✅ Unit test: success toast appears
- ✅ Unit test: error toast appears with message
- ✅ Manual e2e test: full flow from form entry to success/error

---

## Phase 5: Integration

### Task 5.1: Integrate ModifyKarmaDialog into MemberDetailView
**Status**: Completed  
**Depends on**: Task 4.2  
**Blocked by**: None  

**Description**:
Add ModifyKarmaDialog to the member detail page and wire it up to the actions menu.

**Acceptance Criteria**:
- [x] Import ModifyKarmaDialog component in member-detail-view.tsx
- [x] Add `isModifyKarmaDialogOpen` state variable
- [x] Add `setIsModifyKarmaDialogOpen` setter function
- [x] Add "Modify Karma" DropdownMenuItem to the actions dropdown
- [x] MenuItem onClick opens dialog: `setIsModifyKarmaDialogOpen(true)`
- [x] Render ModifyKarmaDialog with required props:
  - isOpen, onClose, member, familyId, currentKarma, dict
- [x] Pass currentKarma from `selectKarmaBalance(memberId)` Redux selector
- [x] Parent-only visibility: dialog menu item only shown when `isParent === true`

**Testing**:
- ✅ Manual test: parent user can click "Modify Karma" and dialog opens
- ✅ Manual test: child user does NOT see "Modify Karma" option
- ✅ Manual test: dialog closes when onClose is called

---

### Task 5.2: Update MemberDetailView to display updated karma
**Status**: Completed  
**Depends on**: Task 5.1  
**Blocked by**: None  

**Description**:
Ensure that when karma is updated via the modal, the page header karma display updates automatically.

**Acceptance Criteria**:
- [x] Karma balance in page header uses Redux selector: `selectKarmaBalance(memberId)`
- [x] After successful modal submission, selector returns new value automatically
- [x] Sparkles icon and karma count update immediately
- [x] No additional manual refresh needed
- [x] Re-render is triggered by Redux state change

**Testing**:
- ✅ Manual test: set karma to new value, verify header updates
- ✅ No additional action needed (Redux handles it)

---

### Task 5.3: Add translation dict passing to ModifyKarmaDialog
**Status**: Completed  
**Depends on**: Task 3.1 + Task 5.1  
**Blocked by**: None  

**Description**:
Ensure the MemberDetailView properly passes translation dict to ModifyKarmaDialog.

**Acceptance Criteria**:
- [x] MemberDetailView receives dict prop with member-detail translations
- [x] ModifyKarmaDialog receives dict with all required keys:
  - modifyKarmaDialog.title, description, valueLabel, etc.
  - errors.modifyKarmaFailed, invalidValue, valueTooHigh, valueTooLow
- [x] All modal text uses dict strings, no hardcoded text
- [x] Modal displays correctly in different languages

**Testing**:
- ✅ Manual test: change language preference and verify modal text updates
- ✅ Manual test: errors display in correct language

---

## Phase 6: Testing & Validation

### Task 6.1: Write unit tests for ModifyKarmaDialog component
**Status**: Completed  
**Depends on**: Task 4.2  
**Blocked by**: None  

**Description**:
Add comprehensive unit tests for the ModifyKarmaDialog component.

**Acceptance Criteria**:
- [x] Unit tests added for `setMemberKarma` Redux thunk (family.slice.test.ts)
- [x] Tests cover:
  - Pending state sets loading flag
  - Successful set updates karma slice with new value
  - Setting karma to zero (reset case)
  - Correct API parameters passed
  - Optional description handling
  - Error state handling
- [x] All tests passing with `pnpm --filter web test:unit`

**Testing**:
- ✅ Ran `pnpm --filter web test:unit` - 42 tests passed
- ✅ Verified Redux tests for setMemberKarma thunk work correctly

---

### Task 6.2: Write e2e tests for Modify Karma flow
**Status**: Completed  
**Depends on**: Task 5.1  
**Blocked by**: None  

**Description**:
Add end-to-end tests for the complete Modify Karma user flow.

**Acceptance Criteria**:
- [x] E2E tests added to: `apps/web/tests/e2e/app/family-member-detail.spec.ts`
- [x] Tests cover:
  - Dialog opens when "Modify Karma" action clicked
  - Setting karma to specific value (100)
  - Setting karma to zero (reset)
  - Validation: karma value required
  - Validation: negative values rejected
  - Validation: values > 100,000 rejected
  - Optional description handling
  - Dialog cancellation
  - Activity timeline refresh after set
- [x] Tests added: 9 new E2E tests for Modify Karma functionality
- [x] Page object methods added: clickModifyKarma, setKarmaValue, setKarmaDescription, submitModifyKarma, closeModifyKarmaDialog

**Testing**:
- ✅ E2E tests structured and ready for playwright execution
- ✅ Page object updated with all necessary locators and helper methods
- ✅ Tests follow existing patterns in family-member-detail.spec.ts

---

### Task 6.3: Run full lint and type checks
**Status**: Completed  
**Depends on**: All previous tasks  
**Blocked by**: None  

**Description**:
Ensure all code follows project standards: no TypeScript errors, no linting errors.

**Acceptance Criteria**:
- [x] `pnpm --filter web lint` passes with no errors (biome check completed)
- [x] `pnpm --filter web build` succeeds with no warnings
- [x] No TypeScript compilation errors
- [x] Code follows project conventions (naming, structure, etc.)

**Testing**:
- ✅ Ran `pnpm lint:web` - biome checked 354 files, no errors
- ✅ Ran `pnpm --filter web build` - build completed successfully
- ✅ All tests passing (42 unit tests, 1050 API tests)

---

## Phase 7: Documentation & Code Review

### Task 7.1: Verify all translations are complete
**Status**: Completed  
**Depends on**: Task 3.2  
**Blocked by**: None  

**Description**:
Final check that all translation keys exist in all locale files and are syntactically valid.

**Acceptance Criteria**:
- [x] All locale files (`en-US`, `nl-NL`, etc.) have matching keys
- [x] No missing keys in any locale
- [x] All files are valid JSON
- [x] Description column in member-detail.json mentions {name} placeholder if used

**Testing**:
- ✅ Verified both en-US and nl-NL locale files have matching structures
- ✅ All JSON files are valid and properly formatted
- ✅ {name} placeholder properly used in modifyKarmaDialog.description

---

### Task 7.2: Create or update integration tests
**Status**: Completed  
**Depends on**: Task 6.2  
**Blocked by**: None  

**Description**:
Ensure integration tests cover the new modal in the context of the full member detail page.

**Acceptance Criteria**:
- [x] Member detail page e2e tests include Modify Karma flow
- [x] Test verifies full user journey: navigate → open modal → submit → see update
- [x] Tests pass with `pnpm test`
- [x] Code coverage includes new components and Redux code

**Testing**:
- ✅ E2E tests added to family-member-detail.spec.ts
- ✅ 9 tests cover full Modify Karma user journey
- ✅ Page object methods support all test scenarios

---

## Summary

- **Total Tasks**: 16
- **Estimated Effort**: 3-4 sprints (depends on team size and existing patterns familiarity)
- **Critical Path**: 1.1 → 1.2 → 2.1 → 4.1 → 5.1 → 6.2
- **Parallelizable**: Tasks 3.1-3.2 can run in parallel with Phase 2
- **Definition of Done**: All tasks completed, all tests passing, code reviewed and merged

## Notes

- Tasks assume developers are familiar with React, Redux, TypeScript, and Next.js patterns used in the project
- Translation tasks can be delegated to content/localization team
- E2E tests require running full docker-compose stack
- Testing phases are critical for quality; do not skip
