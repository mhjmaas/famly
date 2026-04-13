import request from "supertest";
import { setupFamilyWithMembers } from "../helpers/auth-setup";
import { cleanDatabase } from "../helpers/database";
import { getTestApp } from "../helpers/test-app";

describe("E2E: POST /v1/families/:familyId/karma/grant", () => {
  let baseUrl: string;
  let testCounter = 0;

  beforeAll(() => {
    baseUrl = getTestApp();
  });

  beforeEach(async () => {
    await cleanDatabase();
  });

  describe("Success Cases", () => {
    it("should allow parent to grant karma to child", async () => {
      testCounter++;
      const { familyId, parentToken, childUserId } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      const response = await request(baseUrl)
        .post(`/v1/families/${familyId}/karma/grant`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          amount: 50,
          description: "Good behavior this week",
        })
        .expect(201);

      expect(response.body).toMatchObject({
        userId: childUserId,
        totalKarma: 50,
      });
      expect(response.body).toHaveProperty("createdAt");
      expect(response.body).toHaveProperty("eventId");
    });

    it("should grant karma without description", async () => {
      testCounter++;
      const { familyId, parentToken, childUserId } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      const response = await request(baseUrl)
        .post(`/v1/families/${familyId}/karma/grant`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          amount: 25,
        })
        .expect(201);

      expect(response.body.totalKarma).toBe(25);
    });

    it("should accumulate karma from multiple grants", async () => {
      testCounter++;
      const { familyId, parentToken, childUserId, childToken } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      // First grant
      await request(baseUrl)
        .post(`/v1/families/${familyId}/karma/grant`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          amount: 30,
        })
        .expect(201);

      // Second grant
      await request(baseUrl)
        .post(`/v1/families/${familyId}/karma/grant`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          amount: 20,
        })
        .expect(201);

      // Verify total
      const balanceResponse = await request(baseUrl)
        .get(`/v1/families/${familyId}/karma/balance/${childUserId}`)
        .set("Authorization", `Bearer ${childToken}`)
        .expect(200);

      expect(balanceResponse.body.totalKarma).toBe(50);
    });

    it("should create karma event with metadata", async () => {
      testCounter++;
      const { familyId, parentToken, parentUserId, childUserId, childToken } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      await request(baseUrl)
        .post(`/v1/families/${familyId}/karma/grant`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          amount: 40,
          description: "Great homework",
        })
        .expect(201);

      const historyResponse = await request(baseUrl)
        .get(`/v1/families/${familyId}/karma/history/${childUserId}`)
        .set("Authorization", `Bearer ${childToken}`)
        .expect(200);

      expect(historyResponse.body.events).toHaveLength(1);
      expect(historyResponse.body.events[0]).toMatchObject({
        amount: 40,
        source: "manual_grant",
        description: "Great homework",
        metadata: {
          grantedBy: parentUserId,
        },
      });
    });

    it("should allow parent to grant karma to themselves", async () => {
      testCounter++;
      const { familyId, parentToken, parentUserId } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      const response = await request(baseUrl)
        .post(`/v1/families/${familyId}/karma/grant`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: parentUserId,
          amount: 10,
        })
        .expect(201);

      expect(response.body.totalKarma).toBe(10);
    });

    it("should allow parent to deduct karma (negative grant)", async () => {
      testCounter++;
      const { familyId, parentToken, childUserId, childToken } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      // First give karma
      await request(baseUrl)
        .post(`/v1/families/${familyId}/karma/grant`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          amount: 100,
        })
        .expect(201);

      // Then deduct karma (penalty)
      const response = await request(baseUrl)
        .post(`/v1/families/${familyId}/karma/grant`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          amount: -50,
          description: "Penalty for not completing chores",
        })
        .expect(201);

      expect(response.body.totalKarma).toBe(50);
      expect(response.body.amount).toBe(-50);

      // Verify in history
      const historyResponse = await request(baseUrl)
        .get(`/v1/families/${familyId}/karma/history/${childUserId}`)
        .set("Authorization", `Bearer ${childToken}`)
        .expect(200);

      expect(historyResponse.body.events).toHaveLength(2);
      expect(historyResponse.body.events[0]).toMatchObject({
        amount: -50,
        source: "manual_grant",
        description: "Penalty for not completing chores",
      });
    });

    it("should allow negative karma total", async () => {
      testCounter++;
      const { familyId, parentToken, childUserId, childToken } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      // Deduct karma without prior balance
      const response = await request(baseUrl)
        .post(`/v1/families/${familyId}/karma/grant`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          amount: -75,
          description: "Major violation",
        })
        .expect(201);

      expect(response.body.totalKarma).toBe(-75);

      // Verify balance shows negative
      const balanceResponse = await request(baseUrl)
        .get(`/v1/families/${familyId}/karma/balance/${childUserId}`)
        .set("Authorization", `Bearer ${childToken}`)
        .expect(200);

      expect(balanceResponse.body.totalKarma).toBe(-75);
    });

    it("should accept maximum positive amount (100,000)", async () => {
      testCounter++;
      const { familyId, parentToken, childUserId } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      const response = await request(baseUrl)
        .post(`/v1/families/${familyId}/karma/grant`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          amount: 100000,
        })
        .expect(201);

      expect(response.body.totalKarma).toBe(100000);
    });

    it("should accept maximum negative amount (-100,000)", async () => {
      testCounter++;
      const { familyId, parentToken, childUserId } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      const response = await request(baseUrl)
        .post(`/v1/families/${familyId}/karma/grant`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          amount: -100000,
        })
        .expect(201);

      expect(response.body.totalKarma).toBe(-100000);
    });
  });

  describe("Validation Errors", () => {
    it("should reject invalid family ID", async () => {
      testCounter++;
      const { parentToken, childUserId } = await setupFamilyWithMembers(
        baseUrl,
        testCounter,
      );

      await request(baseUrl)
        .post("/v1/families/invalid-id/karma/grant")
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          amount: 50,
        })
        .expect(400);
    });

    it("should reject invalid user ID", async () => {
      testCounter++;
      const { familyId, parentToken } = await setupFamilyWithMembers(
        baseUrl,
        testCounter,
      );

      await request(baseUrl)
        .post(`/v1/families/${familyId}/karma/grant`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: "invalid-id",
          amount: 50,
        })
        .expect(400);
    });

    it("should reject amount less than 1", async () => {
      testCounter++;
      const { familyId, parentToken, childUserId } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      await request(baseUrl)
        .post(`/v1/families/${familyId}/karma/grant`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          amount: 0,
        })
        .expect(400);
    });

    it("should reject amount greater than 100,000", async () => {
      testCounter++;
      const { familyId, parentToken, childUserId } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      await request(baseUrl)
        .post(`/v1/families/${familyId}/karma/grant`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          amount: 100001,
        })
        .expect(400);
    });

    it("should reject amount less than -100,000", async () => {
      testCounter++;
      const { familyId, parentToken, childUserId } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      await request(baseUrl)
        .post(`/v1/families/${familyId}/karma/grant`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          amount: -100001,
        })
        .expect(400);
    });

    it("should reject non-integer amount", async () => {
      testCounter++;
      const { familyId, parentToken, childUserId } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      await request(baseUrl)
        .post(`/v1/families/${familyId}/karma/grant`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          amount: 25.5,
        })
        .expect(400);
    });

    it("should reject description longer than 500 characters", async () => {
      testCounter++;
      const { familyId, parentToken, childUserId } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      await request(baseUrl)
        .post(`/v1/families/${familyId}/karma/grant`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          amount: 50,
          description: "a".repeat(501),
        })
        .expect(400);
    });

    it("should reject missing userId", async () => {
      testCounter++;
      const { familyId, parentToken } = await setupFamilyWithMembers(
        baseUrl,
        testCounter,
      );

      await request(baseUrl)
        .post(`/v1/families/${familyId}/karma/grant`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          amount: 50,
        })
        .expect(400);
    });

    it("should reject missing amount", async () => {
      testCounter++;
      const { familyId, parentToken, childUserId } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      await request(baseUrl)
        .post(`/v1/families/${familyId}/karma/grant`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
        })
        .expect(400);
    });
  });

  describe("Authentication", () => {
    it("should reject request without authentication", async () => {
      testCounter++;
      const { familyId, childUserId } = await setupFamilyWithMembers(
        baseUrl,
        testCounter,
      );

      await request(baseUrl)
        .post(`/v1/families/${familyId}/karma/grant`)
        .send({
          userId: childUserId,
          amount: 50,
        })
        .expect(401);
    });

    it("should reject request with invalid token", async () => {
      testCounter++;
      const { familyId, childUserId } = await setupFamilyWithMembers(
        baseUrl,
        testCounter,
      );

      await request(baseUrl)
        .post(`/v1/families/${familyId}/karma/grant`)
        .set("Authorization", "Bearer invalid-token")
        .send({
          userId: childUserId,
          amount: 50,
        })
        .expect(401);
    });
  });

  describe("Authorization", () => {
    it("should reject child attempting to grant karma", async () => {
      testCounter++;
      const { familyId, parentUserId, childToken } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      await request(baseUrl)
        .post(`/v1/families/${familyId}/karma/grant`)
        .set("Authorization", `Bearer ${childToken}`)
        .send({
          userId: parentUserId,
          amount: 50,
        })
        .expect(403);
    });

    it("should reject non-family member", async () => {
      testCounter++;
      const { familyId, childUserId } = await setupFamilyWithMembers(
        baseUrl,
        testCounter,
      );

      testCounter++;
      const { parentToken: outsiderToken } = await setupFamilyWithMembers(
        baseUrl,
        testCounter,
      );

      await request(baseUrl)
        .post(`/v1/families/${familyId}/karma/grant`)
        .set("Authorization", `Bearer ${outsiderToken}`)
        .send({
          userId: childUserId,
          amount: 50,
        })
        .expect(403);
    });

    it("should reject granting karma to user not in family", async () => {
      testCounter++;
      const { familyId, parentToken } = await setupFamilyWithMembers(
        baseUrl,
        testCounter,
      );

      testCounter++;
      const { childUserId: otherChildUserId } = await setupFamilyWithMembers(
        baseUrl,
        testCounter,
      );

      await request(baseUrl)
        .post(`/v1/families/${familyId}/karma/grant`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: otherChildUserId,
          amount: 50,
        })
        .expect(403);
    });
  });
});

describe("E2E: PUT /v1/families/:familyId/karma/set", () => {
  let baseUrl: string;
  let testCounter = 0;

  beforeAll(() => {
    baseUrl = getTestApp();
  });

  beforeEach(async () => {
    await cleanDatabase();
  });

  describe("Success Cases", () => {
    it("should allow parent to set karma to specific value", async () => {
      testCounter++;
      const { familyId, parentToken, childUserId } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      const response = await request(baseUrl)
        .put(`/v1/families/${familyId}/karma/set`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          value: 100,
          description: "Correcting karma balance",
        })
        .expect(200);

      expect(response.body).toMatchObject({
        userId: childUserId,
        previousTotal: 0,
        newTotal: 100,
      });
      expect(response.body).toHaveProperty("createdAt");
      expect(response.body).toHaveProperty("eventId");
    });

    it("should set karma to zero (reset)", async () => {
      testCounter++;
      const { familyId, parentToken, childUserId, childToken } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      // First grant some karma
      await request(baseUrl)
        .post(`/v1/families/${familyId}/karma/grant`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          amount: 50,
        })
        .expect(201);

      // Then set it to zero
      const response = await request(baseUrl)
        .put(`/v1/families/${familyId}/karma/set`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          value: 0,
          description: "Resetting balance",
        })
        .expect(200);

      expect(response.body.previousTotal).toBe(50);
      expect(response.body.newTotal).toBe(0);

      // Verify balance
      const balanceResponse = await request(baseUrl)
        .get(`/v1/families/${familyId}/karma/balance/${childUserId}`)
        .set("Authorization", `Bearer ${childToken}`)
        .expect(200);

      expect(balanceResponse.body.totalKarma).toBe(0);
    });

    it("should set karma without description", async () => {
      testCounter++;
      const { familyId, parentToken, childUserId } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      const response = await request(baseUrl)
        .put(`/v1/families/${familyId}/karma/set`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          value: 75,
        })
        .expect(200);

      expect(response.body.newTotal).toBe(75);
    });

    it("should set karma to maximum value (100,000)", async () => {
      testCounter++;
      const { familyId, parentToken, childUserId } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      const response = await request(baseUrl)
        .put(`/v1/families/${familyId}/karma/set`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          value: 100000,
        })
        .expect(200);

      expect(response.body.newTotal).toBe(100000);
    });

    it("should create reset event in karma history", async () => {
      testCounter++;
      const { familyId, parentToken, childUserId, childToken } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      await request(baseUrl)
        .put(`/v1/families/${familyId}/karma/set`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          value: 50,
          description: "Test reset",
        })
        .expect(200);

      const historyResponse = await request(baseUrl)
        .get(`/v1/families/${familyId}/karma/history/${childUserId}`)
        .set("Authorization", `Bearer ${childToken}`)
        .expect(200);

      expect(historyResponse.body.events).toHaveLength(1);
      expect(historyResponse.body.events[0]).toMatchObject({
        amount: 50,
        source: "reset",
        description: "Test reset",
      });
    });

    it("should handle idempotent set (setting to same value)", async () => {
      testCounter++;
      const { familyId, parentToken, childUserId } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      // First set
      await request(baseUrl)
        .put(`/v1/families/${familyId}/karma/set`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          value: 50,
        })
        .expect(200);

      // Second set to same value
      const response = await request(baseUrl)
        .put(`/v1/families/${familyId}/karma/set`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          value: 50,
        })
        .expect(200);

      expect(response.body.previousTotal).toBe(50);
      expect(response.body.newTotal).toBe(50);
    });

    it("should handle multiple consecutive sets", async () => {
      testCounter++;
      const { familyId, parentToken, childUserId, childToken } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      // Set 1: 0 -> 50
      await request(baseUrl)
        .put(`/v1/families/${familyId}/karma/set`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          value: 50,
        })
        .expect(200);

      // Set 2: 50 -> 100
      await request(baseUrl)
        .put(`/v1/families/${familyId}/karma/set`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          value: 100,
        })
        .expect(200);

      // Set 3: 100 -> 25
      await request(baseUrl)
        .put(`/v1/families/${familyId}/karma/set`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          value: 25,
        })
        .expect(200);

      // Verify final total
      const balanceResponse = await request(baseUrl)
        .get(`/v1/families/${familyId}/karma/balance/${childUserId}`)
        .set("Authorization", `Bearer ${childToken}`)
        .expect(200);

      expect(balanceResponse.body.totalKarma).toBe(25);

      // Verify history has three events
      const historyResponse = await request(baseUrl)
        .get(`/v1/families/${familyId}/karma/history/${childUserId}`)
        .set("Authorization", `Bearer ${childToken}`)
        .expect(200);

      expect(historyResponse.body.events).toHaveLength(3);
      expect(historyResponse.body.events[0].amount).toBe(-75); // 25 - 100
      expect(historyResponse.body.events[1].amount).toBe(50); // 100 - 50
      expect(historyResponse.body.events[2].amount).toBe(50); // 50 - 0
    });
  });

  describe("Validation Errors", () => {
    it("should reject negative value", async () => {
      testCounter++;
      const { familyId, parentToken, childUserId } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      await request(baseUrl)
        .put(`/v1/families/${familyId}/karma/set`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          value: -10,
        })
        .expect(400);
    });

    it("should reject value greater than 100,000", async () => {
      testCounter++;
      const { familyId, parentToken, childUserId } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      await request(baseUrl)
        .put(`/v1/families/${familyId}/karma/set`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          value: 100001,
        })
        .expect(400);
    });

    it("should reject non-integer value", async () => {
      testCounter++;
      const { familyId, parentToken, childUserId } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      await request(baseUrl)
        .put(`/v1/families/${familyId}/karma/set`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          value: 50.5,
        })
        .expect(400);
    });

    it("should reject description longer than 500 characters", async () => {
      testCounter++;
      const { familyId, parentToken, childUserId } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      const longDesc = "a".repeat(501);

      await request(baseUrl)
        .put(`/v1/families/${familyId}/karma/set`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          value: 50,
          description: longDesc,
        })
        .expect(400);
    });

    it("should reject invalid user ID", async () => {
      testCounter++;
      const { familyId, parentToken } = await setupFamilyWithMembers(
        baseUrl,
        testCounter,
      );

      await request(baseUrl)
        .put(`/v1/families/${familyId}/karma/set`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: "invalid-id",
          value: 50,
        })
        .expect(400);
    });

    it("should reject missing required fields", async () => {
      testCounter++;
      const { familyId, parentToken, childUserId } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      await request(baseUrl)
        .put(`/v1/families/${familyId}/karma/set`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: childUserId,
          // Missing value
        })
        .expect(400);
    });
  });

  describe("Authentication", () => {
    it("should reject unauthenticated request", async () => {
      testCounter++;
      const { familyId, childUserId } = await setupFamilyWithMembers(
        baseUrl,
        testCounter,
      );

      await request(baseUrl)
        .put(`/v1/families/${familyId}/karma/set`)
        .send({
          userId: childUserId,
          value: 50,
        })
        .expect(401);
    });

    it("should reject request with invalid token", async () => {
      testCounter++;
      const { familyId, childUserId } = await setupFamilyWithMembers(
        baseUrl,
        testCounter,
      );

      await request(baseUrl)
        .put(`/v1/families/${familyId}/karma/set`)
        .set("Authorization", "Bearer invalid-token")
        .send({
          userId: childUserId,
          value: 50,
        })
        .expect(401);
    });
  });

  describe("Authorization", () => {
    it("should reject child attempting to set karma", async () => {
      testCounter++;
      const { familyId, parentUserId, childToken } =
        await setupFamilyWithMembers(baseUrl, testCounter);

      await request(baseUrl)
        .put(`/v1/families/${familyId}/karma/set`)
        .set("Authorization", `Bearer ${childToken}`)
        .send({
          userId: parentUserId,
          value: 50,
        })
        .expect(403);
    });

    it("should reject non-family member", async () => {
      testCounter++;
      const { familyId, childUserId } = await setupFamilyWithMembers(
        baseUrl,
        testCounter,
      );

      testCounter++;
      const { parentToken: outsiderToken } = await setupFamilyWithMembers(
        baseUrl,
        testCounter,
      );

      await request(baseUrl)
        .put(`/v1/families/${familyId}/karma/set`)
        .set("Authorization", `Bearer ${outsiderToken}`)
        .send({
          userId: childUserId,
          value: 50,
        })
        .expect(403);
    });

    it("should reject setting karma for user not in family", async () => {
      testCounter++;
      const { familyId, parentToken } = await setupFamilyWithMembers(
        baseUrl,
        testCounter,
      );

      testCounter++;
      const { childUserId: otherChildUserId } = await setupFamilyWithMembers(
        baseUrl,
        testCounter,
      );

      await request(baseUrl)
        .put(`/v1/families/${familyId}/karma/set`)
        .set("Authorization", `Bearer ${parentToken}`)
        .send({
          userId: otherChildUserId,
          value: 50,
        })
        .expect(403);
    });
  });
});
