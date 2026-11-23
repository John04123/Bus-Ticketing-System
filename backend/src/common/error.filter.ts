import { ArgumentsHost, Catch, ExceptionFilter, HttpException } from '@nestjs/common';

@Catch()
export class ErrorFilter implements ExceptionFilter {
  catch(error: any, host: ArgumentsHost) {
    let status = 500,
      message = 'An unexpected server error occurred.',
      errors: string[] = [];
    if (error instanceof HttpException) {
      status = error.getStatus();
      const body = error.getResponse() as any;
      const detail = body.message || body;
      errors = Array.isArray(detail) ? detail : [String(detail)];
      message = errors.join(' ');
    } else if (error?.driverError?.code === 'ER_DUP_ENTRY') {
      status = 409;
      message = 'Duplicate email, bus number, or occupied seat.';
    } else if (
      ['ER_ROW_IS_REFERENCED_2', 'ER_NO_REFERENCED_ROW_2'].includes(
        error?.driverError?.code,
      )
    ) {
      status = 409;
      message = 'Related records prevent this operation.';
    } else if (
      ['ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT'].includes(error?.driverError?.code)
    ) {
      status = 409;
      message = 'A simultaneous change occurred. Please retry.';
    }
    if (status === 500) {
      console.error(error);
    }
    host
      .switchToHttp()
      .getResponse()
      .status(status)
      .json({
        success: false,
        statusCode: status,
        message,
        errors,
        timestamp: new Date().toISOString(),
      });
  }
}
