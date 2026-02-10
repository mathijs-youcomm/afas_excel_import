# AFAS User Lookup (Plaatsing) - Feature Specification

## Overview

Before processing Excel data into AFAS payloads, we need to validate that each employee name exists in AFAS and retrieve their correct `PcId` (Personnel Compound ID). This is done by querying the AFAS "Plaatsing" (Placement) connector.

## Problem

The Excel files contain employee **full names** but not their AFAS `PcId`. We need to:

1. Look up each name in AFAS
2. Handle cases where names don't match
3. Handle cases where multiple employees match the same name

## Implementation Steps

### 1. Extract Unique Names

After receiving mapped data, extract all unique employee names:

```typescript
const uniqueNames = [
  ...new Set(data.map((row) => row.name?.trim()).filter(Boolean)),
];
```

### 2. Query AFAS Plaatsing Connector

For each name, query the AFAS GetConnector for Plaatsing:

```typescript
// AFAS API endpoint example
// GET /connectordata/Plaatsing?filterfieldids=Medewerker&filtervalues={name}&operatortypes=8

interface AfasPlaatsing {
  PcId: string; // Personnel Compound ID - what we need
  Medewerker: string; // Employee full name
  Werknemer: string; // Employee ID/number
  // ... other fields
}
```

### 3. Handle Response Scenarios

#### Scenario A: No Match Found

- Employee name doesn't exist in AFAS
- **Action**: Return error to frontend with list of unmatched names
- **Frontend**: Show error message listing which names couldn't be found

#### Scenario B: Exactly One Match

- Perfect match - use the `PcId` from the response
- **Action**: Store mapping `name -> PcId` and continue processing

#### Scenario C: Multiple Matches Found

- Multiple employees have similar names (e.g., "Jan Jansen" appears twice)
- **Action**: Return all matches to frontend for user selection
- **Frontend**: Show selector UI where user can choose the correct employee

### 4. API Response Format

```typescript
// Error response when validation fails
interface ValidationErrorResponse {
  error: "user_validation_required";
  unmatchedNames: string[]; // Names not found in AFAS
  multipleMatches: {
    name: string;
    matches: {
      pcId: string;
      fullName: string;
      department?: string;
      function?: string;
    }[];
  }[];
}

// Success - can proceed with payload generation
interface ValidationSuccessResponse {
  validatedPcIds: Record<string, string>; // name -> pcId mapping
}
```

## Frontend UI Requirements

### For Unmatched Names

- Show error message: "De volgende namen zijn niet gevonden in AFAS:"
- List all unmatched names
- User must fix the Excel file and re-upload

### For Multiple Matches

- Show selection modal for each ambiguous name
- Display all matching employees with identifying info (department, function, etc.)
- User selects the correct employee
- Submit selections and retry processing

## AFAS API Configuration

Required environment variables:

```
AFAS_TOKEN=<AfasToken>
AFAS_ENVIRONMENT=<EnvironmentNumber>
AFAS_BASE_URL=https://<env>.afas.online/profitrestservices
```

### Connector Details

- **Connector Name**: `Plaatsing` (or custom connector name)
- **Filter Field**: `Medewerker` (employee name)
- **Operator**: `8` (contains) or `1` (equals) depending on strictness

## Files to Create/Modify

1. `server/afasClient.ts` - AFAS API client with authentication
2. `server/userValidator.ts` - Employee validation logic
3. `server/server.ts` - Integrate validation into `/api/process-mapping`
4. `src/components/UserMatchSelector.tsx` - Frontend UI for multiple matches
5. `src/pages/UploadPage.tsx` - Handle validation errors and multiple matches

## Error Handling

- AFAS API timeout: Retry with exponential backoff
- AFAS API error: Log and return generic error to user
- Rate limiting: Queue requests if hitting rate limits

## Testing

1. Test with known employee names - should find exact match
2. Test with partial names - should return multiple or zero
3. Test with completely unknown names - should return error
4. Test with network errors - should handle gracefully

## Security Considerations

- AFAS token should never be exposed to frontend
- All AFAS queries happen server-side only
- Log queries for audit purposes (without sensitive data)
