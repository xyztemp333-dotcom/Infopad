/** An error whose message is safe to show to the person. */
export class ApiError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    Object.assign(this, { status, code, extra });
  }
}

export const notFound = what => new ApiError(404, 'not_found', `That ${what} does not exist.`);
