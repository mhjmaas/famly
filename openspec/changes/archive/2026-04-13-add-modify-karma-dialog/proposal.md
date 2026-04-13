# Proposal: Add "Modify Karma" Modal Dialog to Member Detail Page

**Change ID**: `add-modify-karma-dialog`  
**Status**: Proposal  
**Requested by**: User  
**Date**: 2026-04-13

## Summary

Add a "Modify Karma" action to the member detail page that allows parents to set a family member's karma to a specific value via a modal dialog. This feature leverages the recently implemented `PUT /v1/families/:familyId/karma/set` API endpoint.

**Current behavior**: Parents can use the "Give Karma" tab to grant or deduct karma incrementally, but cannot directly set karma to a specific value.

**Desired behavior**: Parents can click "Modify Karma" in the actions menu on the member detail page, which opens a modal dialog allowing them to:
- Enter a specific karma value (0–100,000)
- Optionally provide a description
- Submit to directly set the member's karma to that value

## Scope

### Included
- New "Modify Karma" menu item in the member detail page actions dropdown
- Modal dialog component (responsive Dialog/Drawer) following existing patterns
- API integration with the set-karma endpoint
- Redux store updates for karma state
- Translations for all UI strings
- Success and error toasts

### Not Included
- Changes to the "Give Karma" tab or existing grant flow
- Rate limiting or special permissions (reuses parent-only API validation)
- Audit log UI beyond standard activity timeline

## Design Decisions (See design.md for full rationale)

1. **Modal Location**: Reuse the actions dropdown menu on member detail page (consistent with "Edit Member" and "Remove Member")
2. **Modal Pattern**: Use responsive Dialog (desktop) / Drawer (mobile) pattern, matching existing dialogs (AddMemberDialog, RemoveMemberDialog)
3. **Form Fields**: 
   - Karma value (required, 0–100,000, integer)
   - Description (optional, for audit context)
4. **State Management**: Create new Redux async thunk `setMemberKarma` in family.slice.ts
5. **API Client**: Add `setKarma()` function to api-client.ts with proper typing
6. **Translations**: Add new translation keys to `member-detail.json` following existing structure

## Acceptance Criteria

- [ ] Parents can access "Modify Karma" from the member detail page actions menu
- [ ] Modal dialog opens with form fields for karma value and description
- [ ] Form validates karma value is integer in range [0, 100,000]
- [ ] Submit calls the set-karma API endpoint successfully
- [ ] Redux store updates with new karma balance upon success
- [ ] Success toast appears after successful update
- [ ] Error toast appears with description if update fails
- [ ] Modal closes after successful submit
- [ ] All text is translatable and translations are provided for en-US and other locales
- [ ] Dialog is responsive (Dialog on desktop ≥768px, Drawer on mobile <768px)
- [ ] Loading state disables form and shows spinner during submit

## Risks & Mitigations

| Risk | Mitigation |
|------|-----------|
| Parent accidentally sets wrong value | Events are audit-logged; can be corrected via another set operation |
| Form submits invalid data | Client-side validation for range and type; server validates again |
| Race condition with concurrent grants | Set operation is atomic; audit trail captures sequence |

## Related Work

- **Prerequisite**: `add-set-karma-value` (backend endpoint) - ✅ Complete
- **Related**: `web-family` spec (member detail page structure)
- **Related**: `karma` spec (karma domain requirements)
- **Related**: `web-auth` spec (parent role authorization)

## Out of Scope / Future Work

- Confirmation dialog for sets (may be added later for critical values)
- Rate limiting on set operations (defer to API-level rate limiting)
- "Revert" functionality to undo recent sets (UX enhancement, future)
