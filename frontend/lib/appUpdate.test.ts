import { describe, expect, it } from "vitest";
import { isNewerVersion, updateFromRelease } from "./appUpdate";

const apk = (url: string) => ({ name: "KeepTrack.apk", browser_download_url: url });

describe("isNewerVersion", () => {
  it("compares tag versions with a leading v", () => {
    expect(isNewerVersion("v0.2", "0.1.0")).toBe(true);
    expect(isNewerVersion("v0.1", "0.1.0")).toBe(false);
  });
});

describe("updateFromRelease", () => {
  const repo = "https://github.com/marcelohcortez/todo-app/releases/download/v0.2/KeepTrack.apk";

  it("returns the APK when a newer release has one under this repo", () => {
    const update = updateFromRelease({ tag_name: "v0.2", assets: [apk(repo)] }, "0.1.0");
    expect(update?.version).toBe("0.2");
    expect(update?.apkUrl).toBe(repo);
  });

  it("ignores drafts, prereleases and releases that are not newer", () => {
    expect(updateFromRelease({ tag_name: "v0.2", draft: true, assets: [apk(repo)] }, "0.1.0")).toBeNull();
    expect(updateFromRelease({ tag_name: "v0.2", prerelease: true, assets: [apk(repo)] }, "0.1.0")).toBeNull();
    expect(updateFromRelease({ tag_name: "v0.1", assets: [apk(repo)] }, "0.1.0")).toBeNull();
  });

  it("refuses an APK link that is not under this repo's releases", () => {
    const foreign = "https://evil.example.com/KeepTrack.apk";
    expect(updateFromRelease({ tag_name: "v0.2", assets: [apk(foreign)] }, "0.1.0")).toBeNull();
  });
});
