#!/usr/bin/env tsx
/**
 * NPIGrid Reference Data Verification & Manifest Generator
 *
 * Verifies integrity, uniqueness, schema format, and SHA-256 checksums of:
 *   - src/data/taxonomy-codes.ts (NUCC Health Care Provider Taxonomy + Medicare Crosswalk)
 *   - src/data/carc-rarc-codes.ts (ASC X12 CARC / RARC Denial & Remark Codes)
 *
 * Usage:
 *   pnpm run data:check    # CI gate: fails on any hash mismatch or invalid code format
 *   pnpm run data:refresh  # Recomputes src/data/manifest.json and probes CMS NPPES v2.1 API health
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  CARC_RARC_CODES,
  CARC_RARC_DATASET_VERSION,
} from "../src/data/carc-rarc-codes";
import {
  TAXONOMY_CODES,
  TAXONOMY_DATASET_VERSION,
} from "../src/data/taxonomy-codes";

const ROOT = path.resolve(__dirname, "..");
const MANIFEST_PATH = path.join(ROOT, "src/data/manifest.json");

interface FileManifestEntry {
  path: string;
  sha256: string;
  recordCount: number;
  version: string;
}

interface DataManifest {
  schemaVersion: number;
  generatedAt: string;
  sources: {
    cmsNppesApi: string;
    nuccTaxonomy: string;
    x12CarcRarc: string;
  };
  files: {
    taxonomyCodes: FileManifestEntry;
    carcRarcCodes: FileManifestEntry;
  };
}

function sha256File(relPath: string): string {
  const fullPath = path.join(ROOT, relPath);
  const content = fs.readFileSync(fullPath);
  return crypto.createHash("sha256").update(content).digest("hex");
}

function validateDatasets(): void {
  const errors: string[] = [];

  // 1. Validate NUCC Taxonomy codes (strict 10-char alphanumeric ending in X)
  const seenTax = new Set<string>();
  for (const row of TAXONOMY_CODES) {
    if (!/^[A-Z0-9]{9}X$/.test(row.code)) {
      errors.push(`Invalid NUCC taxonomy code format: ${row.code}`);
    }
    if (seenTax.has(row.code)) {
      errors.push(`Duplicate NUCC taxonomy code: ${row.code}`);
    }
    seenTax.add(row.code);
    if (!row.grouping || !row.classification) {
      errors.push(`Missing grouping/classification for taxonomy ${row.code}`);
    }
  }

  if (TAXONOMY_CODES.length < 80) {
    errors.push(`Taxonomy dataset unexpectedly small (${TAXONOMY_CODES.length} rows).`);
  }

  // 2. Validate X12 CARC / RARC codes
  const seenCarcRarc = new Set<string>();
  for (const entry of CARC_RARC_CODES) {
    const key = `${entry.type}:${entry.code}`;
    if (seenCarcRarc.has(key)) {
      errors.push(`Duplicate CARC/RARC entry: ${key}`);
    }
    seenCarcRarc.add(key);

    if (entry.type === "CARC" && !/^[A-Z0-9]{1,4}$/.test(entry.code)) {
      errors.push(`Invalid CARC code format: ${entry.code}`);
    }
    if (entry.type === "RARC" && !/^(M|MA|N)[0-9]{1,4}$/.test(entry.code)) {
      errors.push(`Invalid RARC code format: ${entry.code}`);
    }
    if (!entry.shortTitle || !entry.officialDescription || !entry.billingPlaybook) {
      errors.push(`Incomplete fields for ${key}`);
    }
  }

  if (CARC_RARC_CODES.length < 50) {
    errors.push(`CARC/RARC dataset unexpectedly small (${CARC_RARC_CODES.length} rows).`);
  }

  if (errors.length > 0) {
    console.error("Reference dataset validation failed:");
    for (const err of errors) console.error(`  - ${err}`);
    process.exit(1);
  }
}

function buildManifest(generatedAt: string): DataManifest {
  return {
    schemaVersion: 1,
    generatedAt,
    sources: {
      cmsNppesApi: "https://npiregistry.cms.hhs.gov/api/?version=2.1",
      nuccTaxonomy: "https://www.nucc.org/",
      x12CarcRarc: "https://x12.org/codes/claim-adjustment-reason-codes",
    },
    files: {
      taxonomyCodes: {
        path: "src/data/taxonomy-codes.ts",
        sha256: sha256File("src/data/taxonomy-codes.ts"),
        recordCount: TAXONOMY_CODES.length,
        version: TAXONOMY_DATASET_VERSION,
      },
      carcRarcCodes: {
        path: "src/data/carc-rarc-codes.ts",
        sha256: sha256File("src/data/carc-rarc-codes.ts"),
        recordCount: CARC_RARC_CODES.length,
        version: CARC_RARC_DATASET_VERSION,
      },
    },
  };
}

async function probeNppesHealth(): Promise<void> {
  try {
    const res = await fetch(
      "https://npiregistry.cms.hhs.gov/api/?version=2.1&number=1881018208",
      {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(10_000),
      }
    );
    if (!res.ok) {
      console.warn(`CMS NPPES API probe returned HTTP ${res.status}`);
      return;
    }
    const json = (await res.json()) as { result_count?: number };
    console.log(
      `CMS NPPES API v2.1 health check OK (result_count=${json.result_count ?? 0}).`
    );
  } catch (err) {
    console.warn("CMS NPPES API probe skipped/failed:", err instanceof Error ? err.message : err);
  }
}

async function main() {
  const isCheck = process.argv.includes("--check");
  validateDatasets();

  if (isCheck) {
    if (!fs.existsSync(MANIFEST_PATH)) {
      console.error("Missing src/data/manifest.json. Run `pnpm run data:refresh`.");
      process.exit(1);
    }

    const existing = JSON.parse(
      fs.readFileSync(MANIFEST_PATH, "utf8")
    ) as DataManifest;
    const current = buildManifest(existing.generatedAt);

    const mismatches: string[] = [];
    for (const key of ["taxonomyCodes", "carcRarcCodes"] as const) {
      const a = existing.files[key];
      const b = current.files[key];
      if (a.sha256 !== b.sha256) {
        mismatches.push(
          `${key} sha256 mismatch: manifest=${a.sha256} actual=${b.sha256}`
        );
      }
      if (a.recordCount !== b.recordCount) {
        mismatches.push(
          `${key} recordCount mismatch: manifest=${a.recordCount} actual=${b.recordCount}`
        );
      }
      if (a.version !== b.version) {
        mismatches.push(
          `${key} version mismatch: manifest=${a.version} actual=${b.version}`
        );
      }
    }

    if (mismatches.length > 0) {
      console.error("Manifest check failed:");
      for (const m of mismatches) console.error(`  - ${m}`);
      console.error("Run `pnpm run data:refresh` to update src/data/manifest.json.");
      process.exit(1);
    }

    console.log(
      `Data manifest verified OK (${TAXONOMY_CODES.length} NUCC taxonomies, ${CARC_RARC_CODES.length} CARC/RARC codes).`
    );
    return;
  }

  await probeNppesHealth();
  const manifest = buildManifest(new Date().toISOString());
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n", "utf8");
  console.log(
    `Updated src/data/manifest.json (${TAXONOMY_CODES.length} NUCC taxonomies, ${CARC_RARC_CODES.length} CARC/RARC codes).`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
