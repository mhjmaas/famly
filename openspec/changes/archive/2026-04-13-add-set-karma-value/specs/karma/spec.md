## ADDED Requirements

### Requirement: Set Karma to Specific Value
Parents MUST be able to set a family member's karma total to a specific non-negative value with an optional description for administrative corrections or resets.

#### Scenario: Set karma successfully
- **GIVEN** an authenticated parent in a family
- **WHEN** they PUT to `/v1/families/{familyId}/karma/set` with `{ userId, value, description }`
- **THEN** the API responds with HTTP 200 and returns the set operation result
- **AND** the response includes `eventId`, `familyId`, `userId`, `previousTotal`, `newTotal`, `description`, `setBy`, and `createdAt`
- **AND** a karma event is created with `source: 'reset'` and the delta between old and new values as `amount`
- **AND** the member's karma total is set exactly to the specified value
- **AND** the event metadata includes `setBy` with the parent's user ID

#### Scenario: Set karma to zero (reset)
- **GIVEN** an authenticated parent in a family with a member having karma balance > 0
- **WHEN** they PUT to set karma with `{ userId, value: 0, description: "Resetting karma" }`
- **THEN** the member's karma total becomes 0
- **AND** a karma event is created with negative amount (previous total subtracted)
- **AND** the event source is `reset`

#### Scenario: Set karma without description
- **GIVEN** an authenticated parent
- **WHEN** they PUT to set karma with `{ userId, value: 50 }` (no description)
- **THEN** the karma is set successfully with empty or default description

#### Scenario: Set karma to same value (idempotent)
- **GIVEN** a member with current karma of 100
- **WHEN** a parent sets karma to 100
- **THEN** the API responds with HTTP 200
- **AND** a karma event is created with `amount: 0`
- **AND** the operation is idempotent (can be retried safely)

#### Scenario: Set karma higher than current
- **GIVEN** a member with current karma of 50
- **WHEN** a parent sets karma to 150
- **THEN** the member's karma total becomes 150
- **AND** a karma event is created with `amount: 100` (difference)

#### Scenario: Set karma lower than current
- **GIVEN** a member with current karma of 150
- **WHEN** a parent sets karma to 50
- **THEN** the member's karma total becomes 50
- **AND** a karma event is created with `amount: -100` (negative difference)

#### Scenario: Reject negative values
- **GIVEN** an authenticated parent
- **WHEN** they PUT to set karma with `{ userId, value: -10 }`
- **THEN** the API responds with HTTP 400 indicating value must be >= 0

#### Scenario: Reject values above maximum
- **GIVEN** an authenticated parent
- **WHEN** they PUT to set karma with `{ userId, value: 100001 }`
- **THEN** the API responds with HTTP 400 indicating maximum value is 100,000

#### Scenario: Reject non-integer values
- **GIVEN** an authenticated parent
- **WHEN** they PUT to set karma with `{ userId, value: 50.5 }`
- **THEN** the API responds with HTTP 400 indicating value must be an integer

#### Scenario: Reject overly long descriptions
- **GIVEN** an authenticated parent
- **WHEN** they PUT to set karma with description exceeding 500 characters
- **THEN** the API responds with HTTP 400 indicating max description length is 500

#### Scenario: Reject set to non-family member
- **GIVEN** an authenticated parent
- **WHEN** they PUT to set karma for a user who is not in the family
- **THEN** the API responds with HTTP 400 indicating user is not a family member

#### Scenario: Require parent role for set operation
- **GIVEN** an authenticated child member of a family
- **WHEN** they attempt to PUT to set karma
- **THEN** the API responds with HTTP 403 Forbidden indicating parent role required

#### Scenario: Require family membership to set karma
- **GIVEN** an authenticated parent who is NOT a member of the specified family
- **WHEN** they attempt to set karma in that family
- **THEN** the API responds with HTTP 403 Forbidden

#### Scenario: Require authentication
- **GIVEN** an unauthenticated request (no JWT token)
- **WHEN** accessing set karma endpoint
- **THEN** the API responds with HTTP 401 Unauthorized

#### Scenario: Set karma event appears in history
- **GIVEN** a member whose karma was set to a new value
- **WHEN** they GET karma history
- **THEN** the set operation event appears with `source: 'reset'` and the calculated `amount`
- **AND** the event is sorted by `createdAt` with other karma events

#### Scenario: Multiple consecutive sets update correctly
- **GIVEN** a member with initial karma of 0
- **WHEN** a parent sets karma to 50, then to 100, then to 25
- **THEN** the final total is 25
- **AND** three reset events exist in history with amounts +50, +50, -75 respectively
