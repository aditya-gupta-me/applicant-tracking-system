import type { ConsumeMessage } from "amqplib";
import { prisma } from "../../../api/src/lib/prisma";
import {
    createConfirmChannel,
    publishToRetryQueue,
    QUEUES,
    setupResumeQueueTopology
} from "../infrastructure/rabbitmq";
import { messageEventSchema } from "@repo/schema";
import { z } from 'zod';
import { parseResume } from "../services/resume-parser.service";
import { NonRetryableError, TransientError } from "../errors/worker.errors";

const MAX_RETRY_ATTEMPTS = 3;

function getRetryCount(msg: ConsumeMessage): number {
    const retryHeader = msg.properties.headers?.["x-retry-count"];
    if (typeof retryHeader === "number") return retryHeader;

    const deliveryCount = msg.properties.headers?.["x-delivery-count"];
    if (typeof deliveryCount === "number") return deliveryCount;

    return 0;
}

async function checkAlreadyProcessedMessage(extractionId: string): Promise<boolean> {
    try {
        // The API creates the ResumeExtraction row (status = PENDING) before
        // publishing the outbox event, so the row always exists when we get here.
        // We should only skip if the extraction has already SUCCEEDED.
        const result = await prisma.resumeExtraction.findFirst({
            where: {
                id: extractionId,
                status: 'SUCCEEDED'
            }
        });

        return !!result;
    } catch(error) {
        console.error("ERROR checking processed message:", error);
        return false;
    }
}

async function consumeResumeMessage(queue: string) {
    const channel = await createConfirmChannel();

    if(!channel) {
        throw new Error('Could not create a RabbitMQ confirm channel.');
    }

    if (queue === QUEUES.RESUME_MAIN) {
        await setupResumeQueueTopology(channel);
    } else {
        await channel.assertQueue(queue, {
            durable: true,
            arguments: { 'x-queue-type': 'quorum' }
        });
    }

    channel.prefetch(1);

    await channel.consume(queue, async function(msg) {
        if(!msg) {
            console.warn(`Consumer for queue "${queue}" was cancelled by the broker.`);
            return;
        }

        let parsedRaw: unknown;
        try {
            parsedRaw = JSON.parse(msg.content.toString());
        } catch {
            console.error("Invalid JSON in AMQP message. Sending to DLQ.");
            channel.nack(msg, false, false);
            return;
        }

        const message = z.safeParse(messageEventSchema, parsedRaw);

        if(!message.success) {
            console.error("Message validation failed:", message.error.message);
            channel.nack(msg, false, false);
            return;
        }

        const { extractionId } = message.data.payload;
        const retryCount = getRetryCount(msg);
        const attemptNumber = retryCount + 1;

        try {
            const messageAlreadyProcessed = await checkAlreadyProcessedMessage(extractionId);

            if(messageAlreadyProcessed) {
                console.log(`Message ${message.data.messageId} already processed, acking.`);
                channel.ack(msg);
                return;
            }

            await prisma.resumeExtraction.update({
                where: {
                    id: extractionId
                },
                data: {
                    status: "PROCESSING",
                    startedAt: new Date(),
                    deliveryAttempts: attemptNumber
                }
            });

            await parseResume(message.data);

            channel.ack(msg);
            console.log(`Message ${message.data.messageId} processed and acknowledged.`);
        } catch(error) {
            console.error(`Attempt ${attemptNumber} failed for extraction ${extractionId}:`, error);

            const isNonRetryable = error instanceof NonRetryableError;
            const retriesExhausted = retryCount >= MAX_RETRY_ATTEMPTS;

            if (isNonRetryable || retriesExhausted) {
                const errorCode =
                    error instanceof NonRetryableError || error instanceof TransientError
                        ? error.errorCode
                        : "UNEXPECTED_ERROR";

                await prisma.resumeExtraction.update({
                    where: {
                        id: extractionId
                    },
                    data: {
                        status: "FAILED",
                        errorCode,
                        errorMessage: error instanceof Error ? error.message : String(error),
                        completedAt: new Date()
                    }
                }).catch((dbErr) => {
                    console.error("Failed to persist FAILED status to DB:", dbErr);
                });

                console.warn(`Routing extraction ${extractionId} to DLQ (${errorCode}).`);
                channel.nack(msg, false, false);
                return;
            }

            try {
                await prisma.resumeExtraction.update({
                    where: {
                        id: extractionId
                    },
                    data: {
                        status: "PENDING",
                        errorCode: error instanceof TransientError ? error.errorCode : "TRANSIENT_ERROR",
                        errorMessage: error instanceof Error ? error.message : String(error)
                    }
                }).catch((dbErr) => {
                    console.error("Failed to update retry status in DB:", dbErr);
                });

                await publishToRetryQueue(channel, msg.content, retryCount + 1);
                channel.ack(msg);
                console.log(`Scheduled retry #${retryCount + 1} for extraction ${extractionId} in 30s.`);
            } catch (retryPublishError) {
                console.error("Failed to publish to retry queue, falling back to nack:", retryPublishError);
                channel.nack(msg, false, true);
            }
        }
    }, {
        noAck: false
    });
}

export { consumeResumeMessage };