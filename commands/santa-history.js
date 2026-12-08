/** @type {import('../index.js').CommandDefinition} */
module.exports = {
    name: 'santa-history',
    aliases: ['history'],
    category: 'general',
    sDesc: 'reports the history with santa',
    lDesc: 'Reports what messages santa remembers sending between either you or someone else.',
    work: 'any',
    args: [
        {
            type: 'member',
            name: 'user',
            required: false
        }
    ],
    /**
     * @param {import('discord.js').Message} message
     */
    execute: async (message) => {
        const target = message.arguments.user?.id ?? message.author.id;
        const userWishes = await dbs.database.user(target);
        message.reply(userWishes.get('history')
            .map(msg => `> ${msg.wish}\n${msg.naughty}; ${msg.reason}`)
            .join('\n'));
    },
};
