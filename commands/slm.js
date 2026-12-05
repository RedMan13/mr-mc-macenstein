const fs = require('fs');
const path = require('path');
const SmallLanguageModel = require('../statics/lugi-model.js');
const { EmbedBuilder } = require('discord.js');
const model = new SmallLanguageModel('\n');
model.divider = /\s+|(?=[^a-z0-9])|(?<=[^a-z0-9])(?=[a-z0-9]|\s)/gi;
const modelPath = path.resolve(__dirname, '../assets/model.json');
if (fs.existsSync(modelPath))
    model.load(JSON.parse(fs.readFileSync(modelPath, 'utf8')));
model.feed(dbs.trainingData, model.divider, !fs.existsSync(modelPath));

dbs.onNewData['markov'] = data => model.feed(data);
// setInterval(() => {
//     const mass = model.save();
//     fs.writeFileSync(modelPath, JSON.stringify(mass));
// }, 2000);

/** @type {import('../index.js').CommandDefinition} */
module.exports = {
    name: 'slm',
    aliases: ['ai', 'small-model'],
    category: 'markov',
    sDesc: 'Some bullshit ai.',
    lDesc: 'Uses the messages in <#1490146686776119497> to generate nonsense, like markov but with more extensive comprehension.',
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
            word = model.findWord(message.args.slice(word));
            if (!word) {
                const chances = Object.entries(model.chars)
                    .sort((a,b) => b[1] - a[1])
                    .map(a => [a[0], (a[1] / model.totalChances) * 100])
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
            if (!model.chances[word] || !word) return message.reply('Never said that!');
            const data = model.chances[word];
            const chances = Object.entries(data.chars)
                .sort((a,b) => b[1] - a[1])
                .map(a => [a[0], (a[1] / data.total) * 100])
                .map(a => `${a[0].replace('\n', '{end}')} (${a[1].toFixed(1)}%)`)
                .map(v => v.replaceAll('-', '\\-').replaceAll('\\', '\\\\').replaceAll('`', '\\`').replaceAll('*', '\\*'))
                .join('') 
                .slice(0, 1024);
            const uses = model.chars[word];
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
        message.reply({
            content: model.generate(message.arguments.word, ' ').slice(0, 2000),
            allowedMentions: {
                parse: [],
                roles: [],
                users: [],
                repliedUser: true
            }
        })
    },
};
