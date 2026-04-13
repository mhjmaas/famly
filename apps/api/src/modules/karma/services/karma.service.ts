import { HttpError } from "@lib/http-error";
import { logger } from "@lib/logger";
import {
  type ObjectIdString,
  toObjectId,
  validateObjectId,
} from "@lib/objectid-utils";
import { getUserLanguage, getUserName } from "@lib/user-utils";
import type { ActivityEventService } from "@modules/activity-events";
import { FamilyRole } from "@modules/family/domain/family";
import type { FamilyMembershipRepository } from "@modules/family/repositories/family-membership.repository";
import {
  createKarmaGrantNotification,
  sendToUser,
} from "@modules/notifications";
import { ObjectId } from "mongodb";
import type {
  AwardKarmaInput,
  DeductKarmaInput,
  KarmaEvent,
  KarmaHistoryResponse,
  MemberKarma,
} from "../domain/karma";
import { emitKarmaAwarded, emitKarmaDeducted } from "../events/karma-events";
import { toKarmaEventDTO } from "../lib/karma.mapper";
import type { KarmaRepository } from "../repositories/karma.repository";

export class KarmaService {
  constructor(
    private karmaRepository: KarmaRepository,
    private membershipRepository: FamilyMembershipRepository,
    private activityEventService?: ActivityEventService,
  ) {}

  /**
   * Award karma to a user
   * Creates a karma event and updates the member's total karma
   *
   * @param input - Award karma input with familyId, userId, amount, source, description, metadata
   * @param skipNotification - If true, skip sending push notification (for combined notifications)
   * @returns The created karma event
   * @throws HttpError if user is not a family member
   */
  async awardKarma(
    input: AwardKarmaInput,
    skipNotification: boolean = false,
  ): Promise<KarmaEvent> {
    let normalizedFamilyId: ObjectIdString | undefined;
    let normalizedUserId: ObjectIdString | undefined;
    try {
      normalizedFamilyId = validateObjectId(input.familyId, "familyId");
      normalizedUserId = validateObjectId(input.userId, "userId");

      // Verify user is a family member
      const membership = await this.membershipRepository.findByFamilyAndUser(
        normalizedFamilyId,
        normalizedUserId,
      );

      if (!membership) {
        throw HttpError.forbidden("User is not a member of this family");
      }

      logger.info("Awarding karma", {
        familyId: normalizedFamilyId,
        userId: normalizedUserId,
        amount: input.amount,
        source: input.source,
      });

      const familyObjectId = toObjectId(normalizedFamilyId, "familyId");
      const userObjectId = toObjectId(normalizedUserId, "userId");

      // Create karma event
      const karmaEvent = await this.karmaRepository.createKarmaEvent({
        familyId: familyObjectId,
        userId: userObjectId,
        amount: input.amount,
        source: input.source,
        description: input.description,
        metadata: input.metadata,
      });

      // Update member karma total atomically
      await this.karmaRepository.upsertMemberKarma(
        familyObjectId,
        userObjectId,
        input.amount,
      );

      logger.info("Karma awarded successfully", {
        eventId: karmaEvent._id.toString(),
        familyId: normalizedFamilyId,
        userId: normalizedUserId,
        amount: input.amount,
      });

      // Record activity event for manual karma grants only
      if (this.activityEventService && input.source === "manual_grant") {
        try {
          await this.activityEventService.recordEvent({
            userId: normalizedUserId,
            type: "KARMA",
            title: "Karma awarded",
            description: input.description || `Received ${input.amount} karma`,
            detail: "AWARDED",
            metadata: { karma: input.amount },
            templateKey: "activity.karma.awarded",
            templateParams: {
              amount: input.amount,
              description: input.description ?? "",
            },
          });
        } catch (error) {
          logger.error("Failed to record activity event for karma grant", {
            eventId: karmaEvent._id.toString(),
            error,
          });
        }
      }

      // Emit real-time event for karma award
      emitKarmaAwarded(karmaEvent);

      // Send push notification to the user who received karma (unless skipped for combined notification)
      if (!skipNotification) {
        await this.notifyUserOfKarmaGrant(
          normalizedUserId,
          input.amount,
          input.description,
          input.metadata?.grantedBy,
          karmaEvent._id.toString(),
        );
      }

      return karmaEvent;
    } catch (error) {
      if (error instanceof HttpError) {
        throw error;
      }

      logger.error("Failed to award karma", {
        familyId: normalizedFamilyId ?? input.familyId,
        userId: normalizedUserId ?? input.userId,
        error,
      });

      throw error;
    }
  }

  /**
   * Get member karma for a user in a family
   *
   * @param familyId - The family ID
   * @param userId - The user ID whose karma to retrieve
   * @param requestingUserId - The user ID making the request
   * @returns The member karma record (or record with 0 karma if none exists)
   * @throws HttpError if requesting user is not a family member
   */
  async getMemberKarma(
    familyId: string,
    userId: string,
    requestingUserId: string,
  ): Promise<MemberKarma> {
    let normalizedFamilyId: ObjectIdString | undefined;
    let normalizedUserId: ObjectIdString | undefined;
    let normalizedRequestingUserId: ObjectIdString | undefined;
    try {
      normalizedFamilyId = validateObjectId(familyId, "familyId");
      normalizedUserId = validateObjectId(userId, "userId");
      normalizedRequestingUserId = validateObjectId(
        requestingUserId,
        "requestingUserId",
      );

      // Verify requesting user is a family member
      const membership = await this.membershipRepository.findByFamilyAndUser(
        normalizedFamilyId,
        normalizedRequestingUserId,
      );

      if (!membership) {
        throw HttpError.forbidden("User is not a member of this family");
      }

      logger.debug("Fetching member karma", {
        familyId: normalizedFamilyId,
        userId: normalizedUserId,
        requestingUserId: normalizedRequestingUserId,
      });

      const familyObjectId = toObjectId(normalizedFamilyId, "familyId");
      const userObjectId = toObjectId(normalizedUserId, "userId");

      // Fetch member karma
      const memberKarma = await this.karmaRepository.findMemberKarma(
        familyObjectId,
        userObjectId,
      );

      if (memberKarma) {
        return memberKarma;
      }

      // Return zero karma for new members
      const now = new Date();
      return {
        _id: new ObjectId(),
        familyId: familyObjectId,
        userId: userObjectId,
        totalKarma: 0,
        createdAt: now,
        updatedAt: now,
      };
    } catch (error) {
      if (error instanceof HttpError) {
        throw error;
      }

      logger.error("Failed to get member karma", {
        familyId: normalizedFamilyId ?? familyId,
        userId: normalizedUserId ?? userId,
        error,
      });

      throw error;
    }
  }

  /**
   * Get karma history for a user in a family with pagination
   *
   * @param familyId - The family ID
   * @param userId - The user ID whose history to retrieve
   * @param requestingUserId - The user ID making the request
   * @param limit - Maximum number of events to return
   * @param cursor - Optional cursor for pagination
   * @returns Karma history response with events and pagination metadata
   * @throws HttpError if requesting user is not a family member
   */
  async getKarmaHistory(
    familyId: string,
    userId: string,
    requestingUserId: string,
    limit: number,
    cursor?: string,
  ): Promise<KarmaHistoryResponse> {
    let normalizedFamilyId: ObjectIdString | undefined;
    let normalizedUserId: ObjectIdString | undefined;
    let normalizedRequestingUserId: ObjectIdString | undefined;
    try {
      normalizedFamilyId = validateObjectId(familyId, "familyId");
      normalizedUserId = validateObjectId(userId, "userId");
      normalizedRequestingUserId = validateObjectId(
        requestingUserId,
        "requestingUserId",
      );

      // Verify requesting user is a family member
      const membership = await this.membershipRepository.findByFamilyAndUser(
        normalizedFamilyId,
        normalizedRequestingUserId,
      );

      if (!membership) {
        throw HttpError.forbidden("User is not a member of this family");
      }

      logger.debug("Fetching karma history", {
        familyId: normalizedFamilyId,
        userId: normalizedUserId,
        limit,
        cursor,
      });

      const familyObjectId = toObjectId(normalizedFamilyId, "familyId");
      const userObjectId = toObjectId(normalizedUserId, "userId");

      // Fetch events (limit + 1 to check if there are more)
      const events = await this.karmaRepository.findKarmaEvents(
        familyObjectId,
        userObjectId,
        limit + 1,
        cursor,
      );

      const hasMore = events.length > limit;
      const returnEvents = hasMore ? events.slice(0, limit) : events;

      const nextCursor =
        hasMore && returnEvents.length > 0
          ? returnEvents[returnEvents.length - 1]._id.toString()
          : undefined;

      return {
        events: returnEvents.map(toKarmaEventDTO),
        pagination: {
          hasMore,
          nextCursor,
        },
      };
    } catch (error) {
      if (error instanceof HttpError) {
        throw error;
      }

      logger.error("Failed to get karma history", {
        familyId: normalizedFamilyId ?? familyId,
        userId: normalizedUserId ?? userId,
        error,
      });

      throw error;
    }
  }

  /**
   * Manually grant karma to a user (parent-only operation)
   *
   * @param familyId - The family ID
   * @param userId - The user ID to grant karma to
   * @param amount - The amount of karma to grant
   * @param description - Optional description for the grant
   * @param grantedBy - The user ID of the granter (must be parent)
   * @returns The created karma event
   * @throws HttpError if granter is not a parent or recipient is not a family member
   */
  async grantKarma(
    familyId: string,
    userId: string,
    amount: number,
    description: string | undefined,
    grantedBy: string,
  ): Promise<KarmaEvent> {
    let normalizedFamilyId: ObjectIdString | undefined;
    let normalizedUserId: ObjectIdString | undefined;
    let normalizedGrantedBy: ObjectIdString | undefined;
    try {
      normalizedFamilyId = validateObjectId(familyId, "familyId");
      normalizedUserId = validateObjectId(userId, "userId");
      normalizedGrantedBy = validateObjectId(grantedBy, "grantedBy");

      // Verify granter is a parent in the family
      const granterMembership =
        await this.membershipRepository.findByFamilyAndUser(
          normalizedFamilyId,
          normalizedGrantedBy,
        );

      if (!granterMembership) {
        throw HttpError.forbidden("User is not a member of this family");
      }

      if (granterMembership.role !== FamilyRole.Parent) {
        throw HttpError.forbidden("Only parents can grant karma");
      }

      // Verify recipient is a family member
      const recipientMembership =
        await this.membershipRepository.findByFamilyAndUser(
          normalizedFamilyId,
          normalizedUserId,
        );

      if (!recipientMembership) {
        throw HttpError.forbidden("Recipient is not a member of this family");
      }

      logger.info("Manually granting karma", {
        familyId: normalizedFamilyId,
        userId: normalizedUserId,
        amount,
        grantedBy: normalizedGrantedBy,
      });

      // Award karma with manual_grant source
      return this.awardKarma({
        familyId: normalizedFamilyId,
        userId: normalizedUserId,
        amount,
        source: "manual_grant",
        description: description || "Manual karma grant",
        metadata: {
          grantedBy: normalizedGrantedBy,
        },
      });
    } catch (error) {
      if (error instanceof HttpError) {
        throw error;
      }

      logger.error("Failed to grant karma", {
        familyId: normalizedFamilyId ?? familyId,
        userId: normalizedUserId ?? userId,
        grantedBy: normalizedGrantedBy ?? grantedBy,
        error,
      });

      throw error;
    }
  }

  /**
   * Set karma to a specific value for a user (parent-only operation)
   *
   * @param familyId - The family ID
   * @param userId - The user ID to set karma for
   * @param value - The target karma value (must be >= 0)
   * @param description - Optional description for the set operation
   * @param setBy - The user ID of the parent performing the operation
   * @returns The created karma event and updated total
   * @throws HttpError if setter is not a parent or recipient is not a family member
   */
  async setKarmaValue(
    familyId: string,
    userId: string,
    value: number,
    description: string | undefined,
    setBy: string,
  ): Promise<KarmaEvent> {
    let normalizedFamilyId: ObjectIdString | undefined;
    let normalizedUserId: ObjectIdString | undefined;
    let normalizedSetBy: ObjectIdString | undefined;
    try {
      normalizedFamilyId = validateObjectId(familyId, "familyId");
      normalizedUserId = validateObjectId(userId, "userId");
      normalizedSetBy = validateObjectId(setBy, "setBy");

      // Verify setter is a parent in the family
      const setterMembership =
        await this.membershipRepository.findByFamilyAndUser(
          normalizedFamilyId,
          normalizedSetBy,
        );

      if (!setterMembership) {
        throw HttpError.forbidden("User is not a member of this family");
      }

      if (setterMembership.role !== FamilyRole.Parent) {
        throw HttpError.forbidden("Only parents can set karma");
      }

      // Verify recipient is a family member
      const recipientMembership =
        await this.membershipRepository.findByFamilyAndUser(
          normalizedFamilyId,
          normalizedUserId,
        );

      if (!recipientMembership) {
        throw HttpError.forbidden("Recipient is not a member of this family");
      }

      const familyObjectId = toObjectId(normalizedFamilyId, "familyId");
      const userObjectId = toObjectId(normalizedUserId, "userId");

      // Get current karma to calculate delta
      const currentMemberKarma = await this.karmaRepository.findMemberKarma(
        familyObjectId,
        userObjectId,
      );
      const currentTotal = currentMemberKarma?.totalKarma ?? 0;
      const delta = value - currentTotal;

      logger.info("Setting karma to specific value", {
        familyId: normalizedFamilyId,
        userId: normalizedUserId,
        currentTotal,
        targetValue: value,
        delta,
        setBy: normalizedSetBy,
      });

      // Create karma event with the delta as the amount
      const karmaEvent = await this.karmaRepository.createKarmaEvent({
        familyId: familyObjectId,
        userId: userObjectId,
        amount: delta,
        source: "reset",
        description: description || `Set karma to ${value}`,
        metadata: {
          setBy: normalizedSetBy,
          previousTotal: currentTotal,
          targetValue: value,
        },
      });

      // Set member karma total to the exact value atomically
      await this.karmaRepository.setMemberKarmaValue(
        familyObjectId,
        userObjectId,
        value,
      );

      logger.info("Karma set successfully", {
        eventId: karmaEvent._id.toString(),
        familyId: normalizedFamilyId,
        userId: normalizedUserId,
        previousTotal: currentTotal,
        newTotal: value,
      });

      // Record activity event for karma set
      if (this.activityEventService) {
        try {
          const changeDescription =
            delta > 0
              ? `karma increased by ${delta}`
              : delta < 0
                ? `karma decreased by ${Math.abs(delta)}`
                : "karma reset";

          await this.activityEventService.recordEvent({
            userId: normalizedUserId,
            type: "KARMA",
            title: "Karma modified",
            description:
              description || `Set karma to ${value} (${changeDescription})`,
            detail: "MODIFIED",
            metadata: { karma: value },
            templateKey: "activity.karma.modified",
            templateParams: {
              value: value.toString(),
              description: description ?? "",
              change: delta.toString(),
            },
          });
        } catch (error) {
          logger.error("Failed to record activity event for karma set", {
            eventId: karmaEvent._id.toString(),
            error,
          });
        }
      }

      // Emit real-time event for karma set
      emitKarmaAwarded(karmaEvent);

      return karmaEvent;
    } catch (error) {
      if (error instanceof HttpError) {
        throw error;
      }

      logger.error("Failed to set karma", {
        familyId: normalizedFamilyId ?? familyId,
        userId: normalizedUserId ?? userId,
        setBy: normalizedSetBy ?? setBy,
        error,
      });

      throw error;
    }
  }

  /**
   * Deduct karma from a user (for reward redemption)
   *
   * @param input - Deduct karma input with familyId, userId, amount, claimId, rewardName
   * @returns The created karma event (with negative amount)
   * @throws HttpError if user is not a family member or has insufficient karma
   */
  async deductKarma(input: DeductKarmaInput): Promise<KarmaEvent> {
    let normalizedFamilyId: ObjectIdString | undefined;
    let normalizedUserId: ObjectIdString | undefined;
    try {
      normalizedFamilyId = validateObjectId(input.familyId, "familyId");
      normalizedUserId = validateObjectId(input.userId, "userId");
      const familyObjectId = toObjectId(normalizedFamilyId, "familyId");
      const userObjectId = toObjectId(normalizedUserId, "userId");

      // Verify user is a family member
      const membership = await this.membershipRepository.findByFamilyAndUser(
        normalizedFamilyId,
        normalizedUserId,
      );

      if (!membership) {
        throw HttpError.forbidden("User is not a member of this family");
      }

      // Verify sufficient karma balance
      const memberKarma = await this.karmaRepository.findMemberKarma(
        familyObjectId,
        userObjectId,
      );

      const currentKarma = memberKarma?.totalKarma ?? 0;
      if (currentKarma < input.amount) {
        throw HttpError.badRequest(
          `Insufficient karma. Required: ${input.amount}, Available: ${currentKarma}`,
        );
      }

      logger.info("Deducting karma", {
        familyId: normalizedFamilyId,
        userId: normalizedUserId,
        amount: input.amount,
        rewardName: input.rewardName,
        claimId: input.claimId,
      });

      // Create karma event with negative amount
      const karmaEvent = await this.karmaRepository.createKarmaEvent({
        familyId: familyObjectId,
        userId: userObjectId,
        amount: -input.amount, // Negative for deduction
        source: "reward_redemption",
        description: `Redeemed reward: ${input.rewardName}`,
        metadata: {
          claimId: input.claimId,
        },
      });

      // Update member karma total atomically (with negative amount)
      await this.karmaRepository.upsertMemberKarma(
        familyObjectId,
        userObjectId,
        -input.amount,
      );

      logger.info("Karma deducted successfully", {
        eventId: karmaEvent._id.toString(),
        familyId: normalizedFamilyId,
        userId: normalizedUserId,
        amount: input.amount,
        claimId: input.claimId,
      });

      // Emit real-time event for karma deduction
      emitKarmaDeducted(karmaEvent);

      return karmaEvent;
    } catch (error) {
      if (error instanceof HttpError) {
        throw error;
      }

      logger.error("Failed to deduct karma", {
        familyId: normalizedFamilyId ?? input.familyId,
        userId: normalizedUserId ?? input.userId,
        amount: input.amount,
        error,
      });

      throw error;
    }
  }

  /**
   * Send karma grant notification to a user
   * @private
   */
  private async notifyUserOfKarmaGrant(
    userId: ObjectIdString,
    amount: number,
    description: string | undefined,
    grantedBy: string | undefined,
    eventId: string,
  ): Promise<void> {
    try {
      const locale = await getUserLanguage(userId);
      // Get the granter's name for the notification
      let grantedByName = "A family member";
      if (grantedBy) {
        grantedByName = await getUserName(grantedBy);
      }

      const notification = createKarmaGrantNotification(
        locale,
        amount,
        grantedByName,
        description,
      );

      await sendToUser(userId, notification);
    } catch (error) {
      logger.error("Failed to send karma notification", {
        eventId,
        userId,
        error,
      });
      // Don't throw - notification failure shouldn't prevent karma from being awarded
    }
  }
}
