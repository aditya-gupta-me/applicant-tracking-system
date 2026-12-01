import { consumeResumeMessage } from "./src/consumers/resume-parse.consumer";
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
    console.log('Starting resume_extraction consumer...');
    await consumeResumeMessage("resume_extraction");
    console.log('Consumer is listening on queue: resume_extraction');
}

main();