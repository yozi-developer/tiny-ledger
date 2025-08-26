import fp from 'fastify-plugin'
import {LedgerService} from '../services/LedgerService'

export default fp(async (fastify) => {
    const ledger = new LedgerService();
    fastify.decorate('ledger', ledger);
});
