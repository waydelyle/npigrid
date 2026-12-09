export type NpiSearchMode = "npi" | "individual" | "organization" | "specialty";

export interface NpiLookupFilters {
  npiNumber: string;
  firstName: string;
  lastName: string;
  orgName: string;
  taxonomyDesc: string;
  city: string;
  stateCode: string;
  postalCode: string;
  enumType: "" | "NPI-1" | "NPI-2";
}

export const EMPTY_NPI_FILTERS: NpiLookupFilters = {
  npiNumber: "",
  firstName: "",
  lastName: "",
  orgName: "",
  taxonomyDesc: "",
  city: "",
  stateCode: "",
  postalCode: "",
  enumType: "",
};

/**
 * Clears filter fields that are not rendered in `nextMode` so hidden state
 * can never silently carry over into a subsequent search.
 */
export function resetHiddenFiltersForMode(
  nextMode: NpiSearchMode,
  current: NpiLookupFilters
): NpiLookupFilters {
  switch (nextMode) {
    case "npi":
      return {
        ...EMPTY_NPI_FILTERS,
        npiNumber: current.npiNumber,
      };
    case "individual":
      return {
        ...EMPTY_NPI_FILTERS,
        firstName: current.firstName,
        lastName: current.lastName,
        taxonomyDesc: current.taxonomyDesc,
        city: current.city,
        stateCode: current.stateCode,
        postalCode: current.postalCode,
      };
    case "organization":
      return {
        ...EMPTY_NPI_FILTERS,
        orgName: current.orgName,
        city: current.city,
        stateCode: current.stateCode,
      };
    case "specialty":
      return {
        ...EMPTY_NPI_FILTERS,
        taxonomyDesc: current.taxonomyDesc,
        city: current.city,
        stateCode: current.stateCode,
        enumType: current.enumType,
      };
  }
}

/**
 * Builds the POST /api/npi/search payload strictly from the inputs visible
 * in the active search tab.
 */
export function buildNpiSearchPayload(
  mode: NpiSearchMode,
  filters: NpiLookupFilters
): { payload: Record<string, unknown> } | { error: string } {
  const payload: Record<string, unknown> = { limit: 15 };

  if (mode === "npi") {
    const cleaned = filters.npiNumber.replace(/[\s-]+/g, "");
    if (!/^\d{10}$/.test(cleaned)) {
      return { error: "Enter a valid 10-digit NPI number." };
    }
    payload.number = cleaned;
    return { payload };
  }

  if (mode === "individual") {
    payload.enumeration_type = "NPI-1";
    if (filters.firstName.trim()) payload.first_name = filters.firstName.trim();
    if (filters.lastName.trim()) payload.last_name = filters.lastName.trim();
    if (filters.taxonomyDesc.trim()) {
      payload.taxonomy_description = filters.taxonomyDesc.trim();
    }
    if (filters.city.trim()) payload.city = filters.city.trim();
    if (filters.stateCode) payload.state = filters.stateCode;
    if (filters.postalCode.trim()) payload.postal_code = filters.postalCode.trim();
    return { payload };
  }

  if (mode === "organization") {
    payload.enumeration_type = "NPI-2";
    if (filters.orgName.trim()) {
      payload.organization_name = filters.orgName.trim();
    }
    if (filters.city.trim()) payload.city = filters.city.trim();
    if (filters.stateCode) payload.state = filters.stateCode;
    return { payload };
  }

  if (filters.enumType) payload.enumeration_type = filters.enumType;
  if (filters.taxonomyDesc.trim()) {
    payload.taxonomy_description = filters.taxonomyDesc.trim();
  }
  if (filters.city.trim()) payload.city = filters.city.trim();
  if (filters.stateCode) payload.state = filters.stateCode;
  return { payload };
}
