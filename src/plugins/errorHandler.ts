import fp from 'fastify-plugin';
import {CustomError, InsufficientFundsError, InvalidPaginationError} from '../errors';

export default fp(async (fastify) => {
    fastify.setErrorHandler((error, request, reply) => {
        if (error instanceof CustomError) {
            let statusCode = 500;
            if (error instanceof InvalidPaginationError) {
                statusCode = 400;
            } else if (error instanceof InsufficientFundsError) {
                statusCode = 422;
            }

            return reply.status(statusCode).send({
                message: error.message,
                code: error.code
            });
        }

        reply.send(error);
    })
});
