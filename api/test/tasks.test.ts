import { beforeEach, describe, expect, it } from "vitest";
import type TestAgent from "supertest/lib/agent.js";
import { makeApi, registerAndLogin } from "./helpers.js";

describe("Tasks API (authenticated)", () => {
  let api: TestAgent;
  let token: string;

  beforeEach(async () => {
    ({ api } = makeApi());
    ({ token } = await registerAndLogin(api));
  });

  const authed = () => ({ Authorization: `Bearer ${token}` });

  it("health is public and ok", async () => {
    const r = await api.get("/health");
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ status: "ok" });
  });

  it("creates and lists a task", async () => {
    const created = await api
      .post("/api/tasks")
      .set(authed())
      .send({ title: "First" });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ title: "First", status: "todo" });

    const list = await api.get("/api/tasks").set(authed());
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(1);
  });

  it("rejects an invalid create with 400 and details", async () => {
    const r = await api.post("/api/tasks").set(authed()).send({ title: "" });
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("validation_error");
    expect(r.body.details[0].path).toBe("title");
  });

  it("updates a task", async () => {
    const { body } = await api
      .post("/api/tasks")
      .set(authed())
      .send({ title: "Edit me" });
    const upd = await api
      .patch(`/api/tasks/${body.id}`)
      .set(authed())
      .send({ status: "done" });
    expect(upd.status).toBe(200);
    expect(upd.body.status).toBe("done");
    expect(upd.body.title).toBe("Edit me");
  });

  it("rejects an empty update with 400", async () => {
    const { body } = await api
      .post("/api/tasks")
      .set(authed())
      .send({ title: "x" });
    const r = await api.patch(`/api/tasks/${body.id}`).set(authed()).send({});
    expect(r.status).toBe(400);
  });

  it("deletes a task then 404s it", async () => {
    const { body } = await api
      .post("/api/tasks")
      .set(authed())
      .send({ title: "Bye" });
    expect(
      (await api.delete(`/api/tasks/${body.id}`).set(authed())).status,
    ).toBe(204);
    expect((await api.get(`/api/tasks/${body.id}`).set(authed())).status).toBe(
      404,
    );
  });
});

describe("ownership isolation", () => {
  it("user B cannot read, modify or delete user A's task", async () => {
    const { api } = makeApi();
    const a = await registerAndLogin(api, "alice@example.com");
    const b = await registerAndLogin(api, "bob@example.com");

    const created = await api
      .post("/api/tasks")
      .set({ Authorization: `Bearer ${a.token}` })
      .send({ title: "Alice's secret task" });
    const taskId = created.body.id;
    const asBob = { Authorization: `Bearer ${b.token}` };

    // Reads as 404, not 403 — existence is not confirmed.
    expect((await api.get(`/api/tasks/${taskId}`).set(asBob)).status).toBe(404);
    expect(
      (await api.patch(`/api/tasks/${taskId}`).set(asBob).send({ status: "done" }))
        .status,
    ).toBe(404);
    expect((await api.delete(`/api/tasks/${taskId}`).set(asBob)).status).toBe(404);

    // Bob's list is empty; Alice still sees her task untouched.
    expect((await api.get("/api/tasks").set(asBob)).body).toHaveLength(0);
    const aliceList = await api
      .get("/api/tasks")
      .set({ Authorization: `Bearer ${a.token}` });
    expect(aliceList.body).toHaveLength(1);
    expect(aliceList.body[0].status).toBe("todo");
  });

  it("admin sees every task", async () => {
    const { api, users } = makeApi();
    const a = await registerAndLogin(api, "alice@example.com");
    await api
      .post("/api/tasks")
      .set({ Authorization: `Bearer ${a.token}` })
      .send({ title: "member task" });

    // Seed an admin straight into the repository with a real hash —
    // there is deliberately no public endpoint to grant the role.
    const { hashPassword } = await import("../src/auth.js");
    await users.create(
      "admin@example.com",
      await hashPassword("admin-password-123"),
      "admin",
    );
    const login = await api
      .post("/api/auth/login")
      .send({ email: "admin@example.com", password: "admin-password-123" });
    expect(login.status).toBe(200);

    const list = await api
      .get("/api/tasks")
      .set({ Authorization: `Bearer ${login.body.token}` });
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(1); // sees alice's task without owning it
    expect(list.body[0].title).toBe("member task");
  });
});
