class MusicApiError extends Error {
  constructor(code, message, { status = null, retryable = false, cause } = {}) {
    super(message);
    this.name = 'MusicApiError';
    this.code = code;
    this.status = status;
    this.retryable = retryable;
    if (cause) this.cause = cause;
  }
}
module.exports = { MusicApiError };
