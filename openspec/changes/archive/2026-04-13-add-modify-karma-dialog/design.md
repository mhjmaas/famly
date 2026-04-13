# Design: Add "Modify Karma" Modal Dialog to Member Detail Page

## Overview

This design describes the implementation of a "Modify Karma" feature that allows parents to directly set a family member's karma to a specific value via a modal dialog on the member detail page.

## Architecture & Patterns

### 1. UI Component Hierarchy

```
MemberDetailView
└── DropdownMenu (actions menu)
    ├── "Edit Member" → EditRoleDialog
    ├── "Remove Member" → RemoveMemberDialog
    └── "Modify Karma" → ModifyKarmaDialog (NEW)
```

The new `ModifyKarmaDialog` follows the same responsive pattern as existing dialogs:
- **Desktop** (≥768px): Use `Dialog` component with `DialogContent`, `DialogHeader`, `DialogFooter`
- **Mobile** (<768px): Use `Drawer` component with `DrawerContent`, `DrawerHeader`, `DrawerFooter`
- Use `useMediaQuery("(min-width: 768px)")` to detect responsive behavior

### 2. Component Structure

**File**: `apps/web/src/components/family/modify-karma-dialog.tsx`

```typescript
interface ModifyKarmaDialogProps {
  isOpen: boolean;
  onClose: () => void;
  member: FamilyMember | null;
  familyId: string;
  currentKarma: number;
  dict: {
    modifyKarmaDialog: {
      title: string;
      description: string;
      valueLabel: string;
      valuePlaceholder: string;
      valueHelper: string;
      descriptionLabel: string;
      descriptionPlaceholder: string;
      cancel: string;
      save: string;
      success: string;
    };
    errors: {
      modifyKarmaFailed: string;
      invalidValue: string;
      valueTooHigh: string;
      valueTooLow: string;
    };
  };
}

export function ModifyKarmaDialog({ ... }): React.ReactElement
```

### 3. State & Redux Integration

**File**: `apps/web/src/store/slices/family.slice.ts`

Add new async thunk:
```typescript
export const setMemberKarma = createAsyncThunk(
  "family/setMemberKarma",
  async (
    {
      familyId,
      userId,
      value,
      description,
    }: {
      familyId: string;
      userId: string;
      value: number;
      description?: string;
    },
    { dispatch },
  ) => {
    const data = { userId, value, description };
    const response = await setKarmaApi(familyId, data);
    
    // Update karma slice with the new balance
    dispatch(setKarma({ userId: response.userId, balance: response.newTotal }));
    
    return response;
  },
);
```

Handling in extraReducers for pending/fulfilled/rejected states (following existing pattern).

### 4. API Client Integration

**File**: `apps/web/src/lib/api-client.ts`

Add new function:
```typescript
export async function setKarma(
  familyId: string,
  data: SetKarmaRequest,
  cookie?: string,
): Promise<SetKarmaResponse> {
  return apiClient<SetKarmaResponse>(`/v1/families/${familyId}/karma/set`, {
    method: "PUT",
    body: data,
    cookie,
  });
}
```

**Types** (`apps/web/src/types/api.types.ts`):
```typescript
export interface SetKarmaRequest {
  userId: string;
  value: number;
  description?: string;
}

export interface SetKarmaResponse {
  eventId: string;
  familyId: string;
  userId: string;
  previousTotal: number;
  newTotal: number;
  description: string | null;
  setBy: string;
  createdAt: string;
}
```

### 5. Translations

**File**: `apps/web/src/dictionaries/en-US/dashboard/member-detail.json`

Add to `memberDetail.actions`:
```json
{
  "modifyKarma": "Modify Karma"
}
```

Add new section `memberDetail.modifyKarmaDialog`:
```json
{
  "title": "Modify Karma",
  "description": "Set {name}'s karma to a specific value",
  "valueLabel": "Karma Value",
  "valuePlaceholder": "e.g., 50",
  "valueHelper": "Enter a value between 0 and 100,000",
  "descriptionLabel": "Description (optional)",
  "descriptionPlaceholder": "Explain the reason for this change...",
  "cancel": "Cancel",
  "save": "Set Karma",
  "success": "Karma updated successfully"
}
```

Add to `errors`:
```json
{
  "modifyKarmaFailed": "Failed to modify karma",
  "invalidValue": "Please enter a valid karma value",
  "valueTooHigh": "Karma value cannot exceed 100,000",
  "valueTooLow": "Karma value cannot be negative"
}
```

### 6. Member Detail Page Integration

**File**: `apps/web/src/components/family/member-detail-view.tsx`

Changes:
1. Add state for `isModifyKarmaDialogOpen`
2. Add "Modify Karma" menu item to DropdownMenuContent with `onClick={() => setIsModifyKarmaDialogOpen(true)}`
3. Add `<ModifyKarmaDialog isOpen={isModifyKarmaDialogOpen} onClose={() => setIsModifyKarmaDialogOpen(false)} ... />`
4. Pass `memberKarma` as `currentKarma` prop to the dialog

## Form Validation

### Client-Side
- **Value**: Required, integer only, range [0, 100,000]
- **Description**: Optional, max 500 characters (validated by backend)

### Server-Side (API)
- Handled by `validateSetKarma` middleware in backend
- Returns 400 Bad Request if validation fails

## Error Handling

1. **Network Error**: Show "Failed to modify karma" with error description in toast
2. **Validation Error**: Show "Please enter a valid karma value" in toast
3. **Authorization Error** (not parent): Backend returns 403; show generic error message
4. **Duplicate/Concurrent**: Atomic set operation; last write wins; events capture sequence

## Loading & Disabled States

During submit:
- Input fields: disabled
- Cancel button: disabled
- Save button: disabled + shows loading spinner
- Dialog cannot be closed via backdrop click or Escape key

Upon success:
- Dialog closes automatically
- Success toast appears: "Karma updated successfully"
- Parent component (MemberDetailView) reflects updated karma in header display

## Responsive Design

- **Desktop** (≥768px): Full Dialog with standard buttons at bottom
- **Mobile** (<768px): Drawer slides up from bottom with full-width buttons stacked vertically
- Both use same form fields and validation

## Testing Strategy

**Unit Tests** (`member-detail-view.test.tsx`, `modify-karma-dialog.test.tsx`):
- Dialog opens/closes on button clicks
- Form validation triggers errors
- Submit button dispatches setMemberKarma thunk
- Success toast appears after successful submission
- Error toast appears after failed submission
- Loading state disables inputs and buttons

**E2E Tests** (`member-detail.e2e.test.ts`):
- Parent logs in, navigates to member detail page
- Parent clicks "Modify Karma" in actions menu
- Parent enters new karma value and description
- Parent submits form
- Karma value in page header updates
- Success toast appears
- Activity timeline shows new karma event (if loaded)

## Accessibility Considerations

- Form labels properly associated with inputs via `<Label htmlFor={id}>`
- Dialog title and description announce purpose to screen readers
- Dialog uses semantic `<form>` with proper ARIA attributes
- Input validation errors announced immediately
- Loading state announced via aria-busy or loading spinner

## Performance Notes

- Modal dialog lazy-loads component (already in component tree, just hidden)
- Single API call per submit (no prefetching)
- Redux store update optimistic (not strictly necessary, but matches pattern)
- Karma balance update reflected in parent component immediately

## Security

- Parent role validated on backend (set-karma endpoint requires parent)
- No sensitive data exposed in frontend
- Description field limited to 500 chars (HTML escaping in backend)
- Cookie-based authentication used (credentials: "include")

## Compatibility

- Works with existing Dialog/Drawer UI components
- Compatible with responsive design system
- Uses existing translation structure
- Redux pattern matches existing thunks
