import { describe, expect, it } from "vitest";
import {
  CreateTaskInput,
  CredentialsInput,
  toPublicUser,
  UpdateTaskInput,
} from "../src/domain.js";

describe("CreateTaskInput", () => {
  it("accepts a valid payload and defaults status", () => {
    const v = CreateTaskInput.parse({ title: "  Buy milk  " });
    expect(v.title).toBe("Buy milk"); // trimmed
    expect(v.status).toBe("todo"); // defaulted
  });

  it("rejects an empty title", () => {
    expect(() => CreateTaskInput.parse({ title: "   " })).toThrow();
  });

  it("rejects an unknown status", () => {
    expect(() =>
      CreateTaskInput.parse({ title: "x", status: "pending" }),
    ).toThrow();
  });
});

describe("UpdateTaskInput", () => {
  it("requires at least one field", () => {
    expect(() => UpdateTaskInput.parse({})).toThrow();
  });

  it("accepts a partial update", () => {
    expect(UpdateTaskInput.parse({ status: "done" })).toEqual({
      status: "done",
    });
  });
});

describe("CredentialsInput", () => {
  it("normalizes email to lowercase", () => {
    const v = CredentialsInput.parse({
      email: "  USER@Example.COM ",
      password: "longenough",
    });
    expect(v.email).toBe("user@example.com");
  });

  it("rejects a short password", () => {
    expect(() =>
      CredentialsInput.parse({ email: "a@b.com", password: "short" }),
    ).toThrow();
  });
});

describe("toPublicUser", () => {
  it("never exposes the password hash", () => {
    const pub = toPublicUser({
      id: "1",
      email: "a@b.com",
      passwordHash: "$2a$10$secret",
      role: "member",
      createdAt: "2026-01-01T00:00:00Z",
    });
    expect(pub).not.toHaveProperty("passwordHash");
  });
});
