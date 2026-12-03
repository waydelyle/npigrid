import { ImageResponse } from "next/og";

export const size = {
  width: 32,
  height: 32,
};
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0F172A",
          borderRadius: "7px",
          position: "relative",
        }}
      >
        {/* Subtle 2x2 clearinghouse grid mark with clinical teal accent */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            width: "18px",
            height: "18px",
            gap: "2px",
          }}
        >
          <div style={{ width: "8px", height: "8px", background: "#14B8A6", borderRadius: "2px" }} />
          <div style={{ width: "8px", height: "8px", background: "#E2E8F0", borderRadius: "2px" }} />
          <div style={{ width: "8px", height: "8px", background: "#E2E8F0", borderRadius: "2px" }} />
          <div style={{ width: "8px", height: "8px", background: "#0D9488", borderRadius: "2px" }} />
        </div>
      </div>
    ),
    { ...size }
  );
}
