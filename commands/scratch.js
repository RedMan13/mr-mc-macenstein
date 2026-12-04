const util = require('util');
const AsyncFunction = Object.getPrototypeOf(async function() {}).constructor;

/** @type {import('../index.js').CommandDefinition} */
module.exports = {
    name: 'scratch',
    category: 'general',
    sDesc: 'Custom scratch note maker',
    lDesc: 'Creates `Scratch Note: Please don\'t mention {title} on Scratch, we have different rules compared to Scratch! 😅`',
    work: 'any',
    args: [
        {
            type: 'any',
            name: 'title',
            desc: 'The name of the program to never mention.',
            required: true
        },
        {
            type: 'any',
            name: 'scratch',
            desc: 'The name of scratch.',
            required: false
        }
    ],
    /**
     * @param {import('discord.js').Message} message
     */
    execute: async (message) => {
        const scratch = message.arguments.scratch ?? 'Scratch';
        message.reply({
            content: `${scratch} Note: Please don't mention ${message.arguments.title} on ${scratch}, we have different rules compared to ${scratch}! 😅`,
            allowedMentions: {
                repliedUser: true,
                users: [],
                roles: []
            }
        })
    },
};
