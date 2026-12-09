import { z } from "zod";
import { US_STATE_CODES } from "@/data/us-states";

const SAFE_TEXT_REGEX = /^[A-Za-z0-9\s.,'&/\-*]+$/;

const emptyToUndefined = (val: unknown) =>
  val === null || (typeof val === "string" && val.trim() === "")
    ? undefined
    : val;

const optionalSafeText = (maxLen = 80) =>
  z
    .string()
    .trim()
    .max(maxLen)
    .refine((v) => v === "" || SAFE_TEXT_REGEX.test(v), {
      message: "Contains unsupported characters.",
    })
    .transform((v) => (v === "" ? undefined : v))
    .optional();

export const npiSearchSchema = z
  .object({
    number: z
      .string()
      .trim()
      .transform((v) => v.replace(/[\s-]+/g, ""))
      .refine((v) => v === "" || /^\d{10}$/.test(v), {
        message: "NPI number must be exactly 10 digits.",
      })
      .transform((v) => (v === "" ? undefined : v))
      .optional(),
    enumeration_type: z
      .enum(["", "NPI-1", "NPI-2"])
      .transform((v) => (v === "" ? undefined : v))
      .optional(),
    first_name: optionalSafeText(60),
    last_name: optionalSafeText(60),
    organization_name: optionalSafeText(100),
    taxonomy_description: optionalSafeText(80),
    city: optionalSafeText(60),
    state: z
      .string()
      .trim()
      .toUpperCase()
      .refine((v) => v === "" || US_STATE_CODES.has(v), {
        message: "Must be a valid 2-letter U.S. state or territory code.",
      })
      .transform((v) => (v === "" ? undefined : v))
      .optional(),
    postal_code: z
      .string()
      .trim()
      .transform((v) => v.replace(/[\s-]+/g, ""))
      .refine((v) => v === "" || /^\d{3,9}$/.test(v), {
        message: "Postal code must be 3 to 9 digits.",
      })
      .transform((v) => (v === "" ? undefined : v))
      .optional(),
    limit: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(1).max(25).default(15)
    ),
    skip: z.preprocess(
      emptyToUndefined,
      z.coerce.number().int().min(0).max(200).default(0)
    ),
  })
  .refine(
    (data) =>
      Boolean(
        data.number ||
          data.first_name ||
          data.last_name ||
          data.organization_name ||
          data.taxonomy_description ||
          data.city ||
          data.state ||
          data.postal_code
      ),
    {
      message:
        "Provide at least one search filter (NPI number, provider name, organization, specialty, city, state, or ZIP).",
    }
  )
  .refine(
    (data) => {
      // CMS NPPES API rejects searches with only `state` or only `enumeration_type` without a narrower criterion
      const hasNarrowCriterion = Boolean(
        data.number ||
          data.first_name ||
          data.last_name ||
          data.organization_name ||
          data.taxonomy_description ||
          data.city ||
          data.postal_code
      );
      return hasNarrowCriterion;
    },
    {
      message:
        "CMS NPPES requires a name, NPI, specialty, city, or ZIP code alongside a state filter.",
    }
  );

export type NpiSearchQuery = z.infer<typeof npiSearchSchema>;

export interface NppesAddress {
  purpose: "LOCATION" | "MAILING" | string;
  address1: string;
  address2: string;
  city: string;
  state: string;
  postalCode: string;
  countryCode: string;
  telephone: string;
  fax: string;
}

export interface NppesTaxonomy {
  code: string;
  desc: string;
  primary: boolean;
  license: string;
  state: string;
  taxonomyGroup: string;
}

export interface NppesIdentifier {
  code: string;
  desc: string;
  identifier: string;
  issuer: string;
  state: string;
}

export interface NppesEndpoint {
  endpointType: string;
  endpointTypeDescription: string;
  endpoint: string;
  affiliationName: string;
}

export interface NppesOtherName {
  type: string;
  code: string;
  organizationName: string;
}

export interface NppesProviderRecord {
  number: string;
  enumerationType: "NPI-1" | "NPI-2";
  displayName: string;
  credential: string;
  status: string;
  enumerationDate: string;
  lastUpdated: string;
  certificationDate: string;
  soleProprietor: string;
  organizationalSubpart: string;
  authorizedOfficial: {
    name: string;
    title: string;
    telephone: string;
  } | null;
  locationAddress: NppesAddress | null;
  mailingAddress: NppesAddress | null;
  practiceLocations: NppesAddress[];
  taxonomies: NppesTaxonomy[];
  identifiers: NppesIdentifier[];
  otherNames: NppesOtherName[];
  endpoints: NppesEndpoint[];
}

export interface NpiSearchResponse {
  source: "CMS NPPES Registry API v2.1";
  cached: boolean;
  fetchedAt: string;
  resultCount: number;
  results: NppesProviderRecord[];
}
