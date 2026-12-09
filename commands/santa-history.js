const { EmbedBuilder } = require('discord.js');

const color = {
    'naughty': "#ff4747",
    'nice':  "#37ff37",
    'ultra naughty': "#750000",
    'neutral': "#ffce47",
    'banned': '#010101'
}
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
        const target = message.arguments.user ?? message.author;
        const userWishes = await dbs.database.user(target.id);
        message.reply({
            embeds: userWishes.get('history')
                .map(msg => new EmbedBuilder()
                    .setColor(color[msg.naughty])
                    .setDescription(`> ${msg.wish}\n${msg.naughty}; ${msg.reason}`)
                )
        });
    },
};
