# Specification: Modify Karma Modal Dialog

## Purpose
Enable parents to directly set a family member's karma to a specific value via a modal dialog on the member detail page, complementing the existing incremental grant feature.

## ADDED Requirements

### Requirement: Access "Modify Karma" action from member detail page
Parents MUST be able to open the "Modify Karma" modal from the member detail page actions menu.

#### Scenario: Modify Karma action visible in dropdown menu
- **GIVEN** an authenticated parent user on the member detail page
- **WHEN** the user clicks the "More actions" button (MoreVertical icon) in the top right
- **THEN** a dropdown menu appears
- **AND** the menu contains "Edit Member", "Remove Member", and "Modify Karma" options

#### Scenario: Modify Karma dialog opens on action click
- **GIVEN** an authenticated parent user with the actions dropdown menu open
- **WHEN** the user clicks "Modify Karma"
- **THEN** the dropdown menu closes
- **AND** the Modify Karma modal dialog opens
- **AND** the modal displays the member's current karma value

#### Scenario: Modal closes without changes when canceled
- **GIVEN** an authenticated parent user with the Modify Karma modal open
- **WHEN** the user clicks "Cancel" or closes the dialog
- **THEN** the modal closes without making any changes
- **AND** the member's karma remains unchanged

### Requirement: Set karma to specific value via modal form
The modal MUST provide a form that allows parents to enter a karma value and optional description, with client-side validation.

#### Scenario: Form displays current karma value
- **GIVEN** an authenticated parent user with the Modify Karma modal open
- **WHEN** the modal renders
- **THEN** the form displays:
  - Title: "Modify Karma"
  - Description: "Set [Member Name]'s karma to a specific value"
  - Input field labeled "Karma Value" with placeholder "e.g., 50"
  - Input field labeled "Description (optional)" with placeholder "Explain the reason for this change..."
  - Helper text: "Enter a value between 0 and 100,000"

#### Scenario: Validate karma value is integer
- **GIVEN** an authenticated parent user with the Modify Karma modal open
- **WHEN** the user enters a non-integer value (e.g., "50.5") in the karma value field
- **THEN** the form shows an error: "Please enter a valid karma value"
- **AND** the Save button remains disabled until a valid integer is entered

#### Scenario: Validate karma value is in range
- **GIVEN** an authenticated parent user with the Modify Karma modal open
- **WHEN** the user enters a value outside the range [0, 100,000]:
  - **CASE A**: User enters "-10"
    - **THEN** the form shows an error: "Karma value cannot be negative"
  - **CASE B**: User enters "100,001"
    - **THEN** the form shows an error: "Karma value cannot exceed 100,000"
- **AND** the Save button remains disabled until a valid value is entered

#### Scenario: Accept valid karma value and optional description
- **GIVEN** an authenticated parent user with the Modify Karma modal open
- **WHEN** the user enters:
  - Karma value: "75"
  - Description: "Earned from bonus task"
- **THEN** no validation errors appear
- **AND** the Save button is enabled
- **AND** the form data is valid for submission

#### Scenario: Submit form with valid data
- **GIVEN** an authenticated parent user with the Modify Karma modal open and valid form data entered
- **WHEN** the user clicks the "Set Karma" button
- **THEN** the form is submitted
- **AND** the Save button shows a loading state (disabled, with spinner)
- **AND** all form inputs are disabled during submission

### Requirement: API integration for setting karma
The modal MUST call the set-karma endpoint and handle responses appropriately.

#### Scenario: Successful karma update via API
- **GIVEN** an authenticated parent user submitting a valid Modify Karma form
- **WHEN** the API call to `PUT /v1/families/{familyId}/karma/set` succeeds with status 200
- **THEN** a success toast appears: "Karma updated successfully"
- **AND** the modal closes automatically
- **AND** the member's karma display in the page header updates to reflect the new value

#### Scenario: API returns previous and new totals
- **GIVEN** an authenticated parent user with existing member karma of 50
- **WHEN** the user sets karma to 75 via the modal
- **THEN** the API response includes:
  - `previousTotal: 50`
  - `newTotal: 75`
  - Other metadata (eventId, setBy, createdAt, etc.)

#### Scenario: Handle API validation error
- **GIVEN** an authenticated parent user submitting a form with data that passes client validation
- **WHEN** the API call returns a 400 Bad Request error (e.g., invalid user ID)
- **THEN** an error toast appears: "Failed to modify karma" with error details
- **AND** the modal remains open
- **AND** the form is unlocked for retry

#### Scenario: Handle authentication/authorization error
- **GIVEN** an authenticated user (non-parent) attempting to submit the Modify Karma form
- **WHEN** the API call returns a 403 Forbidden error (user is not a parent)
- **THEN** an error toast appears: "Failed to modify karma" with description
- **AND** the modal closes after error display

#### Scenario: Handle network error
- **GIVEN** an authenticated parent user submitting the Modify Karma form
- **WHEN** the API call fails due to network error
- **THEN** an error toast appears: "Failed to modify karma" with network error details
- **AND** the modal remains open
- **AND** the user can retry by clicking Save again

### Requirement: Responsive modal design
The modal MUST be responsive, using Dialog on desktop and Drawer on mobile.

#### Scenario: Desktop modal displays as dialog
- **GIVEN** an authenticated parent user on a device with viewport width ≥768px
- **WHEN** the user opens the Modify Karma modal
- **THEN** the modal displays as a centered Dialog with:
  - Fixed width (e.g., 450px)
  - Title bar with close button
  - Form fields in a centered content area
  - Cancel and Save buttons at the bottom, side-by-side

#### Scenario: Mobile modal displays as drawer
- **GIVEN** an authenticated parent user on a device with viewport width <768px
- **WHEN** the user opens the Modify Karma modal
- **THEN** the modal displays as a Drawer with:
  - Slides up from the bottom
  - Full viewport width
  - Title and description in header
  - Form fields taking full width
  - Stacked buttons (Save above Cancel), both full width

#### Scenario: Modal resizes correctly on window resize
- **GIVEN** an authenticated parent user with the Modify Karma modal open
- **WHEN** the viewport is resized from desktop (≥768px) to mobile (<768px)
- **THEN** the modal transitions from Dialog to Drawer
- **AND** layout and buttons adjust accordingly

### Requirement: Redux store integration
The modal MUST dispatch Redux actions to manage state and update the karma store.

#### Scenario: Redux action dispatched on form submit
- **GIVEN** an authenticated parent user submitting the Modify Karma form
- **WHEN** the user clicks "Set Karma"
- **THEN** a Redux async thunk `setMemberKarma` is dispatched with:
  - `familyId`: current family ID
  - `userId`: target member's user ID
  - `value`: entered karma value
  - `description`: optional description text

#### Scenario: Redux state updated on success
- **GIVEN** a successful API response from setMemberKarma thunk
- **WHEN** the response includes `newTotal: 100`
- **THEN** the Redux karma store is updated:
  - `state.karma.balances[userId]` = 100
- **AND** all selectors (`selectKarmaBalance(userId)`) return updated value

#### Scenario: Parent component reflects updated karma
- **GIVEN** a successful karma update via the modal
- **WHEN** the modal closes and the MemberDetailView re-renders
- **THEN** the karma display in the page header updates to show the new value
- **AND** the Sparkles icon with karma count shows new total

### Requirement: Translations for all UI strings
All text in the modal MUST be translatable and provided for all supported languages.

#### Scenario: Modal displays with en-US translations
- **GIVEN** an authenticated user with language preference set to "en-US"
- **WHEN** the Modify Karma modal opens
- **THEN** all text displays in English:
  - "Modify Karma"
  - "Set {name}'s karma to a specific value"
  - "Karma Value", "Description (optional)"
  - Button labels: "Cancel", "Set Karma"
  - Errors: "Please enter a valid karma value", etc.

#### Scenario: Translation keys exist in translation files
- **GIVEN** a developer reviewing translation files
- **WHEN** checking `dictionaries/en-US/dashboard/member-detail.json`
- **THEN** the following keys exist:
  - `memberDetail.actions.modifyKarma`
  - `memberDetail.modifyKarmaDialog.*` (all form labels and buttons)
  - `errors.modifyKarmaFailed`, `errors.invalidValue`, etc.

#### Scenario: Modal displays with localized translations
- **GIVEN** an authenticated user with language preference set to a supported locale (e.g., nl-NL, fr-FR)
- **WHEN** the Modify Karma modal opens
- **THEN** all text displays in the selected language
- **AND** form validation errors display in the selected language

### Requirement: Integration with member detail page
The modal MUST integrate seamlessly with the existing member detail page component.

#### Scenario: Dialog added to member detail component
- **GIVEN** a developer reviewing the MemberDetailView component
- **WHEN** looking at the JSX structure
- **THEN** the ModifyKarmaDialog component is rendered alongside EditRoleDialog and RemoveMemberDialog
- **AND** state management follows the same pattern as other dialogs:
  - `isModifyKarmaDialogOpen` state variable
  - `setIsModifyKarmaDialogOpen` setter function

#### Scenario: Action menu item only visible to parents
- **GIVEN** an authenticated child user on the member detail page
- **WHEN** the user clicks the actions menu
- **THEN** the "Modify Karma" option is NOT visible
- **AND** only "Edit Member" and "Remove Member" remain (if shown at all)
- **COMMENT**: Parent-only enforcement handled by parent check in MemberDetailView

#### Scenario: Dialog receives required props
- **GIVEN** the ModifyKarmaDialog component rendering in MemberDetailView
- **WHEN** the component mounts
- **THEN** it receives props:
  - `isOpen`: boolean from state
  - `onClose`: function to close dialog
  - `member`: current family member object
  - `familyId`: current family ID
  - `currentKarma`: member's current karma balance
  - `dict`: translation object with all required keys

## Cross-References

- **Related Capability**: `add-set-karma-value` (backend API)
- **Related Spec**: `karma` (karma domain model)
- **Related Spec**: `web-family` (member detail page)
- **Related Spec**: `web-auth` (parent authorization)

## Changelog

- **2026-04-13**: Initial proposal and specification
