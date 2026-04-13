import { HttpError } from "@lib/http-error";
import { logger } from "@lib/logger";
import { validateObjectId } from "@lib/objectid-utils";
import type { AuthenticatedRequest } from "@modules/auth/middleware/authenticate";
import type { NextFunction, Response } from "express";
import { Router } from "express";
import type { KarmaService } from "../services/karma.service";
import { validateSetKarma } from "../validators/grant-karma.validator";

/**
 * Set karma to specific value route
 *
 * PUT /v1/families/:familyId/karma/set
 *
 * Sets a family member's karma to a specific non-negative value (parent-only operation)
 * Creates a reset event for audit purposes
 *
 * Request body:
 * - userId: string (ObjectId)
 * - value: number (0 to 100,000; the exact karma total to set)
 * - description: string (optional, max 500 chars)
 *
 * Response (200): Set operation result with previous and new totals
 * Response (400): Validation error or recipient not a family member
 * Response (401): Authentication required
 * Response (403): Not a parent or not a family member
 */
export function createSetKarmaRoute(karmaService: KarmaService): Router {
  const router = Router({ mergeParams: true });

  router.put(
    "/",
    validateSetKarma,
    async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      try {
        if (!req.user?.id) {
          throw HttpError.unauthorized("Authentication required");
        }

        if (!req.params.familyId) {
          throw HttpError.badRequest("Missing familyId parameter");
        }

        const familyId = validateObjectId(req.params.familyId, "familyId");
        const setBy = validateObjectId(req.user.id, "setBy");
        const recipientUserId = req.body.userId;
        const targetValue = req.body.value;

        logger.info("Setting karma to specific value via API", {
          familyId,
          recipientUserId,
          setBy,
          targetValue,
        });

        // Set karma (service validates parent role)
        const karmaEvent = await karmaService.setKarmaValue(
          familyId,
          recipientUserId,
          targetValue,
          req.body.description,
          setBy,
        );

        // Fetch updated member karma to get new total
        const memberKarma = await karmaService.getMemberKarma(
          familyId,
          recipientUserId,
          setBy,
        );

        res.status(200).json({
          eventId: karmaEvent._id.toString(),
          familyId: karmaEvent.familyId.toString(),
          userId: karmaEvent.userId.toString(),
          previousTotal: karmaEvent.metadata?.previousTotal ?? 0,
          newTotal: memberKarma.totalKarma,
          description: karmaEvent.description,
          setBy,
          createdAt: karmaEvent.createdAt.toISOString(),
        });
      } catch (error) {
        next(error);
      }
    },
  );

  return router;
}
