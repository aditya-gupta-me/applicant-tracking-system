import { prisma } from "../../../api/src/lib/prisma";
import { createConfirmChannel } from "../infrastructure/rabbitmq";
import { messageEventSchema } from "@repo/schema";
import { z } from 'zod';
import { parseResume } from "../services/resume-parser.service";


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

    await channel.assertQueue(queue, {
        durable: true,
        arguments: { 'x-queue-type': 'quorum' }
    });

    channel.prefetch(1);

    await channel.consume(queue, async function(msg) {
        if(!msg) {
            console.warn(`Consumer for queue "${queue}" was cancelled by the broker.`);
            return;
        }

        try {
            // Parse the raw AMQP message content into JSON, then validate with Zod
            const parsed = JSON.parse(msg.content.toString());
            const message = z.safeParse(messageEventSchema, parsed);

            if(!message.success) {
                console.error("Message validation failed:", message.error.message);
                // Nack without requeue — malformed messages should not be retried
                channel.nack(msg, false, false);
                return;
            }

            const messageAlreadyProcessed = await checkAlreadyProcessedMessage(message.data.payload.extractionId);

            if(messageAlreadyProcessed) {
                console.log(`Message ${message.data.messageId} already processed, acking.`);
                channel.ack(msg);
                return;
            }

            await parseResume(message.data);

            channel.ack(msg);
            console.log(`Message ${message.data.messageId} processed and acknowledged.`);
        } catch(error) {
            console.error("Error processing message:", error);
            // Nack with requeue so the message can be retried
            channel.nack(msg, false, true);
        }
    }, {
        noAck: false
    });
}

export { consumeResumeMessage };