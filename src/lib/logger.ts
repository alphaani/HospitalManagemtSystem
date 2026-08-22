type LogLevel = "debug" | "info" | "warn" | "error";

interface LogContext {
  hospitalId?: string;
  userId?: string;
  module?: string;
  action?: string;
  [key: string]: unknown;
}

class Logger {
  private isDev = process.env.NODE_ENV !== "production";

  private formatMessage(
    level: LogLevel,
    message: string,
    context?: LogContext,
    error?: Error
  ) {
    const timestamp = new Date().toISOString();
    return {
      timestamp,
      level: level.toUpperCase(),
      message,
      ...(context && { context }),
      ...(error && {
        error: {
          name: error.name,
          message: error.message,
          stack: this.isDev ? error.stack : undefined,
        },
      }),
    };
  }

  debug(message: string, context?: LogContext) {
    if (this.isDev) {
      console.debug(
        `[DEBUG] [${new Date().toISOString()}] ${message}`,
        context || ""
      );
    }
  }

  info(message: string, context?: LogContext) {
    const payload = this.formatMessage("info", message, context);
    console.info(JSON.stringify(payload));
  }

  warn(message: string, context?: LogContext, error?: Error) {
    const payload = this.formatMessage("warn", message, context, error);
    console.warn(JSON.stringify(payload));
  }

  error(message: string, error?: Error | unknown, context?: LogContext) {
    const errObj = error instanceof Error ? error : new Error(String(error));
    const payload = this.formatMessage("error", message, context, errObj);
    console.error(JSON.stringify(payload));
  }
}

export const logger = new Logger();
