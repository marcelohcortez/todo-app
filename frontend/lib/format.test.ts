import { describe, expect, it } from "vitest";
import { validatePassword } from "./format";

describe("validatePassword", () => {
  it("accepts a 12+ character password with a digit and a special character", () => {
    expect(validatePassword("correct horse 7!").isValid).toBe(true);
  });

  it("rejects passwords shorter than 12 characters", () => {
    expect(validatePassword("Short1!").minLength).toBe(false);
  });

  it("requires a digit and a special character", () => {
    expect(validatePassword("onlyletterslong").hasNumber).toBe(false);
    expect(validatePassword("NoSpecialChars99").hasSpecial).toBe(false);
  });

  it("rejects repeated digits", () => {
    expect(validatePassword("abcdefgh!1x1").noRepeatedNumbers).toBe(false);
  });

  it("rejects adjacent consecutive digits", () => {
    expect(validatePassword("abcdefgh!12x").noSequentialNumbers).toBe(false);
    expect(validatePassword("abcdefgh!13x").noSequentialNumbers).toBe(true);
  });
});
