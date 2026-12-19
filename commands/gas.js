const fs = require('fs');
const path = require('path');
const { EmbedBuilder } = require('discord.js');
const Markov = require('../statics/markovinator.js');
const escape = require('regexp.escape'); // gross
const markov = new Markov(4, '\n');
const text = fs.readFileSync(path.resolve(__dirname, '../assets/gsa.txt'), 'utf8');
// chunks are divided by one of
// a new line (without removing the newline)
// a none-spoken character followed by a spoken character (without removing either)
// the following is `|(?<=[^a-z0-9 ])(?=[a-z0-9])|(?<=[^a-z0-9])(?= )` and was removed to make the bot more literate
// a spoken character (including space) followed by a none-spoken character (without removing either)
// a none-spoken character followed by a space (without removing either)
markov.feed(text, /(?<=\n)|(?<=[a-z0-9])(?=[^a-z0-9])|(?<=[^ a-z0-9])/gi, ''); 

/** @type {import('../index.js').CommandDefinition} */
module.exports = {
    name: 'gas',
    category: 'markov',
    sDesc: 'Markov chain of gsa!',
    lDesc: 'Uses the messages godslayerakp has sent to create new messages that i have never sent.',
    work: 'any',
    args: [
        {
            type: 'any',
            name: 'word',
            required: false,
            desc: 'Sets what word the generator should start with. Setting to `has-said` will pull up statistics info for the following word, if it has been said.'
        }
    ],
    /**
     * @param {import('discord.js').Message} message
     */
    execute: async (message) => {
        if (message.arguments.word === 'has-said') {
            let word = message.args.indexOf('has-said ') + 9;
            word = markov.findWord(message.args.slice(word));
            if (!word) {
                const chances = Object.entries(markov.chars)
                    .sort((a,b) => b[1] - a[1])
                    .map(a => [a[0], (a[1] / markov.totalChances) * 100])
                    .map(a => `${a[0].replace('\n', '{end}')} (${a[1].toFixed(1)}%)`)
                    .map(v => v.replaceAll('-', '\\-').replaceAll('\\', '\\\\').replaceAll('`', '\\`').replaceAll('*', '\\*'))
                    .join('') 
                    .slice(0, 2000);
                message.reply({
                    embeds: [new EmbedBuilder()
                        .setTitle('All words')
                        .setDescription(chances)]
                })
                return;
            }
            const data = markov.chances[word][0];
            const chances = Object.entries(data.chars)
                .sort((a,b) => b[1] - a[1])
                .map(a => [a[0], (a[1] / data.total) * 100])
                .map(a => `${a[0].replace('\n', '{end}')} (${a[1].toFixed(1)}%)`)
                .map(v => v.replaceAll('-', '\\-').replaceAll('\\', '\\\\').replaceAll('`', '\\`').replaceAll('*', '\\*'))
                .join('') 
                .slice(0, 1024);
            const uses = markov.chars[word];
            message.reply({
                embeds: [new EmbedBuilder()
                    .setTitle(word)
                    .setDescription(`This word has been used a total of ${uses} times!`)
                    .addFields([
                        { name: 'Followed by', value: chances }
                    ])]
            })
            return;
        }
        markov.censorRules = (await message.guild.autoModerationRules.fetch())
            .map(autorule => [
                autorule.triggerMetadata.keywordFilter
                    .map(word => ({ exception: false, match: new RegExp(escape(word), 'i') })),
                autorule.triggerMetadata.allowList
                    .map(word => ({ exception: true, match: new RegExp(escape(word), 'i') })),
                autorule.triggerMetadata.regexPatterns
                    .map(regex => ({ exception: false, match: new RegExp(regex.replace(/\(\?[a-z]+\)/ig, ''), 'imgs')}))
            ]).flat(3);
        message.reply({
            content: markov.generate(message.args, 3, '').slice(0, 2000),
            allowedMentions: {
                parse: [],
                roles: [],
                users: [],
                repliedUser: true
            }
        })
    },
};
