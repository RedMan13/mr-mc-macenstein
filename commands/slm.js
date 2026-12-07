

/** @type {import('../index.js').CommandDefinition} */
module.exports = {
    name: 'slm',
    aliases: ['ai', 'small-model'],
    category: 'hidden',
    sDesc: 'Some bullshit ai.',
    lDesc: 'Uses the messages in <#1490146686776119497> to generate nonsense, like markov but with more extensive comprehension.',
    work: 'any',
    args: [
        {
            type: 'any',
            name: 'words',
            required: false,
            desc: 'Sets the twenty "words" the model should start with.'
        }
    ],
    /**
     * @param {import('discord.js').Message} message
     */
    execute: async (message) => {
        message.reply('No i dont fee like it');
    },
};
