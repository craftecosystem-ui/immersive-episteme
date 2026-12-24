import { describe, expect, it } from "vitest";

import { detectSoftwareRenderer, isSoftwareRenderer, walkthroughCanRender } from "@/features/study/gpu-acceptance";

function documentWith(renderer: string, caveat: boolean): Document {
  const gl = { RENDERER: 0x1f01, getExtension: () => null, getParameter: () => renderer };
  const canvas = { getContext: (_type: string, options?: WebGLContextAttributes) => (caveat && options?.failIfMajorPerformanceCaveat ? null : gl) };
  return { createElement: () => canvas } as unknown as Document;
}

describe("museum GPU acceptance", () => {
  it("recognises software rasterisers by renderer string", () => {
    for (const r of ["Google SwiftShader", "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)", "llvmpipe (LLVM 15.0.7, 256 bits)", "Microsoft Basic Render Driver", "ANGLE (Microsoft, Microsoft Basic Display Adapter Direct3D11 vs_5_0 ps_5_0, D3D11)", "Basic Render Driver"]) {
      expect(isSoftwareRenderer(r)).toBe(true);
    }
    for (const r of ["ANGLE (NVIDIA, NVIDIA GeForce GTX 1650 Direct3D11 vs_5_0 ps_5_0, D3D11)", "Apple GPU", null]) expect(isSoftwareRenderer(r)).toBe(false);
  });

  it("counts a renderer as software when its context has a major performance caveat", () => {
    expect(detectSoftwareRenderer(documentWith("WebKit WebGL", true))).toBe(true);
    expect(detectSoftwareRenderer(documentWith("WebKit WebGL", false))).toBe(false);
    expect(detectSoftwareRenderer(documentWith("Google SwiftShader", false))).toBe(true);
  });

  it("accepts only WebGL 2 without a software renderer", () => {
    expect(walkthroughCanRender({ webglVersion: 2, softwareRenderer: false })).toBe(true);
    expect(walkthroughCanRender({ webglVersion: 2 })).toBe(true);
    expect(walkthroughCanRender({ webglVersion: 2, softwareRenderer: true })).toBe(false);
    expect(walkthroughCanRender({ webglVersion: 1, softwareRenderer: false })).toBe(false);
    expect(walkthroughCanRender({ webglVersion: null })).toBe(false);
  });
});
