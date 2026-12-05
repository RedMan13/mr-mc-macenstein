const rate = require('../statics/self-rating.js');

/** @type {import('../index.js').CommandDefinition} */
module.exports = {
    name: 'rate',
    category: 'hidden',
    sDesc: 'Rates the hosts performance.',
    lDesc: 'Reports an assortment of information about how all current hosts are performing',
    work: 'all',
    args: [],
    execute: async (message) => {
        const rating = rate(message.createdTimestamp);
        message.reply(`i am ${JSON.stringify({ id: dbs.id, rating })}`);
    },
};
