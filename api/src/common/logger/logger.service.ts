import pino from 'pino';

export interface LoggerOptions {
  correlationId?: string;
}

export class LoggerService {
  private readonly logger: pino.Logger;

  constructor() {
    this.logger = pino({
      level: process.env.LOG_LEVEL ?? 'info',
      transport:
        process.env.NODE_ENV !== 'production'
          ? { target: 'pino-pretty', options: { colorize: true } }
          : undefined,
    });
  }

  info(
    message: string,
    context?: Record<string, unknown>,
    options?: LoggerOptions,
  ): void {
    this.logger.info(
      {
        level: 'info',
        message,
        ...(context && { context }),
        ...(options?.correlationId && { correlationId: options.correlationId }),
      },
      message,
    );
  }

  error(
    message: string,
    context?: Record<string, unknown>,
    options?: LoggerOptions,
  ): void {
    this.logger.error(
      {
        level: 'error',
        message,
        ...(context && { context }),
        ...(options?.correlationId && { correlationId: options.correlationId }),
      },
      message,
    );
  }

  warn(
    message: string,
    context?: Record<string, unknown>,
    options?: LoggerOptions,
  ): void {
    this.logger.warn(
      {
        level: 'warn',
        message,
        ...(context && { context }),
        ...(options?.correlationId && { correlationId: options.correlationId }),
      },
      message,
    );
  }

  debug(
    message: string,
    context?: Record<string, unknown>,
    options?: LoggerOptions,
  ): void {
    this.logger.debug(
      {
        level: 'debug',
        message,
        ...(context && { context }),
        ...(options?.correlationId && { correlationId: options.correlationId }),
      },
      message,
    );
  }
}
