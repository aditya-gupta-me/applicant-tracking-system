import { consumeResumeMessage } from "./src/consumers/resume-parse.consumer";
import { QUEUES } from "./src/infrastructure/rabbitmq";
import { dispatchOutboxEvents } from "./src/outbox/outbox.dispatcher";


async function main() {
    console.log('Worker starting...');

    // 1. Start the outbox dispatcher (polls DB for pending events and publishes to RabbitMQ)
    const dispatch = async () => {
        await dispatchOutboxEvents();
    };
    setInterval(dispatch, 5000);
    console.log('Outbox dispatcher scheduled (every 5s).');

    // 2. Start consuming messages from the resume_extraction queue
    console.log(`Starting ${QUEUES.RESUME_MAIN} consumer...`);
    await consumeResumeMessage(QUEUES.RESUME_MAIN);
    console.log(`Consumer is listening on queue: ${QUEUES.RESUME_MAIN}`);
}

main();