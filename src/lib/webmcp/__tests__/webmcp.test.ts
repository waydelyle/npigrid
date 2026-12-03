import { afterEach, describe, expect, it, vi } from "vitest";
import { registerWebMcpTools, WEBMCP_MAX_OUTPUT_CHARS } from "@/hooks/useWebMcpTools";
import type { WebMcpRegisterToolOptions, WebMcpToolDefinition } from "@/types/webmcp";
import { npiGridWebMcpTools } from "@/lib/webmcp/npi-tools";

function installFakeModelContext() {
  const registered = new Map<string, WebMcpToolDefinition>();
  const registerTool = vi.fn(async (tool: WebMcpToolDefinition, options: WebMcpRegisterToolOptions = {}) => {
    if (options.signal?.aborted) throw options.signal.reason;
    if (registered.has(tool.name)) throw new DOMException("Duplicate tool name", "InvalidStateError");
    registered.set(tool.name, tool);
    options.signal?.addEventListener("abort", () => registered.delete(tool.name), { once: true });
    return undefined;
  });
  vi.stubGlobal("document", { modelContext: { registerTool, waitForToolsUntil: vi.fn() } });
  return { registered, registerTool };
}

async function call(tool: WebMcpToolDefinition | undefined, input: Record<string, unknown>) {
  expect(tool).toBeDefined();
  const result = await tool!.execute(input, { signal: new AbortController().signal });
  const json = JSON.stringify(result);
  expect(json.length).toBeLessThanOrEqual(WEBMCP_MAX_OUTPUT_CHARS);
  expect(result).not.toHaveProperty("content");
  return JSON.parse(json) as Record<string, unknown>;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("WebMCP tools (document.modelContext)", () => {
  it("is a silent no-op when the browser has no document.modelContext", () => {
    vi.stubGlobal("document", {});
    expect(registerWebMcpTools(npiGridWebMcpTools)).toBeNull();
  });

  it("registers read-only tools, returns compact plain JSON, and unregisters via AbortSignal", async () => {
    const { registered, registerTool } = installFakeModelContext();
    const registration = registerWebMcpTools(npiGridWebMcpTools);
    expect(registration).not.toBeNull();
    await registration!.ready;

    expect(registerTool).toHaveBeenCalledTimes(npiGridWebMcpTools.length);
    for (const [tool, options] of registerTool.mock.calls) {
      expect(tool.name).toMatch(/^[A-Za-z0-9_.-]{1,30}$/);
      expect(tool.description.length).toBeLessThanOrEqual(500);
      expect(tool.inputSchema).toMatchObject({ type: "object" });
      expect(tool.annotations).toMatchObject({ readOnlyHint: true, consequentialHint: false });
      expect(options?.signal).toBeInstanceOf(AbortSignal);
    }
    expect([...registered.keys()]).toEqual(npiGridWebMcpTools.map((t) => t.name));

    const npiTool = registered.get("validate_npi_luhn");
    expect(await call(npiTool, { npi: "1234567893" })).toMatchObject({ valid: true, reason: "valid" });
    expect(await call(npiTool, { npi: "1234567890" })).toMatchObject({
      valid: false,
      reason: "invalid_check_digit",
      suggested_npi: "1234567893",
    });
    expect(await call(npiTool, { npi: "12345" })).toMatchObject({ valid: false, reason: "wrong_length" });
    expect(await call(npiTool, { npi: "1".repeat(64) })).toHaveProperty("error");

    const codeTool = registered.get("lookup_carc_rarc_code");
    expect(await call(codeTool, { code: "CO-45" })).toMatchObject({
      found: true,
      code: "45",
      type: "CARC",
      group: { code: "CO" },
    });
    expect(await call(codeTool, { code: "n130" })).toMatchObject({ found: true, type: "RARC" });
    expect(await call(codeTool, { code: "999999" })).toMatchObject({ found: false });
    expect(await call(codeTool, { code: "45", type: "XYZ" })).toHaveProperty("error");

    registration!.controller.abort();
    expect(registered.size).toBe(0);
  });
});
