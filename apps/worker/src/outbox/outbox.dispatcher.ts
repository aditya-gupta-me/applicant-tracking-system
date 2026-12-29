import type { OutboxEvent } from "../../../api/src/generated/prisma/client";
import { publishMessage, resolveQueueForEventType } from "../infrastructure/rabbitmq";
import { claimPendingEvents, getPendingEvents, markAsPublished, scheduleRetry } from "./outbox.repository";

let isDispatching = false;

async function dispatchOutboxEvents() {
    if (isDispatching) {
        return;
    }

    isDispatching = true;
    try {
        const pendingEvents = await getPendingEvents();

        console.log('Unpublished events:', pendingEvents.length);
        console.log(pendingEvents);

        const events: OutboxEvent[] | null = await claimPendingEvents();

        if (events === null) {
            console.log('ERROR: Outbox Events are null.');
            return;
        }

        console.log('Claimed events: ', events.length);

        for (const event of events) {
            try {
                const queue = resolveQueueForEventType(event.eventType);
                console.log('Dispatching event:', {
                    messageId: event.id,
                    eventType: event.eventType,
                    queue,
                    payload: event.payload
                });

                await publishMessage(queue, {
                    messageId: event.id,
                    eventType: event.eventType,
                    payload: event.payload
                });

                await markAsPublished(event.id);
            } catch (error) {
                console.error(`ERROR dispatching outbox event ${event.id}:`, error);
                await scheduleRetry(event.id, error);
            }
        }
    } finally {
        isDispatching = false;
    }
}

export { dispatchOutboxEvents };