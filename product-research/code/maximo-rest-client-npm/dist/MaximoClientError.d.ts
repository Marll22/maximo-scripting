export default class MaximoClientError extends Error {
    status: number;
    statusText: string;
    body: any;
    constructor(status: number, statusText: string, body?: any, message?: string);
}
