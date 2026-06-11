import { describe, expect, it } from "vitest";
import { signToken, verifyToken } from "../src/auth.js";
import { makeApi, registerAndLogin, TEST_SECRET } from "./helpers.js";

describe("auth flow", () => {
  it("registers a user and returns a token + public user", async () => {
    const { api } = makeApi();
    const res = await api
      .post("/api/auth/register")
      .send({ email: "new@example.com", password: "password-123" });

    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe("new@example.com");
    expect(res.body.user).not.toHaveProperty("passwordHash");
    expect(res.body.token).toBeTruthy();
  });

  it("rejects duplicate registration with 409", async () => {
    const { api } = makeApi();
    await registerAndLogin(api, "dup@example.com");
    const res = await api
      .post("/api/auth/register")
      .send({ email: "dup@example.com", password: "password-123" });
    expect(res.status).toBe(409);
  });

  it("logs in with valid credentials", async () => {
    const { api } = makeApi();
    await registerAndLogin(api, "login@example.com", "password-123");
    const res = await api
      .post("/api/auth/login")
      .send({ email: "login@example.com", password: "password-123" });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
  });

  it("gives identical 401 for wrong password and unknown email", async () => {
    const { api } = makeApi();
    await registerAndLogin(api, "oracle@example.com", "password-123");

    const wrongPass = await api
      .post("/api/auth/login")
      .send({ email: "oracle@example.com", password: "wrong-password" });
    const unknown = await api
      .post("/api/auth/login")
      .send({ email: "ghost@example.com", password: "password-123" });

    expect(wrongPass.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrongPass.body).toEqual(unknown.body); // no user-enumeration oracle
  });

  it("GET /api/auth/me returns the current user", async () => {
    const { api } = makeApi();
    const { token } = await registerAndLogin(api, "me@example.com");
    const res = await api
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe("me@example.com");
  });

  it("rejects a missing token with 401", async () => {
    const { api } = makeApi();
    expect((await api.get("/api/tasks")).status).toBe(401);
  });

  it("rejects a tampered token with 401", async () => {
    const { api } = makeApi();
    const { token } = await registerAndLogin(api);
    const tampered = token.slice(0, -2) + "xx";
    const res = await api
      .get("/api/tasks")
      .set("Authorization", `Bearer ${tampered}`);
    expect(res.status).toBe(401);
  });
});

describe("token primitives", () => {
  const user = {
    id: "u1",
    email: "t@example.com",
    role: "member" as const,
    createdAt: "2026-01-01T00:00:00Z",
  };

  it("round-trips claims", () => {
    const claims = verifyToken(signToken(user, TEST_SECRET), TEST_SECRET);
    expect(claims).toMatchObject({ sub: "u1", email: "t@example.com" });
  });

  it("fails verification with the wrong secret", () => {
    const other = "another-secret-that-is-32-chars-long!!";
    expect(verifyToken(signToken(user, TEST_SECRET), other)).toBeNull();
  });
});
