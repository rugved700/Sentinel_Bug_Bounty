import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';

export function redactSensitiveText(message: string): string {
  return message.replace(/\b(postgresql|postgres|rediss?):\/\/[^@\s]+@/gi, '$1://***:***@');
}

@Catch()
export class SafeHttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(SafeHttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      if (typeof body === 'string') {
        response.status(status).json({ statusCode: status, message: body });
      } else {
        response.status(status).json(body);
      }
      return;
    }

    // Preserve safe HTTP client status codes from Express body-parser (413/400)
    if (typeof exception === 'object' && exception !== null) {
      const errObj = exception as { type?: string; status?: number; statusCode?: number };
      const errStatus = errObj.status ?? errObj.statusCode;
      if (errObj.type === 'entity.too.large' || errStatus === HttpStatus.PAYLOAD_TOO_LARGE) {
        response.status(HttpStatus.PAYLOAD_TOO_LARGE).json({
          statusCode: HttpStatus.PAYLOAD_TOO_LARGE,
          error: 'Payload Too Large',
          message: 'Request payload exceeds the allowed size limit.',
        });
        return;
      }
      if (errObj.type === 'entity.parse.failed') {
        response.status(HttpStatus.BAD_REQUEST).json({
          statusCode: HttpStatus.BAD_REQUEST,
          error: 'Bad Request',
          message: 'Invalid JSON payload.',
        });
        return;
      }
    }

    const rawMessage = exception instanceof Error ? exception.message : String(exception);
    this.logger.error(`Unhandled exception: ${redactSensitiveText(rawMessage)}`);

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      error: 'Internal Server Error',
      message: 'An unexpected error occurred.',
    });
  }
}
