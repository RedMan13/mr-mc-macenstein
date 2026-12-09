const { EmbedBuilder } = require('discord.js');
const { hsvToRgb, rgbToString } = require('../statics/color.js');

/** @type {import('../index.js').CommandDefinition} */
module.exports = {
    name: 'percent-furry',
    aliases: ['is-furry', 'furry'],
    category: 'general',
    sDesc: 'checks how furry someone is',
    lDesc: 'Produces a percentage for just how furry someone is.',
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
        /** @type {import('discord.js').User} */
        const target = message.arguments.user ?? message.author;
        let percentage = (target.id / 5000) % 100;
        if (target.id === dbs.config.users.ddededodediamante) percentage = 95;
        if (target.id === dbs.config.users.owner) percentage = 100;

        const color = hsvToRgb({ h: percentage, s: .8, v: .9 });
        const embed = new EmbedBuilder()
            .setColor(rgbToString(color).slice(0, 7))
            .setTitle(percentage > 55 ? `${target.displayName} is a Furry` : `${target.displayName} is NOT a Furry`)
            .setDescription(`${target} is ${percentage.toFixed(1)}% a Furry!`);
        message.reply({ embeds: [embed] })
    },
};
