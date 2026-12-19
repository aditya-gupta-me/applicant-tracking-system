

class NonRetryableError extends Error {
    public readonly errorCode: string;


    constructor(errorCode: string, message: string, options?: ErrorOptions) {
        super(message, options);
        this.name = "NonRetryableError";
        this.errorCode = errorCode
    }
}

class TransientError extends Error {
    public readonly errorCode: string;

    constructor(errorCode: string, message: string, options?: ErrorOptions) {
        super(message, options);
        this.name = "TransientError";
        this.errorCode = errorCode;
    }
}

export { NonRetryableError, TransientError };