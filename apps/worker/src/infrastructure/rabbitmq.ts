// Establishing a RabbitMQ connection.
// Creating channels.
// Declaring exchanges and queues.
// Binding queues to exchanges.
// Publishing messages.
// Consuming messages.
// Handling connection failures and reconnections.
// Managing publisher confirms.


import amqp, { type ChannelModel, type ConfirmChannel } from 'amqplib';

export const QUEUES = {
    RESUME_MAIN: "resume_extraction",
    RESUME_RETRY: "resume_extraction.retry.30s",
    RESUME_DLQ: "resume_extraction.dlq",
    APPLICATION_SCORING: "application_scoring",
    APPLICATION_SCORING_DLQ: "application_scoring.dlq"
} as const;

export const EXCHANGES = {
    RESUME_MAIN_DLX: "resume_extraction.dlx",
    RESUME_RETRY_DLX: "resume_extraction.retry.dlx",
    APPLICATION_SCORING_DLX: "application_scoring.dlx"
} as const;

export const EVENT_QUEUE_MAP: Record<string, string> = {
    "resume.parse.requested": QUEUES.RESUME_MAIN,
    "application.score.requested": QUEUES.APPLICATION_SCORING
};

function resolveQueueForEventType(eventType: string): string {
    const queue = EVENT_QUEUE_MAP[eventType];
    if (!queue) {
        throw new Error(`No RabbitMQ queue configured for eventType "${eventType}".`);
    }
    return queue;
}

class RabbitMQManager {
    private static instance: RabbitMQManager;
    private connection: ChannelModel | null = null;

    private constructor() {}

    public static getInstance(): RabbitMQManager {
        if(!RabbitMQManager.instance) {
            RabbitMQManager.instance = new RabbitMQManager();
        }

        return RabbitMQManager.instance;
    }

    public async getConnection(): Promise<ChannelModel | null> {
        if(!this.connection) {
            this.connection = await amqp.connect("amqp://localhost");

            this.connection.on('close', () => {
                console.warn("RabbitMQ connection closed.");
                this.connection = null;
            });
        }

        return this.connection;
    }
}

async function createConfirmChannel() {
    const rabbitMq = RabbitMQManager.getInstance();

    const connection = await rabbitMq.getConnection();

    const channel = await connection?.createConfirmChannel();

    return channel;
}

async function publishMessage(queue: string, payload: any) {
    const channel = await createConfirmChannel();

    if (!channel) {
        throw new Error('Could not create a RabbitMQ confirm channel.');
    }

    try {
        if (queue === QUEUES.RESUME_MAIN) {
            await setupResumeQueueTopology(channel);
        } else if (queue === QUEUES.APPLICATION_SCORING) {
            await setupApplicationScoringQueueTopology(channel);
        } else {
            await channel.assertQueue(queue, {
                durable: true,
                arguments: { 'x-queue-type': 'quorum' }
            });
        }

        const sent = channel.sendToQueue(queue, Buffer.from(JSON.stringify(payload)), {
            persistent: true
        });

        if (!sent) {
            throw new Error(`RabbitMQ is not accepting writes to queue "${queue}".`);
        }

        await channel.waitForConfirms();

        console.log(" [x] Sent '%s'", JSON.stringify(payload));
    } finally {
        await channel.close().catch(() => {});
    }
}

async function consumeMessage(queue: string) {
    const channel = await createConfirmChannel();

    if (!channel) {
        throw new Error('Could not create a RabbitMQ confirm channel.');
    }

    await channel.assertQueue(queue, {
        durable: true,
        arguments: { 'x-queue-type': 'quorum' }
    });

    console.log('Inside of consume message');
    console.log('Queue name: ', queue);
    channel.prefetch(1);
    await channel.consume(queue, function(msg) {
        console.log('Before the return statement');
        if(!msg) {
            console.warn(`Consumer for queue "${queue}" was cancelled.`);
            return;
        }

        console.log('came here func');

        console.log(" [x] Received: %s", msg.content.toString());
        setTimeout(function() {
            console.log(" [x] Done");
            channel.ack(msg);
        }, 3000);
    }, {
        noAck: false
    });
}

async function setupResumeQueueTopology(channel: ConfirmChannel) {
    await channel.assertExchange(EXCHANGES.RESUME_MAIN_DLX, "direct", {
        durable: true
    });

    await channel.assertQueue(QUEUES.RESUME_DLQ, {
        durable: true,
        arguments: { "x-queue-type": "quorum" }
    });

    await channel.bindQueue(QUEUES.RESUME_DLQ, EXCHANGES.RESUME_MAIN_DLX, QUEUES.RESUME_MAIN);

    await channel.assertExchange(EXCHANGES.RESUME_RETRY_DLX, "direct", {
        durable: true
    });

    await channel.assertQueue(QUEUES.RESUME_MAIN, {
        durable: true,
        arguments: { 
            "x-queue-type": "quorum",
            "x-dead-letter-exchange": EXCHANGES.RESUME_MAIN_DLX,
            "x-dead-letter-routing-key": QUEUES.RESUME_MAIN,
            "x-delivery-limit": 5
        }
    });

    await channel.bindQueue(QUEUES.RESUME_MAIN, EXCHANGES.RESUME_RETRY_DLX, QUEUES.RESUME_MAIN);

    await channel.assertQueue(QUEUES.RESUME_RETRY, {
        durable: true,
        arguments: {
            "x-queue-type": "quorum",
            "x-message-ttl": 30_000,
            "x-dead-letter-exchange": EXCHANGES.RESUME_RETRY_DLX,
            "x-dead-letter-routing-key": QUEUES.RESUME_MAIN
        }
    });
}

async function setupApplicationScoringQueueTopology(channel: ConfirmChannel) {
    await channel.assertExchange(EXCHANGES.APPLICATION_SCORING_DLX, "direct", {
        durable: true
    });

    await channel.assertQueue(QUEUES.APPLICATION_SCORING_DLQ, {
        durable: true,
        arguments: { "x-queue-type": "quorum" }
    });

    await channel.bindQueue(
        QUEUES.APPLICATION_SCORING_DLQ,
        EXCHANGES.APPLICATION_SCORING_DLX,
        QUEUES.APPLICATION_SCORING
    );

    await channel.assertQueue(QUEUES.APPLICATION_SCORING, {
        durable: true,
        arguments: {
            "x-queue-type": "quorum",
            "x-dead-letter-exchange": EXCHANGES.APPLICATION_SCORING_DLX,
            "x-dead-letter-routing-key": QUEUES.APPLICATION_SCORING,
            "x-delivery-limit": 5
        }
    });
}

async function publishToRetryQueue(
    channel: ConfirmChannel,
    rawContent: Buffer,
    nextAttempt: number
) {
    const sent = channel.sendToQueue(QUEUES.RESUME_RETRY, rawContent, {
        persistent: true,
        headers: {
            "x-retry-count": nextAttempt,
        }
    });

    if(!sent) {
        throw new Error("RabbitMQ write buffer full while scheduling retry.");
    }

    await channel.waitForConfirms();
}

export {
    createConfirmChannel,
    publishMessage,
    consumeMessage,
    setupResumeQueueTopology,
    setupApplicationScoringQueueTopology,
    publishToRetryQueue,
    resolveQueueForEventType
};