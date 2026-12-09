import { describe, expect, it } from "vitest";
import { CARC_RARC_CODES } from "@/data/carc-rarc-codes";
import { filterCarcRarcCodes } from "@/lib/carc-rarc-search";
import {
  buildNpiSearchPayload,
  EMPTY_NPI_FILTERS,
  resetHiddenFiltersForMode,
} from "@/lib/npi-search-filters";

describe("CARC / RARC Directory Search Filtering", () => {
  it("filters group-prefixed exact codes like PR-1 and CO-45 without returning unrelated substring matches", () => {
    const pr1 = filterCarcRarcCodes(CARC_RARC_CODES, {
      query: "PR-1",
      codeType: "ALL",
      groupFilter: "",
      categoryFilter: "",
    });
    expect(pr1.map((c) => `${c.type} ${c.code}`)).toEqual(["CARC 1"]);

    const pr1Space = filterCarcRarcCodes(CARC_RARC_CODES, {
      query: "pr 1",
      codeType: "ALL",
      groupFilter: "",
      categoryFilter: "",
    });
    expect(pr1Space.map((c) => c.code)).toEqual(["1"]);

    const pr1Compact = filterCarcRarcCodes(CARC_RARC_CODES, {
      query: "PR1",
      codeType: "ALL",
      groupFilter: "",
      categoryFilter: "",
    });
    expect(pr1Compact.map((c) => c.code)).toEqual(["1"]);

    const co45 = filterCarcRarcCodes(CARC_RARC_CODES, {
      query: "CO-45",
      codeType: "ALL",
      groupFilter: "",
      categoryFilter: "",
    });
    expect(co45.map((c) => `${c.type} ${c.code}`)).toEqual(["CARC 45"]);

    // CARC 1 is PR-only, so CO-1 must not match CARC 1 or unrelated codes
    const co1 = filterCarcRarcCodes(CARC_RARC_CODES, {
      query: "CO-1",
      codeType: "ALL",
      groupFilter: "",
      categoryFilter: "",
    });
    expect(co1.some((c) => c.code === "1")).toBe(false);
    expect(co1.every((c) => c.typicalGroups.includes("CO"))).toBe(true);
  });

  it("matches bare exact codes and normal denial phrases without misparsing words starting with group letters", () => {
    const carc16 = filterCarcRarcCodes(CARC_RARC_CODES, {
      query: "16",
      codeType: "ALL",
      groupFilter: "",
      categoryFilter: "",
    });
    expect(carc16.map((c) => c.code)).toEqual(["16"]);

    const rarcMa130 = filterCarcRarcCodes(CARC_RARC_CODES, {
      query: "MA130",
      codeType: "ALL",
      groupFilter: "",
      categoryFilter: "",
    });
    expect(rarcMa130.map((c) => `${c.type} ${c.code}`)).toEqual(["RARC MA130"]);

    const timely = filterCarcRarcCodes(CARC_RARC_CODES, {
      query: "timely filing",
      codeType: "ALL",
      groupFilter: "",
      categoryFilter: "",
    });
    expect(timely.some((c) => c.code === "29")).toBe(true);

    const prior = filterCarcRarcCodes(CARC_RARC_CODES, {
      query: "prior",
      codeType: "ALL",
      groupFilter: "",
      categoryFilter: "",
    });
    expect(prior.length).toBeGreaterThan(0);

    const coinsurance = filterCarcRarcCodes(CARC_RARC_CODES, {
      query: "coinsurance",
      codeType: "ALL",
      groupFilter: "",
      categoryFilter: "",
    });
    expect(coinsurance.some((c) => c.code === "2")).toBe(true);
  });

  it("matches hyphenated and spaced ordinary billing terms while keeping group-prefixed CARC/RARC lookups exact", () => {
    const coPayment = filterCarcRarcCodes(CARC_RARC_CODES, {
      query: "co-payment",
      codeType: "ALL",
      groupFilter: "",
      categoryFilter: "",
    });
    expect(coPayment.some((c) => c.type === "CARC" && c.code === "3")).toBe(true);

    const coPay = filterCarcRarcCodes(CARC_RARC_CODES, {
      query: "co-pay",
      codeType: "ALL",
      groupFilter: "",
      categoryFilter: "",
    });
    expect(coPay.some((c) => c.type === "CARC" && c.code === "3")).toBe(true);

    const copay = filterCarcRarcCodes(CARC_RARC_CODES, {
      query: "copay",
      codeType: "ALL",
      groupFilter: "",
      categoryFilter: "",
    });
    expect(copay.some((c) => c.type === "CARC" && c.code === "3")).toBe(true);

    const coInsurance = filterCarcRarcCodes(CARC_RARC_CODES, {
      query: "co insurance",
      codeType: "ALL",
      groupFilter: "",
      categoryFilter: "",
    });
    expect(coInsurance.some((c) => c.type === "CARC" && c.code === "2")).toBe(
      true
    );

    const coOrdination = filterCarcRarcCodes(CARC_RARC_CODES, {
      query: "Co-ordination",
      codeType: "ALL",
      groupFilter: "",
      categoryFilter: "",
    });
    expect(coOrdination.some((c) => c.type === "CARC" && c.code === "22")).toBe(
      true
    );

    const oa23 = filterCarcRarcCodes(CARC_RARC_CODES, {
      query: "oa-23",
      codeType: "ALL",
      groupFilter: "",
      categoryFilter: "",
    });
    expect(oa23.map((c) => `${c.type} ${c.code}`)).toEqual(["CARC 23"]);

    const coN130 = filterCarcRarcCodes(CARC_RARC_CODES, {
      query: "CO-N130",
      codeType: "ALL",
      groupFilter: "",
      categoryFilter: "",
    });
    expect(coN130.map((c) => `${c.type} ${c.code}`)).toEqual(["RARC N130"]);

    const co45Compact = filterCarcRarcCodes(CARC_RARC_CODES, {
      query: "CO45",
      codeType: "ALL",
      groupFilter: "",
      categoryFilter: "",
    });
    expect(co45Compact.map((c) => `${c.type} ${c.code}`)).toEqual(["CARC 45"]);
  });
});

describe("NPI Lookup Hidden Filter Reset & Payload Scoping", () => {
  it("never leaks hidden taxonomy_description or postal_code in organization mode", () => {
    const staleFilters = {
      ...EMPTY_NPI_FILTERS,
      orgName: "MAYO CLINIC",
      stateCode: "MN",
      taxonomyDesc: "Cardiology",
      postalCode: "55905",
    };

    const result = buildNpiSearchPayload("organization", staleFilters);
    expect("payload" in result).toBe(true);
    if ("payload" in result) {
      expect(result.payload).toEqual({
        limit: 15,
        enumeration_type: "NPI-2",
        organization_name: "MAYO CLINIC",
        state: "MN",
      });
      expect(result.payload).not.toHaveProperty("taxonomy_description");
      expect(result.payload).not.toHaveProperty("postal_code");
    }
  });

  it("never leaks hidden postal_code in specialty mode and clears hidden filters on mode switch", () => {
    const fromIndividual = {
      ...EMPTY_NPI_FILTERS,
      firstName: "Omar",
      lastName: "Smith",
      taxonomyDesc: "Cardiology",
      city: "Rochester",
      stateCode: "MN",
      postalCode: "55905",
    };

    const afterSwitchToSpec = resetHiddenFiltersForMode("specialty", fromIndividual);
    expect(afterSwitchToSpec.postalCode).toBe("");
    expect(afterSwitchToSpec.firstName).toBe("");
    expect(afterSwitchToSpec.lastName).toBe("");
    expect(afterSwitchToSpec.taxonomyDesc).toBe("Cardiology");
    expect(afterSwitchToSpec.city).toBe("Rochester");
    expect(afterSwitchToSpec.stateCode).toBe("MN");

    const specPayload = buildNpiSearchPayload("specialty", fromIndividual);
    expect("payload" in specPayload).toBe(true);
    if ("payload" in specPayload) {
      expect(specPayload.payload).not.toHaveProperty("postal_code");
      expect(specPayload.payload).toEqual({
        limit: 15,
        taxonomy_description: "Cardiology",
        city: "Rochester",
        state: "MN",
      });
    }

    const afterSwitchToOrg = resetHiddenFiltersForMode("organization", fromIndividual);
    expect(afterSwitchToOrg.taxonomyDesc).toBe("");
    expect(afterSwitchToOrg.postalCode).toBe("");
    expect(afterSwitchToOrg.city).toBe("Rochester");
    expect(afterSwitchToOrg.stateCode).toBe("MN");
  });
});
