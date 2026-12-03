import { ImageResponse } from "next/og";

export const alt =
  "NPIGrid — Live CMS NPPES NPI Registry Lookup & Private Browser EDI 835/837 Desk";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background: "linear-gradient(135deg, #0F172A 0%, #132238 60%, #0D3B3E 100%)",
          color: "#F8FAFC",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "48px",
                height: "48px",
                display: "flex",
                flexWrap: "wrap",
                padding: "8px",
                gap: "4px",
                background: "#1E293B",
                borderRadius: "10px",
                border: "1px solid #334155",
              }}
            >
              <div style={{ width: "13px", height: "13px", background: "#14B8A6", borderRadius: "3px" }} />
              <div style={{ width: "13px", height: "13px", background: "#F8FAFC", borderRadius: "3px" }} />
              <div style={{ width: "13px", height: "13px", background: "#F8FAFC", borderRadius: "3px" }} />
              <div style={{ width: "13px", height: "13px", background: "#0D9488", borderRadius: "3px" }} />
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "30px", fontWeight: 700, letterSpacing: "-0.02em" }}>
                NPIGrid
              </span>
              <span style={{ fontSize: "15px", color: "#94A3B8" }}>npigrid.com</span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              padding: "10px 18px",
              borderRadius: "999px",
              background: "rgba(20, 184, 166, 0.14)",
              border: "1px solid rgba(45, 212, 191, 0.4)",
              color: "#5EEAD4",
              fontSize: "17px",
              fontWeight: 600,
            }}
          >
            HIPAA-SAFE · 100% LOCAL BROWSER EDI
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "980px" }}>
          <div
            style={{
              fontSize: "54px",
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
            }}
          >
            Federal CMS NPPES NPI Lookup &amp; Private EDI 835 / 837 Desk
          </div>
          <div style={{ fontSize: "24px", color: "#CBD5E1", lineHeight: 1.4 }}>
            Verify 10-digit NPIs with ISO 7812 Luhn 80840 math, crosswalk NUCC taxonomies,
            decode CARC/RARC denials, and convert X12 835/837 files to CSV locally.
          </div>
        </div>

        <div style={{ display: "flex", gap: "16px" }}>
          {[
            "Live CMS NPPES v2.1",
            "Bulk Luhn 80840 Validator",
            "NUCC Taxonomy Crosswalk",
            "Zero-Upload 835 & 837 CSV",
          ].map((pill) => (
            <div
              key={pill}
              style={{
                padding: "10px 16px",
                borderRadius: "8px",
                background: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(148,163,184,0.25)",
                color: "#E2E8F0",
                fontSize: "16px",
                fontWeight: 600,
              }}
            >
              {pill}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size }
  );
}
